// /dev/tutor-tour: the real tutor portal (Shell.tsx) for a made-up tutor with no students yet, so
// the first-visit welcome, the tour and the Assign screen can be seen and clicked without an
// account. Invented names only: the repository is public. Nothing here reads or writes a database.
//   ?kind=staff|affiliate    a Karman tutor (the default) or a Tutor plan tutor
//   ?tour=new|offered|done   new shows the welcome (the default); offered puts it on Account
//   ?night=0                 light mode (dark is the default)
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import type { TutorData } from "@/lib/tutor-portal/types";
import TutorPortal from "@/app/tutor/_portal/Shell";

export const metadata: Metadata = {
  title: "Tutor tour (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
  kind: z.enum(["staff", "affiliate"]).default("staff"),
  tour: z.enum(["new", "offered", "done"]).default("new"),
});

export default async function TutorTourDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = Params.safeParse(await searchParams);
  if (!p.success) notFound();
  const staff = p.data.kind === "staff";
  const data: TutorData = {
    kind: p.data.kind,
    name: "Daniel Whitaker",
    first: "Daniel",
    isAdmin: false,
    readOnly: false,
    students: [],
    sessions: [],
    classes: [],
    flags: [],
    unread: [],
    setup: staff ? { calendar: false, payouts: false } : null,
    pay: staff ? { rate: null, rows: [] } : null,
    seats: staff
      ? null
      : { code: "K7MX-4QPD", used: 0, limit: 10, active: true, status: "active", renews: null },
    tour: p.data.tour,
    now: new Date().toISOString(),
  };
  return <TutorPortal data={data} />;
}
