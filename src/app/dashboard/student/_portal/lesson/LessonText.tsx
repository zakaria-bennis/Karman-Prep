"use client";

// A lesson's text with its marks (src/lib/lessons/types.ts): $...$ math drawn by KaTeX, **bold**,
// <u>underlined</u>, <i>italic</i>, and ______ a blank drawn as one clean line. The same marks as the
// quiz engine's, so a question reads the same in a lesson as in a quiz.
import katex from "katex";
import "katex/dist/katex.min.css";
import { Fragment, useMemo, type ReactNode } from "react";
import { runsOf, type Run } from "./words";
import styles from "./lessonText.module.css";

function tex(value: string, display: boolean): string {
  return katex.renderToString(display ? `\\displaystyle ${value}` : value, {
    throwOnError: false,
    output: "htmlAndMathml",
  });
}

/** Runs drawn one after another, with nothing around them. */
export function Runs({ runs, display = false }: { runs: readonly Run[]; display?: boolean }) {
  return (
    <>
      {runs.map((r, k) => {
        let node: ReactNode =
          r.kind === "math" ? (
            <span
              className={styles.math}
              dangerouslySetInnerHTML={{ __html: tex(r.value, display) }}
            />
          ) : r.kind === "blank" ? (
            <span className={styles.blank} role="img" aria-label="blank" />
          ) : (
            r.value
          );
        if (r.i) node = <i>{node}</i>;
        if (r.u) node = <u className={styles.under}>{node}</u>;
        if (r.b) node = <b>{node}</b>;
        return <Fragment key={k}>{node}</Fragment>;
      })}
    </>
  );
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
