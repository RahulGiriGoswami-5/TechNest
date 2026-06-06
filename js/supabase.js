// ==========================================
// TechNest Supabase Client Module
// ==========================================

// PLACEHOLDERS (Replace with your actual Supabase credentials if deploying)
const SUPABASE_URL = 'https://yzvzwqkuagrbgxiyripv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_eG8FB3ujs2dPXDt2IQqrCQ_MJPTFBRw';

// LocalStorage configuration keys
const STORAGE_KEY_URL = 'technest_supabase_url';
const STORAGE_KEY_ANON = 'technest_supabase_anon_key';

// Retrieve credentials: check localStorage first, then fallback to placeholders
let finalUrl = localStorage.getItem(STORAGE_KEY_URL) || '';
let finalAnon = localStorage.getItem(STORAGE_KEY_ANON) || '';

// Fallback to placeholders if they are populated with real values (not placeholders)
if (!finalUrl && SUPABASE_URL && SUPABASE_URL !== 'YOUR_SUPABASE_URL') {
    finalUrl = SUPABASE_URL.trim();
}
if (!finalAnon && SUPABASE_ANON_KEY && SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY') {
    finalAnon = SUPABASE_ANON_KEY.trim();
}

let supabaseClient = null;
let isConfigured = false;

if (finalUrl && finalAnon) {
    try {
        // Exposes window.supabase from the CDN script
        if (window.supabase) {
            supabaseClient = window.supabase.createClient(finalUrl, finalAnon);
            isConfigured = true;
        } else {
            console.error("Supabase CDN script is not loaded in the HTML.");
        }
    } catch (error) {
        console.error("Error initializing Supabase client:", error);
    }
}

/**
 * Saves connection credentials to local storage and reloads the page
 */
export function saveConfig(url, anonKey) {
    if (!url || !anonKey) return false;
    localStorage.setItem(STORAGE_KEY_URL, url.trim());
    localStorage.setItem(STORAGE_KEY_ANON, anonKey.trim());
    window.location.reload();
    return true;
}

/**
 * Clears saved local storage credentials and reloads the page
 */
export function clearConfig() {
    localStorage.removeItem(STORAGE_KEY_URL);
    localStorage.removeItem(STORAGE_KEY_ANON);
    window.location.reload();
}

/**
 * Checks if the current configuration is valid by running a light fetch
 */
export async function testConnection() {
    if (!supabaseClient) return false;
    try {
        // Attempt to fetch any product from products table (even if empty, it shouldn't throw a network error)
        const { error } = await supabaseClient.from('products').select('id').limit(1);
        if (error && error.code !== 'PGRST116') { // Ignore "no rows returned" errors
            console.warn("Connection test returned database error code:", error.code, error.message);
            // If the table doesn't exist, it means the connection *works* but schema isn't set up yet
            if (error.message.includes('does not exist')) {
                return { success: true, schemaRequired: true };
            }
            return { success: false, message: error.message };
        }
        return { success: true, schemaRequired: false };
    } catch (e) {
        console.error("Connection test failed:", e);
        return { success: false, message: e.message };
    }
}

export { supabaseClient, isConfigured, finalUrl, finalAnon };
