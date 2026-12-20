"use client";

// MOCKUPS (founder, 2026-12-19: show the requirements better, a progress bar, and an invitation to
// Pro for Free and Practice students). He chose the rings (2026-12-19). The invitation still has two
// styles on the design page (?gstate=sell&g=a|b) until he picks one.
import {
  PRO_GUARANTEE as G,
  PRO_PLAN,
  formatPrice,
  proGuaranteeBandLabel,
} from "@/lib/marketing/offer";
import type { Item, Standing } from "@/lib/pro-guarantee/rules";
import { sayDay } from "@/lib/pro-guarantee/words";
import { Group } from "./settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./guarantee.module.css";

export type Look = "a" | "b";

const NAME: Record<Item["key"], string> = {
  pro: "Days on Pro",
  daily: "Daily 10 days",
  exams: "Full-length exams",
};
const short = (d: string | null) => (d ? sayDay(d).replace(/, \d{4}$/, "") : "");
const pct = (i: Item) => Math.min(100, Math.round((i.count / i.of) * 100));

function Check() {
  return (
    <svg className={styles.check} viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4.5 10.5l3.5 3.5 7.5-8" />
    </svg>
  );
}

/** The score promise as a track: where they started, where the target is, and a light that
 *  travels toward the target. */
function Goal({ s }: { s: Standing }) {
  return (
    <div className={styles.goal}>
      <small>Start</small>
      <small>Target</small>
      <b>{s.start}</b>
      <i aria-hidden="true" />
      <b>{s.target}</b>
    </div>
  );
}

/* Three round gauges side by side under the score track, then the test that closes it. */
export function GuaranteeRings({ s, note }: { s: Standing; note?: string }) {
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <Group>
      <Goal s={s} />
      <ul className={styles.rings}>
        {s.items.map((i) => (
          <li key={i.key} data-done={i.done || undefined}>
            <span
              className={styles.ring}
              role="progressbar"
              aria-label={NAME[i.key]}
              aria-valuemin={0}
              aria-valuemax={i.of}
              aria-valuenow={i.count}
            >
              <svg viewBox="0 0 80 80" aria-hidden="true">
                <circle cx="40" cy="40" r={R} />
                <circle
                  cx="40"
                  cy="40"
                  r={R}
                  strokeDasharray={C}
                  strokeDashoffset={C * (1 - pct(i) / 100)}
                  transform="rotate(-90 40 40)"
                />
              </svg>
              <b>{i.count}</b>
              <small>of {i.of}</small>
            </span>
            <span className={styles.ringName}>{NAME[i.key]}</span>
          </li>
        ))}
      </ul>
      {note ? (
        <p className={styles.foot}>{note}</p>
      ) : (
        s.satBy && (
          <p className={styles.then}>
            <span>Then the official SAT</span>
            <output>by {short(s.satBy)}</output>
          </p>
        )
      )}
    </Group>
  );
}

const LINE: Record<string, string> = {
  "days on Pro": `Stay on Pro for ${G.windowDays} days`,
  "Daily 10 days": `Do the Daily 10 on ${G.dailyTenDays} days`,
  "full-length exams": `Finish ${G.fullExams} full-length exams`,
};

/* The invitation a Free or Practice student sees: the promise, what it takes, one button. */
export function GuaranteeSell({ look }: { look: Look }) {
  const top = G.bands[0];
  const steps: [string, string][] = [
    [String(G.windowDays), "days on Pro"],
    [String(G.dailyTenDays), "Daily 10 days"],
    [String(G.fullExams), "full-length exams"],
  ];
  return (
    <Group>
      <div className={styles.sell} data-look={look}>
        <p className={styles.tag}>Only on Pro</p>
        <p className={styles.big}>+{top.gain} points, or your money back.</p>
        <p className={styles.sellNote}>
          {G.bands
            .map((b, i) => `+${b.gain} from a starting score of ${proGuaranteeBandLabel(i)}`)
            .join(". ")}
          . On the official SAT.
        </p>
        <ul className={look === "b" ? styles.sellNums : styles.sellList}>
          {steps.map(([n, what]) => (
            <li key={what}>
              {look === "b" ? (
                <>
                  <b>{n}</b>
                  <span>{what}</span>
                </>
              ) : (
                <>
                  <Check />
                  <span>{LINE[what] ?? `${n} ${what}`}</span>
                </>
              )}
            </li>
          ))}
        </ul>
        <div className={styles.sellGo}>
          <button type="button" className={kit.go}>
            Get Pro
          </button>
          <small>
            {formatPrice(PRO_PLAN.monthly)} a month, or {formatPrice(PRO_PLAN.threeMonths)} for
            three months
          </small>
        </div>
      </div>
    </Group>
  );
}
