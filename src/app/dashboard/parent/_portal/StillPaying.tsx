"use client";

// Account: running plans this parent pays for whose student is not connected to them (paying-actions.ts). Shown
// with no child connected too: the card goes on being charged after a disconnect. Nothing is drawn when there is none.
import { useEffect, useState, useTransition } from "react";
import { UNREAD_WORDS } from "@/app/dashboard/student/_portal/DidntLoad";
import { Group, Row, Say } from "@/app/dashboard/student/_portal/settingsControls";
import { kit } from "@/components/portal-kit/kit";
import { PRO_PLAN } from "@/lib/marketing/offer";
import type { StillPaying as Plan } from "@/lib/parent/still-paying";
import { openPaidPlanAction, stillPayingAction } from "../paying-actions";
import { useParent } from "./context";
import styles from "./styles";

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

/** `home`: outside Account, whose page gives a group its heading. */
export function StillPaying({ home = false }: { home?: boolean }) {
  const { data, say } = useParent();
  const [plans, setPlans] = useState<Plan[] | null>([]);
  const [opening, start] = useTransition();
  // read again when a child is connected or disconnected
  const connected = data.children.map((c) => c.id).join();
  useEffect(() => {
    let live = true;
    stillPayingAction(connected ? connected.split(",") : [])
      .catch(() => null)
      .then((r) => live && setPlans(r));
    return () => {
      live = false;
    };
  }, [connected]);
  if (plans?.length === 0) return null;
  const open = (id: string) =>
    start(async () => {
      const r = await openPaidPlanAction(id).catch(() => ({
        ok: false as const,
        text: "Stripe couldn't open billing. Try again in a minute.",
      }));
      if (r.ok) window.location.assign(r.url);
      else say(r.text, false);
    });
  const list = (
    <Group title="Plans you pay for">
      {plans ? (
        plans.map((p) => (
          <Row
            key={p.id}
            name={`${PRO_PLAN.name} for ${p.studentFirstName ?? "a student"}`}
            note={
              p.at
                ? p.ends
                  ? `Ends ${day(p.at)}`
                  : `Next payment ${p.amount ? `${p.amount} on ` : ""}${day(p.at)}${p.until ? `. Billed until it ends on ${day(p.until)}` : ""}`
                : undefined
            }
          >
            <button
              type="button"
              className={kit.quiet}
              aria-busy={opening || undefined}
              disabled={opening}
              onClick={() => open(p.id)}
            >
              {p.ends ? "Card and invoices" : "Card or cancel"}
            </button>
          </Row>
        ))
      ) : (
        <Say tone="problem">{UNREAD_WORDS}</Say>
      )}
    </Group>
  );
  return home ? <div className={styles.paying}>{list}</div> : list;
}
