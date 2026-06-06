-- ==========================================
-- TechNest Database Schema
-- ==========================================

-- 1. PRODUCTS TABLE
create table if not exists public.products (
    id uuid default gen_random_uuid() primary key,
    created_at timestamptz default now() not null,
    name text not null,
    description text,
    price numeric not null check (price >= 0),
    category text not null,
    image_url text,
    stock_quantity integer not null default 0 check (stock_quantity >= 0)
);

-- Enable Row Level Security (RLS)
alter table public.products enable row level security;

-- Policies for products
create policy "Allow public read access to products" 
on public.products for select 
using (true);

create policy "Allow admins to insert products" 
on public.products for insert 
to authenticated 
with check (auth.jwt() ->> 'email' = 'admin@technest.com');

create policy "Allow admins to update products" 
on public.products for update 
to authenticated 
using (auth.jwt() ->> 'email' = 'admin@technest.com')
with check (auth.jwt() ->> 'email' = 'admin@technest.com');

create policy "Allow admins to delete products" 
on public.products for delete 
to authenticated 
using (auth.jwt() ->> 'email' = 'admin@technest.com');


-- 2. CARTS TABLE
create table if not exists public.carts (
    id uuid default gen_random_uuid() primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    product_id uuid not null references public.products(id) on delete cascade,
    quantity integer not null default 1 check (quantity > 0),
    created_at timestamptz default now() not null,
    constraint unique_user_product unique (user_id, product_id)
);

-- Enable RLS
alter table public.carts enable row level security;

-- Policies for carts
create policy "Allow users to view their own cart" 
on public.carts for select 
to authenticated 
using (auth.uid() = user_id);

create policy "Allow users to insert into their own cart" 
on public.carts for insert 
to authenticated 
with check (auth.uid() = user_id);

create policy "Allow users to update their own cart" 
on public.carts for update 
to authenticated 
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Allow users to delete from their own cart" 
on public.carts for delete 
to authenticated 
using (auth.uid() = user_id);


-- 3. ORDERS TABLE
create table if not exists public.orders (
    id uuid default gen_random_uuid() primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    created_at timestamptz default now() not null,
    total_price numeric not null check (total_price >= 0),
    status text not null default 'pending' check (status in ('pending', 'processing', 'shipped', 'delivered', 'cancelled')),
    shipping_address text not null,
    contact_phone text,
    payment_method text not null default 'credit_card'
);

-- Enable RLS
alter table public.orders enable row level security;

-- Policies for orders
create policy "Allow users and admins to view orders" 
on public.orders for select 
to authenticated 
using (auth.uid() = user_id or auth.jwt() ->> 'email' = 'admin@technest.com');

create policy "Allow users to create their own orders" 
on public.orders for insert 
to authenticated 
with check (auth.uid() = user_id);

create policy "Allow admins to update orders" 
on public.orders for update 
to authenticated 
using (auth.jwt() ->> 'email' = 'admin@technest.com')
with check (auth.jwt() ->> 'email' = 'admin@technest.com');


-- 4. ORDER ITEMS TABLE
create table if not exists public.order_items (
    id uuid default gen_random_uuid() primary key,
    order_id uuid not null references public.orders(id) on delete cascade,
    product_id uuid references public.products(id) on delete set null,
    product_name text not null,
    price numeric not null check (price >= 0),
    quantity integer not null check (quantity > 0)
);

-- Enable RLS
alter table public.order_items enable row level security;

-- Policies for order items
create policy "Allow users and admins to view order items" 
on public.order_items for select 
to authenticated 
using (
    exists (
        select 1 from public.orders
        where orders.id = order_items.order_id
        and (orders.user_id = auth.uid() or auth.jwt() ->> 'email' = 'admin@technest.com')
    )
);

create policy "Allow users to insert order items" 
on public.order_items for insert 
to authenticated 
with check (
    exists (
        select 1 from public.orders
        where orders.id = order_items.order_id
        and orders.user_id = auth.uid()
    )
);
-- Performance Indexes
create index idx_products_category
on public.products(category);

create index idx_carts_user_id
on public.carts(user_id);

create index idx_orders_user_id
on public.orders(user_id);
