import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Screen } from "@/components/screen";
import { isScreen, screenTitle } from "@/lib/routes";

export async function generateMetadata({ params }: PageProps<"/demo/[[...path]]">): Promise<Metadata> {
  const { path = [] } = await params;
  return { title: `${screenTitle(path)} (demo)` };
}

export default async function Page({ params }: PageProps<"/demo/[[...path]]">) {
  const { path = [] } = await params;
  if (!isScreen(path)) notFound();
  return <Screen path={path} />;
}
