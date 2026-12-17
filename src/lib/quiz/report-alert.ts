/*
 * The founder hears of a question a student reported from the quiz (review of PR 406, 2026-12-17):
 * one alert per report (recorded apart from the payment alerts; the report itself is on the reports
 * page and the admin menu's count), with the reason, the question's id and the link to that page. Never the student's name, and never their note (it is free text). A
 * burst is one email: reports in the same ten minutes are listed on the page, not emailed one by
 * one (alertGrouped). Never throws: a report is saved whatever happens to its email. Server only.
 */
import "server-only";
import { alertGrouped } from "@/lib/billing/alerts";
import { reasonOf } from "./report-reasons";

/** One email per this many milliseconds, however many reports come in. */
export const REPORT_EMAIL_WINDOW_MS = 10 * 60_000;

export async function alertQuizReport(
  report: { id: string; questionId: string; note: string },
  now = Date.now()
): Promise<void> {
  const reason = reasonOf(report.note) ?? "A note, with no reason picked";
  const app = process.env.NEXT_PUBLIC_APP_URL || "https://karmanprep.com";
  await alertGrouped(
    `quiz-report:${report.id}`,
    `quiz-report-email:${Math.floor(now / REPORT_EMAIL_WINDOW_MS)}`,
    "quiz-report",
    {
      subject: `A question was reported: ${reason}`,
      lines: [
        `Reason: ${reason}`,
        `Question: ${report.questionId}`,
        `Reports page: ${app}/admin/bank/reports`,
        "Any other reports in the next ten minutes are on that page, not emailed one by one.",
      ],
    },
    "quiz-report"
  );
}
