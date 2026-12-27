// /dev/parent: the parent portal drawn on made-up children (samples.ts), one case at a time, so each
// can be looked at without a parent account or the live database. Nothing here reads or writes data.
//   ?case=   usual | exam | quiet | huge | new | never | cohort | private | failed | two
//            (two: two children, ?child=quiet for the second)
// Production builds return 404.
import { notFound } from "next/navigation";
import Portal from "@/app/dashboard/parent/_portal/Portal";
import { sampleView } from "./samples";

export const dynamic = "force-dynamic";

export default async function ParentDevPage({
  searchParams,
}: {
  searchParams: Promise<{ case?: string; child?: string; page?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { case: asked, child, page } = await searchParams;
  return <Portal data={sampleView(asked, child)} asked={page ?? null} />;
}
