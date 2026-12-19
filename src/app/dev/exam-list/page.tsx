// /dev/exam-list: the real Exams page (ExamList.tsx) with a made-up student, for pictures and for
// clicking through each state without an account. Invented scores only: the repository is public.
//   ?s=weekday|saturday|pass|free|pro|placement|running    the state (weekday is the default)
//   ?night=0                                              light mode (dark is the default)
//   ?first=1                                              show the first-visit Saturday card again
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
  s: z.enum(EXAM_LIST_STATES).default("weekday"),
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
  return (
    <ExamListDev
      data={examListFixture(p.data.s, new Date())}
      night={p.data.night === "1"}
      first={p.data.first === "1"}
    />
  );
}
