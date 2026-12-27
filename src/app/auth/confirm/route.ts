import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { isConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** Where Google login and the links in confirmation and password emails land. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  // Only two destinations exist, so a crafted link can never redirect off the site.
  const next = searchParams.get("next") === "/reset" ? "/reset" : "/app";
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  if (isConfigured && (code || (tokenHash && type))) {
    const supabase = await createClient();
    const { error } = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: type! });
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  }
  // Google sends people back with an error when they cancel. Expired email links
  // also carry an error, but with their own code.
  const cancelled = searchParams.has("error") && searchParams.get("error_code") !== "otp_expired";
  const notice = next === "/reset" ? "reset-link" : cancelled ? "google" : "confirm-link";
  return NextResponse.redirect(new URL(`/login?notice=${notice}`, request.url));
}
