"use client";
// The explanation beside the question: why their choice is wrong, then how to solve it, a part at a time.
// Every part can be tapped, and the piece of the question it talks about lights up.
import { motion } from "framer-motion";
import { useCallback, useRef, useState } from "react";
import MathText from "@/components/learn/MathText";
import { CalculatorWalk } from "@/components/learn/quiz-shell/explain/CalculatorWalk";
import { useShellMotion } from "@/components/learn/quiz-shell/motion";
import { AgainCard } from "./icons";
import styles from "./panel.module.css";
import type { Way } from "./use-way";

const LENS = { type: "spring", stiffness: 520, damping: 42 } as const;

function Tray<T extends string>({
  id,
  label,
  options,
  value,
  onPick,
}: {
  id: string;
  label: string;
  options: readonly { value: T; label: string; says?: string }[];
  value: T | null;
  onPick(value: T): void;
}) {
  return (
    <div className={styles.tray} role="group" aria-label={label} data-tray={id}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-label={o.says}
          aria-pressed={o.value === value}
          onClick={() => onPick(o.value)}
        >
          {o.value === value && <motion.i layoutId={`lens-${id}`} transition={LENS} />}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

function Why({ way }: { way: Way }) {
  const { lesson, letter, stop } = way;
  if (!letter) return null;
  const letters = Object.keys(lesson.wrong);
  return (
    <section>
      <div className={styles.row}>
        <h5>Why {letter} is wrong</h5>
        <Tray
          id="letters"
          label="Wrong choices"
          value={letter}
          options={letters.map((l) => ({ value: l, label: l, says: `Why ${l} is wrong` }))}
          onPick={way.about}
        />
      </div>
      <button
        type="button"
        className={styles.part}
        data-tone="bad"
        aria-pressed={stop === 0}
        onClick={() => way.go(0)}
      >
        <Said>{lesson.wrong[letter].say}</Said>
      </button>
    </section>
  );
}

/** What a step says; {1:these words} take the color of the part they are about. */
function Said({ children: text }: { children: string }) {
  return text.split(/(\{[123]:[^}]+\})/).map((bit, i) => {
    const [, tint, words] = bit.match(/^\{([123]):([^}]+)\}$/) ?? [];
    return words ? (
      <mark key={i} className={styles.tinted} data-tint={tint}>
        <MathText text={words} />
      </mark>
    ) : (
      <MathText key={i} text={bit} />
    );
  });
}

/** On a phone the choices are out of sight while this is read, so a step brings them: what is left of
 *  short ones in a line, or the words of the long ones that this step is about. */
function Left({ way, stop }: { way: Way; stop: number }) {
  const { choices, sample, stops } = way.lesson;
  const { out = [], tint } = stops[stop];
  // a comma that every choice ends with says nothing here; one that only some have is the point
  const same = sample.choices.every((c) => c.endsWith(","));
  const short = (c: string) => (same ? c.slice(0, -1) : c);
  if (!choices)
    return (
      <span className={styles.left}>
        {sample.choices.map((c, i) =>
          out.includes("ABCD"[i]) ? <s key={c}>{short(c)}</s> : <b key={c}>{short(c)}</b>
        )}
      </span>
    );
  const gone = stops[stop - 1]?.out;
  const was = stops[stop - 1]?.tint;
  return (
    <span className={styles.found}>
      {Object.entries(choices).map(([l, pieces]) => {
        const news = pieces.filter(
          (p) => "id" in p && p.id && tint?.[p.id] && tint[p.id] !== was?.[p.id]
        );
        return gone?.includes(l) || !news.length ? null : (
          <span key={l}>
            <b>{l}</b>
            <span>
              {news.map(
                (p, n) =>
                  "id" in p &&
                  p.id && (
                    <span key={p.id}>
                      {n > 0 && " … "}
                      <mark className={styles.tinted} data-tint={tint?.[p.id]}>
                        {p.t}
                      </mark>
                    </span>
                  )
              )}
            </span>
          </span>
        );
      })}
    </span>
  );
}

function Solve({ way }: { way: Way }) {
  const { reduced } = useShellMotion();
  const { stops } = way.lesson;
  const math = stops.some((s) => s.math);
  return (
    <section>
      <div className={styles.row}>
        <h5>Solution</h5>
      </div>
      <ol className={styles.parts} data-math={math || undefined}>
        {stops.map((s, i) => (
          <li key={s.say}>
            <button
              type="button"
              className={styles.part}
              data-tone="good"
              aria-pressed={way.stop === i + 1}
              onClick={(e) => {
                way.go(i + 1);
                // the whole step is read, so it comes clear of the fade at the foot
                e.currentTarget.scrollIntoView({
                  block: "nearest",
                  behavior: reduced ? "auto" : "smooth",
                });
              }}
            >
              {s.math && (
                <span className={styles.math}>
                  {s.math.includes("\\(") ? (
                    <Said>{s.math}</Said>
                  ) : (
                    <MathText text={`\\(${s.math}\\)`} />
                  )}
                </span>
              )}
              <span>
                {s.lead && <b className={styles.lead}>{s.lead}</b>}
                <Said>{s.say}</Said>
              </span>
              {s.out && <Left way={way} stop={i} />}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Ask() {
  const [text, setText] = useState("");
  return (
    <form className={styles.ask} onSubmit={(e) => e.preventDefault()}>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.stopPropagation()}
        placeholder="Ask about this question"
        aria-label="Ask about this question"
      />
      <button type="submit" aria-label="Ask" disabled={!text.trim()}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M12 19V5.500M6 11.500l6-6 6 6" />
        </svg>
      </button>
    </form>
  );
}

/** Last, and always in reach. The card turns over, and the new question is on the other side. */
function Again({ onAgain }: { onAgain?(): void }) {
  const [flips, setFlips] = useState(0);
  return (
    <button
      type="button"
      className={styles.again}
      onClick={() => {
        setFlips((n) => n + 1);
        if (onAgain) window.setTimeout(onAgain, 420);
      }}
    >
      <motion.span
        className={styles.card}
        initial={false}
        animate={{ rotateY: flips * 180, rotateZ: 9 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <AgainCard />
      </motion.span>
      <span className={styles.words}>
        <b>Try one like it</b>
        <small>A new question, same idea</small>
      </span>
    </button>
  );
}

export function Panel({ way, onAgain }: { way: Way; onAgain?(): void }) {
  const { lesson } = way;
  const { reduced } = useShellMotion();
  const [keys, setKeys] = useState(!!lesson.calculator);
  const { setLine } = way;
  const typing = useRef<HTMLDivElement>(null);
  const onLine = useCallback(
    (typed: number) => {
      setLine(typed);
      // on a phone the second line is typed below the panel's edge, so the panel follows it
      if (typed === 2 && matchMedia("(max-width: 700px)").matches)
        typing.current?.scrollIntoView({
          block: "end",
          behavior: reduced ? "auto" : "smooth",
        });
    },
    [setLine, reduced]
  );
  return (
    <div className={styles.stack} data-keys={keys || undefined}>
      <div className={styles.glass}>
        <header className={styles.head}>
          <h4>Explanation</h4>
          {lesson.calculator ? (
            <Tray
              id="ways"
              label="Ways to solve it"
              value={keys ? "keys" : "hand"}
              options={[
                { value: "keys", label: "Calculator" },
                { value: "hand", label: "By hand" },
              ]}
              onPick={(v) => setKeys(v === "keys")}
            />
          ) : (
            // said until the first tap; its place stays, so nothing under it moves
            <p className={styles.hint} data-said={way.touched || undefined}>
              Tap a step to highlight that part of the question
            </p>
          )}
        </header>
        <div className={styles.body}>
          <Why way={way} />
          {keys && lesson.calculator ? (
            <div ref={typing} className={styles.keys}>
              <CalculatorWalk
                lines={lesson.calculator}
                auto
                onLine={onLine}
                words={(text) => <Said>{text}</Said>}
              />
            </div>
          ) : (
            <>
              <Solve way={way} />
              <section>
                <div className={styles.row}>
                  <h5>Next time</h5>
                </div>
                <p>
                  <MathText text={lesson.next} />
                </p>
              </section>
            </>
          )}
        </div>
      </div>
      <Again onAgain={onAgain} />
      <Ask />
    </div>
  );
}
