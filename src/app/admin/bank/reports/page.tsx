// /admin/bank/reports: questions students reported from the quiz, generated ones reported in the portal,
// and the flags an admin put on a question on its own page (nothing else writes one). A row opens to the question as the student sees it.
import type { Metadata } from "next";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { flagReasonLabel, listOpenFlags } from "@/lib/admin/bank";
import { loadReports } from "@/lib/admin/portal/bank";
import { loadDealtWith } from "@/lib/admin/portal/reports";
import { adb, fullName, namesApart, rows } from "@/lib/admin/portal/db";
import { adminPage } from "@/lib/admin/portal/guard";
import { readByIds } from "@/lib/db/read-all";
import { First } from "../../_portal/First";
import { Fold, Pane, ui, when } from "../../_portal/ui";
import BankTabs from "../BankTabs";
import DealtList from "./DealtList";
import ReportList from "./ReportList";

export const metadata: Metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

/** Flags listed at once. */
const SHOWN = 100;

export default async function ReportsPage() {
  await adminPage();
  const [reports, flags, dealt] = await Promise.all([
    loadReports(),
    listOpenFlags().catch(() => null),
    loadDealtWith(),
  ]);
  const now = Date.now();
  const told = [...new Set((reports ?? []).flatMap((r) => (r.who ? [r.who] : [])))];
  const people = await readByIds(told, (some) =>
    rows<{ id: string; clerk_id: string } & Parameters<typeof fullName>[0]>(
      adb().from("users").select("id, clerk_id, first_name, last_name, email").in("clerk_id", some)
    )
  );
  const apart = namesApart(people);
  const names = new Map(people.map((u) => [u.clerk_id, apart.get(u.id)]));
  const of = (kind: "student" | "generated") =>
    (reports ?? [])
      .filter((r) => r.kind === kind)
      .map((r) => ({
        id: r.id,
        questionId: r.questionId,
        title: r.note,
        who: r.who ? (names.get(r.who) ?? "A student") : null,
        when: when(r.at, now),
        at: r.at,
      }));
  const flagged = (generated: boolean) =>
    (flags ?? [])
      .filter((f) => f.generated === generated)
      .map((f) => ({
        id: f.id,
        questionId: f.questionId,
        title: f.note ?? flagReasonLabel(f.reason),
        who: f.note ? flagReasonLabel(f.reason) : null,
        when: when(f.createdAt, now),
        at: f.createdAt ?? "",
        kind: "import" as const,
      }));
  const ours = flagged(false);
  // a flag he put on a generated question stands with the ones he pulled out, not with these
  const generated = [...of("generated"), ...flagged(true)].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at)
  );
  return (
    <div className={ui.stack}>
      <BankTabs here="/admin/bank/reports" />
      {reports ? (
        <Pane title="From students">
          <ReportList kind="student" list={of("student")} />
        </Pane>
      ) : (
        <DidntLoad />
      )}
      {!flags ? (
        <DidntLoad />
      ) : (
        ours.length > 0 && (
          <Pane title="Flagged by an admin">
            <ReportList kind="import" list={ours.slice(0, SHOWN)} />
            <First n={Math.min(SHOWN, ours.length)} of={ours.length} />
          </Pane>
        )
      )}
      {generated.length > 0 && (
        <Pane title="Generated">
          <ReportList kind="generated" list={generated} />
        </Pane>
      )}
      {!dealt ? (
        <DidntLoad />
      ) : (
        dealt.length > 0 && (
          <Fold title="Dealt with" hint="The latest">
            <DealtList
              list={dealt.map((d) => ({
                id: d.id,
                kind: d.kind,
                questionId: d.questionId,
                title: d.note,
                when: when(d.at, now),
              }))}
            />
          </Fold>
        )
      )}
    </div>
  );
}
