"use client";
// A math question's words as the founder set them (src/lib/quiz/math-stem-layout.ts): equations
// and number lists centered above, close together; the question's words next; statements I and II
// listed under them, set left.
import { useMemo } from "react";
import { isEquationLine, layoutMathStem } from "@/lib/quiz/math-stem-layout";
import MathText from "../MathText";
import styles from "./quiz-shell.module.css";

export function MathStem({ text, calculator }: { text: string; calculator: boolean }) {
  const blocks = useMemo(() => layoutMathStem(text), [text]);
  return (
    <>
      {blocks.map((b, i) =>
        b.kind === "display" ? (
          <span key={i} className={styles.mathDisplay}>
            {b.lines.map((line, n) =>
              isEquationLine(line) ? (
                <MathText
                  key={n}
                  text={line}
                  serializedFunctionLines
                  equationLines
                  calculator={calculator}
                />
              ) : (
                <span key={n} className={styles.mathDisplayLine}>
                  <MathText
                    text={line}
                    serializedFunctionLines
                    equationLines
                    calculator={calculator}
                  />
                </span>
              )
            )}
          </span>
        ) : b.kind === "options" ? (
          <span key={i} className={styles.mathOptions}>
            {b.lines.map((line, n) => (
              <span key={n} className={styles.mathOption}>
                <MathText text={line} serializedFunctionLines calculator={calculator} />
              </span>
            ))}
          </span>
        ) : (
          b.paragraphs.map((para, n) => (
            <span key={`${i}-${n}`} className={styles.mathPara}>
              <MathText text={para} serializedFunctionLines equationLines calculator={calculator} />
            </span>
          ))
        )
      )}
    </>
  );
}
