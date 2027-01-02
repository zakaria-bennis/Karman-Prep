"use client";

// How long Pro lasts, on the Plan card (founder, 2026-12-30): another length starts at the next payment, so nobody
// pays twice. Opened in place, as the card form is; the plan's own length takes a waiting change back.
import { useEffect, useRef, useState } from "react";
import { PRO_TERMS, type ProTerm } from "@/lib/marketing/offer";
import { canChangeTerm, planPrice, type BillingView } from "@/lib/portal/billing-model";
import { actionChangeTerm } from "@/lib/portal/term-actions";
import kit from "@/components/portal-kit/kit.module.css";
import { Pick, Row, Say } from "../settingsControls";
import styles from "../settings.module.css";
import own from "./billing.module.css";
import { WORDS, dayOf } from "./words";

const OPTIONS = PRO_TERMS.map((t) => ({
  value: t.term,
  label: planPrice("pro", t.term) ?? t.term,
}));

export function TermChange({
  view,
  child,
  real,
  onChanged,
  onRefused,
}: {
  view: BillingView;
  child?: string;
  real: boolean;
  onChanged: (next: ProTerm | undefined) => Promise<void>;
  /** The server said no: what the page shows may be old. */
  onRefused: () => void;
}) {
  const now = view.nextTerm ?? view.term;
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState(now);
  const [bad, setBad] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const choices = useRef<HTMLDivElement>(null);
  // the button pressed is gone: from a keyboard the next thing is the choices, not the top of the page
  useEffect(() => {
    if (open) choices.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, [open]);
  if (!canChangeTerm(view) || !view.renewsOn) return null;
  const day = dayOf(view.renewsOn);
  const save = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setBad(null);
    try {
      const r = real
        ? await actionChangeTerm({ term, ...(child ? { child } : {}) }).catch(() => null)
        : { ok: true as const };
      if (!r?.ok) {
        setBad(r?.error ?? WORDS.failed);
        return onRefused();
      }
      await onChanged(term === view.term ? undefined : (term as ProTerm));
      setOpen(false);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  return (
    <Row
      name={WORDS.length}
      note={
        view.nextTerm ? WORDS.lengthNext(planPrice("pro", view.nextTerm) ?? "", day) : undefined
      }
      below={
        open ? (
          <div ref={choices} className={own.cardForm}>
            <Pick
              label={WORDS.length}
              value={term}
              options={OPTIONS}
              onChange={(t) => t && setTerm(t)}
            />
            <p className={own.small}>
              {view.status === "trialing" ? WORDS.lengthWhenFree(day) : WORDS.lengthWhen(day)}
            </p>
            {view.shorterEnds && term !== "year" && (
              <p className={own.small}>
                {view.shorterEnds} {WORDS.lengthOneWay}
              </p>
            )}
            {bad && <Say tone="problem">{bad}</Say>}
            <div className={styles.pair}>
              <button
                type="button"
                className={kit.quiet}
                disabled={busy}
                onClick={() => (setTerm(now), setOpen(false))}
              >
                {WORDS.neverMind}
              </button>
              <button
                type="button"
                className={kit.go}
                disabled={busy || term === now}
                aria-busy={busy || undefined}
                onClick={() => void save()}
              >
                {WORDS.lengthSave}
              </button>
            </div>
          </div>
        ) : undefined
      }
    >
      {!open && (
        <button type="button" className={kit.quiet} onClick={() => setOpen(true)}>
          {WORDS.lengthChange}
        </button>
      )}
    </Row>
  );
}
