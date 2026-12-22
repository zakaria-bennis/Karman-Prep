"use client";
// An explanation's text: math typeset, powers raised, and the passage's own words lit where they are
// quoted, in the same light as the passage (MarkLayer).
import { Fragment } from "react";
import MathText from "../../MathText";
import { raisePowers } from "@/lib/quiz/tidy-math";
import { findQuote, type Span } from "@/lib/explanations/quotes";
import type { LitWords } from "@/lib/explanations/view";
import styles from "./explain.module.css";

export function Words({ text, lit = [] }: { text: string; lit?: readonly LitWords[] }) {
  const spans = lit
    .flatMap((w) => findQuote(text, w.quote) ?? [])
    .sort((a, b) => a.start - b.start)
    .reduce<Span[]>((kept, s) => {
      if (!kept.length || s.start >= kept[kept.length - 1].end) kept.push(s);
      return kept;
    }, []);
  if (!spans.length) return <MathText text={raisePowers(text)} />;
  return (
    <>
      {spans.map((s, i) => (
        <Fragment key={s.start}>
          <MathText text={raisePowers(text.slice(i ? spans[i - 1].end : 0, s.start))} />
          <span className={styles.lit}>
            <MathText text={raisePowers(text.slice(s.start, s.end))} />
          </span>
        </Fragment>
      ))}
      <MathText text={raisePowers(text.slice(spans[spans.length - 1].end))} />
    </>
  );
}
