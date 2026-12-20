// /dev/tutor-statuses: three sample designs for the tutor's Statuses page, drawn inside the real
// tutor portal for the founder to choose from (2026-12-20). Invented names and sessions only: the
// repository is public. Nothing here reads or writes a database.
//   ?v=a   Sections: to review, waiting, sent (the default)
//   ?v=b   Side by side: the list, and the open status beside it
//   ?v=c   Cards: each status read in full where it waits
//   ?night=0  light mode (dark is the default)
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import type { TutorData } from "@/lib/tutor-portal/types";
import TutorPortal from "@/app/tutor/_portal/Shell";
import StatusesMock from "./StatusesMock";

export const metadata: Metadata = {
  title: "Tutor statuses (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({ v: z.enum(["a", "b", "c"]).default("a") });

export default async function TutorStatusesDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = Params.safeParse(await searchParams);
  if (!p.success) notFound();
  const data: TutorData = {
    kind: "staff",
    name: "Daniel Whitaker",
    first: "Daniel",
    isAdmin: false,
    readOnly: false,
    students: [],
    sessions: [],
    classes: [],
    flags: [],
    pay: { rate: null, months: [], ready: 0 },
    seats: null,
    tour: "done",
    now: new Date().toISOString(),
  };
  return <TutorPortal data={data} mock={<StatusesMock v={p.data.v} />} />;
}
