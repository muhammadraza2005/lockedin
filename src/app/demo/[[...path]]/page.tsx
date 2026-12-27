import { notFound } from "next/navigation";
import { Screen } from "@/components/screen";
import { isScreen } from "@/lib/routes";

export default async function Page({ params }: PageProps<"/demo/[[...path]]">) {
  const { path = [] } = await params;
  if (!isScreen(path)) notFound();
  return <Screen path={path} />;
}
