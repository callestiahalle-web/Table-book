-- Table Book Android. Public clients can request actions, never post a balance or save document.
-- Inventory IDs are permanent. Keep them in sync with mobile/kitchen/kitchen.js.
-- Install or upgrade in one transaction as the original owner. No profile rewrite.
begin;
create schema if not exists tb_kitchen;
revoke all on schema tb_kitchen from public, anon, authenticated;
grant usage on schema tb_kitchen to authenticated;

create table if not exists tb_kitchen.profiles (
  owner uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0,
  room jsonb not null,
  updated_at timestamptz not null default now()
);
alter table tb_kitchen.profiles enable row level security;
revoke all on table tb_kitchen.profiles from public, anon, authenticated;
-- No direct reads or writes. Only the constrained account-bound routine below owns the ledger.
drop policy if exists kitchen_rpc_only on tb_kitchen.profiles;
create policy kitchen_rpc_only on tb_kitchen.profiles
  as restrictive for all to anon, authenticated using (false) with check (false);

create or replace function tb_kitchen.act(p_action text, p_item integer, p_slot integer, p_revision bigint, p_account uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $body$
declare
  uid uuid := auth.uid();
  t bigint := floor(extract(epoch from statement_timestamp()))::bigint;
  duration constant int[] := array[3,4,3,5,2,4,5,5];
  seed_cost constant int[] := array[8,10,8,12,0,10,12,14];
  sale constant int[] := array[15,20,15,25,10,20,25,25];
  expansion_cost constant int[] := array[40,60];
  style_cost constant int[] := array[0,100,100,100,100];
  -- Dishes, pans, kettle, curtains, towels. Each finish works in every room style.
  finish_cost constant int[] := array[25,30,20,35,15];
  finish_defaults constant jsonb := '{"furnishing":[0,0,0,0,0],"finishes":[]}'::jsonb;
  decor_cost constant int[] := array[0,0,0,0,35,45,40,30,0,20,25,30,35,45,45,25,40,65,25,30,35,25,30,35];
  v4 constant boolean := left(p_action,3) = 'v4:';
  v3 constant boolean := v4 or left(p_action,3) = 'v3:';
  v2 constant boolean := v3 or left(p_action,3) = 'v2:';
  decor_slots constant int := case when v4 then 4 else 2 end;
  decor_limit constant int := case when v4 then 23 when v2 then 17 else 8 end;
  -- it-bruschetta, cn-tomato-egg, med-fish. One packet per account per recipe.
  gifts constant int[] := array[0,5,3];
  doc jsonb; rev bigint; pot jsonb; k int; idx int; n int; age int; slots int;
  cash int; cost int := 0; award int := 0; result text := 'ok';
  touching boolean := false;
begin
  if uid is null or p_account is distinct from uid then
    raise exception 'kitchen_account' using errcode = '42501';
  end if;
  if p_action is null or p_item is null or p_slot is null or p_revision is null then
    raise exception 'kitchen_invalid';
  end if;
  if v2 then p_action := substr(p_action,4); end if;
  -- Lock a single profile before spending. A first open and a first recipe may race.
  select room, revision into doc, rev from tb_kitchen.profiles where owner=uid for update;
  if not found then
    if p_action not in ('read','recipe') then raise exception 'kitchen_reopen'; end if;
    insert into tb_kitchen.profiles(owner,room) values (uid, finish_defaults ||
      jsonb_build_object('coins',120,'purchased',false,'style',0,'styles',jsonb_build_array(0),
        'cat',0,'table',case when v4 then '[3,8,null,null]'::jsonb else '[3,8]'::jsonb end,
        'decor',jsonb_build_array(3,8),
        'seeds',jsonb_build_array(3,2,2,1,-1,1,1,0),'owned',jsonb_build_array(0,0,0,0,0,0,0,0),
        'claims','[]'::jsonb,'hidden','[]'::jsonb,
        'pots',jsonb_build_array(
          jsonb_build_object('id',1,'start',t-4*86400),
          jsonb_build_object('id',0,'start',t-2*86400))))
    on conflict(owner) do nothing;
    select room, revision into strict doc, rev from tb_kitchen.profiles where owner=uid for update;
  end if;
  -- Existing accounts receive the defaults on read. Persist on the next change only.
  if not (doc ?& array['furnishing','finishes']) then
    doc := finish_defaults || doc;
  end if;
  -- The two free worktop positions follow the original pair of table positions.
  if v4 and jsonb_array_length(doc->'table') = 2 then
    doc := jsonb_set(doc,'{table}',(doc->'table') || '[null,null]'::jsonb);
  end if;
  -- The locked array length is the only entitlement. Unpurchased positions do
  -- not exist. A v1/v2 client can only view and manipulate its first two pots.
  slots := jsonb_array_length(doc->'pots');
  if slots is null or slots not between 2 and 4 then raise exception 'kitchen_invalid'; end if;
  if not v3 then slots := 2; end if;
  cash := (doc->>'coins')::int;
  idx := p_item;
  if p_action = 'read' then
    null;
  elsif p_action = 'recipe' then
    if idx not between 0 and 2 then raise exception 'kitchen_invalid'; end if;
    if doc->'claims' @> to_jsonb(idx) then
      result := 'claimed';
    else
      k := gifts[idx+1];
      n := (doc->'seeds'->>k)::int;
      doc := jsonb_set(doc,array['seeds',k::text],to_jsonb(n+1));
      doc := jsonb_set(doc,'{claims}',(doc->'claims') || to_jsonb(idx));
      touching := true;
    end if;
  elsif p_revision <> rev then
    -- Replayed taps, offline retries and stale devices receive the latest snapshot.
    result := 'stale';
  elsif not v4 and (
    (p_action='put' and idx between 3 and decor_limit and p_slot between 0 and 1
      and (doc->'table'->>p_slot)::int > decor_limit)
    or (p_action='shift' and ((doc->'table'->>0)::int > decor_limit or (doc->'table'->>1)::int > decor_limit))
    or (p_action in ('put','archive','untable') and idx between 3 and decor_limit
      and idx in ((doc->'table'->>2)::int,(doc->'table'->>3)::int))
  ) then
    -- Older clients must not pay to replace an invisible object or remove
    -- a known item that is actually in use on the unseen worktop.
    result := 'stale';
  else
    touching := true;
    case
      when p_action = 'style' then
        if idx not between 0 and 4 or (not v4 and idx > 2) then raise exception 'kitchen_invalid'; end if;
        if not (doc->'styles' @> to_jsonb(idx)) then
          cost := style_cost[idx+1];
          doc := jsonb_set(doc,'{styles}',(doc->'styles') || to_jsonb(idx));
        end if;
        doc := jsonb_set(doc,'{style}',to_jsonb(idx));
      when v2 and p_action = 'furnish' then
        if idx not between 0 and 2 or p_slot not between 0 and 4 then raise exception 'kitchen_invalid'; end if;
        touching := (doc->'furnishing'->>p_slot)::int <> idx;
        if idx > 0 then
          k := p_slot*2 + idx;
          if not (doc->'finishes' @> to_jsonb(k)) then
            cost := finish_cost[p_slot+1];
            doc := jsonb_set(doc,'{finishes}',(doc->'finishes') || to_jsonb(k));
          end if;
        end if;
        doc := jsonb_set(doc,array['furnishing',p_slot::text],to_jsonb(idx));
      when p_action = 'cat' then
        if idx not between 0 and 2 then raise exception 'kitchen_invalid'; end if;
        doc := jsonb_set(doc,'{cat}',to_jsonb(idx));
      when v2 and p_action = 'bundle' then
        if idx <> -1 or p_slot <> -1 then raise exception 'kitchen_invalid'; end if;
        -- Ownership includes archived objects. Leave both the archive and table intact.
        cost := 160;
        touching := false;
        for k in 13..17 loop
          if doc->'decor' @> to_jsonb(k) then
            cost := cost - decor_cost[k+1];
          else
            doc := jsonb_set(doc,'{decor}',(doc->'decor') || to_jsonb(k));
            touching := true;
          end if;
        end loop;
        cost := greatest(0,cost);
      when p_action in ('put','archive','restore','untable') then
        if idx not between 3 and decor_limit then raise exception 'kitchen_invalid'; end if;
        if p_action = 'put' then
          if p_slot < 0 or p_slot >= decor_slots or doc->'hidden' @> to_jsonb(idx)
              or doc->'table' @> to_jsonb(idx) then raise exception 'kitchen_invalid'; end if;
          if not (doc->'decor' @> to_jsonb(idx)) then
            cost := decor_cost[idx+1];
            doc := jsonb_set(doc,'{decor}',(doc->'decor') || to_jsonb(idx));
          end if;
          doc := jsonb_set(doc,array['table',p_slot::text],to_jsonb(idx));
        else
          if not (doc->'decor' @> to_jsonb(idx)) then raise exception 'kitchen_invalid'; end if;
          if p_action = 'restore' then
            select (ordinality-1)::int into k from jsonb_array_elements(doc->'hidden') with ordinality
              where value=to_jsonb(idx);
            if k is null then raise exception 'kitchen_invalid'; end if;
            doc := jsonb_set(doc,'{hidden}',(doc->'hidden') - k);
          else
            if doc->'hidden' @> to_jsonb(idx) then raise exception 'kitchen_invalid'; end if;
            if p_action='archive' then
              doc := jsonb_set(doc,'{hidden}',(doc->'hidden') || to_jsonb(idx));
            end if;
            for k in 0..decor_slots-1 loop
              if doc->'table'->k=to_jsonb(idx) then
                doc:=jsonb_set(doc,array['table',k::text],'null'::jsonb);
              end if;
            end loop;
          end if;
        end if;
      when v3 and p_action = 'expand' then
        if idx <> -1 or p_slot not between 2 and 3 or p_slot <> slots then
          raise exception 'kitchen_invalid';
        end if;
        cost := expansion_cost[p_slot-1];
        doc := jsonb_set(doc,'{pots}',(doc->'pots') || '[null]'::jsonb);
      when p_action = 'swap' then
        if not v3 then idx := 0; p_slot := 1; end if;
        if idx < 0 or idx >= slots or p_slot < 0 or p_slot >= slots or idx = p_slot then
          raise exception 'kitchen_invalid';
        end if;
        pot := doc->'pots'->idx;
        doc := jsonb_set(doc,array['pots',idx::text],doc->'pots'->p_slot);
        doc := jsonb_set(doc,array['pots',p_slot::text],pot);
      when p_action = 'shift' then
        if not v4 then
          idx := 0;
          p_slot := 1;
        elsif idx not between 0 and 3 or p_slot not between 0 and 3 or idx = p_slot
            or doc->'table'->idx = 'null'::jsonb then
          raise exception 'kitchen_invalid';
        end if;
        doc := jsonb_set(jsonb_set(doc,array['table',idx::text],doc->'table'->p_slot),
                         array['table',p_slot::text],doc->'table'->idx);
      when p_action in ('buy','minus','plant','return') then
        if idx not between 0 and 7 then raise exception 'kitchen_invalid'; end if;
        n := (doc->'seeds'->>idx)::int;
        if p_action='buy' then
          if idx=4 or n>=999 then raise exception 'kitchen_invalid'; end if;
          cost := seed_cost[idx+1];
          n := n+1;
        elsif p_action='minus' then
          if n<=0 then raise exception 'kitchen_invalid'; end if;
          n := n-1;
        else
          if p_slot < 0 or p_slot >= slots or doc->'pots'->p_slot <> 'null'::jsonb then
            raise exception 'kitchen_invalid';
          end if;
          pot:=jsonb_build_object('id',idx,'start',t);
          if p_action='return' then
            k:=(doc->'owned'->>idx)::int;
            if k<1 then raise exception 'kitchen_invalid'; end if;
            doc:=jsonb_set(doc,array['owned',idx::text],to_jsonb(k-1));
            pot:=pot || '{"kept":true}'::jsonb;
          else
            if n=0 then raise exception 'kitchen_invalid'; end if;
            if idx<>4 then n:=n-1; end if;
          end if;
          doc:=jsonb_set(doc,array['pots',p_slot::text],pot);
        end if;
        doc := jsonb_set(doc,array['seeds',idx::text],to_jsonb(n));
      when p_action in ('water','pick','stow','keep','clear') then
        if idx < 0 or idx >= slots then raise exception 'kitchen_invalid'; end if;
        pot := doc->'pots'->idx;
        if pot='null'::jsonb or (coalesce((pot->>'kept')::boolean,false) <> (p_action='stow'))
          then raise exception 'kitchen_invalid'; end if;
        k := (pot->>'id')::int;
        age := ((t-(pot->>'start')::bigint)/86400)::int + coalesce((pot->>'bonus')::int,0);
        if p_action='water' then
          if age>=duration[k+1] or pot ? 'bonus' then raise exception 'kitchen_invalid'; end if;
          pot:=pot || '{"bonus":1}'::jsonb;
        elsif p_action='stow' then
          doc:=jsonb_set(doc,array['owned',k::text],to_jsonb((doc->'owned'->>k)::int+1));
          pot:='null'::jsonb;
        elsif p_action='clear' then
          pot:='null'::jsonb;
        else
          if age<duration[k+1] then raise exception 'kitchen_early'; end if;
          if p_action='pick' then
            award:=sale[k+1];
            pot:='null'::jsonb;
          else
            pot:=pot || '{"kept":true}'::jsonb;
          end if;
        end if;
        doc:=jsonb_set(doc,array['pots',idx::text],pot);
      else raise exception 'kitchen_invalid';
    end case;
  end if;
  if touching then
    if cash<cost then raise exception 'kitchen_funds'; end if;
    if cost>0 then doc:=jsonb_set(doc,'{purchased}','true'::jsonb); end if;
    doc:=jsonb_set(doc,'{coins}',to_jsonb(cash+award-cost));
    rev:=rev+1;
    update tb_kitchen.profiles set room=doc,revision=rev,updated_at=now() where owner=uid;
  end if;
  -- Project only the response after persisting the full, shared inventory.
  if not v3 then
    doc := jsonb_set(doc,'{pots}',jsonb_build_array(doc->'pots'->0,doc->'pots'->1));
  end if;
  if not v2 then
    doc := doc - 'furnishing' - 'finishes';
  end if;
  if not v4 then
    if (doc->>'style')::int > 2 then doc := jsonb_set(doc,'{style}','0'); end if;
    doc := jsonb_set(doc,'{styles}',jsonb_path_query_array(doc,'$.styles[*] ? (@ <= 2)'));
    doc := jsonb_set(doc,'{decor}',jsonb_path_query_array(doc,'$.decor[*] ? (@ >= 3 && @ <= $max)',
      jsonb_build_object('max',decor_limit)));
    doc := jsonb_set(doc,'{hidden}',jsonb_path_query_array(doc,'$.hidden[*] ? (@ >= 3 && @ <= $max)',
      jsonb_build_object('max',decor_limit)));
    doc := jsonb_set(doc,'{table}',jsonb_build_array(doc->'table'->0,doc->'table'->1));
    for k in 0..1 loop
      if (doc->'table'->>k)::int not between 3 and decor_limit then
        doc := jsonb_set(doc,array['table',k::text],'null'::jsonb);
      end if;
    end loop;
  end if;
  return jsonb_build_object('state',doc,'revision',rev,'status',result,'now',t,'delta',award-cost)
    || case when v3 then jsonb_build_object('expansionCosts', expansion_cost) else '{}'::jsonb end
    || case when v4 then jsonb_build_object('decorSlots', decor_slots) else '{}'::jsonb end;
end
$body$;
revoke all on function tb_kitchen.act(text,integer,integer,bigint,uuid) from public, anon, authenticated;
grant execute on function tb_kitchen.act(text,integer,integer,bigint,uuid) to authenticated;

create or replace function public.kitchen_action(p_action text,p_item integer,p_slot integer,p_revision bigint,p_account uuid)
returns jsonb language sql security invoker set search_path = ''
as $call$ select tb_kitchen.act(p_action,p_item,p_slot,p_revision,p_account); $call$;
revoke all on function public.kitchen_action(text,integer,integer,bigint,uuid) from public, anon, authenticated;
grant execute on function public.kitchen_action(text,integer,integer,bigint,uuid) to authenticated;
commit;
