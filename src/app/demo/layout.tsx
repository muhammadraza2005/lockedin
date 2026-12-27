import type { Metadata } from "next";
import { Shell } from "@/components/shell";

export const metadata: Metadata = { title: "Demo" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <Shell mode="demo" email={null}>{children}</Shell>;
}
