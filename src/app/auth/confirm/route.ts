import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { isConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** Where the links in confirmation and password emails land. */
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
  return NextResponse.redirect(new URL(`/login?notice=${next === "/reset" ? "reset-link" : "confirm-link"}`, request.url));
}
