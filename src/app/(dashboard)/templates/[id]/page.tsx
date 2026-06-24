import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { store } from "@/lib/store";
import { Builder } from "@/components/builder/Builder";

export default async function TemplateBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const template = await store.findTemplate(id);
  if (!template || template.account_id !== user.account_id) notFound();
  return <Builder template={template} />;
}
