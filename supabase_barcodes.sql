-- Run once on a new installation. Assign reviewers separately by verified auth user ID.
create table public.barcode_reviewers (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.barcode_reviewers enable row level security;
revoke all on public.barcode_reviewers from public, anon, authenticated;
grant select on public.barcode_reviewers to authenticated;
create policy reviewer_self on public.barcode_reviewers for select to authenticated
  using (user_id = (select auth.uid()));

create function public.valid_product_code(code text) returns boolean
language sql immutable strict security invoker set search_path = '' as $$
  select case when code ~ '^([0-9]{8}|[0-9]{12,14})$' and code !~ '^0+$' then
    (select sum(substr(code,i,1)::int * (1+2*((length(code)-i)%2))) % 10 = 0
     from generate_series(1,length(code)) i)
  else false end
$$;
revoke all on function public.valid_product_code(text) from public, anon;
grant execute on function public.valid_product_code(text) to authenticated;

-- No personal identifiers, portions, free-form notes or photos are collected.
create table public.barcode_products (
  id uuid primary key default gen_random_uuid(),
  barcode text not null check (public.valid_product_code(barcode)),
  title text not null check (length(btrim(title)) between 1 and 160 and title !~ '[[:cntrl:]]'),
  unit text not null check (unit in ('g','ml')),
  pack numeric not null check (pack > 0 and pack <= 1000000),
  kcal numeric not null check (kcal between 0 and 1000),
  protein numeric not null check (protein between 0 and 100),
  fat numeric not null check (fat between 0 and 100),
  carbs numeric not null check (carbs between 0 and 100),
  state text not null default 'pending' check (state in ('pending','approved','archived','rejected')),
  created_at timestamptz not null default now()
);
create unique index barcode_one_current on public.barcode_products (barcode) where state='approved';
create unique index barcode_no_duplicates on public.barcode_products
  (barcode,unit,pack,kcal,protein,fat,carbs,lower(btrim(title))) where state in ('pending','approved');
create index barcode_inbox on public.barcode_products (created_at) where state='pending';
alter table public.barcode_products enable row level security;
revoke all on public.barcode_products from public, anon, authenticated;
grant select on public.barcode_products to anon, authenticated;
grant insert(barcode,title,unit,pack,kcal,protein,fat,carbs), update(state) on public.barcode_products to authenticated;
create policy read_published on public.barcode_products for select to anon using (state='approved');
create policy read_catalog on public.barcode_products for select to authenticated
  using (state='approved' or (select exists(select 1 from public.barcode_reviewers)));
create policy suggest_product on public.barcode_products for insert to authenticated
  with check (state='pending' and (select auth.uid()) is not null and
              coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy moderate_product on public.barcode_products for update to authenticated
  using ((select exists(select 1 from public.barcode_reviewers)))
  with check ((select exists(select 1 from public.barcode_reviewers)));

-- Compare against the version shown to the reviewer before atomically replacing it.
create function public.review_barcode(proposal uuid, current_version uuid, accept_product boolean)
returns void language plpgsql security invoker set search_path = '' as $$
declare code text; previous uuid;
begin
  if not exists(select 1 from public.barcode_reviewers) then
    raise exception 'Reviewer required' using errcode='42501';
  end if;
  select barcode into strict code from public.barcode_products where id=proposal and state='pending' for update;
  if accept_product then
    perform pg_advisory_xact_lock(hashtextextended(code, 1));
    select id into previous from public.barcode_products where barcode=code and state='approved';
    if previous is distinct from current_version then raise exception 'Catalog changed'; end if;
    update public.barcode_products set state='archived' where id=previous;
  end if;
  update public.barcode_products set state=case when accept_product then 'approved' else 'rejected' end where id=proposal;
end $$;
revoke all on function public.review_barcode(uuid,uuid,boolean) from public, anon;
grant execute on function public.review_barcode(uuid,uuid,boolean) to authenticated;
