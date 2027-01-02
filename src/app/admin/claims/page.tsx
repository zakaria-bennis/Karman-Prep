// /admin/claims: the guarantee and the scholarship. Three lists: claims waiting on a decision, score
// reports to check, and every guaranteed student with where they stand. A claim opens its full
// review (check, decision, payout) on its own page.
import { Fragment } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { calledIn, ofClaim, ofProClaim, ofReport } from "@/lib/admin/portal/apart";
import { adb, count } from "@/lib/admin/portal/db";
import { adminPage } from "@/lib/admin/portal/guard";
import { listClaimsForAdmin } from "@/lib/scholarship/queries";
import { adminReports } from "@/lib/score-reports/store";
import { loadGuaranteed } from "@/lib/admin/portal/claims";
import { loadStartsToSet } from "@/lib/admin/portal/start-choices";
import { StartSet } from "../people/[id]/StartSet";
import { Seg } from "../_portal/Seg";
import {
  Chip,
  Empty,
  Figure,
  Figures,
  Pane,
  Row,
  Rows,
  day,
  money,
  show,
  signed,
  ui,
  when,
  type Tone,
} from "../_portal/ui";
import { First } from "../_portal/First";
import { KeptList } from "../_portal/beside";
import ReportVerdict from "./ReportVerdict";
import ProClaimDecision from "./ProClaimDecision";
import ProgramClaims from "./ProgramClaims";
import { adminGuaranteeClaims } from "@/lib/guarantee/claim-store";
import { adminClaims } from "@/lib/pro-guarantee/store";
import { PRO_GUARANTEE_EARLIER as EARLIER, proRulesFor } from "@/lib/marketing/offer";
import { PRO_FREE, PRO_WORDS, sayDay } from "@/lib/pro-guarantee/words";

export const metadata: Metadata = { title: "Claims" };
export const dynamic = "force-dynamic";

const TABS = [
  ["claims", "Scholarship"],
  ["reports", "Score reports"],
  ["guarantee", "Guarantee"],
  ["pro", "Guarantee claims"],
] as const;
type Tab = (typeof TABS)[number][0];

const STAGE: Record<string, [string, Tone]> = {
  submitted: ["Waiting", "warn"],
  approved: ["Approved", undefined],
  paid: ["Paid", "good"],
  rejected: ["Rejected", undefined],
};

/** Why a student waits for an admin to set their start (guarantee_needs_start). */
const WHY = {
  voided: "Start voided with nothing in its place",
  real: "Report marked real, no start saved",
  missing: "Exam or report counted, start not saved",
  bad_total: "Placement exam total unreadable",
} as const;

const reportsCount = () => adb().from("score_reports").select("*", { count: "exact", head: true });

export default async function ClaimsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await adminPage();
  const sp = await searchParams;
  const tab: Tab = TABS.some(([k]) => k === sp.tab) ? (sp.tab as Tab) : "claims";
  const now = Date.now();
  const [claims, reports, guaranteed, toSet, proClaims, programClaims, toCheck, allReports] =
    await Promise.all([
      listClaimsForAdmin().catch(() => []),
      adminReports().catch(() => []),
      tab === "guarantee" ? loadGuaranteed() : Promise.resolve([]),
      tab === "guarantee" ? loadStartsToSet().catch(() => null) : Promise.resolve([]),
      adminClaims().catch(() => []),
      adminGuaranteeClaims().catch(() => null),
      // counted, not taken from the list: it holds the newest ones only
      count(reportsCount().is("reviewed_at", null)),
      tab === "reports" ? count(reportsCount()) : null,
    ]);
  const proWaiting = [...proClaims, ...(programClaims ?? [])].filter(
    (c) => c.status === "submitted"
  );
  const claimOf = calledIn(claims, ofClaim);
  const reportOf = calledIn(reports, ofReport);
  const proOf = calledIn(proClaims, ofProClaim);
  const waiting = claims.filter((c) => c.status === "submitted");

  return (
    <div className={ui.stack}>
      <Pane label="Claims">
        <Figures n={3}>
          <Figure
            label="Claims waiting"
            value={show(waiting.length + proWaiting.length)}
            href={!waiting.length && proWaiting.length ? "/admin/claims?tab=pro" : "/admin/claims"}
            tone={waiting.length + proWaiting.length ? "warn" : undefined}
          />
          <Figure
            label="Reports to check"
            value={show(toCheck)}
            href="/admin/claims?tab=reports"
            tone={toCheck ? "warn" : undefined}
          />
          <Figure
            label="Paid out"
            value={money(
              claims
                .filter((c) => c.status === "paid")
                .reduce((t, c) => t + (c.award_cents ?? 0) / 100, 0)
            )}
            note="Scholarship"
          />
        </Figures>
        <Seg label="Claims">
          {TABS.map(([k, label]) => (
            <Link
              key={k}
              href={k === "claims" ? "/admin/claims" : `/admin/claims?tab=${k}`}
              aria-current={tab === k ? "page" : undefined}
              scroll={false}
            >
              {label}
            </Link>
          ))}
        </Seg>
      </Pane>

      {tab === "claims" && (
        <Pane title="Scholarship">
          {claims.length === 0 ? (
            <Empty title="No claims yet">
              When a cohort student uploads their final score report for the scholarship, it shows
              here.
            </Empty>
          ) : (
            <KeptList title="Scholarship" opens="/admin/scholarship/">
              <Rows line label="Scholarship claims">
                {claims.map((c) => {
                  const [word, tone] = STAGE[c.status] ?? [c.status, undefined];
                  return (
                    <Row
                      key={c.id}
                      href={`/admin/scholarship/${c.id}`}
                      title={claimOf(c)}
                      detail={[
                        c.cohortName,
                        (c.extracted_total_score ?? c.declared_total_score)
                          ? `scored ${c.extracted_total_score ?? c.declared_total_score}`
                          : null,
                        when(c.submitted_at, now),
                      ]
                        .filter(Boolean)
                        .join(", ")}
                      end={<Chip tone={tone}>{word}</Chip>}
                    />
                  );
                })}
              </Rows>
            </KeptList>
          )}
        </Pane>
      )}

      {tab === "reports" && (
        <Pane title="Score reports">
          {reports.length === 0 ? (
            <Empty title="No reports yet">
              Starting and final SAT score reports students upload show here, the ones to look at
              first.
            </Empty>
          ) : (
            <Rows line label="Score reports">
              {reports.map((r) => (
                <Row
                  key={r.id}
                  title={
                    r.link ? (
                      <a className={ui.link} href={r.link} target="_blank" rel="noreferrer">
                        {reportOf(r)}
                      </a>
                    ) : (
                      reportOf(r)
                    )
                  }
                  detail={[
                    r.kind === "before" ? "Starting score" : "Final score",
                    r.total ? String(r.total) : "not read",
                    r.link ? null : "no report to open",
                    r.flags[0]?.say,
                    day(r.uploadedAt),
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  end={
                    r.reviewVerdict ? (
                      <Chip tone={r.reviewVerdict === "real" ? "good" : "bad"}>
                        {r.reviewVerdict === "real" ? "Real" : "Fake"}
                      </Chip>
                    ) : (
                      <>
                        {r.verdict === "needs-look" && <Chip tone="warn">Needs you</Chip>}
                        <ReportVerdict id={r.id} shownTotal={r.total ?? null} />
                      </>
                    )
                  }
                />
              ))}
            </Rows>
          )}
          {allReports !== null && <First n={reports.length} of={allReports} />}
        </Pane>
      )}

      {tab === "pro" && <ProgramClaims claims={programClaims} />}
      {tab === "pro" && (
        <Pane title="Pro guarantee claims">
          <p className={ui.note}>
            A claim is saved only when the portal&rsquo;s counts were all met and the final score
            missed the target. Check both score reports (Score reports tab), then approve it or
            refuse it with the reason. Approving adds {PRO_FREE} of Pro. No money goes back, except
            to a student who started before {sayDay(EARLIER.until)} and chooses it.
          </p>
          {proClaims.length === 0 ? (
            <Empty title="No Pro claims yet">
              When a Pro student sends a guarantee claim, it shows here.
            </Empty>
          ) : (
            <Rows label="Pro guarantee claims">
              {proClaims.map((c) => {
                // approved with free Pro is saved as "paid": no money went anywhere
                const [word, tone]: [string, Tone] =
                  c.status === "paid" && c.remedy !== "refund"
                    ? ["Approved", "good"]
                    : (STAGE[c.status === "refused" ? "rejected" : c.status] ?? [
                        c.status,
                        undefined,
                      ]);
                return (
                  <Fragment key={c.id}>
                    <Row
                      title={proOf(c)}
                      detail={[
                        `${c.startScore} to ${c.finalScore} (target ${c.target ?? "none"})`,
                        c.finalScore === c.finalRead
                          ? null
                          : `${c.finalScore} was typed by the student, the report ${c.finalRead === null ? "could not be read" : `says ${c.finalRead}`}`,
                        ...c.items.map((i) => `${PRO_WORDS.items[i.key]} ${i.count} of ${i.of}`),
                        `started ${day(c.startDay)}`,
                        c.remedy === "refund" ? "money back" : null,
                        `sent ${day(c.sentAt)}`,
                        c.reason,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                      end={<Chip tone={tone}>{word}</Chip>}
                    />
                    {/* the decision sits under the row, full width: beside it, a phone squeezed
                      the row's words into a one-letter column */}
                    {c.status === "submitted" && (
                      <li className={ui.rowUnder}>
                        <ProClaimDecision
                          id={c.id}
                          who={proOf(c)}
                          earlier={proRulesFor(c.startDay).earlier}
                          paid={c.paid && { ...c.paid, through: day(c.paid.through) }}
                        />
                      </li>
                    )}
                  </Fragment>
                );
              })}
            </Rows>
          )}
        </Pane>
      )}

      {tab === "guarantee" && toSet === null && (
        <Pane title="Starts to set">
          <p className={ui.note}>This list did not load. Try again in a moment.</p>
        </Pane>
      )}
      {tab === "guarantee" && toSet && toSet.length > 0 && (
        <Pane title="Starts to set">
          <Rows label="Students waiting for a guarantee start">
            {toSet.map((t) => (
              <Row
                key={t.clerkId ?? t.seatId ?? t.name}
                title={
                  t.userId ? (
                    <Link className={ui.link} href={`/admin/people/${t.userId}`}>
                      {t.name}
                    </Link>
                  ) : (
                    t.name
                  )
                }
                detail={`${WHY[t.why]}, since ${day(t.since)}. The family sees In review.`}
                end={
                  t.clerkId ? (
                    <StartSet who={{ clerkId: t.clerkId }} choices={t.choices} />
                  ) : t.seatId ? (
                    <StartSet who={{ seatId: t.seatId }} choices={t.choices} />
                  ) : null
                }
              />
            ))}
          </Rows>
        </Pane>
      )}

      {tab === "guarantee" && (
        <Pane title="Guarantee">
          {guaranteed.length === 0 ? (
            <Empty title="Nobody on a guaranteed plan">
              Cohort and Private students show here with their target and progress.
            </Empty>
          ) : (
            <KeptList title="Guarantee" opens="/admin/people/">
              <Rows line label="Students on a guaranteed plan">
                {guaranteed.map((g) => (
                  <Row
                    key={g.id}
                    href={`/admin/people/${g.id}`}
                    title={g.name}
                    detail={
                      <span style={{ display: "grid", gap: 6 }}>
                        <span>
                          {g.plan}
                          {g.late
                            ? ", paid for after the first class"
                            : g.start === "unknown"
                              ? ", the start could not be read"
                              : g.status?.baseline
                                ? `, started ${g.status.baseline}`
                                : g.start === "voided"
                                  ? ", start voided, none set"
                                  : g.start === "review"
                                    ? ", start in review"
                                    : ", no starting score"}
                          {g.status?.target ? `, target ${g.status.target}` : ""}
                        </span>
                        {/* a prediction, named as one: never a gain or a met target */}
                        {g.status?.predicted ? <span>Predicted {g.status.predicted}</span> : null}
                      </span>
                    }
                    end={
                      <Chip>
                        {g.late
                          ? "No guarantee"
                          : g.start === "unknown"
                            ? "Not known"
                            : g.status?.none
                              ? "No target"
                              : g.status?.needed
                                ? `${signed(g.status.needed)} guaranteed`
                                : g.start === "voided"
                                  ? "Voided"
                                  : g.start === "review"
                                    ? "In review"
                                    : "No start yet"}
                      </Chip>
                    }
                  />
                ))}
              </Rows>
            </KeptList>
          )}
        </Pane>
      )}
    </div>
  );
}
