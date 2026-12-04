import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigured = Boolean(url && key);

// Placeholder values keep the app rendering a clear setup message instead of crashing.
export const supabase = createClient(url || 'http://localhost:54321', key || 'missing-key');
