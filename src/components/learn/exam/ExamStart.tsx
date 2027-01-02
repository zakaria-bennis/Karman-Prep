"use client";
// The start of a full-length exam (founder, 2026-11-20): the module plan and its times, the reference
// sheet, a checklist, the rules and the time available, then a get-ready screen. Pressing Start begins
// the exam and its clock. Calm, professional and focused. Never reachable when the week's three exams
// are used or a class or session is today (the page checks that on the server before this renders).
import { useEffect, useRef, useState } from "react";
import { Karman } from "@/components/portal/karman/Karman";
import { Go } from "@/components/quiz-flows/FlowStage";
import { ReferenceSheet } from "@/components/learn/quiz-shell/ReferenceSheet";
import type { StartInfo } from "@/lib/exams/service";
import { examName, isPlacement } from "@/lib/exams/placement";
import s from "./exam.module.css";

// (founder, 2026-11-28: the checklist comes already ticked; his words for both lists)
/** Not said to a student who is taking the exam on their phone (exam.module.css hides it there). */
const PHONE = "Put your phone away";
/** The exam and its break, to the half hour above: "2½" at standard time, "3½" with 1.5x, "5" with 2x. */
const hoursOf = (info: StartInfo) => {
  const halves = Math.ceil((info.modules.reduce((sum, m) => sum + m.minutes, 0) + 10) / 30);
  return `${Math.floor(halves / 2)}${halves % 2 ? "½" : ""}`;
};
/** A second Enter meant for Continue must not start the exam's clock. */
const STRAY_MS = 1500;
const CHECKLIST = [
  "Device charged with a steady connection",
  "Scratch paper and a pencil",
  PHONE,
  "Calculator and reference sheet are built into the exam",
];

const RULES = [
  "Each module has its own timer. When it ends, your answers are unable to be changed.",
  "Module 2 dynamically alters its difficulty based on your performance in Module 1.",
  "You are able to move between questions and mark any for review.",
  "Once a module is submitted or time runs out, answers are finalized.",
  "A 10-minute break follows Reading and Writing.",
  "The clock continues running if you leave the page.",
  "Do not switch tabs or applications while your exam is running.",
];

export function ExamStart({
  info,
  onStart,
  busy,
  error,
  leading,
}: {
  info: StartInfo;
  onStart(): void;
  busy: boolean;
  error: string | null;
  /** Another exam is running: said on the way back to it. */
  leading?: string | null;
}) {
  const [ready, setReady] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const extra = info.accommodation > 1;

  // Start says "Enter": it begins the exam wherever the keyboard is, and the keyboard comes along to this page
  const start = useRef(onStart);
  useEffect(() => {
    start.current = onStart;
  });
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (ready) title.current?.focus({ preventScroll: true });
  }, [ready]);
  useEffect(() => {
    if (!ready || busy) return;
    const since = Date.now();
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== "Enter" || ev.repeat || Date.now() - since < STRAY_MS) return;
      if ((ev.target as Element).closest?.("a, button")) return;
      start.current();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [ready, busy]);

  if (ready)
    return (
      <section className={`${s.pane} ${s.narrow} ${s.center} ${s.rise}`} aria-labelledby="ready">
        {/* Karman takes the breath with them, in the middle of the slow light */}
        <div className={s.calm}>
          <div className={s.breath} aria-hidden="true" />
          <Karman feeling="calm" size={150} narrow={140} />
        </div>
        <div className={s.head}>
          <h1 id="ready" ref={title} tabIndex={-1} style={{ outline: "none" }} className={s.title}>
            Get ready
          </h1>
          <p className={s.lead}>
            Take a breath. Start begins Reading and Writing Module 1 and its{" "}
            {`${info.modules[0].minutes}\u2011minute clock.`}
          </p>
        </div>
        {error && <p className={s.error}>{error}</p>}
        {leading && (
          <p className={s.lead} role="status">
            {leading}
          </p>
        )}
        <div className={s.actions}>
          <button type="button" className={s.quiet} onClick={() => setReady(false)} disabled={busy}>
            Back
          </button>
          <Go onClick={onStart} busy={busy} hint="Enter">
            Start
          </Go>
        </div>
      </section>
    );

  return (
    <section className={`${s.pane} ${s.start} ${s.rise}`} aria-labelledby="start">
      <div className={s.head}>
        <h1 id="start" className={s.title}>
          {examName(info.form)}
        </h1>
        {isPlacement(info.form) ? null : (
          <p className={s.lead}>
            {info.opensWith === "test-switch"
              ? "Open by the test switch. "
              : `Exam ${info.week.used + 1} of ${info.week.limit} this week. `}
            Once started, it runs its full time.
          </p>
        )}
      </div>

      <div className={s.split}>
        <div className={s.block}>
          <h2 className={s.label}>The plan</h2>
          <div className={s.plan}>
            {info.modules.map((m, i) => (
              <div key={m.key}>
                {i === 2 && (
                  <div className={`${s.row} ${s.rowBreak}`}>
                    <span>Break</span>
                    <span />
                    <span>10 min</span>
                  </div>
                )}
                <div className={s.row}>
                  <span className={s.rowName}>{m.title}</span>
                  <span className={s.rowMeta}>{m.questions} questions</span>
                  <span>{m.minutes} min</span>
                </div>
              </div>
            ))}
          </div>
          {extra ? <p className={s.total}>With your extra time</p> : null}
          <button type="button" className={s.quiet} onClick={() => sheet.current?.showModal()}>
            Reference sheet
          </button>
        </div>

        <div className={s.block}>
          <h2 className={s.label}>Checklist</h2>
          <ul className={s.checks}>
            {[`A quiet place for about ${hoursOf(info)} hours`, ...CHECKLIST].map((line) => (
              <li key={line} data-phone={line === PHONE || undefined}>
                <label className={s.check}>
                  <input type="checkbox" defaultChecked />
                  <span>{line}</span>
                </label>
              </li>
            ))}
          </ul>
          <h2 className={s.label}>Rules</h2>
          <ul className={s.rules}>
            {RULES.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className={s.actions}>
        <Go onClick={() => setReady(true)}>Continue</Go>
      </div>

      <dialog ref={sheet} className={s.sheet} aria-label="Reference sheet">
        <div className={s.sheetTop}>
          <strong>Reference sheet</strong>
          <button type="button" className={s.quiet} onClick={() => sheet.current?.close()}>
            Close
          </button>
        </div>
        <ReferenceSheet />
      </dialog>
    </section>
  );
}
