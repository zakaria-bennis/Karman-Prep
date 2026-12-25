// /dev/admin-ai: the admin's AI page on made-up numbers, in the admin's own frame, so it can be looked at
// without an admin account or the live database. A switch pressed here is refused: the action asks for a
// real admin.
//   ?case= usual | new | failed
// Production builds return 404.
import { notFound } from "next/navigation";
import AdminPortal from "@/app/admin/_portal/AdminPortal";
import AiPage from "@/app/admin/ai/AiPage";
import { sampleAi } from "./sample";

export const dynamic = "force-dynamic";

export default async function AdminAiDevPage({
  searchParams,
}: {
  searchParams: Promise<{ case?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const data = sampleAi((await searchParams).case);
  return (
    <AdminPortal name="Zakaria" email={null} badges={{ ai: data.answers?.length ?? 0 }}>
      <AiPage data={data} />
    </AdminPortal>
  );
}
