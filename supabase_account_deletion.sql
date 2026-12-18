-- Authenticated requests for manual account removal. This migration never removes
-- a user or their application data. Apply once, as the database administrator.
begin;
create schema tb_account;
revoke all on schema tb_account from public, anon, authenticated;
grant usage on schema tb_account to authenticated;

create table tb_account.deletion_requests (
  owner uuid primary key references auth.users(id) on delete cascade,
  request_id uuid not null unique default gen_random_uuid(),
  requested_at timestamptz not null default now(),
  processing_at timestamptz
);
alter table tb_account.deletion_requests enable row level security;
revoke all on tb_account.deletion_requests from public, anon, authenticated;
create policy no_client_access on tb_account.deletion_requests
  as restrictive for all to anon, authenticated using (false) with check (false);

create function tb_account.deletion(p_action text, p_account uuid, p_request uuid, p_confirm text)
returns jsonb language plpgsql security definer set search_path = ''
as $body$
declare
  uid uuid := auth.uid();
  ticket tb_account.deletion_requests%rowtype;
begin
  -- Bind to the user and a still active session. Do not rely on a caller-supplied
  -- email, client metadata, or a JWT left over from a revoked session.
  if uid is null or uid is distinct from p_account
     or coalesce(auth.jwt()->>'is_anonymous', 'false') <> 'false'
     or not exists (
       select 1 from auth.sessions s
       where s.id = (auth.jwt()->>'session_id')::uuid and s.user_id = uid
         and (s.not_after is null or s.not_after > now())
     ) then
    raise exception 'account_session_required' using errcode = '42501';
  end if;

  case p_action
    when 'request' then
      if p_confirm is distinct from 'УДАЛИТЬ' or p_request is not null then
        raise exception 'account_confirmation_required';
      end if;
      insert into tb_account.deletion_requests(owner) values (uid)
        on conflict (owner) do nothing;
    when 'cancel' then
      if p_request is null then raise exception 'account_request_required'; end if;
      -- A stale confirmation cannot cancel a later request or interrupt review.
      delete from tb_account.deletion_requests
        where owner=uid and request_id=p_request and processing_at is null;
    when 'status' then null;
    else raise exception 'account_action_invalid';
  end case;
  select * into ticket from tb_account.deletion_requests where owner=uid;
  return jsonb_build_object(
    'status', case when not found then 'none'
                   when ticket.processing_at is null then 'pending' else 'processing' end,
    'request_id', ticket.request_id, 'requested_at', ticket.requested_at
  );
end
$body$;
revoke all on function tb_account.deletion(text,uuid,uuid,text) from public, anon, authenticated;
grant execute on function tb_account.deletion(text,uuid,uuid,text) to authenticated;

create function public.account_deletion(p_action text, p_account uuid, p_request uuid, p_confirm text)
returns jsonb language sql security invoker set search_path = ''
as $call$ select tb_account.deletion(p_action,p_account,p_request,p_confirm); $call$;
revoke all on function public.account_deletion(text,uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.account_deletion(text,uuid,uuid,text) to authenticated;
commit;

-- Manual review, only in a trusted admin environment. Monitor this queue:
-- select owner, request_id, requested_at, processing_at
-- from tb_account.deletion_requests order by requested_at;
-- Verify the requester independently using the confirmed contact on the Auth
-- record. Do not proceed without confirmation. Before processing, claim the
-- exact pending row atomically with the reviewed UUIDs as bound parameters:
-- update tb_account.deletion_requests set processing_at=now()
-- where owner=$1 and request_id=$2 and processing_at is null returning owner;
-- No returned row means stop. If processing fails, investigate and return the
-- exact ticket to pending by clearing processing_at before allowing a retry.
-- Confirm the live foreign keys and any Storage objects before removing the
-- verified Auth user through Supabase Auth administration. The project's
-- cascading references are user_app_state, user_recipes, user_meal_days,
-- user_recipe_overrides, shared_recipe_links.owner_id, barcode_reviewers,
-- tb_kitchen.profiles.owner and this request. barcode_products has no owner
-- column. Do not delete shared product entries by barcode or recipe title.
