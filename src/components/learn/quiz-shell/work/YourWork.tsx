"use client";
// What the student did, at the top of the explanation (founder, 2026-12-24: his pick of three, "line by
// line"). Each piece as it was read, wherever they did it; the mistake is tinted, with what it should have
// been. When nothing can be said for sure, it says so. A line read wrong can be tapped and put right.
import { useId, useState } from "react";
import type { Judged, Piece } from "@/lib/quiz/check-work/pieces";
import { uncolored } from "@/lib/explanations/guide";
import { raisePowers } from "@/lib/quiz/tidy-math";
import MathText from "../../MathText";
import panel from "../explain/panel.module.css";
import { fromTyped, toTyped } from "./typed-line";
import type { WorkCheck, WorkDone, WorkPieces } from "./work-state";
import styles from "./your-work.module.css";

const WHERE: Partial<Record<Piece["from"], string>> = {
  erased: "Erased",
  figure: "On the figure",
  calculator: "Calculator",
  deleted: "Calculator, deleted",
};
const tex = (s: string) => `\\(${s}\\)`;
const rightOf = (math: string) => /(?:=|\\sim(?![a-z])|~)([^=~]*)$/.exec(math)?.[1].trim() ?? "";

function saysOf(p: Judged, wrong: Judged | undefined): string {
  if (p.is === "right") return "Right";
  if (p.is === "after") return wrong ? `Comes from ${tex(wrong.math)}` : "";
  if (p.is === "unsure") return p.means ? `This is ${p.means}` : "Not checked";
  const own = p.say ? ` ${uncolored(p.say)}` : "";
  if (!p.should) return `This does not match the question.${own}`;
  if ("given" in p.should) return `The question has ${tex(p.should.given)}.`;
  const { left, right } = p.should;
  return `${tex(left)} is ${tex(right)} here, not ${tex(rightOf(p.math))}.${own}`;
}

/** "the x-coordinate", with the x as math. */
const axis = (s: string) => s.replace(/\b([xy])-/g, (_, a: string) => `${tex(a)}-`);

/** What is said of the whole, when no single line is the mistake. */
function wholeOf({ found, read, unread }: WorkDone, more: boolean): string | null {
  if (found.pieces.some((p) => p.is === "wrong")) return null;
  if (found.point)
    return `Your answer is ${axis(found.point.read)}. The question asks for ${axis(found.point.asked)}.`;
  if (found.pieces.some((p) => p.is === "right"))
    return `Every line we could check is right.${more ? " The mistake is explained below." : ""}`;
  if (unread && !read.length && !found.pieces.length) return null;
  return "We couldn't find the mistake in your work.";
}

const UNREAD = {
  limit: "You have used today's handwriting checks. They start again tomorrow.",
  error: "We couldn't read your writing this time.",
} as const;

export function YourWork({ work, explained }: { work: WorkCheck; explained: boolean }) {
  const { state, done } = work;
  const [fixing, setFixing] = useState<number | null>(null);
  const field = useId();
  const busy = state === "checking";
  const again = state === "failed" || done?.unread === "error";
  const button = (!done || again) && (
    <button type="button" className={styles.check} disabled={busy} onClick={work.check}>
      {busy ? "Checking" : again ? "Try again" : "Check my work"}
    </button>
  );
  const wrong = done?.found.pieces.find((p) => p.is === "wrong");
  const whole = done && wholeOf(done, explained);
  const readAt = (p: Judged) =>
    done?.read.findIndex((r) => r.math === p.math && r.from === p.from) ?? -1;
  const fix = (at: number, text: string) => {
    const math = fromTyped(text);
    const pieces = (done?.read ?? []).flatMap((p, i) =>
      i !== at ? [p] : math ? [{ ...p, math }] : []
    ) as WorkPieces;
    setFixing(null);
    if (math !== done?.read[at]?.math) work.correct(pieces);
  };

  return (
    <section aria-busy={busy} data-your-work="">
      <div className={panel.row}>
        <h5>Your work</h5>
        {button}
      </div>
      <div role="status">
        {state === "failed" && <p>Your work couldn&apos;t be checked. Please try again.</p>}
        {done?.urgent && <p>{done.urgent}</p>}
        {done?.unread && <p>{UNREAD[done.unread]}</p>}
        {whole && (
          <p>
            <MathText text={whole} />
          </p>
        )}
        {done?.drawing && !wrong && <p>{done.drawing}</p>}
      </div>
      {!!done?.found.pieces.length && !done.urgent && (
        <ul className={styles.lines} data-busy={busy || undefined}>
          {done.found.pieces.map((p, i) => {
            const at = readAt(p);
            const where = WHERE[p.from];
            const line = (
              <>
                <span className={styles.math}>
                  <MathText text={tex(raisePowers(p.math))} />
                  {where && <small>{where}</small>}
                </span>
                <span>
                  <MathText text={saysOf(p, wrong)} />
                </span>
              </>
            );
            return (
              <li key={`${i}-${p.math}`} data-is={p.is}>
                {at < 0 ? (
                  <div className={styles.line}>{line}</div>
                ) : fixing === at ? (
                  <form
                    className={styles.fix}
                    onSubmit={(e) => {
                      e.preventDefault();
                      fix(at, String(new FormData(e.currentTarget).get("line") ?? ""));
                    }}
                  >
                    <label htmlFor={field}>What you wrote</label>
                    <input
                      id={field}
                      name="line"
                      defaultValue={toTyped(p.math)}
                      maxLength={200}
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key !== "Escape") return;
                        e.stopPropagation();
                        setFixing(null);
                      }}
                    />
                    <button type="submit">Check again</button>
                  </form>
                ) : (
                  <button
                    type="button"
                    className={styles.line}
                    disabled={busy}
                    onClick={() => setFixing(at)}
                  >
                    {line}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!!done?.read.length && !done.urgent && fixing === null && (
        <p className={styles.note}>If we read a line wrong, tap that line to fix it.</p>
      )}
    </section>
  );
}
