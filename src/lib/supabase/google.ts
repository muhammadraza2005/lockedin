import { isConfigured, supabaseKey, supabaseUrl } from "./env";

/**
 * Asks Supabase whether Google login is switched on, so the button only shows
 * when it works. Checked at most once a minute. If the check fails, email login
 * is still there.
 */
export async function isGoogleEnabled(): Promise<boolean> {
  if (!isConfigured) return false;
  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseKey },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return false;
    const settings = (await response.json()) as { external?: { google?: boolean } };
    return settings.external?.google === true;
  } catch {
    return false;
  }
}
