// /admin/bank/reports: questions students reported from the quiz, generated questions reported in the
// portal, and the import team's open flags. Each opens the question as a student sees it.
import type { Metadata } from "next";
import Link from "next/link";
import { flagReasonLabel, listOpenFlags } from "@/lib/admin/bank";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadReports } from "@/lib/admin/portal/bank";
import { Chip, Empty, Fold, Pane, Row, Rows, show, ui, when } from "../../_portal/ui";
import ResolveButton from "./ResolveButton";

export const metadata: Metadata = { title: "Reports | Karman admin" };
export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  await adminPage();
  const [reports, flags] = await Promise.all([
    loadReports(),
    listOpenFlags(100).catch(() => ({ flags: [], total: 0 })),
  ]);
  const now = Date.now();
  const students = reports.filter((r) => r.kind === "student");
  const generated = reports.filter((r) => r.kind === "generated");
  return (
    <div className={ui.cols}>
      <Pane title="Students" more={["/admin/bank", "Questions"]}>
        {students.length === 0 ? (
          <Empty title="No reports">
            When a student reports a question from the quiz, it shows here.
          </Empty>
        ) : (
          <Rows label="Reported by students">
            {students.map((r) => (
              <Row
                key={r.id}
                title={
                  <Link className={ui.link} href={`/admin/bank/${r.questionId}`}>
                    {r.note}
                  </Link>
                }
                detail={when(r.at, now)}
                end={<ResolveButton id={r.id} kind="student" questionId={r.questionId} />}
              />
            ))}
          </Rows>
        )}
      </Pane>
      <Pane title="Flags">
        {flags.flags.length === 0 ? (
          <Empty title="No open flags">Questions flagged for the import team show here.</Empty>
        ) : (
          <Rows label="Open import flags">
            {flags.flags.map((f) => (
              <Row
                key={f.id}
                title={
                  <Link className={ui.link} href={`/admin/bank/${f.questionId}`}>
                    {flagReasonLabel(f.reason)}
                  </Link>
                }
                detail={f.note ?? when(f.createdAt, now)}
                end={<ResolveButton id={f.id} kind="import" questionId={f.questionId} />}
              />
            ))}
          </Rows>
        )}
      </Pane>
      {generated.length > 0 && (
        <Fold title="Generated" hint={show(generated.length)} wide>
          <Rows label="Generated questions reported">
            {generated.map((r) => (
              <Row
                key={r.id}
                href={`/admin/bank/${r.questionId}`}
                title={r.note}
                detail={when(r.at, now)}
                end={<Chip>Hidden</Chip>}
              />
            ))}
          </Rows>
        </Fold>
      )}
    </div>
  );
}
