// /dev/portal-backgrounds: new background options for the portals, behind stand-in portal cards, for
// the founder to compare (2026-12-10). Production builds return 404. Every switch is in the address:
//   ?o=a|b|c                 the option (Yosemite Valley photo, Alpine meadow photo, drawn valleys)
//   ?mode=light|dark         the portal's mode
//   ?photo=soft|sharp        the picture slightly blurred behind the glass, or sharp
//   ?motion=still|drift      still, or a very slow push-in (still under reduced motion either way)
//   ?night=real|darkened     dark mode: a real night picture, or the day's picture graded to dusk
//   ?panel=0                 hide the switches (for pictures)
// The words on the cards are stand-ins: no real student, no real question.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Backdrop from "./Backdrop";
import { OPTIONS, OPTION_IDS, Switches, type SwitchValues } from "./options";
import styles from "./options.module.css";

export const metadata: Metadata = {
  title: "Portal backgrounds (dev)",
  robots: { index: false, follow: false },
};

const CHOICES: { key: keyof SwitchValues; label: string; values: [string, string][] }[] = [
  { key: "o", label: "Option", values: OPTION_IDS.map((id) => [id, OPTIONS[id].name]) },
  {
    key: "mode",
    label: "Mode",
    values: [
      ["light", "Light"],
      ["dark", "Dark"],
    ],
  },
  {
    key: "photo",
    label: "Picture",
    values: [
      ["soft", "Slightly soft"],
      ["sharp", "Sharp"],
    ],
  },
  {
    key: "motion",
    label: "Motion",
    values: [
      ["still", "Still"],
      ["drift", "Slow drift"],
    ],
  },
  {
    key: "night",
    label: "Night",
    values: [
      ["real", "Real night picture"],
      ["darkened", "Day picture darkened"],
    ],
  },
];

export default async function PortalBackgroundsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const v = Switches.parse(await searchParams);
  const href = (key: keyof SwitchValues, value: string) =>
    `?${new URLSearchParams({ ...v, [key]: value }).toString()}`;
  const option = OPTIONS[v.o];
  return (
    <div className={styles.page} data-mode={v.mode}>
      <Backdrop o={v.o} mode={v.mode} photo={v.photo} motion={v.motion} night={v.night} />

      <header className={`${styles.glass} ${styles.bar}`}>
        <b>Karman</b>
        <span className={styles.barRight}>6-day streak</span>
      </header>

      <main className={styles.main}>
        <h1 className={styles.hello}>Good evening, Sam</h1>
        <p className={styles.sub}>
          Stand-in portal: the cards show how words sit on this background.
        </p>
        <div className={styles.cards}>
          <section className={styles.glass}>
            <h2>Today&rsquo;s plan</h2>
            <ul className={styles.rows}>
              <li>Linear equations, 12 questions</li>
              <li>Reading: main idea, 8 questions</li>
              <li>Review yesterday&rsquo;s mistakes</li>
            </ul>
          </section>
          <section className={styles.glass}>
            <h2>Daily 10</h2>
            <p>Ten mixed questions, about 12 minutes.</p>
            <span className={styles.button}>Start</span>
          </section>
          <section className={styles.glass}>
            <h2>This week</h2>
            <p>4 of 5 study days done. Next tutoring session Thursday at 6 PM.</p>
          </section>
        </div>
      </main>

      {v.panel === "1" && (
        <nav className={styles.panel} aria-label="Background switches">
          <p className={styles.line}>{option.line}</p>
          {CHOICES.map((c) => (
            <div key={c.key} className={styles.group}>
              <span>{c.label}</span>
              {c.values.map(([value, label]) => (
                <Link
                  key={value}
                  href={href(c.key, value)}
                  aria-current={v[c.key] === value ? "true" : undefined}
                  replace
                  scroll={false}
                >
                  {label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      )}
    </div>
  );
}
