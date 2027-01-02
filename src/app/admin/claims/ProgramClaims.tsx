// The Cohort's and Private's guarantee claims, under Pro's (/admin/claims?tab=pro): each with what was counted
// when it was sent, and the decision under it.
import { Fragment } from "react";
import { calledIn, ofProgramClaim } from "@/lib/admin/portal/apart";
import { monthsInWords } from "@/lib/marketing/number-words";
import { GUARANTEE } from "@/lib/marketing/offer";
import { CHOICES } from "@/lib/guarantee/claim-rules";
import type { GuaranteeClaimForAdmin } from "@/lib/guarantee/claim-store";
import { choseLine, countsLine, freeInstead } from "@/lib/guarantee/claim-words";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { Chip, Empty, Pane, Row, Rows, day, ui, type Tone } from "../_portal/ui";
import ProgramClaimDecision, { AddMonths } from "./ProgramClaimDecision";

const STAGE: Record<GuaranteeClaimForAdmin["status"], [string, Tone]> = {
  submitted: ["Waiting", "warn"],
  approved: ["Approved", "good"],
  refused: ["Refused", undefined],
};

const MONTHS = `${monthsInWords(GUARANTEE.highStartProMonths)} of Pro`;

export default function ProgramClaims({ claims }: { claims: GuaranteeClaimForAdmin[] | null }) {
  const nameOf = calledIn(claims ?? [], ofProgramClaim);
  return (
    <Pane title="Cohort and Private guarantee claims">
      <p className={ui.note}>
        A claim is saved only when the score missed the target, on the right SAT, and no requirement
        was plainly missed. One that says &ldquo;Needs your eye&rdquo; was not judged by those
        rules: its classes or purchases are not simple enough to count alone. Before you approve
        one: check both score reports, that it is the family&rsquo;s first Karman program and paid
        in full or on time, and ask them what they choose. If the SAT is far below the practice
        tests, talk with them first.
      </p>
      {claims === null ? (
        <p className={ui.note}>This list did not load. Try again in a moment.</p>
      ) : claims.length === 0 ? (
        <Empty title="No claims yet">
          When a Cohort or Private student sends a guarantee claim, it shows here.
        </Empty>
      ) : (
        <Rows label="Cohort and Private guarantee claims">
          {claims.map((c) => {
            const [word, tone] = STAGE[c.status];
            return (
              <Fragment key={c.id}>
                <Row
                  href={c.studentId ? `/admin/people/${c.studentId}` : undefined}
                  title={nameOf(c)}
                  detail={[
                    PLAN_NAMES[c.plan],
                    `${c.startScore} to ${c.finalScore} (${c.target ? `target ${c.target}` : `started at ${GUARANTEE.noGuaranteeFrom} or higher`})`,
                    c.finalScore === c.finalRead
                      ? null
                      : `${c.finalScore} was typed by the student, the report ${c.finalRead === null ? "could not be read" : `says ${c.finalRead}`}`,
                    countsLine(c),
                    ...c.behind,
                    c.testDate ? `SAT ${day(c.testDate)}` : null,
                    `sent ${day(c.sentAt)}`,
                    c.remedy ? choseLine(c.remedy, c) : null,
                    c.reason,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  end={<Chip tone={tone}>{word}</Chip>}
                />
                {c.eye.length > 0 && (
                  <li className={ui.rowUnder}>
                    <p>
                      <b>Needs your eye:</b> {c.eye.join("; ")}
                    </p>
                  </li>
                )}
                {c.owesMonths && (
                  <li className={ui.rowUnder}>
                    <AddMonths id={c.id} months={MONTHS} />
                  </li>
                )}
                {c.status === "submitted" && (
                  <li className={ui.rowUnder}>
                    <ProgramClaimDecision
                      id={c.id}
                      who={nameOf(c)}
                      plan={c.plan}
                      result={c.result}
                      remedies={CHOICES[c.result]}
                      free={freeInstead(c.plan)}
                      months={MONTHS}
                    />
                  </li>
                )}
              </Fragment>
            );
          })}
        </Rows>
      )}
    </Pane>
  );
}
