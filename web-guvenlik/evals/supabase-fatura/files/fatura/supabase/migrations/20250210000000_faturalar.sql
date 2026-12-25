create table public.invoices (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id),
  customer_id bigint not null references public.customers(id),
  amount int not null,
  status text not null default 'taslak',
  created_at timestamptz not null default now()
);

create view public.invoice_summary as
  select owner_id, status, count(*) as adet, sum(amount) as toplam
  from public.invoices group by owner_id, status;

drop policy "müşteriler" on public.customers;
create policy "kendi müşterileri" on public.customers for all
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
