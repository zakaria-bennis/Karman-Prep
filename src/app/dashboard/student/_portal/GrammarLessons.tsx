"use client";

// The ten grammar lessons, on the Library's page for Standard English Conventions (Library.tsx). Each opens
// in the lesson player over the page; a rule already done in a skill's own lesson is done here too.
import { useLessonPlayer } from "./lesson/useLessonPlayer";
import { useLessons } from "./lesson/lessonStore";
import { GRAMMAR } from "@/lib/lessons/grammar";
import { partsDone } from "@/lib/lessons/place";
import { buzz } from "./buzz";
import styles from "./library.module.css";
import own from "./grammarLessons.module.css";
import { Say } from "./settingsControls";

export function GrammarLessons() {
  const { all } = useLessons();
  const { layer, open, failed } = useLessonPlayer();
  const done = new Set(partsDone(all));
  return (
    <section className={`${styles.glass} ${styles.skills}`}>
      <h2 className={styles.group}>Grammar lessons</h2>
      {failed && <Say tone="problem">This didn&rsquo;t load. Try again in a moment.</Say>}
      <ul className={own.list}>
        {GRAMMAR.map((g) => {
          const n = g.rules.filter((r) => done.has(r)).length;
          const whole = n === g.rules.length;
          return (
            <li key={g.id}>
              <button
                type="button"
                className={`${styles.skill} ${own.row}`}
                onClick={() => {
                  buzz(8);
                  void open(g.id);
                }}
              >
                <span className={styles.label}>{g.name}</span>
                {whole ? (
                  <svg
                    className={own.tick}
                    viewBox="0 0 24 24"
                    width="24"
                    height="24"
                    role="img"
                    aria-label="Done"
                  >
                    <circle cx="12" cy="12" r="12" />
                    <path d="M7 12.500l3.400 3.400L17 9" />
                  </svg>
                ) : (
                  <span className={styles.qty}>
                    {n > 0 ? `${n} of ${g.rules.length}` : `${g.rules.length} rules`}
                  </span>
                )}
                <svg
                  className={styles.go}
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  aria-hidden="true"
                >
                  <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>
      {layer}
    </section>
  );
}
