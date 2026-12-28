// /dev/parent: the parent portal drawn on made-up children (samples.ts), one case at a time, so each
// can be looked at without a parent account or the live database. Nothing here reads or writes data.
//   ?case=   usual | exam | quiet | huge | new | never | cohort | private | failed | two
//            (two: two children, ?child=quiet for the second)
//          | wyatt (wyatt.ts: the student on the SAT program page, as of ?day=)
// Production builds return 404.
import { notFound } from "next/navigation";
import Portal from "@/app/dashboard/parent/_portal/Portal";
import { sampleView } from "./samples";
import { wyattView } from "./wyatt";

export const dynamic = "force-dynamic";

export default async function ParentDevPage({
  searchParams,
}: {
  searchParams: Promise<{ case?: string; child?: string; page?: string; day?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { case: asked, child, page, day } = await searchParams;
  const data = asked === "wyatt" ? wyattView(day) : sampleView(asked, child);
  return <Portal data={data} asked={page ?? null} />;
}
