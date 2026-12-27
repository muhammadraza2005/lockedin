import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isConfigured, supabaseKey, supabaseUrl } from "@/lib/supabase/env";

/** Keeps the login session fresh and sends people to the right side of the login. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!isConfigured) return response;

  // If Supabase does not have /auth/confirm on its list of approved addresses, it
  // sends people to the home page instead. Finish the login rather than losing it.
  if (request.nextUrl.pathname === "/" && request.nextUrl.searchParams.has("code"))
    return NextResponse.redirect(new URL(`/auth/confirm${request.nextUrl.search}`, request.url));

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        // Stops a CDN from caching one person's session for someone else.
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // getClaims checks the token's signature. Do not trust getSession on the server.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const path = request.nextUrl.pathname;
  const isPrivate = path === "/reset" || path === "/app" || path.startsWith("/app/");
  const target = !signedIn && isPrivate ? "/login" : signedIn && !isPrivate ? "/app" : null;
  if (!target) return response;

  const redirect = NextResponse.redirect(new URL(target, request.url));
  response.headers.forEach((value, key) => {
    if (key === "cache-control" || key === "expires" || key === "pragma") redirect.headers.set(key, value);
  });
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: ["/", "/login", "/signup", "/forgot", "/reset", "/app/:path*"],
};
