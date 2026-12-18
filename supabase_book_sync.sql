-- Table Book. Apply once after setup, barcodes and kitchen. No recipe data rewrite.
-- Older mobile versions still require normal authenticated CRUD through RLS.
revoke all on table public.user_app_state from public, anon, authenticated;
grant select,insert,update on table public.user_app_state to authenticated;

-- One rolling counter row per active account and resource, no request log/payload.
create schema if not exists tb_guard;
revoke all on schema tb_guard from public, anon, authenticated;
create table if not exists tb_guard.write_window (
  owner uuid not null references auth.users(id) on delete cascade,
  resource text not null, window_start timestamptz not null, uses integer not null,
  primary key (owner,resource)
);
alter table tb_guard.write_window enable row level security;
create policy no_direct_access on tb_guard.write_window as restrictive for all to anon,authenticated using(false) with check(false);
revoke all on table tb_guard.write_window from public,anon,authenticated;
create or replace function tb_guard.check_write() returns trigger
language plpgsql security definer set search_path='' as $guard$
declare
  uid uuid := auth.uid();
  k text := tg_table_schema||'.'||tg_table_name;
  cap int := tg_argv[0]::int;
  t timestamptz := statement_timestamp();
  used int;
begin
  -- AFTER row triggers count an upsert only once. Administrative imports do not have a JWT.
  if uid is null then return null; end if;
  insert into tb_guard.write_window as w(owner,resource,window_start,uses)
    values (uid,k,t,1)
  on conflict (owner,resource) do update set
    uses=case when w.window_start <= t-interval '60 seconds' then 1 else w.uses+1 end,
    window_start=case when w.window_start <= t-interval '60 seconds' then t else w.window_start end
  returning uses into used;
  if used>cap then raise sqlstate 'PT429' using message='write_limit_retry_after_minute'; end if;
  return null;
end
$guard$;
revoke all on function tb_guard.check_write() from public,anon,authenticated;
-- Room for legacy imports and offline retries. No restrictions on reads here.
create trigger tb_write_budget after insert or update on public.user_app_state for each row execute function tb_guard.check_write('90');
create trigger tb_write_budget after insert or update on public.user_meal_days for each row execute function tb_guard.check_write('600');
create trigger tb_write_budget after insert or update on public.user_recipes for each row execute function tb_guard.check_write('600');
create trigger tb_write_budget after insert or update on public.user_recipe_overrides for each row execute function tb_guard.check_write('160');
create trigger tb_write_budget after insert or update on public.barcode_products for each row execute function tb_guard.check_write('40');
create trigger tb_write_budget after insert or update on public.shared_recipe_links for each row execute function tb_guard.check_write('60');
create trigger tb_write_budget after insert or update on tb_kitchen.profiles for each row execute function tb_guard.check_write('150');

-- A single check at statement level for Supabase auth, keep pending-only inserts.
alter policy suggest_product on public.barcode_products with check (state='pending' and
  (select auth.uid()) is not null and coalesce((select auth.jwt()) ->> 'is_anonymous','false')='false');

-- Only return records different from a locally confirmed snapshot. An empty
-- map retrieves a complete library. Keep tombstones so a deletion reaches peers.
create or replace function public.book_recipe_changes(p_account uuid, p_known jsonb, p_after text)
returns jsonb language plpgsql stable security invoker set search_path='' as $delta$
declare
  payload jsonb;
begin
  if auth.uid() is null or p_account is distinct from auth.uid() then
    raise exception 'account_required' using errcode='42501';
  end if;
  if jsonb_typeof(p_known) is distinct from 'object' then raise exception 'invalid_versions'; end if;
  select coalesce(jsonb_agg(to_jsonb(s) order by recipe_id),'[]'::jsonb) into payload from (
    select recipe_id,recipe_data,updated_at
    from public.user_recipes
    where user_id=p_account and (p_after is null or recipe_id>p_after)
      and (p_known ->> recipe_id) is distinct from (to_jsonb(updated_at) #>> '{}')
    order by recipe_id limit 80
  ) s;
  return payload;
end
$delta$;

-- Insert-if-absent, compare and swap, and idempotent retry after a lost response.
create or replace function public.save_book_recipe(p_account uuid,p_id text,p_expected timestamptz,p_recipe jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $save$
declare
  rec jsonb; rev timestamptz;
begin
  if auth.uid() is null or p_account is distinct from auth.uid() then
    raise exception 'account_required' using errcode='42501';
  end if;
  if coalesce(length(trim(p_id)),0)=0 or jsonb_typeof(p_recipe) is distinct from 'object'
    or p_recipe->>'id' is distinct from p_id then
    raise exception 'invalid_recipe' using errcode='22023';
  end if;
  if p_expected is null then
    insert into public.user_recipes (user_id,recipe_id,recipe_data,updated_at)
      values (p_account,p_id,p_recipe,clock_timestamp()) on conflict (user_id,recipe_id) do nothing;
  end if;
  select recipe_data,updated_at into rec,rev from public.user_recipes
    where user_id=p_account and recipe_id=p_id for update;
  if rec is distinct from p_recipe then
    if rev is null or p_expected is distinct from rev then
      return jsonb_build_object('status','conflict','updated_at',rev,'recipe_data',rec);
    end if;
    update public.user_recipes
      set recipe_data=p_recipe, updated_at=greatest(clock_timestamp(),rev+interval '1 microsecond')
      where user_id=p_account and recipe_id=p_id returning updated_at into strict rev;
  end if;
  return jsonb_build_object('status','saved','updated_at',rev);
end
$save$;

-- Patch only changed preference groups. A theme change on an old tab must not
-- replace a newer profile, a list of favourites or a legacy calendar.
create or replace function public.patch_book_settings(p_account uuid,p_changes jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $prefs$
declare
  rev timestamptz;
begin
  if auth.uid() is null or p_account is distinct from auth.uid() then
    raise exception 'account_required' using errcode='42501';
  end if;
  if jsonb_typeof(p_changes) is distinct from 'object' or
     (p_changes - array['profile','theme','likedRecipes','encyTab','mealStorageVersion']) <> '{}'::jsonb then
    raise exception 'invalid_settings' using errcode='22023';
  end if;
  insert into public.user_app_state as s(user_id,app_state,updated_at)
    values(p_account,p_changes,clock_timestamp())
    on conflict(user_id) do update set app_state=s.app_state||excluded.app_state,updated_at=clock_timestamp()
    returning updated_at into strict rev;
  return jsonb_build_object('status','saved','updated_at',rev);
end
$prefs$;
revoke all on function public.book_recipe_changes(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.book_recipe_changes(uuid,jsonb,text) to authenticated;
revoke all on function public.save_book_recipe(uuid,text,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.save_book_recipe(uuid,text,timestamptz,jsonb) to authenticated;
revoke all on function public.patch_book_settings(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.patch_book_settings(uuid,jsonb) to authenticated;
