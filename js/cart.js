// ==========================================
// TechNest Shopping Cart Module
// ==========================================

import { supabaseClient } from './supabase.js';
import { getCurrentUser } from './auth.js';

/**
 * Fetch all items in the current logged in user's shopping cart
 */
export async function getCartItems() {
    if (!supabaseClient) return [];
    
    const user = await getCurrentUser();
    if (!user) return [];

    try {
        const { data, error } = await supabaseClient
            .from('carts')
            .select(`
                id,
                quantity,
                product_id,
                created_at,
                product:products (
                    id,
                    name,
                    description,
                    price,
                    category,
                    image_url,
                    stock_quantity
                )
            `)
            .eq('user_id', user.id)
            .order('created_at', { ascending: true });

        if (error) throw error;
        
        // Filter out cart items where the underlying product was deleted
        return (data || []).filter(item => item.product !== null);
    } catch (e) {
        console.error("Error fetching cart items:", e);
        return [];
    }
}

/**
 * Add an item to the shopping cart, increments quantity if already exists
 */
export async function addToCart(productId, quantity = 1) {
    if (!supabaseClient) throw new Error("Supabase is not configured.");
    
    const user = await getCurrentUser();
    if (!user) throw new Error("Authentication required to manage cart.");

    // Verify stock availability first
    const { data: product, error: prodError } = await supabaseClient
        .from('products')
        .select('stock_quantity')
        .eq('id', productId)
        .single();
        
    if (prodError || !product) throw new Error("Failed to verify product stock.");
    if (product.stock_quantity <= 0) throw new Error("Product is currently out of stock.");

    // Check if the item already exists in this user's cart
    const { data: existing, error: existError } = await supabaseClient
        .from('carts')
        .select('id, quantity')
        .eq('user_id', user.id)
        .eq('product_id', productId)
        .maybeSingle();

    if (existError) throw existError;

    if (existing) {
        // Calculate new quantity and cap at stock level
        const targetQuantity = existing.quantity + quantity;
        if (targetQuantity > product.stock_quantity) {
            throw new Error(`Cannot add more. Only ${product.stock_quantity} items are available in stock.`);
        }
        
        const { data, error } = await supabaseClient
            .from('carts')
            .update({ quantity: targetQuantity })
            .eq('id', existing.id)
            .select();
            
        if (error) throw error;
        return data[0];
    } else {
        // Insert new item
        if (quantity > product.stock_quantity) {
            throw new Error(`Cannot add more. Only ${product.stock_quantity} items are available in stock.`);
        }

        const { data, error } = await supabaseClient
            .from('carts')
            .insert({
                user_id: user.id,
                product_id: productId,
                quantity: quantity
            })
            .select();

        if (error) throw error;
        return data[0];
    }
}

/**
 * Update the quantity of a specific cart item
 */
export async function updateCartQuantity(cartId, quantity) {
    if (!supabaseClient) throw new Error("Supabase is not configured.");
    if (quantity <= 0) return removeFromCart(cartId);

    // Fetch the product stock first to prevent ordering more than available
    const { data: cartItem, error: cartError } = await supabaseClient
        .from('carts')
        .select('quantity, product:products(stock_quantity)')
        .eq('id', cartId)
        .single();

    if (cartError || !cartItem) throw new Error("Failed to find cart item.");

    const stock = cartItem.product.stock_quantity;
    if (quantity > stock) {
        throw new Error(`Requested quantity exceeds available stock of ${stock}.`);
    }

    const { data, error } = await supabaseClient
        .from('carts')
        .update({ quantity: quantity })
        .eq('id', cartId)
        .select();

    if (error) throw error;
    return data[0];
}

/**
 * Remove an item from the shopping cart
 */
export async function removeFromCart(cartId) {
    if (!supabaseClient) throw new Error("Supabase is not configured.");
    
    const { error } = await supabaseClient
        .from('carts')
        .delete()
        .eq('id', cartId);

    if (error) throw error;
    return true;
}

/**
 * Empty the shopping cart for a specific user ID
 */
export async function clearUserCart(userId) {
    if (!supabaseClient) return;

    const { error } = await supabaseClient
        .from('carts')
        .delete()
        .eq('user_id', userId);

    if (error) throw error;
}

/**
 * Local helper: sums item prices in cart
 */
export function calculateCartSummary(cartItems) {
    const subtotal = cartItems.reduce((acc, item) => {
        return acc + (item.product.price * item.quantity);
    }, 0);
    
    const shipping = subtotal > 150 || subtotal === 0 ? 0.00 : 15.00;
    const tax = subtotal * 0.08; // 8% sales tax
    const total = subtotal + shipping + tax;
    
    return {
        subtotal: parseFloat(subtotal.toFixed(2)),
        shipping: parseFloat(shipping.toFixed(2)),
        tax: parseFloat(tax.toFixed(2)),
        total: parseFloat(total.toFixed(2))
    };
}
