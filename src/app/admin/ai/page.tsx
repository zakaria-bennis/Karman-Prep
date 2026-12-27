// /admin/ai: what the AI costs, who has each part of it, and the answers students said look wrong.
import type { Metadata } from "next";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadAi } from "@/lib/admin/portal/ai";
import AiPage from "./AiPage";

export const metadata: Metadata = { title: "AI | Karman admin" };
export const dynamic = "force-dynamic";

export default async function AiAdminPage() {
  await adminPage();
  return <AiPage data={await loadAi()} />;
}
