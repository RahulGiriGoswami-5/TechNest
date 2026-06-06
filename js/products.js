// ==========================================
// TechNest Products Module
// ==========================================

import { supabaseClient } from './supabase.js';

/**
 * Fetch products from Supabase with dynamic filtering, searching, and sorting
 */
export async function getProducts({ category, search, minPrice, maxPrice, sortBy } = {}) {
    if (!supabaseClient) return [];

    try {
        let query = supabaseClient.from('products').select('*');

        // Search Filter
        if (search) {
            query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
        }

        // Category Filter
        if (category && category !== 'All') {
            query = query.eq('category', category);
        }

        // Price Filter
        if (minPrice !== undefined && minPrice !== '') {
            query = query.gte('price', parseFloat(minPrice));
        }
        if (maxPrice !== undefined && maxPrice !== '') {
            query = query.lte('price', parseFloat(maxPrice));
        }

        // Sorting
        if (sortBy) {
            switch (sortBy) {
                case 'price-asc':
                    query = query.order('price', { ascending: true });
                    break;
                case 'price-desc':
                    query = query.order('price', { ascending: false });
                    break;
                case 'name-asc':
                    query = query.order('name', { ascending: true });
                    break;
                case 'newest':
                default:
                    query = query.order('created_at', { ascending: false });
                    break;
            }
        } else {
            query = query.order('created_at', { ascending: false });
        }

        const { data, error } = await query;
        if (error) throw error;
        return data || [];
    } catch (e) {
        console.error("Error fetching products:", e);
        return [];
    }
}

/**
 * Fetch a single product by its UUID
 */
export async function getProductById(id) {
    if (!supabaseClient) return null;

    try {
        const { data, error } = await supabaseClient
            .from('products')
            .select('*')
            .eq('id', id)
            .single();

        if (error) throw error;
        return data;
    } catch (e) {
        console.error(`Error fetching product ID ${id}:`, e);
        return null;
    }
}

/**
 * Fetch list of unique categories in the database
 */
export async function getCategories() {
    if (!supabaseClient) return [];

    try {
        const { data, error } = await supabaseClient
            .from('products')
            .select('category');
            
        if (error) throw error;
        
        // Extract unique strings
        const categories = data.map(item => item.category);
        return ['All', ...new Set(categories)];
    } catch (e) {
        console.error("Error fetching product categories:", e);
        return ['All'];
    }
}

/**
 * Demo Seeder: Populates the product table with 6 premium gadgets
 */
export async function seedDatabaseProducts() {
    if (!supabaseClient) throw new Error("Supabase is not configured.");

    const demoProducts = [
        {
            name: "Aura Sound Max",
            description: "High-fidelity active noise-cancelling over-ear headphones with custom spatial audio. Built with premium memory foam and breathable mesh for maximum comfort during long listening sessions.",
            price: 349.99,
            category: "Audio",
            image_url: "assets/products/headphones.png",
            stock_quantity: 15
        },
        {
            name: "Nova Chrono Pro",
            description: "Titanium smartwatch with custom biometric sensors, precision GPS tracking, and a vibrant dual-layer AMOLED face. Up to 14 days of battery life on a single charge.",
            price: 299.99,
            category: "Smartwatches",
            image_url: "https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=600&auto=format&fit=crop&q=80",
            stock_quantity: 24
        },
        {
            name: "Echo Pods Active",
            description: "True wireless earbuds featuring advanced ambient awareness, active noise-cancelling, sweat-resistant design, and 30 hours of continuous runtime with the charging case.",
            price: 149.99,
            category: "Audio",
            image_url: "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=600&auto=format&fit=crop&q=80",
            stock_quantity: 50
        },
        {
            name: "QuantumBook Pro 16",
            description: "Premium creator laptop featuring a 16-inch liquid OLED panel, high-performance dedicated graphics card, 32GB high-speed memory, and a 1TB PCIe SSD.",
            price: 1899.99,
            category: "Laptops",
            image_url: "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=600&auto=format&fit=crop&q=80",
            stock_quantity: 8
        },
        {
            name: "Nebula Phone Ultra",
            description: "Bezel-less flagship smartphone featuring a quad-lens optical zoom camera array, 120Hz smooth refresh rate screen, and cinematic low-light image processing.",
            price: 999.99,
            category: "Smartphones",
            image_url: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=600&auto=format&fit=crop&q=80",
            stock_quantity: 12
        },
        {
            name: "Matrix Mechanical Keyboard",
            description: "Hot-swappable custom mechanical keyboard with vibrant RGB backlit keys, tactile switches, double-shot PBT keycaps, and a heavy solid aluminum housing.",
            price: 179.99,
            category: "Keyboards",
            image_url: "https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?w=600&auto=format&fit=crop&q=80",
            stock_quantity: 30
        }
    ];

    // Delete existing products if any (optional, but let's check first to prevent duplicate seeds on multiple clicks)
    const { data: existing } = await supabaseClient.from('products').select('id').limit(1);
    if (existing && existing.length > 0) {
        console.log("Database already seeded with products.");
        return true;
    }

    const { data, error } = await supabaseClient.from('products').insert(demoProducts).select();
    if (error) throw error;
    console.log("Seeded products count:", data.length);
    return true;
}
