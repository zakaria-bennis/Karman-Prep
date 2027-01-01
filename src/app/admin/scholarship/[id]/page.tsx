// /admin/scholarship/[id]: one scholarship claim. The decision and its money come first, beside what the
// report says and what the automatic check found; the report itself is under them.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { fullName } from "@/lib/admin/portal/db";
import { adminPage } from "@/lib/admin/portal/guard";
import { personName, titled } from "@/lib/admin/portal/titles";
import { COHORT_SCHOLARSHIP } from "@/lib/marketing/offer";
import { centsToDollars, computePayoutSplit } from "@/lib/scholarship/payout-split";
import {
  cohortClaims,
  getClaim,
  getCohort,
  getUserById,
  listEvents,
  toRankInput,
} from "@/lib/scholarship/queries";
import { canApprove, rankClaims } from "@/lib/scholarship/ranking";
import { Avatar, Chip, Facts, Fold, Pane, Row, Rows, day, ui, when } from "../../_portal/ui";
import op from "../../_portal/opens.module.css";
import {
  EVENT_LABEL,
  REASON_LABEL,
  REASON_TONE,
  STATUS_LABEL,
  STATUS_TONE,
  VERDICT_LABEL,
  VERDICT_TONE,
  claimStage,
} from "../labels";
import Decision from "./Decision";
import s from "./claim.module.css";
import { Pill } from "@/components/portal-kit/kit";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const p = await params;
  return titled("Scholarship claim", async () => {
    const claim = z.guid().safeParse(p.id).success ? await getClaim(p.id) : null;
    return claim && personName(claim.user_id);
  });
}
export const dynamic = "force-dynamic";

const nameOf = (
  u: { firstName: string | null; lastName: string | null; email: string | null } | null
) =>
  u ? fullName({ first_name: u.firstName, last_name: u.lastName, email: u.email }) : "A student";

/** One fact about the file, or null when the file does not say. */
function about(m: Record<string, unknown>, key: string): string | null {
  const v = m[key];
  if (v === null || v === undefined || v === "") return null;
  if (Array.isArray(v)) return v.length ? v.join(", ") : "Nothing";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return when(v);
  return String(v);
}

export default async function ClaimPage({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const id = z.guid().safeParse((await params).id);
  if (!id.success) notFound();
  const claim = await getClaim(id.data);
  if (!claim) notFound();

  const [student, cohort, events, siblings] = await Promise.all([
    getUserById(claim.user_id),
    getCohort(claim.cohort_id),
    listEvents(claim.id),
    cohortClaims(claim.cohort_id),
  ]);
  const ranked = rankClaims(siblings.map(toRankInput)).sort(
    (a, b) => (a.rank ?? 999) - (b.rank ?? 999)
  );
  const mine = ranked.find((r) => r.id === claim.id);
  const people = new Map(
    await Promise.all(
      siblings.map(async (x) => [x.id, nameOf(await getUserById(x.user_id))] as const)
    )
  );
  // The claim's share: set at approval, or what approving it now would give (a tie splits it).
  const awardCents = COHORT_SCHOLARSHIP.amount * 100;
  const approval = canApprove(claim.id, siblings.map(toRankInput), awardCents);
  const shareCents = claim.award_cents ?? (approval.ok ? approval.shareCents : awardCents);
  const split = computePayoutSplit({
    awardCents: shareCents,
    cohortPriceCents: COHORT_SCHOLARSHIP.refund * 100,
    paidCents: COHORT_SCHOLARSHIP.refund * 100,
    refundedElsewhereCents: 0,
  });
  const stage = claimStage(claim);
  const stageOf = new Map(siblings.map((x) => [x.id, claimStage(x)]));
  const name = nameOf(student);
  const report = `/admin/scholarship/${claim.id}/report`;
  const typed =
    claim.declared_total_score !== null &&
    `${claim.declared_total_score}${claim.declared_test_date ? `, ${day(claim.declared_test_date)}` : ""}`;
  const m = claim.check_metadata;
  const file = (
    [
      ["Made with", [about(m, "producer"), about(m, "creator")].filter(Boolean).join(", ") || null],
      ["Created", about(m, "creationDate")],
      ["Changed", about(m, "modDate")],
      ["Pages", about(m, "pageCount")],
      ["Times saved", about(m, "eofCount")],
      ["Drawn on top", about(m, "annotationSubtypes")],
      ["Fingerprint", claim.report_sha256.slice(0, 16)],
    ] as const
  ).flatMap(([label, value]) => (value ? [{ label, value }] : []));

  return (
    <div className={s.page}>
      <div className={ui.stack}>
        <Pane title={name} action={<Pill tone={STATUS_TONE[stage]}>{STATUS_LABEL[stage]}</Pill>}>
          <div className={s.score}>
            <b>{claim.extracted_total_score ?? claim.declared_total_score ?? "?"}</b>
            <span>
              {cohort?.name ?? "A class that is gone"}
              <small>Sent {when(claim.submitted_at)}</small>
            </span>
            {mine?.rank === 1 && (
              <Pill tone="good">{mine.tied ? "Tied for top" : "Top of the class"}</Pill>
            )}
          </div>
          <Decision
            claimId={claim.id}
            report={claim.report_sha256}
            status={claim.status}
            verdict={claim.check_verdict}
            payoutStatus={claim.payout_status}
            payoutError={claim.payout_error}
            reviewReason={claim.review_reason}
            approveBlock={approval.ok ? null : approval.reason}
            share={centsToDollars(shareCents)}
            tiedWith={approval.ok ? approval.tiedWith : 0}
            refund={centsToDollars(claim.refund_amount_cents ?? split.refundCents)}
            bonus={centsToDollars(claim.bonus_amount_cents ?? split.bonusCents)}
            refundId={claim.stripe_refund_id}
            transfer={
              claim.bonus_paid_on
                ? {
                    paidOn: day(claim.bonus_paid_on),
                    reference: claim.bonus_transfer_reference ?? "",
                  }
                : null
            }
            paidAt={claim.paid_at ? when(claim.paid_at) : null}
          />
        </Pane>

        <div className={s.last}>
          <Pane
            title="Score report"
            action={
              <a className={ui.link} href={report} target="_blank" rel="noreferrer">
                Open it alone
              </a>
            }
          >
            <iframe className={s.report} src={report} title={`Score report from ${name}`} />
          </Pane>
        </div>
      </div>

      <div className={ui.stack}>
        <Pane
          title="Check"
          action={
            claim.check_verdict ? (
              <Pill tone={VERDICT_TONE[claim.check_verdict]}>
                {VERDICT_LABEL[claim.check_verdict]}
              </Pill>
            ) : (
              <Chip>Not run</Chip>
            )
          }
        >
          <Facts
            items={[
              { label: "Name on it", value: claim.extracted_name ?? "Not read" },
              {
                label: "Test day",
                value: claim.extracted_test_date ? day(claim.extracted_test_date) : "Not read",
              },
              { label: "Total", value: claim.extracted_total_score ?? "Not read" },
              { label: "Reading and Writing", value: claim.extracted_rw_score ?? "Not read" },
              { label: "Math", value: claim.extracted_math_score ?? "Not read" },
              ...(typed ? [{ label: "They typed", value: typed }] : []),
            ]}
          />
          {claim.check_reasons.length > 0 && (
            <ul className={s.reasons}>
              {claim.check_reasons.map((r) => (
                <li key={r.code}>
                  <Pill tone={REASON_TONE[r.level]}>{REASON_LABEL[r.level]}</Pill>
                  <span>{r.message}</span>
                </li>
              ))}
            </ul>
          )}
        </Pane>

        {ranked.length > 1 && (
          <Pane title="This class">
            <Rows label="Claims in this class, the top score first">
              {ranked.map((r) => {
                const at = stageOf.get(r.id) ?? "submitted";
                return (
                  <Row
                    key={r.id}
                    href={r.id === claim.id ? undefined : `/admin/scholarship/${r.id}`}
                    lead={<Avatar name={people.get(r.id) ?? "?"} />}
                    title={people.get(r.id)}
                    detail={`${r.score ?? "No score"}${r.score && !r.scoreVerified ? ", typed, not read" : ""}`}
                    end={<Pill tone={STATUS_TONE[at]}>{STATUS_LABEL[at]}</Pill>}
                  />
                );
              })}
            </Rows>
          </Pane>
        )}

        <Fold title="History" hint={events.length || undefined}>
          <dl className={op.facts}>
            {events.map((e) => (
              <div key={e.id}>
                <dt>{when(e.created_at)}</dt>
                <dd>
                  {EVENT_LABEL[e.kind] ?? e.kind}
                  {typeof e.detail.reason === "string" && `: ${e.detail.reason}`}
                  {typeof e.detail.error === "string" && `: ${e.detail.error}`}
                  {typeof e.detail.verdict === "string" &&
                    `: ${VERDICT_LABEL[e.detail.verdict] ?? e.detail.verdict}`}
                </dd>
              </div>
            ))}
          </dl>
        </Fold>
        <Fold title="The file">
          <Facts items={file} />
        </Fold>
      </div>
    </div>
  );
}
