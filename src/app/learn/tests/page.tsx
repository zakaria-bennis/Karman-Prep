// The full-length exams: twenty adaptive exams, started on any day, three at most in any 7 days
// (founder, 2026-12-19; src/lib/exams/start-rule.ts). Replaces the old list of four practice tests.
import type { Metadata } from "next";
import { FlowStage } from "@/components/quiz-flows/FlowStage";
import { PlayViewer } from "@/app/dashboard/student/_portal/play/playViewer";
import { ExamList } from "@/components/learn/exam/ExamList";
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { redirect } from "next/navigation";
import { mayTest } from "@/lib/exams/access";
import { actionExamList } from "../exam-actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Full-length exams" };

export default async function TestsPage() {
  // the list is read here, so the page arrives with it: no "loading" on the way in (founder,
  // 2026-11-28). The browser then sends the student's time zone and reads it again.
  // a new account nobody has asked yet goes to the question first: a student or a parent?
  const { userId } = await safeAuth();
  if (userId && !(await fetchUserRole(userId))) redirect("/portal");
  const [canTest, first] = await Promise.all([mayTest(), actionExamList({ timeZone: null })]);
  const asOf = new Date().getTime();
  return (
    <FlowStage back={{ href: "/dashboard/student?page=library", label: "Library" }}>
      <PlayViewer who={userId}>
        <ExamList canTest={canTest} initial={first.ok ? first.value : null} asOf={asOf} />
      </PlayViewer>
    </FlowStage>
  );
}
