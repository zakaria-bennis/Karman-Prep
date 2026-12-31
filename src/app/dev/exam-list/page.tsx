// /dev/exam-list: the real Exams page (ExamList.tsx) with a made-up student, for pictures and for
// clicking through each state without an account. Invented scores only: the repository is public.
//   ?s=open|last|week|fixed|tutor|class|free|pro|placement|first|running|done|unread    the state (open is the default):
//       open two of the week's three left, last one left, week none left, fixed none left and nothing
//       to fix, tutor a Cohort student, class a Cohort student on a class day, first
//       a Pro student before the placement exam, done all twenty taken, unread the list did not load
//   ?night=0                                                    light mode (dark is the default)
//   ?first=1                                                    show the first-visit card again
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { EXAM_LIST_STATES, examListFixture } from "./fixture";
import ExamListDev from "./ExamListDev";

export const metadata: Metadata = {
  title: "Exams (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
  s: z.enum(EXAM_LIST_STATES).default("open"),
  night: z.enum(["0", "1"]).default("1"),
  first: z.enum(["0", "1"]).default("0"),
});

export default async function ExamListDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = Params.safeParse(await searchParams);
  if (!p.success) notFound();
  const now = new Date();
  return (
    <ExamListDev
      data={p.data.s === "unread" ? null : examListFixture(p.data.s, now)}
      asOf={now.getTime()}
      night={p.data.night === "1"}
      first={p.data.first === "1"}
    />
  );
}
