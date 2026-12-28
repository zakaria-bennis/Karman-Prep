"use client";

// A lesson's text with its marks (src/lib/lessons/types.ts): $...$ math drawn by KaTeX, **bold**,
// <u>underlined</u>, <i>italic</i>, and ______ a blank drawn as one clean line. The same marks as the
// quiz engine's, so a question reads the same in a lesson as in a quiz.
import katex from "katex";
import "katex/dist/katex.min.css";
import { Fragment, useMemo, type ReactNode } from "react";
import { signedBars } from "@/components/learn/stretch-parens";
import { runsOf, type Run } from "./words";
import styles from "./lessonText.module.css";

/** A sign that ends the math, before a blank to fill, stands clear of the number before it. */
const clearEnd = (tex: string) => tex.replace(/(\S)\s*(\\cdot|\\times|\\div|[+-])\s*$/, "$1\\:$2");

function tex(value: string, display: boolean): string {
  const line = clearEnd(signedBars(value));
  return katex.renderToString(display ? `\\displaystyle ${line}` : line, {
    throwOnError: false,
    output: "htmlAndMathml",
  });
}

function drawn(r: Run, display: boolean): ReactNode {
  let node: ReactNode =
    r.kind === "math" ? (
      <span className={styles.math} dangerouslySetInnerHTML={{ __html: tex(r.value, display) }} />
    ) : r.kind === "blank" ? (
      <span className={styles.blank} role="img" aria-label="blank" />
    ) : (
      r.value
    );
  if (r.i) node = <i>{node}</i>;
  if (r.u) node = <u className={styles.under}>{node}</u>;
  if (r.b) node = <b>{node}</b>;
  return node;
}

/** What stands right against the math before it: "$80^\circ$." keeps its period on the same line. */
const AGAINST = /^[^\s$]+/;

/** A long line of work has to be free to wrap at its signs, or it runs off a phone. */
const isShort = (tex: string) => tex.replace(/\\[a-z]+|[{}\s]/gi, "").length <= 20;

/** Runs drawn one after another, with nothing around them. */
export function Runs({ runs, display = false }: { runs: readonly Run[]; display?: boolean }) {
  const out: ReactNode[] = [];
  let rest: readonly Run[] = runs;
  while (rest.length) {
    const [r, next, ...more] = rest;
    const tail = r.kind !== "text" && next?.kind === "text" ? next.value.match(AGAINST)?.[0] : null;
    if (tail) {
      out.push(
        <span
          key={out.length}
          className={r.kind !== "math" || isShort(r.value) ? styles.whole : undefined}
        >
          {drawn(r, display)}
          {drawn({ ...next, value: tail }, display)}
        </span>
      );
      const left = next.value.slice(tail.length);
      rest = left ? [{ ...next, value: left }, ...more] : more;
    } else {
      out.push(<Fragment key={out.length}>{drawn(r, display)}</Fragment>);
      rest = rest.slice(1);
    }
  }
  return <>{out}</>;
}

/** `display` sets fractions full size (for a line of work), still inline with the words. */
export function LessonText({
  text,
  as = "span",
  display = false,
}: {
  text: string;
  as?: "span" | "p";
  display?: boolean;
}) {
  const runs = useMemo(() => runsOf(text), [text]);
  const body = <Runs runs={runs} display={display} />;
  return as === "p" ? <p>{body}</p> : <span>{body}</span>;
}
