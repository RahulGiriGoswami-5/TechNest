// ==========================================
// TechNest Authentication Module
// ==========================================

import { supabaseClient } from './supabase.js';

/**
 * Register a new user with email, password, and custom metadata
 */
export async function signUpUser(email, password, fullName) {
    if (!supabaseClient) throw new Error("Supabase is not configured.");
    
    // Automatically flag admin email as administrator
    const isSpecialAdmin = email.trim().toLowerCase() === 'admin@technest.com';
    
    const { data, error } = await supabaseClient.auth.signUp({
        email: email.trim(),
        password: password,
        options: {
            data: {
                full_name: fullName.trim(),
                is_admin: isSpecialAdmin
            }
        }
    });

    if (error) throw error;
    return data;
}

/**
 * Sign in a user with email and password
 */
export async function loginUser(email, password) {
    if (!supabaseClient) throw new Error("Supabase is not configured.");
    
    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: email.trim(),
        password: password
    });

    if (error) throw error;
    return data;
}

/**
 * Sign out the currently logged in user
 */
export async function logoutUser() {
    if (!supabaseClient) return;
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    
    // Clear any local preferences
    localStorage.removeItem('technest_active_user');
    window.location.href = 'index.html';
}

/**
 * Get the current active user details
 */
export async function getCurrentUser() {
    if (!supabaseClient) return null;
    
    try {
        const { data: { user }, error } = await supabaseClient.auth.getUser();
        if (error) return null;
        return user;
    } catch (e) {
        console.error("Error retrieving user session:", e);
        return null;
    }
}

/**
 * Subscribes to changes in authentication state
 */
export function subscribeToAuthChanges(callback) {
    if (!supabaseClient) return () => {};
    
    const { data: { subscription } } = supabaseClient.auth.onAuthStateChange((event, session) => {
        callback(event, session ? session.user : null);
    });
    
    return () => subscription.unsubscribe();
}

/**
 * Utility function to check if a user is an administrator
 */
export function checkIsAdmin(user) {
    if (!user) return false;
    
    const email = (user.email || '').toLowerCase().trim();
    
    // Criteria:
    // 1. Email is admin@technest.com
    // 2. Email ends with @technest.com
    // 3. User metadata has is_admin: true
    return (
        email === 'admin@technest.com' ||
        email.endsWith('@technest.com') ||
        user.user_metadata?.is_admin === true
    );
}
