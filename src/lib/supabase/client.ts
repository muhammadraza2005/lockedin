import { createBrowserClient } from "@supabase/ssr";
import { supabaseKey, supabaseUrl } from "./env";

/** For client components. The library reuses one instance per tab. */
export const createClient = () => createBrowserClient(supabaseUrl, supabaseKey);
