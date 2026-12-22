"use client";
// The short view: one line that settles the question, then the question itself drawn the way its type
// is taught (docs/superpowers/specs/2026-12-22-explanation-layouts.md). Read in about ten seconds.
import { motion } from "framer-motion";
import { Fragment, type ReactNode } from "react";
import type {
  FilledSentence,
  Ideas,
  LitValue,
  ShortView as Short,
  WorkLine,
} from "@/lib/explanations/view";
import { capital } from "@/lib/explanations/view";
import { findQuote } from "@/lib/explanations/quotes";
import MathText from "../../MathText";
import { useShellMotion } from "../motion";
import { useExplained } from "./explained";
import styles from "./explain.module.css";
import { Words } from "./Words";

/** Each piece of the drawing arrives a beat after the one before. */
function Rise({ i, className, children }: { i: number; className?: string; children: ReactNode }) {
  const { reduced } = useShellMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: 0.14 + i * 0.06, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** The sentence as it reads with the right answer in it; or the word asked about with its meaning
 *  written over it, as a teacher would. */
function Sentence({ s }: { s: FilledSentence }) {
  const lit = useExplained()?.view.words ?? [];
  return (
    <p className={styles.sentence}>
      <Words text={s.before} lit={lit} />
      {s.means ? (
        <ruby className={styles.meant}>
          {s.fill}
          <rt>{s.means.toLowerCase()}</rt>
        </ruby>
      ) : (
        <span className={styles.fill}>
          <MathText text={s.fill} />
        </span>
      )}
      <Words text={s.after} lit={lit} />
    </p>
  );
}

/** Two ideas and what joins them, top to bottom, with the link on the line between. */
function IdeasView({ ideas, from }: { ideas: Ideas; from: number }) {
  const lit = useExplained()?.view.words ?? [];
  const idea = (x: Ideas["first"]) => (
    <>
      {x.label && <b>{x.label}</b>}
      <Words
        // "Text 1 says ..." under its own name says the name once
        text={x.label ? capital(x.text.replace(new RegExp(`^${x.label}\\s+`), "")) : x.text}
        lit={lit}
      />
    </>
  );
  const { word, means } = ideas.link;
  return (
    <div className={styles.ideas}>
      <Rise i={from} className={styles.idea}>
        {idea(ideas.first)}
      </Rise>
      {(word || means) && (
        <Rise i={from + 1} className={styles.link}>
          {word && <strong>{word}</strong>}
          {means && <span>{means}</span>}
        </Rise>
      )}
      <Rise i={from + 2} className={styles.idea}>
        {idea(ideas.second)}
      </Rise>
    </div>
  );
}

const number = (v: string) => Number(v.replace(/[^\d.-]/g, "").replace(/(?!^)-/g, ""));

/** The numbers that settle it, side by side, each with a bar its own length when they can be
 *  compared. */
function Values({ values, from }: { values: LitValue[]; from: number }) {
  const { reduced } = useShellMotion();
  const sizes = values.map((v) => number(v.value));
  const units = new Set(values.map((v) => v.value.replace(/[\d.,\s−-]/g, "")));
  const most = Math.max(...sizes);
  const drawn = sizes.every((n) => Number.isFinite(n) && n >= 0) && most > 0 && units.size === 1;
  // "Harrow Bay" once, over its two years
  const rows = [...new Set(values.map((v) => v.row))];
  return (
    <div className={styles.values}>
      {rows.map((row, r) => (
        <Rise key={row} i={from + r} className={styles.group}>
          <b>
            <MathText text={row} />
          </b>
          {values.map((v, i) =>
            v.row !== row ? null : (
              <div key={i} className={styles.value}>
                <span>
                  <MathText text={v.column ?? ""} />
                </span>
                {drawn && (
                  <i aria-hidden="true">
                    <motion.i
                      style={{ width: `${Math.max(2, (sizes[i] / most) * 100)}%` }}
                      initial={reduced ? false : { scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{
                        duration: 0.45,
                        delay: 0.26 + i * 0.06,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                    />
                  </i>
                )}
                <strong>
                  <MathText text={v.value} />
                </strong>
              </div>
            )
          )}
        </Rise>
      ))}
    </div>
  );
}

/** The work as it is written on a board: a line of math, and beside it what was done to get there. */
function Work({ work, from }: { work: WorkLine[]; from: number }) {
  return (
    <ol className={styles.work}>
      {work.map((line, i) => (
        <li key={i} data-last={i === work.length - 1 || undefined}>
          <Rise i={from + i} className={styles.line}>
            <span className={styles.tex}>
              <MathText text={`\\(${line.math}\\)`} />
            </span>
            {line.why && (
              <span className={styles.why}>
                <MathText text={line.why} />
              </span>
            )}
          </Rise>
        </li>
      ))}
    </ol>
  );
}

/** A first line this short is said like a headline; anything longer is a paragraph, set as one. */
const HEADLINE = 120;

/** `figure` is the explanation's own, finished: it comes after the words, and the lines of work are then
 *  left to the steps, so the words, the picture and the student's own answer are all in view. */
export function ShortView({ short, figure }: { short: Short; figure?: ReactNode }) {
  const explained = useExplained();
  const lit = explained?.view.words ?? [];
  // the rule leads a grammar explanation; what it means here comes after the sentence
  const first = short.rule ?? short.say;
  const then = short.rule ? short.say : null;
  let i = 0;
  const parts: ReactNode[] = [];
  if (short.goal)
    parts.push(
      <Rise key="goal" i={i++} className={styles.goal}>
        <b>Goal</b>
        <span>{capital(short.goal)}</span>
      </Rise>
    );
  if (first)
    parts.push(
      <Rise key="first" i={i++}>
        <p className={first.length <= HEADLINE ? styles.say : undefined}>
          <Words text={first} lit={lit} />
        </p>
      </Rise>
    );
  if (short.sentence)
    parts.push(
      <Rise key="sentence" i={i++}>
        <Sentence s={short.sentence} />
      </Rise>
    );
  // words the first line already quotes are not said again
  const quotes = short.quotes.filter((quote) => !first || !findQuote(first, quote));
  if (quotes.length)
    parts.push(
      <Rise key="quotes" i={i++} className={styles.quotes}>
        {quotes.map((quote) => (
          <button key={quote} type="button" onClick={() => explained?.show(quote)}>
            <span className={styles.lit}>“{quote.replace(/^[“"]|[”"]$/g, "")}”</span>
          </button>
        ))}
      </Rise>
    );
  if (short.ideas) {
    parts.push(<IdeasView key="ideas" ideas={short.ideas} from={i} />);
    i += 3;
  }
  if (short.values.length) parts.push(<Values key="values" values={short.values} from={i++} />);
  if (figure)
    parts.push(
      <Rise key="figure" i={i++}>
        {figure}
      </Rise>
    );
  if (short.work.length && !figure) {
    parts.push(<Work key="work" work={short.work} from={i} />);
    i += short.work.length;
  }
  if (then)
    parts.push(
      <Rise key="then" i={i++}>
        <p>
          <Words text={then} lit={lit} />
        </p>
      </Rise>
    );
  if (short.answer)
    parts.push(
      <Rise key="answer" i={i++} className={styles.answer}>
        <span>Answer</span>
        <strong>
          <MathText text={short.answer} />
        </strong>
      </Rise>
    );
  // what this student's own answer gets wrong, said to them and to nobody else
  const missed = explained?.mine ? explained.view.missed[explained.mine] : undefined;
  if (missed)
    parts.push(
      <Rise key="missed" i={i++} className={styles.missed}>
        <b>Your answer</b>
        <p>
          <Words text={missed} lit={lit} />
        </p>
      </Rise>
    );
  return (
    <div className={styles.short} data-explanation-short="">
      {parts.map((p, n) => (
        <Fragment key={n}>{p}</Fragment>
      ))}
    </div>
  );
}
