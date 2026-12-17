// The old one-student page moved to the person's page in People (2026-11-30); this address still works.
import { notFound, redirect } from "next/navigation";
import { adb } from "@/lib/admin/portal/db";
import { adminPage } from "@/lib/admin/portal/guard";

export default async function Moved({ params }: { params: Promise<{ clerkId: string }> }) {
  await adminPage();
  const { clerkId } = await params;
  const { data } = await adb().from("users").select("id").eq("clerk_id", clerkId).maybeSingle();
  if (!data) notFound();
  redirect(`/admin/people/${data.id}`);
}
