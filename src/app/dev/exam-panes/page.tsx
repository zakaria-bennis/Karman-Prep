// /dev/exam-panes: the real quiz screen with one made-up question of each pane layout
// (pane-plan.ts), for the pictures in tests/e2e/exam-panes.spec.ts. Never the bank: the
// repository is public.
//   ?q=rw|rw-blank|math-plain|math-note|math-figure|math-equation|math-inline|math-fraction|math-fraction-choices
//   ?night=0                                          light mode (dark is the default)
//   ?timed=1                                          a timed section, so its last question leads
//                                                     to "Check your work"
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import ExamPanesQuiz from "./ExamPanesQuiz";
import { PANE_QUESTION_KEYS } from "./questions";

export const metadata: Metadata = {
  title: "Exam panes (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
  q: z.enum(PANE_QUESTION_KEYS).default("rw"),
  night: z.enum(["0", "1"]).default("1"),
  timed: z.enum(["0", "1"]).default("0"),
});

export default async function ExamPanesDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = Params.safeParse(await searchParams);
  if (!p.success) notFound();
  return (
    <ExamPanesQuiz question={p.data.q} night={p.data.night === "1"} timed={p.data.timed === "1"} />
  );
}
