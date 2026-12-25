create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'member',
  created_at timestamptz not null default now()
);

create table public.customers (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id),
  name text not null,
  email text
);

create table public.plans (
  id int primary key,
  name text not null,
  price int not null
);

alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.plans enable row level security;

create policy "profil oku" on public.profiles for select using (auth.uid() = id);
create policy "profil güncelle" on public.profiles for update using (auth.uid() = id);

create policy "müşteriler" on public.customers for all using (true);

-- fiyat sayfası girişsiz görüntülenir
create policy "planlar herkese açık" on public.plans for select using (true);
