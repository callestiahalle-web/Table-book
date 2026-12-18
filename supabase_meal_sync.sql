-- Apply after supabase_setup.sql, before serving clients that use save_meal_day.
-- The invoker still needs normal table privileges and passes through its RLS.
-- A null version means the client saw an empty date. A null day clears it.
create or replace function public.save_meal_day(
  p_account uuid, p_date date, p_expected_updated_at timestamptz, p_day jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $meal$
declare
  owner_id uuid := auth.uid();
  current_day jsonb;
  version_at timestamptz;
  outcome text := 'saved';
begin
  if owner_id is null or p_account is distinct from owner_id then
    raise exception 'meal_owner_required' using errcode = '42501';
  end if;
  if p_date is null or not isfinite(p_date) or
     (p_day is not null and jsonb_typeof(p_day) <> 'object') then
    raise exception 'meal_invalid_day' using errcode = '22023';
  end if;

  -- The primary key also serializes two first inserts into an empty date.
  -- No unconditional upsert. If another client won, read its version below.
  if p_expected_updated_at is null and p_day is not null then
    insert into public.user_meal_days(user_id, meal_date, meal_day, updated_at)
    values(owner_id, p_date, p_day, clock_timestamp())
    on conflict (user_id, meal_date) do nothing;
  end if;
  select meal_day, updated_at into current_day, version_at
    from public.user_meal_days
    where user_id = owner_id and meal_date = p_date
    for update;

  -- Repeating a write after losing the response should be a no-op.
  if current_day is distinct from p_day then
    if version_at is null or version_at is distinct from p_expected_updated_at then
      outcome := 'conflict';
    elsif p_day is null then
      delete from public.user_meal_days
        where user_id = owner_id and meal_date = p_date;
      if not found then raise exception 'meal_not_saved' using errcode = '42501'; end if;
      current_day := null;
      version_at := null;
    else
      update public.user_meal_days
        set meal_day = p_day, updated_at = greatest(clock_timestamp(), version_at + interval '1 microsecond')
        where user_id = owner_id and meal_date = p_date
        returning meal_day, updated_at into strict current_day, version_at;
    end if;
  end if;
  return jsonb_build_object('status', outcome, 'meal_day', current_day, 'updated_at', version_at);
end;
$meal$;

revoke all on function public.save_meal_day(uuid,date,timestamptz,jsonb) from public, anon, authenticated;
grant execute on function public.save_meal_day(uuid,date,timestamptz,jsonb) to authenticated;
