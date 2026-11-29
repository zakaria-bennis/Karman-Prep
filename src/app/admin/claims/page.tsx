// /admin/claims: the guarantee and the scholarship. Three lists: claims waiting on a decision, score
// reports to check, and every guaranteed student with where they stand. A claim opens its full
// review (check, decision, payout) on its own page.
import type { Metadata } from "next";
import Link from "next/link";
import { adminPage } from "@/lib/admin/portal/guard";
import { listClaimsForAdmin } from "@/lib/scholarship/queries";
import { adminReports } from "@/lib/score-reports/store";
import { loadGuaranteed } from "@/lib/admin/portal/claims";
import {
  Band,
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
  ui,
  when,
  type Tone,
} from "../_portal/ui";
import ReportVerdict from "./ReportVerdict";

export const metadata: Metadata = { title: "Claims | Karman admin" };
export const dynamic = "force-dynamic";

const TABS = [
  ["claims", "Scholarship"],
  ["reports", "Score reports"],
  ["guarantee", "Guarantee"],
] as const;
type Tab = (typeof TABS)[number][0];

const STAGE: Record<string, [string, Tone]> = {
  submitted: ["Waiting", "warn"],
  approved: ["Approved", "gold"],
  paid: ["Paid", "good"],
  rejected: ["Rejected", undefined],
};

export default async function ClaimsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await adminPage();
  const sp = await searchParams;
  const tab: Tab = TABS.some(([k]) => k === sp.tab) ? (sp.tab as Tab) : "claims";
  const now = Date.now();
  const [claims, reports, guaranteed] = await Promise.all([
    listClaimsForAdmin().catch(() => []),
    adminReports().catch(() => []),
    tab === "guarantee" ? loadGuaranteed() : Promise.resolve([]),
  ]);
  const waiting = claims.filter((c) => c.status === "submitted");
  const toCheck = reports.filter((r) => !r.reviewVerdict);

  return (
    <div className={ui.stack}>
      <Pane label="Claims">
        <Figures n={3}>
          <Figure
            label="Claims waiting"
            value={show(waiting.length)}
            href="/admin/claims"
            tone={waiting.length ? "warn" : undefined}
          />
          <Figure
            label="Reports to check"
            value={show(toCheck.length)}
            href="/admin/claims?tab=reports"
            tone={toCheck.length ? "warn" : undefined}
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
        <nav className={ui.seg} aria-label="Claims">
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
        </nav>
      </Pane>

      {tab === "claims" && (
        <Pane title="Scholarship">
          {claims.length === 0 ? (
            <Empty title="No claims yet">
              When a cohort student uploads their final score report for the scholarship, it shows
              here.
            </Empty>
          ) : (
            <Rows label="Scholarship claims">
              {claims.map((c) => {
                const [word, tone] = STAGE[c.status] ?? [c.status, undefined];
                return (
                  <Row
                    key={c.id}
                    href={`/admin/scholarship/${c.id}`}
                    title={c.studentName}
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
            <Rows label="Score reports">
              {reports.map((r) => (
                <Row
                  key={r.id}
                  tone={
                    r.reviewVerdict === "fake"
                      ? "bad"
                      : !r.reviewVerdict && r.verdict === "needs-look"
                        ? "warn"
                        : undefined
                  }
                  title={
                    r.link ? (
                      <a className={ui.link} href={r.link} target="_blank" rel="noreferrer">
                        {r.studentName ?? r.readName ?? "A student"}
                      </a>
                    ) : (
                      (r.studentName ?? r.readName ?? "A student")
                    )
                  }
                  detail={[
                    r.kind === "before" ? "Starting score" : "Final score",
                    r.total ? String(r.total) : "not read",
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
                      <ReportVerdict id={r.id} />
                    )
                  }
                />
              ))}
            </Rows>
          )}
        </Pane>
      )}

      {tab === "guarantee" && (
        <Pane title="Guarantee">
          {guaranteed.length === 0 ? (
            <Empty title="Nobody on a guaranteed plan">
              Cohort and Private students show here with their target and progress.
            </Empty>
          ) : (
            <Rows label="Students on a guaranteed plan">
              {guaranteed.map((g) => (
                <Row
                  key={g.id}
                  href={`/admin/people/${g.id}`}
                  title={g.name}
                  detail={
                    <span style={{ display: "grid", gap: 6 }}>
                      <span>
                        {g.plan}
                        {g.status?.baseline
                          ? `, started ${g.status.baseline}`
                          : ", no starting score"}
                        {g.status?.target ? `, target ${g.status.target}` : ""}
                      </span>
                      {g.status?.needed ? (
                        <Band
                          parts={[
                            {
                              share: g.status.gained / g.status.needed,
                              tone: g.status.met ? "good" : undefined,
                            },
                          ]}
                          label={`${g.status.gained} of ${g.status.needed} points`}
                        />
                      ) : null}
                    </span>
                  }
                  end={
                    <Chip
                      tone={
                        g.status?.met
                          ? "good"
                          : g.status?.none
                            ? undefined
                            : g.status?.baseline
                              ? "warn"
                              : undefined
                      }
                    >
                      {g.status?.met
                        ? "Met"
                        : g.status?.none
                          ? "No target"
                          : g.status?.baseline
                            ? `+${g.status.gained} of +${g.status.needed}`
                            : "No start"}
                    </Chip>
                  }
                />
              ))}
            </Rows>
          )}
        </Pane>
      )}
    </div>
  );
}
