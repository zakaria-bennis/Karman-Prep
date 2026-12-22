"use client";

// The For tutors page's opening picture (founder, 2026-12-22: tutors care about preparing faster, a
// smoother session and keeping parents informed, not a price per student): one session with a made-up
// student, before, during and after. It works: what the tutor picks under Before is what During goes
// over and what After tells the parents, drafted by the portal's own writer (tutor-portal/status.ts),
// so the picture can't say what the product doesn't. Words from site-copy.ts section 142.
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { draftStatus } from "@/lib/tutor-portal/status";
import { SESSION } from "./tutor-session";

export interface SessionWords {
  label: string;
  tabs: string[];
  teach: string;
  teachNote: string;
  missed: string;
  show: string;
  next: string;
  picked: string;
  noteTitle: string;
  noteFoot: string;
  sample: string;
}

/** The body of the note to the parents, as [heading, paragraphs]: the portal's draft without its first
 *  part (when the session was) and its signature. */
export function parentNote(picks: readonly number[]): [string, string[]][] {
  const taught = picks.map((i) => SESSION[i].skill);
  const { text } = draftStatus({
    first: "Sam",
    tutorName: "",
    start: "2026-12-05T00:00:00Z",
    end: "2026-12-05T01:00:00Z",
    zone: "UTC",
    covered: taught,
    reviewed: 0,
    priority: SESSION.map((s) => s.skill),
    homework: taught,
    next: null,
  });
  const lines = text.split("\n\n");
  const at = (heading: string) => lines.indexOf(heading);
  return [
    ["Session Summary", lines.slice(at("Session Summary") + 1, at("Next Steps"))],
    ["Next Steps", lines.slice(at("Next Steps") + 1, at("Next Steps") + 2)],
  ];
}

export default function TutorSession({ w }: { w: SessionWords }) {
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const [tab, setTab] = useState(0);
  /** The skills picked, in the order they will be taught. One always stays. */
  const [picks, setPicks] = useState<number[]>([0, 1]);
  const [at, setAt] = useState(0);
  const [shown, setShown] = useState(false);
  const s = SESSION[picks[at] ?? picks[0]];

  const flip = (i: number) => {
    setAt(0);
    setShown(false);
    setPicks((was) =>
      was.includes(i) ? (was.length > 1 ? was.filter((x) => x !== i) : was) : [...was, i]
    );
  };
  const keys = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const to = (tab + step + w.tabs.length) % w.tabs.length;
    setTab(to);
    tabs.current[to]?.focus();
  };
  const panel = (i: number) => ({
    role: "tabpanel",
    id: `${id}p${i}`,
    "aria-labelledby": `${id}t${i}`,
    "data-on": tab === i || undefined,
    inert: tab !== i,
  });

  return (
    <div className="au-sum ts">
      <div className="ts-tabs" role="tablist" aria-label={w.label} onKeyDown={keys}>
        {w.tabs.map((name, i) => (
          <button
            key={name}
            ref={(el) => void (tabs.current[i] = el)}
            type="button"
            role="tab"
            id={`${id}t${i}`}
            aria-controls={`${id}p${i}`}
            aria-selected={tab === i}
            tabIndex={tab === i ? 0 : -1}
            onClick={() => setTab(i)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="ts-panels">
        <div {...panel(0)}>
          <h3>{w.teach}</h3>
          <p className="ts-line">{w.teachNote}</p>
          <ul className="ts-skills">
            {SESSION.map((x, i) => {
              const place = picks.indexOf(i);
              return (
                <li key={x.skill}>
                  <button
                    type="button"
                    aria-pressed={place >= 0}
                    data-section={x.section}
                    onClick={() => flip(i)}
                  >
                    <i aria-hidden="true">{place >= 0 ? place + 1 : ""}</i>
                    <span>
                      <b>{x.skill}</b>
                      <small>{x.says}</small>
                    </span>
                    <em>{w.missed.replace("{n}", `${x.missed}`).replace("{of}", `${x.of}`)}</em>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div {...panel(1)}>
          <h3>{s.skill}</h3>
          <p className="ts-q">{s.question}</p>
          <ol className="ts-choices">
            {s.choices.map((c, i) => (
              <li
                key={c}
                data-way={
                  shown
                    ? i === s.right
                      ? "right"
                      : i === s.picked
                        ? "wrong"
                        : undefined
                    : undefined
                }
              >
                <i aria-hidden="true">{"ABCD"[i]}</i>
                {c}
              </li>
            ))}
          </ol>
          <div className="ts-act">
            <button
              type="button"
              hidden={shown && picks.length === 1}
              className="ts-btn"
              onClick={() => {
                // with one skill picked there is no next question: the button is gone once answered
                if (!shown) return setShown(true);
                setShown(false);
                setAt((at + 1) % picks.length);
              }}
            >
              {shown && picks.length > 1 ? w.next : w.show}
            </button>
            <p className="ts-line" aria-live="polite">
              {shown && (
                <>
                  <b>{w.picked.replace("{x}", "ABCD"[s.picked])}</b> {s.why}
                </>
              )}
            </p>
          </div>
        </div>
        <div {...panel(2)}>
          <h3>{w.noteTitle}</h3>
          <div className="ts-note">
            {parentNote(picks).map(([heading, words]) => (
              <section key={heading}>
                <h4>{heading}</h4>
                {words.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </section>
            ))}
          </div>
          <p className="ts-line">{w.noteFoot}</p>
        </div>
      </div>
      <p className="ts-sample">{w.sample}</p>
    </div>
  );
}
