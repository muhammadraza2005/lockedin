import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { isConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** Checked here as well as in proxy.ts, so private pages never depend on one guard. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  if (!isConfigured) redirect("/login");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return <Shell mode="live" email={(data.claims.email as string | undefined) ?? null}>{children}</Shell>;
}
