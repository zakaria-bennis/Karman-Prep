// /admin/cancel/[checkout]: cancel one Cohort seat before its first class, or one Private package before its
// first session. Says whose it is, what will happen and how much to give back in Stripe; afterwards it keeps
// saying what to give back. Reached from a person's page and from Classes, To place.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminPage } from "@/lib/admin/portal/guard";
import { stripeDashboardUrl, stripeTestMode } from "@/lib/admin/stripe-link";
import { money } from "@/lib/billing/alert-text";
import { readSeat, type SeatView } from "@/lib/billing/cancel-seat";
import { backTotal } from "@/lib/billing/give-back";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import {
  Chip,
  Empty,
  Facts,
  Figure,
  Figures,
  Pane,
  Row,
  Rows,
  day,
  ui,
  when,
} from "../../_portal/ui";
import { CancelForm } from "../CancelForm";

export const metadata: Metadata = { title: "Cancel a seat | Karman admin" };
export const dynamic = "force-dynamic";

/** "class" for a Cohort, "session" for Private: what ends the time for this page. */
const beforeWhat = (s: SeatView) => (s.kind === "cohort" ? "first class" : "first session");

/** The day the amount is worked out from, and the rule, in words. */
function dayLine(s: SeatView): string {
  if (!s.proDay) return "Pro has no opening day yet: the class has no date. Everything goes back.";
  if (!s.proOpen)
    return `Pro opens for this seat on ${day(s.proDay)}. Canceled before that day, everything goes back.`;
  const kept = money(MARCH_PROGRAM.depositAmount * 100);
  return `Pro opened on ${day(s.proDay)}. From that day until the ${beforeWhat(s)}, Karman keeps ${kept}.`;
}

/** What the button does, one short line each. */
function effects(s: SeatView): string[] {
  const lines: string[] = [];
  if (s.kind === "cohort")
    lines.push(
      s.classId
        ? `The seat in ${s.className} is free again.`
        : "The seat is free again. They leave the To place list."
    );
  lines.push(
    s.proOpen
      ? `The ${s.kind === "cohort" ? "Cohort" : "package"} and the Pro that came with it end now.`
      : "The Pro that comes with the seat will not open."
  );
  if (s.toCome)
    lines.push(
      `${s.toCome === 1 ? "The last payment" : `The ${s.toCome} payments`} of ${money(MARCH_PROGRAM.installments.amount * 100)} still to come ${s.toCome === 1 ? "is" : "are"} stopped.`
    );
  if (s.ownPro) lines.push("The Pro plan they pay for on its own stays.");
  if (s.booked)
    lines.push(
      s.booked === 1
        ? "1 session is still booked. This does not call it off. Ask the tutor to."
        : `${s.booked} sessions are still booked. This does not call them off. Ask the tutor to.`
    );
  lines.push("Nobody is emailed. You tell the family.");
  lines.push("The money does not move by itself. You give it back in Stripe.");
  return lines;
}

export default async function CancelPage({ params }: { params: Promise<{ checkout: string }> }) {
  await adminPage();
  const { checkout } = await params;
  let seat: SeatView | null;
  try {
    seat = await readSeat(checkout);
  } catch (e) {
    console.error("[admin/cancel] not read:", e);
    return (
      <Pane title="Cancel a seat">
        <Empty title="This could not be read">
          Stripe or the database did not answer. Nothing was changed. Load the page again in a
          minute.
        </Empty>
      </Pane>
    );
  }
  if (!seat) notFound();
  const s = seat;
  const back = backTotal(s.payments);
  const canceled = s.state === "canceled";
  const live = s.state === "open" || s.state === "halfway";
  const test = stripeTestMode();
  const title = canceled
    ? `${s.student}'s ${s.what} is canceled`
    : `Cancel ${s.student}'s ${s.what}`;

  return (
    <div className={ui.stack}>
      <Pane
        title={title}
        action={
          canceled ? <Chip>Canceled</Chip> : s.state === "no" ? <Chip>Not here</Chip> : undefined
        }
      >
        <Facts
          items={[
            {
              label: "Student",
              value: s.student,
              ...(s.userId ? { href: `/admin/people/${s.userId}` } : {}),
            },
            { label: "Paid by", value: s.family },
            // once canceled they are in no class
            ...(s.kind === "cohort" && !canceled
              ? [
                  { label: "Class", value: s.className ?? "None yet" },
                  { label: "First class", value: s.firstClass ? day(s.firstClass) : "No date yet" },
                ]
              : []),
            ...(s.record
              ? [{ label: "Canceled", value: `${when(s.record.at)}, by ${s.record.by}` }]
              : []),
            ...(s.record?.why ? [{ label: "Why", value: s.record.why }] : []),
          ]}
        />
        {s.why && <p className={ui.note}>{s.why}</p>}
      </Pane>

      {s.state !== "no" && (
        <Pane title="What to give back">
          <Figures n={3}>
            <Figure
              label="Paid"
              value={money(s.payments.reduce((n, p) => n + p.cents, 0))}
              note="Read from Stripe"
            />
            <Figure label="Karman keeps" value={money(s.keptCents)} />
            <Figure
              label="Give back"
              value={money(back)}
              note={canceled ? "You do this in Stripe" : "If you cancel today"}
              tone={back ? "warn" : undefined}
            />
          </Figures>
          <p className={ui.note}>{dayLine(s)}</p>
          {s.payments.length > 0 && (
            <Rows label="Payments">
              {s.payments.map((p) => {
                const url = stripeDashboardUrl(p.id, test);
                return (
                  <Row
                    key={p.id}
                    title={`${p.what}, ${money(p.cents)}`}
                    detail={p.back ? `Give back ${money(p.back)}` : "Nothing to give back"}
                    end={
                      url && (
                        <a className={ui.link} href={url} target="_blank" rel="noreferrer">
                          Open in Stripe
                        </a>
                      )
                    }
                  />
                );
              })}
            </Rows>
          )}
          {canceled && back > 0 && (
            <p className={ui.note}>
              Open the payment in Stripe, press Refund, and type the amount. This page does not know
              whether you have done it: Stripe does.
            </p>
          )}
        </Pane>
      )}

      {live && (
        <Pane title={s.state === "halfway" ? "This stopped halfway" : "What will happen"}>
          {s.state === "halfway" && (
            <p className={ui.note}>
              The payments still to come are stopped, but the seat is not fully off yet. Press the
              button to finish.
            </p>
          )}
          <Rows label="What will happen">
            {effects(s).map((line) => (
              <Row key={line} title={line} />
            ))}
          </Rows>
          <CancelForm
            checkout={s.checkout}
            shownBack={back}
            sure={`Yes, cancel ${s.student}'s ${s.kind === "cohort" ? "seat" : "package"}`}
            halfway={s.state === "halfway"}
          />
        </Pane>
      )}
    </div>
  );
}
