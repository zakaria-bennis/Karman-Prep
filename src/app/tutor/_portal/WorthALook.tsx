"use client";

// "Worth a look" on a student's page: patterns in how they answered that their tutor may want to
// ask about (src/lib/integrity/signals.ts). It is evidence, never proof: it changes nothing for
// the student, and students and parents never see it. Nothing is drawn while it loads, when it
// fails, or when there is nothing to show.
import { useEffect, useState } from "react";
import type { Signal } from "@/lib/integrity/signals";
import { actionWorthALook } from "./actions";
import { Chev } from "./Bits";
import t from "./tutor.module.css";
import w from "./worth.module.css";

const day = (ms: number) =>
  new Date(ms).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

export function WorthALook({
  clerkId,
  cohortId,
  first,
}: {
  clerkId: string;
  cohortId: string | null;
  first: string;
}) {
  const [signals, setSignals] = useState<Signal[]>([]);
  useEffect(() => {
    let live = true;
    actionWorthALook({ clerkId, cohortId })
      .then((r) => live && setSignals(r.ok ? r.value : []))
      .catch(() => live && setSignals([]));
    return () => {
      live = false;
    };
  }, [clerkId, cohortId]);
  if (signals.length === 0) return null;

  return (
    <section className={`${t.glass} ${w.worth}`} aria-labelledby="worth">
      <h2 id="worth">Worth a look</h2>
      <p className={w.lead}>
        Patterns in how {first} answered. Something to ask about, not proof. {first} and their
        parents never see this.
      </p>
      <div className={t.rows}>
        {signals.map((s) => (
          <details key={s.kind} className={w.item}>
            <summary className={t.row}>
              <span className={w.text}>
                <b>{s.title}</b>
                <span>{s.summary}</span>
              </span>
              <span className={w.chev}>
                <Chev />
              </span>
            </summary>
            <div className={w.sets}>
              {s.evidence.map((e, i) => (
                <div key={i} className={w.set}>
                  {e.set && (
                    <h3>
                      {e.set}
                      {e.at !== null && <span>{day(e.at)}</span>}
                    </h3>
                  )}
                  <ul>
                    {e.lines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
