"use client";
/*
 * A practice's questions as rows: its number, what it asks, and how much of the class got it right. By
 * accuracy, the lowest first, or in the order they were asked. The results page and the projector's list
 * are the same rows.
 */
import type { CSSProperties } from "react";
import MathText from "@/components/learn/MathText";
import { MathFractions } from "@/components/learn/math-fractions-context";
import { pct } from "@/components/portal-kit/format";
import { ranked, shareOf, type Order, type Scored } from "@/lib/school/practice-rules";
import { Tray } from "./Tray";
import { heardOf } from "@/lib/school/one-line";
import { spoken } from "@/lib/school/say-math";
import { Way } from "./Way";
import p from "./practice.module.css";

export interface QuestionRow extends Scored {
  id: string;
  line: string;
  math: boolean;
}

/** From red to green as more of the class is right. */
export const toneOf = (share: number) =>
  `color-mix(in oklab, #46b98a ${Math.max(0, Math.min(100, (share * 100 - 25) * 1.7))}%, #e2705f)`;

export function OrderTray({
  id,
  value,
  onChange,
}: {
  id: string;
  value: Order;
  onChange: (order: Order) => void;
}) {
  return (
    <Tray
      label="Order"
      id={id}
      options={[
        { id: "accuracy", label: "Accuracy" },
        { id: "order", label: "In order" },
      ]}
      value={value}
      onChange={onChange}
    />
  );
}

export function PracticeRows({
  questions,
  order,
  at,
  href,
  onPick,
}: {
  questions: readonly QuestionRow[];
  order: Order;
  /** The question on the screen. */
  at?: string;
  href?: (id: string) => string;
  onPick?: (id: string) => void;
}) {
  return (
    <ol className={p.rows}>
      {ranked(questions, order).map((q) => {
        const share = shareOf(q);
        const row = (
          <>
            <i>{q.no}</i>
            <span className={p.line}>
              <MathFractions.Provider value={false}>
                <MathText text={q.line} serializedFunctionLines={false} />
              </MathFractions.Provider>
            </span>
            <span
              className={p.bar}
              style={
                {
                  "--p": `${(share ?? 0) * 100}%`,
                  "--tone": toneOf(share ?? 0),
                } as CSSProperties
              }
            />
            <b>
              {share === null ? "–" : pct(share)}
              {share !== null && (
                <small>
                  {q.right} of {q.asked}
                </small>
              )}
            </b>
          </>
        );
        const label = `Question ${q.no}, ${share === null ? "not answered" : `${pct(share)} right, ${q.right} of ${q.asked}`}. ${spoken(heardOf(q.line))}`;
        return (
          <li key={q.id}>
            {href ? (
              <Way href={href(q.id)} className={p.row} label={label}>
                {row}
              </Way>
            ) : (
              <button
                type="button"
                className={p.row}
                aria-label={label}
                aria-current={q.id === at || undefined}
                onClick={() => onPick?.(q.id)}
              >
                {row}
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}
