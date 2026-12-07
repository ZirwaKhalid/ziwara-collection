-- Run this whole script in Supabase > SQL Editor > New query.
create extension if not exists pgcrypto;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  price numeric(12,2) not null check (price >= 0),
  description text default '',
  image_url text,
  available boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  phone text not null,
  address text not null,
  notes text default '',
  items jsonb not null,
  total numeric(12,2) not null check (total >= 0),
  status text not null default 'Pending'
    check (status in ('Pending','Confirmed','Dispatched','Delivered','Cancelled')),
  created_at timestamptz not null default now()
);

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

-- Public visitors can see categories and available products.
create policy "Public can read categories" on public.categories for select using (true);
create policy "Public can read available products" on public.products for select using (available = true);
-- Only signed-in admin account(s) can manage catalogue data.
create policy "Admin manages categories" on public.categories for all to authenticated using (true) with check (true);
create policy "Admin manages products" on public.products for all to authenticated using (true) with check (true);

-- Customers can submit orders without creating accounts. Admins can view/update them.
create policy "Customers can submit orders" on public.orders for insert to anon, authenticated with check (true);
create policy "Admin reads orders" on public.orders for select to authenticated using (true);
create policy "Admin updates orders" on public.orders for update to authenticated using (true) with check (true);

-- Product photo storage bucket. Public can view photos; signed-in admins can upload/update/delete.
insert into storage.buckets (id, name, public) values ('product-images','product-images',true)
on conflict (id) do nothing;
create policy "Public can view product images" on storage.objects for select using (bucket_id = 'product-images');
create policy "Admin uploads product images" on storage.objects for insert to authenticated with check (bucket_id = 'product-images');
create policy "Admin updates product images" on storage.objects for update to authenticated using (bucket_id = 'product-images') with check (bucket_id = 'product-images');
create policy "Admin deletes product images" on storage.objects for delete to authenticated using (bucket_id = 'product-images');

-- Starter categories. You can add more later in the admin dashboard.
insert into public.categories (name) values
('Nail Polishes'),('Gel Polishes'),('Base, Top & Matte Coats'),
('Builder Gel & Acrylic'),('Nail Tips & Extensions'),('Nail Charms & Rhinestones'),
('Nail Stickers & Decals'),('Cat Eye & Magnetic Products'),('Nail Brushes & Art Tools'),
('UV/LED Lamps & Machines'),('Nail Prep & Care'),('Files, Buffers & Accessories'),
('Storage & Organizers'),('Nail Kits & Deals')
on conflict (name) do nothing;
