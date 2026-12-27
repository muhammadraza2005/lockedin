// Read directly, not through a helper: Next.js only inlines literal NEXT_PUBLIC_ names.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
// Older Supabase projects call the publishable key the "anon" key. Both work.
export const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isConfigured = supabaseUrl.startsWith("http") && supabaseKey.length > 0;
