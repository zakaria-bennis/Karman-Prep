"use client";
// The explanation beside the question (founder, 2026-12-23): why their answer is wrong, then the solution a
// part at a time, then what to do next time. Every part can be tapped, and the piece of the question it
// talks about lights up (MarkLayer). Math opens on the calculator, which types by itself; the work by hand
// is a tap away. "Try one like it" and the tutor stay in reach under it.
import { motion } from "framer-motion";
import { Fragment, useCallback, useMemo, useRef, type ReactNode } from "react";
import { coloredBits, type Guide, type GuideStep, type Part } from "@/lib/explanations/guide";
import { findQuote } from "@/lib/explanations/quotes";
import { holdsWords } from "@/lib/explanations/guide-text";
import { evenSigns, orRows, raisePowers, roomyRows } from "@/lib/quiz/tidy-math";
import { besideUnits, italicWords, italicsOf, withItalics } from "@/lib/quiz/printed-marks";
import { BlankFillContext } from "../../blank-fill";
import MathText from "../../MathText";
import {
  choiceAsPrinted,
  joined,
  mathOf,
  onlyMarksDiffer,
  printedLength,
  shortMath,
  slanted,
  startsWithNumeral,
} from "./choice-words";
import { onlySums } from "./only-sums";
import { WholeChoice } from "./WholeChoice";
import { useShellMotion } from "../motion";
import { CalculatorWalk } from "./CalculatorWalk";
import { useExplained, type Explained } from "./explained";
import styles from "./panel.module.css";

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

/** The titles and names that the question sets in italics. */
function useItalics(): string[] {
  const q = useExplained()?.q;
  return useMemo(
    () =>
      italicsOf([
        q?.passage,
        q?.passage_a,
        q?.passage_b,
        q?.passage_intro,
        q?.question_text,
        ...(q?.answer_choices ?? []).map((c) => c.choice_text),
        // the cells of its table, each a name of its own
        ...(JSON.stringify(q?.figure_table_data ?? "").match(
          /(?:<i>|\[\[i\]\]).*?(?:<\/i>|\[\[\/i\]\])/g
        ) ?? []),
      ]),
    [q]
  );
}

/** An amount of money among words is in the letters of the words, as in the question ("$141,510"). */
const plainMoney = (text: string) =>
  text.replace(/\\\((\\\$(?:\d|\{,\}|,|\.(?=\d))+)\\\)/g, (_, amount: string) =>
    amount.replaceAll("{,}", ",")
  );

/** The last two words stay together: a last line that holds only "same." looks like a slip. */
const lastTogether = (text: string) =>
  text.replace(/(?<=\s\p{L}[\p{L}’'-]{0,11}) (?=[\p{L}\d’'-]{1,12}[.?!]$)/u, "\u00a0");

const SHORT_MATH = String.raw`(?:\\\((?:(?!\\\)|[=<>]|\\[lg]e).){1,18}\\\)|\\\((?:[=<>]|\\[lg][et])\\\))`;
// \u2019 and not the sign itself: the Worker's script holds one byte per character, also inside String.raw
const HELD_END = new RegExp(
  String.raw`(?<=^|\s)(?:\p{L}[\p{L}\u2019'-]{0,11},? ${SHORT_MATH}|${SHORT_MATH},? [\p{L}\u2019'-]{1,12})[.?!]$`,
  "u"
);

/** The same when one of the two is a short piece of math, such as "is −20." or "−4a positive.": a browser breaks a
 *  line beside math even at an unbreakable space, so the two are held on one line. A sign that stands alone, "is ≥.",
 *  is held as well. An equation is not held: it would pull its line down. */
export function heldEnd(text: string): [string, string] {
  const end = HELD_END.exec(text);
  return end ? [text.slice(0, end.index), end[0]] : [text, ""];
}

/** What a step says; {1:these words} take the color of the part they are about. */
function Said({ children: text }: { children: string }) {
  const italics = useItalics();
  const reading = useExplained()?.q.subject !== "math";
  const bits = coloredBits(
    evenSigns(withItalics(lastTogether(reading ? plainMoney(text) : text), italics))
  );
  // a period or comma right after a short colored piece of math stays on its line
  const closing = (i: number) => {
    const { tint, words } = bits[i] ?? {};
    if (!tint || !words.endsWith("\\)") || words.length > 30) return "";
    return /^[.,;:?!)]+/.exec(bits[i + 1]?.words ?? "")?.[0] ?? "";
  };
  return bits.map(({ tint, words }, i) => {
    if (!tint) {
      const plain = besideUnits(
        words.slice(closing(i - 1).length),
        bits[i - 1]?.words,
        bits[i + 1]?.words
      );
      const [text, end] = i === bits.length - 1 ? heldEnd(plain) : [plain, ""];
      return (
        <Fragment key={i}>
          {text && <MathText text={raisePowers(text)} />}
          {end && (
            <span className={styles.kept}>
              <MathText text={raisePowers(end)} />
            </span>
          )}
        </Fragment>
      );
    }
    const piece = (
      <mark className={styles.tinted} data-tint={tint}>
        <MathText text={words} />
      </mark>
    );
    const mark = closing(i);
    return (
      <span key={i} className={mark ? styles.kept : undefined}>
        {piece}
        {mark}
      </span>
    );
  });
}

function Why({ e }: { e: Explained }) {
  const { guide, about } = e;
  if (!about || !guide.wrong[about]) return null;
  const letters = e.q.answer_choices
    .map((c) => String(c.letter))
    .filter((l) => guide.wrong[l])
    .sort();
  const picks = letters.includes(about);
  return (
    <section>
      <div className={styles.row}>
        <h5>
          Why{" "}
          {picks ? (
            about
          ) : (
            <MathText text={/[\\^{]/.test(about) ? `\\(${about}\\)` : about.replace(/^-/, "−")} />
          )}{" "}
          is wrong
        </h5>
        {picks && letters.length > 1 && (
          <Tray
            id="letters"
            label="Wrong choices"
            value={about}
            options={letters.map((l) => ({ value: l, label: l, says: `Why ${l} is wrong` }))}
            onPick={e.explain}
          />
        )}
      </div>
      <button
        type="button"
        className={styles.part}
        data-tone="bad"
        aria-pressed={e.stop === 0}
        onClick={() => e.go(0)}
      >
        <Said>{guide.wrong[about].say}</Said>
      </button>
    </section>
  );
}

const inChoice = (p: Part | undefined, letter: string): p is Extract<Part, { words: string }> =>
  !!p && "in" in p && p.in === letter;

/** How far into the choice some words start. */
/** What stands between two pieces of a choice: its own comma or space, or dots for words left out. */
const between = (gap: string) =>
  /[\p{L}\p{N}]/u.test(gap.replace(/<[^>]*>/g, ""))
    ? "\u00a0… "
    : gap.replace(/<[^>]*>/g, "") || " ";

/** Where these words begin and end in a choice. */
const placeOf = (e: Explained, letter: string, words: string) => {
  const text = e.q.answer_choices.find((c) => c.letter === letter)?.choice_text ?? "";
  const found = findQuote(text, words);
  return { start: found?.[0].start ?? 0, end: found?.at(-1)?.end ?? text.length };
};

const asMath = (words: string, choice: string): string => {
  const math = mathOf(words, choice);
  return math ? `\\(${math}\\)` : words;
};

/** On a phone the choices are out of sight while this is read, so a step brings them: what is left of short
 *  ones in a line, or the words of the long ones that this step is about. */
function Left({ e, stop }: { e: Explained; stop: number }) {
  const { steps, parts, kinds } = e.guide;
  const { out = [], tint } = steps[stop];
  const math = e.q.subject === "math";
  const choices = [...e.q.answer_choices].sort((a, b) => (a.letter > b.letter ? 1 : -1));
  // tables and graphs are stored under a name of their own, and the letters are shuffled: "A Table C" says nothing
  // (and a table or graph with no words at all leaves only four letters)
  if (
    choices.some((c) => /^(?:(?:Table|Graph|Figure|Diagram) [A-D]\.?)?$/.test(c.choice_text.trim()))
  )
    return null;
  const cut = Object.values(parts).some((p) => "in" in p && /^[A-D]$/.test(p.in));
  const gone = steps[stop - 1]?.out;
  const was = steps[stop - 1]?.tint;
  /** Every piece that is lit in a choice now, as the choice says them. */
  const litIn = (letter: string) =>
    Object.entries(parts)
      .flatMap(([id, p]) =>
        inChoice(p, letter) && tint?.[id]
          ? [{ id, words: p.words, tone: tint[id], at: placeOf(e, letter, p.words) }]
          : []
      )
      .sort((a, b) => a.at.start - b.at.start);
  const newsOf = (letter: string) => litIn(letter).filter(({ id, tone }) => tone !== was?.[id]);
  // nothing in a choice is new, but some leave: then too, what is left
  const leaves =
    out.some((l) => !gone?.includes(l)) && !choices.some((c) => newsOf(c.letter).length);
  if (!cut || leaves) {
    // the step above has just printed this very list
    if (stop > 0 && !out.some((l) => !gone?.includes(l))) return null;
    if (
      (leaves || !Object.keys(kinds).length) &&
      choices.some((c) => printedLength(c.choice_text) > 28)
    )
      return null;
    // a comma that every choice ends with says nothing here; one that only some have is the point
    const same = choices.every((c) => c.choice_text.endsWith(","));
    const marks = onlyMarksDiffer(choices.map((c) => c.choice_text));
    return (
      <span className={styles.left}>
        {choices.map((c) => {
          const printed = choiceAsPrinted(same ? c.choice_text.slice(0, -1) : c.choice_text, math);
          const words = <MathText text={printed} serializedFunctionLines={math} />;
          const left = !out.includes(c.letter);
          const Word = left ? "b" : marks ? "span" : "s";
          return (
            <span key={c.letter} data-out={!left || undefined}>
              {c.letter} <Word data-slant={slanted(c.choice_text) || undefined}>{words}</Word>
            </span>
          );
        })}
      </span>
    );
  }
  // a short choice of math, or one that differs from the others only in its marks, is shown whole: a piece of
  // it would read as another choice, and would leave out the mark that is tested
  const rest = choices.filter((c) => !gone?.includes(c.letter));
  const marks = onlyMarksDiffer(choices.map((c) => c.choice_text));
  const whole = rest.every((c) =>
    marks ? c.choice_text.length < 48 : shortMath(c.choice_text, 48)
  );
  // of whole choices, the ones this step rules out are shown even when nothing in them is lit
  const last = stop === steps.length - 1;
  /** What the list says of a choice: what is new. Of the right one, at the end, all that is lit: without the
   *  words an earlier step lit, it would read as another choice. */
  const toldOf = (letter: string) =>
    last && letter === e.correct ? litIn(letter) : newsOf(letter);
  const shown = rest.some((c) => newsOf(c.letter).length)
    ? rest.filter((c) => toldOf(c.letter).length || (whole && (out.includes(c.letter) || last)))
    : [];
  // the same words for every choice tell nothing about any of them
  const said = shown.map((c) =>
    toldOf(c.letter)
      .map((n) => n.words)
      .join()
  );
  if (!whole && said.length > 1 && said.length === rest.length && new Set(said).size === 1)
    return null;
  const fails = (letter: string) => newsOf(letter).some((n) => n.tone === "no" || n.tone === "bad");
  // a choice crossed out whole is dim, but not beside one with its words in red: both are out
  const red = shown.some((c) => out.includes(c.letter) && fails(c.letter));
  return (
    <span className={styles.found}>
      {shown.map(({ letter, choice_text }) => {
        const failing = fails(letter);
        const told = toldOf(letter);
        if (whole || shortMath(choice_text)) {
          const pieces = litIn(letter);
          // ruled out: crossed out, also with the words that fail in red. Not where the marks are tested, and not
          // "II only", which a line makes another number of
          const crossed = out.includes(letter) && !marks && !startsWithNumeral(choice_text);
          return (
            <span key={letter} data-out={(out.includes(letter) && !failing) || undefined}>
              <b>{letter}</b>
              <WholeChoice text={choice_text} math={math} pieces={pieces} crossed={crossed} />
            </span>
          );
        }
        // "a secret." is quoted without its period
        const italics = italicWords([choice_text]).map((w) => w.replace(/[.,;:]$/, ""));
        // ruled out: crossed out whole, unless the step marks which of the words fail
        const Word = out.includes(letter) && !failing ? "s" : "span";
        return (
          <span key={letter} data-out={(Word === "s" && !red) || undefined}>
            <b>{letter}</b>
            <Word data-slant={told.some((n) => slanted(n.words)) || undefined}>
              {told.map((n, i) => (
                <span key={n.id}>
                  {i > 0 && between(choice_text.slice(told[i - 1].at.end, n.at.start))}
                  <mark
                    className={styles.tinted}
                    data-tint={n.tone}
                    data-slant={slanted(n.words) || undefined}
                  >
                    <MathText
                      text={withItalics(asMath(joined(n.words, choice_text), choice_text), italics)}
                    />
                  </mark>
                </span>
              ))}
            </Word>
          </span>
        );
      })}
    </span>
  );
}

function Step({ e, step, at }: { e: Explained; step: GuideStep; at: number }) {
  const { reduced } = useShellMotion();
  const colored = !!step.math && holdsWords(step.math);
  const math = step.math && (
    <span className={styles.math}>
      {colored ? (
        <Said>{step.math}</Said>
      ) : (
        <MathText text={`\\(${roomyRows(orRows(step.math.replaceAll("\\tfrac", "\\frac")))}\\)`} />
      )}
    </span>
  );
  return (
    <button
      type="button"
      className={styles.part}
      data-tone="good"
      data-words={(e.guide.sideBySide && !math) || undefined}
      aria-pressed={e.stop === at + 1}
      onClick={(event) => {
        e.go(at + 1);
        // the whole step is read, so it comes clear of the fade at the foot
        event.currentTarget.scrollIntoView?.({
          block: "nearest",
          behavior: reduced ? "auto" : "smooth",
        });
      }}
    >
      {e.guide.sideBySide && math}
      <span>
        {step.lead && (
          <b className={styles.lead}>
            <Said>{step.lead}</Said>
          </b>
        )}
        <Said>{step.say}</Said>
      </span>
      {!e.guide.sideBySide && math}
      {step.out && <Left e={e} stop={at} />}
    </button>
  );
}

function Solve({ e }: { e: Explained }) {
  return (
    <section>
      <div className={styles.row}>
        <h5>Solution</h5>
      </div>
      <ol className={styles.parts} data-math={e.guide.sideBySide || undefined}>
        {e.guide.steps.map((s, i) => (
          <li key={i}>
            <Step e={e} step={s} at={i} />
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The calculator typing the answer by itself, and lighting the phrase of the question each line is from. */
function Keys({ e }: { e: Explained }) {
  const { reduced } = useShellMotion();
  const box = useRef<HTMLDivElement>(null);
  const { setLine } = e;
  const onLine = useCallback(
    (typed: number) => {
      setLine(typed);
      // on a phone the second line is typed below the panel's edge, so the panel follows it
      if (typed === 2 && window.matchMedia?.("(max-width: 700px)").matches)
        box.current?.scrollIntoView?.({ block: "end", behavior: reduced ? "auto" : "smooth" });
    },
    [setLine, reduced]
  );
  return (
    <div ref={box} className={styles.keys} data-sums={onlySums(e.guide.calculator) || undefined}>
      <CalculatorWalk
        lines={e.guide.calculator}
        onLine={onLine}
        onAsked={e.follow}
        words={(text) => <Said>{text}</Said>}
      />
    </div>
  );
}

function InWords({ steps }: { steps: Guide["keys"] }) {
  return (
    <section>
      <div className={styles.row}>
        <h5>Solution</h5>
      </div>
      <ol className={styles.parts}>
        {steps.map((s, i) => (
          <li key={i} className={styles.plain}>
            {s.lead && (
              <b className={styles.lead}>
                <Said>{s.lead}</Said>
              </b>
            )}
            <Said>{s.say}</Said>
            {s.math && (
              <span className={styles.math}>
                <MathText text={`\\(${roomyRows(orRows(s.math))}\\)`} />
              </span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Panel({
  flow,
  figure,
  action,
  again,
  ask,
  footer,
  children,
}: {
  /** On a page of its own making (the Mistake Log, a report) it runs on; beside a question it is panes. */
  flow: boolean;
  /** The explanation's own figure, where it has one that does not build on the question. */
  figure?: ReactNode;
  /** The second chance, after a miss. */
  action?: ReactNode;
  /** "Try one like it". */
  again?: ReactNode;
  ask?: ReactNode;
  footer?: ReactNode;
  /** The bank's plain text, for an explanation no guide can be made of. */
  children?: ReactNode;
}) {
  const e = useExplained();
  const typed = !!e?.guide.calculator.length;
  const ways = typed || !!e?.guide.keys.length;
  const keys = !!e?.keys && ways;
  const marksOnly = !!e && onlyMarksDiffer(e.q.answer_choices.map((c) => c.choice_text));
  return (
    <div
      className={styles.stack}
      data-explanation-panel=""
      data-marks-only={marksOnly || undefined}
      data-flow={flow || undefined}
      data-keys={(keys && typed) || undefined}
    >
      <div className={styles.glass}>
        <header className={styles.head}>
          <h4>Explanation</h4>
          {e && ways ? (
            <Tray
              id="ways"
              label="Ways to solve it"
              value={keys ? "keys" : "hand"}
              options={[
                { value: "keys", label: "Calculator" },
                { value: "hand", label: "By hand" },
              ]}
              onPick={(v) => e.setKeys(v === "keys")}
            />
          ) : (
            (action ??
            (e && (
              // said until the first tap; its place stays, so nothing under it moves
              <p className={styles.hint} data-said={e.touched || undefined}>
                Tap a step to highlight that part of the question
              </p>
            )))
          )}
        </header>
        <div className={styles.body}>
          {ways && action}
          {children}
          {e && (
            // a sentence quoted here with its blank keeps the blank: the choice stands only in the question
            <BlankFillContext.Provider value={null}>
              <Why e={e} />
              {figure}
              {keys && typed ? (
                <Keys e={e} />
              ) : keys ? (
                <InWords steps={e.guide.keys} />
              ) : (
                <>
                  <Solve e={e} />
                  {e.guide.next && (
                    <section>
                      <div className={styles.row}>
                        <h5>Next time</h5>
                      </div>
                      <p>
                        <MathText text={raisePowers(e.guide.next)} />
                      </p>
                    </section>
                  )}
                </>
              )}
            </BlankFillContext.Provider>
          )}
          {footer}
        </div>
      </div>
      {again}
      {ask && <div className={styles.tutor}>{ask}</div>}
    </div>
  );
}
