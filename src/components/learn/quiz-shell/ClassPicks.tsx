"use client";
// How many of a class picked each choice, where a teacher goes over a question with them (the school's
// practice, src/app/school/_portal/PracticeBoard.tsx). Everywhere else there is no class, and nothing here.
import { createContext, useContext, type CSSProperties } from "react";
import styles from "./class-picks.module.css";

/** The picks by letter; null while the class is still thinking. */
export const PicksOfClass = createContext<Readonly<Record<string, number>> | null>(null);

const students = (n: number) => `${n} ${n === 1 ? "student" : "students"}`;

/** Inside a choice: its count, and a line as long as its share. */
export function ClassPick({ letter }: { letter: string }) {
  const picks = useContext(PicksOfClass);
  if (!picks) return null;
  const n = picks[letter] ?? 0;
  const all = Object.values(picks).reduce((a, b) => a + b, 0);
  return (
    <span
      className={styles.pick}
      style={{ "--p": `${all ? (n / all) * 100 : 0}%` } as CSSProperties}
      role="img"
      aria-label={`${students(n)} picked ${letter}`}
    >
      <b>{n}</b>
    </span>
  );
}

/** Under choices that are drawn, which stand close: a count for each letter. */
export function ClassPicks({ letters }: { letters: readonly string[] }) {
  const picks = useContext(PicksOfClass);
  if (!picks) return null;
  return (
    <ul className={styles.row}>
      {letters.map((x) => (
        <li key={x} aria-label={`${students(picks[x] ?? 0)} picked ${x}`}>
          <span>{x}</span>
          <b>{picks[x] ?? 0}</b>
        </li>
      ))}
    </ul>
  );
}
