"use client";

// MOCKUPS (founder, 2026-12-19: show the requirements better, a progress bar, and an invitation to
// Pro for Free and Practice students). Three looks for him to choose from on the design page
// (?g=a|b|c, with ?gstate=sell for the invitation). The one he picks replaces the others.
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

export type Look = "a" | "b" | "c";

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

function Bar({ item }: { item: Item }) {
  return (
    <span
      className={styles.bar}
      data-done={item.done || undefined}
      role="progressbar"
      aria-label={NAME[item.key]}
      aria-valuemin={0}
      aria-valuemax={item.of}
      aria-valuenow={item.count}
    >
      <i style={{ width: `${pct(item)}%` }} />
    </span>
  );
}

/** The score promise as a small track: where they started, where the target is. */
function Promise({ s }: { s: Standing }) {
  return (
    <div className={styles.goal}>
      <span>
        <small>Start</small>
        <b>{s.start}</b>
      </span>
      <i aria-hidden="true" />
      <span>
        <small>Target</small>
        <b>{s.target}</b>
      </span>
      <p>or your money back</p>
    </div>
  );
}

/* A: bars. One row per requirement, its count, and a bar under it. */
function Bars({ s }: { s: Standing }) {
  return (
    <Group>
      <div className={styles.head}>
        <p className={styles.big}>{s.daysLeft ? `${s.daysLeft} days left` : "All done"}</p>
        <p>
          {s.start} to {s.target}, or your money back. Last day {short(s.lastDay)}.
        </p>
      </div>
      <ul className={styles.bars}>
        {s.items.map((i) => (
          <li key={i.key}>
            <span className={styles.barName}>
              {i.done && <Check />}
              {NAME[i.key]}
            </span>
            <output>
              <b>{i.count}</b> of {i.of}
            </output>
            <Bar item={i} />
          </li>
        ))}
      </ul>
    </Group>
  );
}

/* B: rings. Three round gauges side by side, the score track above them. */
function Rings({ s }: { s: Standing }) {
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <Group>
      <Promise s={s} />
      <ul className={styles.rings}>
        {s.items.map((i) => (
          <li key={i.key} data-done={i.done || undefined}>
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
            <span>{NAME[i.key]}</span>
          </li>
        ))}
      </ul>
      <p className={styles.foot}>
        {s.daysLeft ? `${s.daysLeft} days left. Last day ${short(s.lastDay)}.` : "All done."}
      </p>
    </Group>
  );
}

/* C: the path. Every step of the guarantee in order, the ones still ahead included. */
function Path({ s }: { s: Standing }) {
  const all = s.items.every((i) => i.done);
  return (
    <Group>
      <div className={styles.head}>
        <p className={styles.big}>
          {s.start} to {s.target}
        </p>
        <p>Or your money back. Five steps.</p>
      </div>
      <ol className={styles.path}>
        <li data-done>
          <em>
            <Check />
          </em>
          <span>Starting score</span>
          <output>{s.start}</output>
        </li>
        {s.items.map((i) => (
          <li key={i.key} data-done={i.done || undefined} data-now={!i.done || undefined}>
            <em>{i.done && <Check />}</em>
            <span>{NAME[i.key]}</span>
            <output>
              <b>{i.count}</b> of {i.of}
            </output>
            <Bar item={i} />
          </li>
        ))}
        <li data-now={all || undefined}>
          <em />
          <span>Official SAT</span>
          <output>by {short(s.satBy)}</output>
        </li>
      </ol>
    </Group>
  );
}

export function GuaranteeLook({ look, s }: { look: Look; s: Standing }) {
  return look === "a" ? <Bars s={s} /> : look === "b" ? <Rings s={s} /> : <Path s={s} />;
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
