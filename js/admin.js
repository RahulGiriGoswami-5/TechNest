// ==========================================
// TechNest Admin Dashboard Module
// ==========================================

import { supabaseClient } from './supabase.js';

/**
 * Inserts a new product into the database
 */
export async function createProduct({ name, description, price, category, imageUrl, stockQuantity }) {
    if (!supabaseClient) throw new Error("Supabase is not configured.");

    const { data, error } = await supabaseClient
        .from('products')
        .insert({
            name: name.trim(),
            description: description.trim(),
            price: parseFloat(price),
            category: category.trim(),
            image_url: imageUrl ? imageUrl.trim() : null,
            stock_quantity: parseInt(stockQuantity)
        })
        .select();

    if (error) throw error;
    return data[0];
}

/**
 * Updates an existing product details
 */
export async function updateProduct(productId, { name, description, price, category, imageUrl, stockQuantity }) {
    if (!supabaseClient) throw new Error("Supabase is not configured.");

    const { data, error } = await supabaseClient
        .from('products')
        .update({
            name: name.trim(),
            description: description.trim(),
            price: parseFloat(price),
            category: category.trim(),
            image_url: imageUrl ? imageUrl.trim() : null,
            stock_quantity: parseInt(stockQuantity)
        })
        .eq('id', productId)
        .select();

    if (error) throw error;
    return data[0];
}

/**
 * Deletes a product from the database
 */
export async function deleteProduct(productId) {
    if (!supabaseClient) throw new Error("Supabase is not configured.");

    const { error } = await supabaseClient
        .from('products')
        .delete()
        .eq('id', productId);

    if (error) throw error;
    return true;
}

/**
 * Fetches all orders from the store
 */
export async function getAllOrders() {
    if (!supabaseClient) return [];

    try {
        const { data, error } = await supabaseClient
            .from('orders')
            .select(`
                *,
                order_items (
                    id,
                    product_name,
                    price,
                    quantity
                )
            `)
            .order('created_at', { ascending: false });

        if (error) throw error;
        return data || [];
    } catch (e) {
        console.error("Error fetching all orders for admin:", e);
        return [];
    }
}

/**
 * Updates the delivery status of an order
 */
export async function updateOrderStatus(orderId, status) {
    if (!supabaseClient) throw new Error("Supabase is not configured.");

    const { data, error } = await supabaseClient
        .from('orders')
        .update({ status: status })
        .eq('id', orderId)
        .select();

    if (error) throw error;
    return data[0];
}

/**
 * Computes dashboard statistics: total sales, order volume, product count, and low stock list
 */
export async function getAdminStats() {
    if (!supabaseClient) {
        return { totalRevenue: 0, orderCount: 0, productCount: 0, lowStockCount: 0, lowStockItems: [] };
    }

    try {
        // 1. Fetch all orders to count and sum sales
        const { data: orders, error: ordersError } = await supabaseClient
            .from('orders')
            .select('total_price, status');
            
        if (ordersError) throw ordersError;
        
        let totalRevenue = 0;
        let activeOrders = orders || [];
        
        activeOrders.forEach(o => {
            if (o.status !== 'cancelled') {
                totalRevenue += parseFloat(o.total_price);
            }
        });

        // 2. Fetch all products to analyze stock
        const { data: products, error: prodError } = await supabaseClient
            .from('products')
            .select('name, stock_quantity');

        if (prodError) throw prodError;

        const allProducts = products || [];
        const lowStockItems = allProducts.filter(p => p.stock_quantity <= 5);

        return {
            totalRevenue: parseFloat(totalRevenue.toFixed(2)),
            orderCount: activeOrders.length,
            productCount: allProducts.length,
            lowStockCount: lowStockItems.length,
            lowStockItems: lowStockItems
        };
    } catch (e) {
        console.error("Error generating admin statistics:", e);
        return { totalRevenue: 0, orderCount: 0, productCount: 0, lowStockCount: 0, lowStockItems: [] };
    }
}
