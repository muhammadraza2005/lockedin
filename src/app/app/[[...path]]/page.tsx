import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Screen } from "@/components/screen";
import { isScreen, screenTitle } from "@/lib/routes";

export async function generateMetadata({ params }: PageProps<"/app/[[...path]]">): Promise<Metadata> {
  const { path = [] } = await params;
  return { title: screenTitle(path) };
}

export default async function Page({ params }: PageProps<"/app/[[...path]]">) {
  const { path = [] } = await params;
  if (!isScreen(path)) notFound();
  return <Screen path={path} />;
}
