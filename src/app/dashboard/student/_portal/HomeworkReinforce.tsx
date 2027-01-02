"use client";
// Suggestions on Homework (founder, 2026-11-22 round 2): the last full-length exam's Reinforce skills,
// shown as suggestions, never as assigned work. Each opens the skill's lesson, then an 8-question set.
// On a laptop they stand on the left panel (`side`); on a phone below the day's tasks (`foot`), as the next
// workshop does on Today: before them they filled the first screen and the day's work began under the menu.
import Link from "next/link";
import { usePortalData } from "./portalData";
import lib from "./library.module.css";
import styles from "./homeworkReinforce.module.css";
import parts from "./todayParts.module.css";

export function HomeworkReinforce({ where }: { where: "side" | "foot" }) {
  const skills = usePortalData()?.reinforce ?? [];
  if (!skills.length) return null;
  return (
    <div
      className={`${styles.box} ${parts.suggest} ${where === "foot" ? lib.glass : ""}`}
      data-where={where}
    >
      <h3>Reinforce</h3>
      <p>Suggested from your last exam</p>
      <ul>
        {skills.map((s) => (
          <li key={s.skillId}>
            <Link href={`/dashboard/student?page=library&skill=${encodeURIComponent(s.skillId)}`}>
              <span>{s.name}</span>
              {s.points > 0 && <b>{s.points} pts</b>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
