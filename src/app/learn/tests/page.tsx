// The full-length exams: twenty adaptive exams, opening on Saturdays from 6 am to midnight in the
// student's own time zone (founder, 2026-11-22). Replaces the old list of four practice tests.
import type { Metadata } from "next";
import { FlowStage } from "@/components/quiz-flows/FlowStage";
import { ExamList } from "@/components/learn/exam/ExamList";
import { mayTest } from "@/lib/exams/access";
import { actionExamList } from "../exam-actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Full-length exams" };

export default async function TestsPage() {
  // the list is read here, so the page arrives with it: no "loading" on the way in (founder,
  // 2026-11-28). The browser then sends the student's time zone and reads it again.
  const [canTest, first] = await Promise.all([mayTest(), actionExamList({ timeZone: null })]);
  return (
    <FlowStage back={{ href: "/dashboard/student?page=library", label: "Library" }}>
      <ExamList canTest={canTest} initial={first.ok ? first.value : null} />
    </FlowStage>
  );
}
