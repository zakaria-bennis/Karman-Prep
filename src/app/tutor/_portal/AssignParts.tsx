"use client";

// The pieces of the Assign screen (Assign.tsx): two letters set in the optical middle of a circle, a
// box whose check draws itself in and out, the picker of the twenty exams tinted by level, and the
// stamp with confetti once work is assigned (founder, 2026-12-19: "we should celebrate assignments
// being assigned").
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { examLevel, examName, LEVEL_NAME, shownNumber } from "@/lib/exams/placement";
import { initials, type AssignGroup } from "@/lib/tutor-portal/assign-view";
import { Sheet, byArrow } from "./Bits";
import a from "./assign.module.css";
import kit from "@/components/portal-kit/kit.module.css";

/** A class's numbers: its latest exam, or how many they are. */
export const classFacts = ({ lastForm, average, finished }: AssignGroup, of: number) =>
  lastForm !== null
    ? ([
        [average ?? "None", `${examName(lastForm, true)} average`],
        [`${finished} of ${of}`, `finished ${examName(lastForm, true)}`],
      ] as const)
    : ([
        [average ?? "None", "Exams taken"],
        [of, "Students"],
      ] as const);

/** Numbers in a row, each over what it is. */
export const Facts = ({ of }: { of: readonly (readonly [string | number, string])[] }) => (
  <div className={a.facts}>
    {of.map(([value, name]) => (
      <div key={name} className={a.fact}>
        <b>{value}</b>
        <span>{name}</span>
      </div>
    ))}
  </div>
);

/**
 * Two letters in a circle, centered by their ink and not by their box (founder, 2026-12-19: "letters
 * are not optically centered in circles... very important"). A letter's box leaves room for accents
 * and tails the letters do not have, so centering the box sets "LM" a little low and to one side.
 * The ink is measured once the portal's font is ready, and the text is placed so the middle of the
 * ink is the middle of the circle. Until then it sits where the box's middle puts it.
 */
export function Initials({
  name,
  size = 40,
  all = false,
}: {
  name: string;
  size?: number;
  all?: boolean;
}) {
  const text = all ? "All" : initials(name);
  const ref = useRef<SVGTextElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let live = true;
    const measure = () => {
      if (!live || !ref.current) return;
      const css = getComputedStyle(ref.current);
      const pen = document.createElement("canvas").getContext("2d");
      if (!pen) return;
      pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      const m = pen.measureText(text);
      // the ink runs from -left to +right of the text's start, and from -ascent to +descent of its
      // baseline; its middle goes to the middle of the circle
      setAt({
        x: size / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
        y: size / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
      });
    };
    measure();
    // the web font may arrive after the first paint: measure again with the real letters
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [text, size]);
  return (
    <svg
      className={a.ini}
      data-all={all || undefined}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
    >
      <circle cx={size / 2} cy={size / 2} r={size / 2} />
      <text
        ref={ref}
        x={at ? at.x : size / 2}
        y={at ? at.y : size / 2}
        textAnchor={at ? "start" : "middle"}
        dominantBaseline={at ? "alphabetic" : "central"}
        style={{ fontSize: Math.round(size * 0.34) }}
      >
        {text}
      </text>
    </svg>
  );
}

/** The box of a row that can be ticked. Its check is drawn in, and drawn back out. */
export function Tick({ on }: { on: boolean }) {
  return (
    <span className={a.tick} data-on={on || undefined} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="16" height="16">
        <path d="M6 12.5l4 4 8-9" />
      </svg>
    </span>
  );
}

/** Easy, Medium or Hard as a small tinted word. */
export function LevelPill({ form }: { form: number }) {
  const level = examLevel(form);
  return level ? (
    <span className={a.pill} data-level={level}>
      {LEVEL_NAME[level]}
    </span>
  ) : null;
}

/**
 * The twenty exams, tinted by level: green easy, marigold medium, red hard. One already taken, or
 * one the plan does not open, cannot be picked and says why.
 */
export function ExamPicker({
  open,
  forms,
  taken,
  locked,
  value,
  onPick,
  onClose,
}: {
  open: boolean;
  forms: readonly number[];
  taken: readonly number[];
  locked: readonly number[];
  value: number | null;
  onPick: (form: number) => void;
  onClose: () => void;
}) {
  const [pick, setPick] = useState<number | null>(value);
  useEffect(() => {
    if (open) setPick(value);
  }, [open, value]);
  const isOff = (form: number) => taken.includes(form) || locked.includes(form);
  /** The one Tab stop: the one picked, or the first that can be. */
  const stop = pick !== null && !isOff(pick) ? pick : forms.find((form) => !isOff(form));
  return (
    <Sheet open={open} title="Exam" onClose={onClose}>
      <div className={a.exams} role="radiogroup" aria-label="Exam" onKeyDown={byArrow}>
        {forms.map((form) => {
          const off = taken.includes(form) ? "Taken" : locked.includes(form) ? "Not on plan" : null;
          const level = examLevel(form);
          return (
            <button
              key={form}
              type="button"
              role="radio"
              aria-checked={pick === form}
              tabIndex={form === stop ? 0 : -1}
              data-start={form === stop || undefined}
              aria-label={`${examName(form, true)}, ${off ?? (level ? LEVEL_NAME[level] : "")}`}
              disabled={off !== null}
              className={a.exam}
              data-level={level ?? undefined}
              onClick={() => setPick(form)}
            >
              <b>{shownNumber(form)}</b>
              <span>{off ?? (level ? LEVEL_NAME[level] : "")}</span>
              {pick === form && (
                <i className={a.examTick} aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="13" height="13">
                    <path d="M6 12.5l4 4 8-9" />
                  </svg>
                </i>
              )}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className={kit.go}
        disabled={pick === null}
        onClick={() => {
          if (pick !== null) onPick(pick);
          onClose();
        }}
      >
        {pick === null ? "Pick an exam" : `Use ${examName(pick, true)}`}
      </button>
    </Sheet>
  );
}

const CONFETTI = ["#ffc93c", "#45b48a", "#ff7a59", "#7aa7ff", "#ff5fa2", "#f6f1e7"];
/** The same throw every time: each piece's angle, reach and spin come from its number. */
const pieces = Array.from({ length: 34 }, (_, i) => {
  const turn = (i * 137.5 * Math.PI) / 180;
  const reach = 90 + ((i * 53) % 150);
  return {
    dx: Math.round(Math.cos(turn) * reach),
    up: -Math.round(70 + Math.abs(Math.sin(turn)) * 150),
    r: (i % 2 ? 1 : -1) * (160 + ((i * 71) % 300)),
    delay: (i % 6) * 0.018,
    color: CONFETTI[i % CONFETTI.length],
  };
});

/** A burst of confetti from the middle of its box. Still with reduced motion (assign.module.css). */
export function Confetti() {
  return (
    <div className={a.confetti} aria-hidden="true">
      {pieces.map((p, i) => (
        <i
          key={i}
          style={
            {
              "--dx": `${p.dx}px`,
              "--up": `${p.up}px`,
              "--r": `${p.r}deg`,
              background: p.color,
              animationDelay: `${p.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** The stamp and the confetti, once work is assigned. With reduced motion the stamp is simply
 *  there and nothing flies. */
export function Stamped({
  title,
  lines,
  onMore,
}: {
  title: string;
  lines: string[];
  onMore: () => void;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    more.current?.focus({ preventScroll: true });
    // Assign is pressed at the foot of a long page, and this takes its place at the top
    box.current?.scrollIntoView?.({ block: "nearest" });
  }, []);
  return (
    <div ref={box} className={a.stamped} role="status" aria-labelledby={id}>
      <Confetti />
      <span className={a.stamp} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="48" height="48">
          <path d="M5 12.5l4.5 4.5L19 7" />
        </svg>
      </span>
      <h2 id={id}>{title}</h2>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <button ref={more} type="button" className={kit.quiet} onClick={onMore}>
        Assign more
      </button>
    </div>
  );
}
