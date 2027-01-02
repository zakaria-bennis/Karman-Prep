// A number that changes while it is looked at, in a font whose digits are not equally wide and has no equal ones to ask
// for (Fredoka): each digit stands in a box of one width, so the number does not shiver as it counts. In Hanken Grotesk
// and Nunito `font-variant-numeric: tabular-nums` does this alone.
import styles from "./digits.module.css";

export function Digits({ children }: { children: string }) {
  return (
    <>
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {[...children].map((c, n, all) =>
          /\d/.test(c) ? (
            // counted from the right, so a number that grows by a digit keeps the ones it has
            <i key={all.length - n} className={styles.digit}>
              {c}
            </i>
          ) : (
            c
          )
        )}
      </span>
    </>
  );
}
