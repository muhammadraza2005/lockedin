import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { isGoogleEnabled } from "@/lib/supabase/google";

export const metadata: Metadata = { title: "Create account" };

export default async function Page() {
  return <AuthForm mode="signup" google={await isGoogleEnabled()} />;
}
