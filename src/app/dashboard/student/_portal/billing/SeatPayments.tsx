"use client";

// Settings, Plan: a student who paid for their own Cohort seat sees what is still to come and opens the card it is
// taken from. Nothing for anyone else (seat-payment-actions.ts).
import { useEffect, useState, useTransition } from "react";
import type { SeatReceipt } from "@/lib/parent/view";
import { actionSeatBilling, actionSeatPayments } from "@/lib/portal/seat-payment-actions";
import { cancelSeat } from "@/lib/reserve/later-words";
import kit from "@/components/portal-kit/kit.module.css";
import { dayOf, money } from "./words";
import { Group, Row, Say } from "../settingsControls";

export function SeatPayments() {
  const [seat, setSeat] = useState<{ toCome: string | null; receipts: SeatReceipt[] } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [opening, start] = useTransition();
  useEffect(() => {
    let live = true;
    actionSeatPayments()
      .then((r) => live && (r.ok ? setSeat(r.seat) : setProblem(r.error)))
      .catch(() => live && setProblem("Your Cohort payments didn't load. Try again in a moment."));
    return () => {
      live = false;
    };
  }, []);
  if (!seat && !problem) return null;
  return (
    <Group title="Cohort payments">
      {seat && (
        <Row
          name={seat.toCome ? "Card for the Cohort payments" : "Paid"}
          note={[seat.toCome, cancelSeat(!!seat.toCome)].filter(Boolean).join(" ")}
        >
          <button
            type="button"
            className={kit.quiet}
            aria-busy={opening || undefined}
            disabled={opening}
            onClick={() =>
              start(async () => {
                setProblem(null);
                const r = await actionSeatBilling().catch(() => null);
                if (r?.ok) window.location.assign(r.url);
                else setProblem(r?.error ?? "Stripe couldn't open billing. Try again in a minute.");
              })
            }
          >
            Card and invoices
          </button>
        </Row>
      )}
      {seat?.receipts.map((r) => (
        <Row key={r.id} name={money(r.cents)} note={dayOf(r.at)}>
          {r.url && (
            <a className={kit.quiet} href={r.url} target="_blank" rel="noreferrer">
              Receipt
            </a>
          )}
        </Row>
      ))}
      {problem && <Say tone="problem">{problem}</Say>}
    </Group>
  );
}
