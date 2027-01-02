"use client";

// "Possible academic dishonesty detected" at the top of a tutor's student page (founder,
// 2026-12-16: "don't beat around the bush, be very clear"). The student's name, at most three lines
// of evidence, "See the questions" and "Not an issue". It appears only when the bar in
// src/lib/integrity/verdict.ts is met; nothing is drawn while it loads, when it fails, or when there
// is nothing to tell. Students and parents never see it, and it changes nothing for the student.
import { useEffect, useState } from "react";
import type { Dishonesty as Card } from "@/lib/integrity/load";
import type { Shown } from "@/lib/integrity/signals";
import { actionDishonesty, actionDismissDishonesty } from "./dishonesty-actions";
import { Says, Sheet } from "./Bits";
import { say } from "./keptFocus";
import { useTutor } from "./tutorData";
import kit from "@/components/portal-kit/kit.module.css";
import t from "./tutor.module.css";
import d from "./dishonesty.module.css";

const day = (ms: number) =>
  new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const secs = (ms: number | null) =>
  ms === null ? "No time kept" : `${Math.round(ms / 100) / 10}s`;

function Row({ s }: { s: Shown }) {
  return (
    <li className={d.q}>
      <span className={d.what}>
        {/* short enough for one line on a phone: the part and skill go on the line below */}
        <b>
          {s.set}, {day(s.at)}, Q{s.number}
        </b>
        <span>
          {[s.part, s.skill, s.level ? `level ${s.level}` : null].filter(Boolean).join(", ")}
        </span>
        {s.opening && <q>{s.opening}</q>}
      </span>
      <span className={d.times}>
        <b data-right={s.right}>{s.right ? "Right" : `Wrong, ${s.answer}`}</b>
        <span className={d.took}>{secs(s.ms)}</span>
        {s.compare && <span>{s.compare}</span>}
      </span>
    </li>
  );
}

export function Dishonesty({ clerkId, cohortId }: { clerkId: string; cohortId: string | null }) {
  const data = useTutor();
  const [card, setCard] = useState<Card | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    actionDishonesty({ clerkId, cohortId })
      .then((r) => live && setCard(r.ok ? r.value : null))
      .catch(() => live && setCard(null));
    return () => {
      live = false;
    };
  }, [clerkId, cohortId]);
  if (!card) return null;

  const dismiss = async () => {
    setError(null);
    const r = await actionDismissDishonesty({ clerkId, through: card.latest }).catch(() => null);
    if (!r?.ok) return setError(r?.error ?? "That didn't save. Try again.");
    setCard(null);
    say("Marked as not an issue.");
  };

  return (
    <>
      <section className={`${t.glass} ${d.card}`} aria-labelledby="dishonesty">
        <h2 id="dishonesty">Possible academic dishonesty detected</h2>
        <p className={d.name}>{card.name}</p>
        {card.dismissed.length > 0 && (
          <p className={d.dismissed}>
            {card.dismissed.map((x) => `Not an issue: ${x.by}, ${day(x.at)}`).join("; ")}
          </p>
        )}
        <ul className={d.lines}>
          {card.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <div className={d.actions}>
          <button type="button" className={kit.quiet} onClick={() => setOpen(true)}>
            See the questions
          </button>
          {!data.readOnly && (
            <button type="button" className={kit.quiet} onClick={dismiss}>
              Not an issue
            </button>
          )}
          {error && <span className={t.err}>{error}</span>}
        </div>
      </section>
      <Sheet open={open} title={card.name} onClose={() => setOpen(false)}>
        <div className={d.all}>
          <Says>{`Questions ${card.name} answered`}</Says>
          {card.findings.map((f) => (
            <section key={f.kind} aria-label={f.line}>
              <h3>{f.line}</h3>
              <ul>
                {f.shown.map((s, i) => (
                  <Row key={`${s.questionId}-${i}`} s={s} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Sheet>
    </>
  );
}
