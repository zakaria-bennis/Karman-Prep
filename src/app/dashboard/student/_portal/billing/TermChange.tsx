"use client";

// How long Pro lasts, on the Plan card (founder, 2026-12-30): another length starts at the next payment, so nobody
// pays twice. Opened in place, as the card form is; the plan's own length takes a waiting change back.
import { useRef, useState } from "react";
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
}: {
  view: BillingView;
  child?: string;
  real: boolean;
  onChanged: (next: ProTerm | undefined) => void;
}) {
  const now = view.nextTerm ?? view.term;
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState(now);
  const [bad, setBad] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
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
      if (!r?.ok) return setBad(r?.error ?? WORDS.failed);
      setOpen(false);
      onChanged(term === view.term ? undefined : (term as ProTerm));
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
          <div className={own.cardForm}>
            <Pick
              label={WORDS.length}
              value={term}
              options={OPTIONS}
              onChange={(t) => t && setTerm(t)}
            />
            <p className={own.small}>
              {view.status === "trialing" ? WORDS.lengthWhenFree(day) : WORDS.lengthWhen(day)}
            </p>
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
