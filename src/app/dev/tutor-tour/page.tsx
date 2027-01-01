// /dev/tutor-tour: the real tutor portal (Shell.tsx) for a made-up tutor with no students yet, so
// the first-visit welcome, the tour and the Assign screen can be seen and clicked without an
// account. Invented names only: the repository is public. Nothing here reads or writes a database.
//   ?kind=staff|affiliate    a Karman tutor (the default) or a Tutor plan tutor
//   ?tour=new|offered|done   new shows the welcome (the default); offered puts it on Account
//   ?night=0                 light mode (dark is the default)
//   ?sample=1                a tutor with ten students on the way up, every page filled (sample.ts):
//                            the For tutors page's pictures (scripts/dev/tutor-page-shots.mjs)
//   ?sample=1&own=off|on|late|refused|deleted   the tutor's own calendar: not connected, connected, and so on
//   ?sample=1&after=1        the same just after a session with the first one, its status to send
//   ?sample=1&busy=1         a full week with sixteen students (busy.ts), for the film (scripts/dev/tutor-film.mjs)
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import type { TutorData } from "@/lib/tutor-portal/types";
import TutorPortal from "@/app/tutor/_portal/Shell";
import SamplePortal from "./SamplePortal";

export const metadata: Metadata = {
  title: "Tutor tour (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
  kind: z.enum(["staff", "affiliate"]).default("staff"),
  tour: z.enum(["new", "offered", "done"]).default("new"),
  sample: z.literal("1").optional(),
  after: z.literal("1").optional(),
  busy: z.literal("1").optional(),
  own: z.enum(["off", "on", "late", "refused", "deleted"]).optional(),
  // the moment the made-up roster stands at, for pictures (scripts/dev/tutor-page-shots.mjs)
  now: z.coerce.number().int().positive().optional(),
});

export default async function TutorTourDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = Params.safeParse(await searchParams);
  if (!p.success) notFound();
  if (p.data.sample)
    return (
      <SamplePortal
        now={p.data.now ?? Date.now()}
        after={!!p.data.after}
        busy={!!p.data.busy}
        own={p.data.own}
      />
    );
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
    pay: staff ? { rate: null, rows: [], payouts: [] } : null,
    seats: staff
      ? null
      : { code: "K7MX-4QPD", used: 0, limit: 10, active: true, status: "active", renews: null },
    tour: p.data.tour,
    now: new Date().toISOString(),
  };
  return <TutorPortal data={data} sample />;
}
