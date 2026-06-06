// ==========================================
// TechNest Global UI Coordinator Module
// ==========================================

import { isConfigured, saveConfig, supabaseClient } from './supabase.js';
import { getCurrentUser, checkIsAdmin, logoutUser } from './auth.js';
import { getCartItems } from './cart.js';
import { seedDatabaseProducts } from './products.js';

// Global variables
let activeUser = null;
let isAdminUser = false;

// DOMContentLoaded lifecycle
document.addEventListener('DOMContentLoaded', async () => {
    // 1. Initialize Supabase Setup Wizard if not configured
    if (!isConfigured) {
        injectSetupWizard();
        return; // Stop execution if connection parameters are not set
    }

    // 2. Initialize sticky/scrolled navbar triggers
    initNavbarScroll();

    // 3. Perform auth checks and sync navbar header
    await syncAuthSession();

    // 4. Update the cart count badge
    await updateCartBadge();

    // 5. Run empty database product seeding check
    await checkEmptyDatabase();

    // 6. Bind logout trigger if profile controls exist
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            try {
                showToast("Logging out...");
                await logoutUser();
            } catch (err) {
                showToast(err.message, true);
            }
        });
    }
});

/**
 * Attaches scroll listener to navbar for premium sticky transitions
 */
function initNavbarScroll() {
    const navbar = document.querySelector('.navbar');
    if (!navbar) return;

    window.addEventListener('scroll', () => {
        if (window.scrollY > 40) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });
}

/**
 * Inspects active session, updates navigation links & auth pills
 */
async function syncAuthSession() {
    activeUser = await getCurrentUser();
    isAdminUser = checkIsAdmin(activeUser);

    const authPillContainer = document.getElementById('auth-pill-container');
    const navLinksList = document.querySelector('.nav-links');

    if (!authPillContainer) return;

    if (activeUser) {
        const fullName = activeUser.user_metadata?.full_name || 'User';
        const initial = fullName.charAt(0).toUpperCase();

        authPillContainer.innerHTML = `
            <a href="profile.html" class="user-profile-btn">
                <div class="user-avatar">${initial}</div>
                <span>${fullName.split(' ')[0]}</span>
            </a>
        `;

        // If user is admin, append Admin Dashboard link if not already present
        if (isAdminUser && navLinksList) {
            const hasAdminLink = Array.from(navLinksList.querySelectorAll('.nav-link'))
                .some(link => link.getAttribute('href') === 'admin.html');
                
            if (!hasAdminLink) {
                const adminLi = document.createElement('li');
                adminLi.innerHTML = `<a href="admin.html" class="nav-link">Admin</a>`;
                navLinksList.appendChild(adminLi);
            }
        }
    } else {
        authPillContainer.innerHTML = `
            <a href="login.html" class="auth-pill">
                <i class="fas fa-sign-in-alt"></i> Sign In
            </a>
        `;
    }
}

/**
 * Queries cart database for quantities and updates navbar badge
 */
export async function updateCartBadge() {
    const badge = document.getElementById('cart-badge');
    if (!badge) return;

    if (!isConfigured || !activeUser) {
        badge.style.display = 'none';
        return;
    }

    try {
        const items = await getCartItems();
        const totalQty = items.reduce((acc, item) => acc + item.quantity, 0);
        
        if (totalQty > 0) {
            badge.textContent = totalQty;
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }
    } catch (e) {
        console.error("Failed to update cart badge:", e);
        badge.style.display = 'none';
    }
}

/**
 * Checks if the connected database has no products and renders a seeder banner
 */
async function checkEmptyDatabase() {
    if (!supabaseClient) return;

    try {
        const { data, error } = await supabaseClient.from('products').select('id').limit(1);
        if (error) return; // Silent catch if schema isn't set up yet

        if (data && data.length === 0) {
            // Database is empty, show seeder banner
            const banner = document.createElement('div');
            banner.style.cssText = `
                position: fixed;
                bottom: 24px;
                left: 24px;
                background: rgba(139, 92, 246, 0.9);
                backdrop-filter: blur(12px);
                border: 1px solid rgba(255, 255, 255, 0.3);
                border-radius: 16px;
                padding: 16px 24px;
                color: white;
                box-shadow: 0 10px 25px rgba(139, 92, 246, 0.4);
                z-index: 9999;
                display: flex;
                flex-direction: column;
                gap: 12px;
                max-width: 320px;
            `;
            banner.innerHTML = `
                <div style="font-weight: 700; font-size: 14px; font-family: 'Outfit';">🚀 Database is connected!</div>
                <div style="font-size: 12px; opacity: 0.9; line-height: 1.4;">Your product tables are empty. Seed the database with 6 premium demo gadgets now.</div>
                <button id="btn-seed-banner" style="background: white; color: #8B5CF6; padding: 8px 16px; border-radius: 8px; font-weight: 700; font-size: 12px; transition: transform 0.2s;">Seed Products</button>
            `;
            document.body.appendChild(banner);

            const seedBtn = document.getElementById('btn-seed-banner');
            seedBtn.addEventListener('click', async () => {
                seedBtn.textContent = 'Seeding...';
                seedBtn.disabled = true;
                try {
                    await seedDatabaseProducts();
                    showToast("Database seeded successfully!");
                    banner.remove();
                    // Delay reload slightly to let toast be seen
                    setTimeout(() => window.location.reload(), 1500);
                } catch (err) {
                    showToast(err.message, true);
                    seedBtn.textContent = 'Seed Products';
                    seedBtn.disabled = false;
                }
            });
        }
    } catch (e) {
        console.warn("Product check failed:", e);
    }
}

/**
 * Injects the Setup Wizard overlay structure when credentials are empty
 */
function injectSetupWizard() {
    // 1. Create overlay backdrop
    const overlay = document.createElement('div');
    overlay.className = 'wizard-overlay show';
    overlay.id = 'supabase-wizard-overlay';
    
    // 2. Setup Wizard content
    overlay.innerHTML = `
        <div class="wizard-modal glass-card">
            <div class="wizard-header">
                <div class="wizard-logo">
                    <div class="logo-icon">TN</div>
                </div>
                <h2 class="wizard-title">Connect Supabase Backend</h2>
                <p class="wizard-desc">TechNest requires a Supabase instance to store premium products, user credentials, and customer shopping carts.</p>
            </div>
            
            <div class="wizard-alert wizard-alert-warning">
                <strong>Step 1: Setup SQL Schema</strong><br/>
                Copy and run the database setup query in the Supabase SQL Editor first.
            </div>
            
            <div class="wizard-sql-block">
                <div class="wizard-sql-title">Table Creation Schema</div>
                <button class="wizard-sql-copy" id="btn-copy-sql"><i class="far fa-copy"></i> Copy</button>
                <div class="wizard-sql-code" id="sql-schema-code">-- 1. PRODUCTS TABLE
create table public.products (
    id uuid default gen_random_uuid() primary key,
    created_at timestamptz default now() not null,
    name text not null,
    description text,
    price numeric not null check (price >= 0),
    category text not null,
    image_url text,
    stock_quantity integer not null default 0 check (stock_quantity >= 0)
);

-- 2. CARTS TABLE
create table public.carts (
    id uuid default gen_random_uuid() primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    product_id uuid not null references public.products(id) on delete cascade,
    quantity integer not null default 1 check (quantity > 0),
    created_at timestamptz default now() not null,
    constraint unique_user_product unique (user_id, product_id)
);

-- 3. ORDERS TABLE
create table public.orders (
    id uuid default gen_random_uuid() primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    created_at timestamptz default now() not null,
    total_price numeric not null check (total_price >= 0),
    status text not null default 'pending' check (status in ('pending', 'processing', 'shipped', 'delivered', 'cancelled')),
    shipping_address text not null,
    contact_phone text,
    payment_method text not null default 'credit_card'
);

-- 4. ORDER ITEMS TABLE
create table public.order_items (
    id uuid default gen_random_uuid() primary key,
    order_id uuid not null references public.orders(id) on delete cascade,
    product_id uuid references public.products(id) on delete set null,
    product_name text not null,
    price numeric not null check (price >= 0),
    quantity integer not null check (quantity > 0)
);

-- Enable RLS policies
alter table public.products enable row level security;
alter table public.carts enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Add RLS policies... (See full schema in database.sql)</div>
            </div>

            <div class="wizard-alert wizard-alert-success">
                <strong>Step 2: Connect Instance</strong><br/>
                Enter your Supabase project URL and Anon key.
            </div>

            <form class="wizard-form" id="wizard-config-form">
                <div>
                    <label class="glass-label" for="wizard-url">Supabase Project URL</label>
                    <input type="url" id="wizard-url" class="glass-input" placeholder="https://xxxx.supabase.co" required>
                </div>
                <div>
                    <label class="glass-label" for="wizard-key">Supabase Anon Key</label>
                    <input type="password" id="wizard-key" class="glass-input" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." required>
                </div>
                <button type="submit" class="btn btn-primary" style="margin-top: 10px; height: 50px;">
                    <i class="fas fa-plug"></i> Save & Connect
                </button>
            </form>
        </div>
    `;

    document.body.appendChild(overlay);

    // 3. Setup event listeners
    const copyBtn = document.getElementById('btn-copy-sql');
    copyBtn.addEventListener('click', () => {
        const sqlCode = `create table if not exists public.products (
    id uuid default gen_random_uuid() primary key,
    created_at timestamptz default now() not null,
    name text not null,
    description text,
    price numeric not null check (price >= 0),
    category text not null,
    image_url text,
    stock_quantity integer not null default 0 check (stock_quantity >= 0)
);

create table if not exists public.carts (
    id uuid default gen_random_uuid() primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    product_id uuid not null references public.products(id) on delete cascade,
    quantity integer not null default 1 check (quantity > 0),
    created_at timestamptz default now() not null,
    constraint unique_user_product unique (user_id, product_id)
);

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

create table if not exists public.order_items (
    id uuid default gen_random_uuid() primary key,
    order_id uuid not null references public.orders(id) on delete cascade,
    product_id uuid references public.products(id) on delete set null,
    product_name text not null,
    price numeric not null check (price >= 0),
    quantity integer not null check (quantity > 0)
);

alter table public.products enable row level security;
alter table public.carts enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "Allow public read access to products" on public.products for select using (true);
create policy "Allow admins to insert products" on public.products for insert to authenticated with check (auth.jwt() ->> 'email' = 'admin@technest.com');
create policy "Allow admins to update products" on public.products for update to authenticated using (auth.jwt() ->> 'email' = 'admin@technest.com') with check (auth.jwt() ->> 'email' = 'admin@technest.com');
create policy "Allow admins to delete products" on public.products for delete to authenticated using (auth.jwt() ->> 'email' = 'admin@technest.com');
create policy "Allow users to view their own cart" on public.carts for select to authenticated using (auth.uid() = user_id);
create policy "Allow users to insert into their own cart" on public.carts for insert to authenticated with check (auth.uid() = user_id);
create policy "Allow users to update their own cart" on public.carts for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Allow users to delete from their own cart" on public.carts for delete to authenticated using (auth.uid() = user_id);
create policy "Allow users and admins to view orders" on public.orders for select to authenticated using (auth.uid() = user_id or auth.jwt() ->> 'email' = 'admin@technest.com');
create policy "Allow users to create their own orders" on public.orders for insert to authenticated with check (auth.uid() = user_id);
create policy "Allow admins to update orders" on public.orders for update to authenticated using (auth.jwt() ->> 'email' = 'admin@technest.com') with check (auth.jwt() ->> 'email' = 'admin@technest.com');
create policy "Allow users and admins to view order items" on public.order_items for select to authenticated using (exists (select 1 from public.orders where orders.id = order_items.order_id and (orders.user_id = auth.uid() or auth.jwt() ->> 'email' = 'admin@technest.com')));
create policy "Allow users to insert order items" on public.order_items for insert to authenticated with check (exists (select 1 from public.orders where orders.id = order_items.order_id and orders.user_id = auth.uid()));`;

        navigator.clipboard.writeText(sqlCode).then(() => {
            copyBtn.innerHTML = '<i class="fas fa-check"></i> Copied!';
            setTimeout(() => {
                copyBtn.innerHTML = '<i class="far fa-copy"></i> Copy';
            }, 2000);
        }).catch(err => {
            console.error('Could not copy text: ', err);
        });
    });

    const form = document.getElementById('wizard-config-form');
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const url = document.getElementById('wizard-url').value;
        const key = document.getElementById('wizard-key').value;
        
        saveConfig(url, key);
    });
}

/**
 * Spawns a floating premium toast notification in bottom right
 */
export function showToast(message, isError = false) {
    // Check if container exists, otherwise create it
    let container = document.getElementById('global-toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container';
        container.id = 'global-toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${isError ? 'error' : ''}`;
    toast.innerHTML = `
        <i class="${isError ? 'fas fa-exclamation-circle' : 'fas fa-check-circle'}" style="color: ${isError ? '#EF4444' : '#8B5CF6'}"></i>
        <div class="toast-message">${message}</div>
    `;

    container.appendChild(toast);
    
    // Trigger transition
    setTimeout(() => toast.classList.add('show'), 50);

    // Remove toast after 3.5s
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 3500);
}
export { activeUser, isAdminUser };
