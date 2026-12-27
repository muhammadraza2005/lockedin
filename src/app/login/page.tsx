import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Log in" };

export default async function Page({ searchParams }: PageProps<"/login">) {
  const { notice } = await searchParams;
  return <AuthForm mode="login" notice={typeof notice === "string" ? notice : undefined} />;
}
