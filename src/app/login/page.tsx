import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { isGoogleEnabled } from "@/lib/supabase/google";

export const metadata: Metadata = { title: "Log in" };

export default async function Page({ searchParams }: PageProps<"/login">) {
  const { notice } = await searchParams;
  return <AuthForm mode="login" google={await isGoogleEnabled()} notice={typeof notice === "string" ? notice : undefined} />;
}
