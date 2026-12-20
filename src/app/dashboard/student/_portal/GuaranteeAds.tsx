"use client";

// MOCKUPS (founder, 2026-12-19): what a Free or Practice student sees under Settings, Guarantee.
// An advertisement, not a list: Pro's guarantee first, then the Cohort's and Private's, each with
// what comes with it. Three looks on the design page (?gstate=sell&g=a|b|c); the one he picks stays
// and the others go. Every number is from offer.ts.
import {
  MARCH_PROGRAM as MP,
  PRIVATE_PACKAGES,
  PRO_GUARANTEE as PG,
  PRO_PLAN,
  QUESTION_BANK as QB,
  formatPrice,
  guaranteeMax,
} from "@/lib/marketing/offer";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./guaranteeAds.module.css";

export type AdLook = "a" | "b" | "c";

interface Offer {
  key: "pro" | "cohort" | "private";
  name: string;
  points: number;
  upTo: boolean;
  price: string;
  per: string;
  lines: string[];
  go: string;
}

const OFFERS: Offer[] = [
  {
    key: "pro",
    name: PRO_PLAN.name,
    points: PG.bands[0].gain,
    upTo: false,
    price: formatPrice(PRO_PLAN.monthly),
    per: "a month",
    lines: [
      `${QB.verifiedCount} questions, the hardest included`,
      `${QB.proTests} full-length exams`,
      "Video explanations",
    ],
    go: "Get Pro",
  },
  {
    key: "cohort",
    name: "Cohort",
    points: guaranteeMax("cohort"),
    upTo: true,
    price: formatPrice(MP.price),
    per: `${MP.weeks} weeks`,
    lines: [
      `${MP.classesPerWeek} live classes a week`,
      `${MP.fullLengthTests} full-length tests`,
      "Everything in Pro",
    ],
    go: "See the Cohort",
  },
  {
    key: "private",
    name: "Private",
    points: guaranteeMax("private"),
    upTo: true,
    price: `From ${formatPrice(PRIVATE_PACKAGES[0].price)}`,
    per: `${PRIVATE_PACKAGES[0].hours} or ${PRIVATE_PACKAGES[1].hours} hours`,
    lines: ["Your own tutor, one on one", "Sessions around your week", "Everything in Pro"],
    go: "See Private",
  },
];
const [PRO, COHORT, PRIVATE] = OFFERS as [Offer, Offer, Offer];

function Points({ o }: { o: Offer }) {
  return (
    <p className={styles.points}>
      {o.upTo && <small>up to</small>}
      <b>+{o.points}</b>
      <span>points</span>
    </p>
  );
}

function Lines({ o }: { o: Offer }) {
  return (
    <ul className={styles.lines}>
      {o.lines.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ul>
  );
}

function Go({ o, lead }: { o: Offer; lead?: boolean }) {
  return (
    <div className={styles.go}>
      <button type="button" className={lead ? kit.go : styles.quiet}>
        {o.go}
      </button>
      <small>
        {o.price}, {o.per}
      </small>
    </div>
  );
}

/* A: one wide banner for Pro, and two smaller ones under it. */
function Banner() {
  return (
    <div className={styles.ads} data-look="a">
      <section className={styles.hero}>
        <div>
          <p className={styles.kicker}>The Pro guarantee</p>
          <h2>
            +{PRO.points} points,
            <br />
            or your money back.
          </h2>
          <Lines o={PRO} />
          <Go o={PRO} lead />
        </div>
        <div className={styles.stamp} aria-hidden="true">
          <b>+{PRO.points}</b>
          <span>or your money back</span>
        </div>
      </section>
      <div className={styles.pair}>
        {[COHORT, PRIVATE].map((o) => (
          <section key={o.key} className={styles.small}>
            <p className={styles.kicker}>{o.name}</p>
            <Points o={o} />
            <Lines o={o} />
            <Go o={o} />
          </section>
        ))}
      </div>
    </div>
  );
}

/* B: three posters side by side, Pro in the brand color. */
function Posters() {
  return (
    <div className={styles.ads} data-look="b">
      <p className={styles.over}>Your score goes up, or your money comes back.</p>
      <div className={styles.posters}>
        {OFFERS.map((o) => (
          <section key={o.key} className={styles.poster} data-lead={o.key === "pro" || undefined}>
            <p className={styles.kicker}>{o.name}</p>
            <Points o={o} />
            <Lines o={o} />
            <Go o={o} lead={o.key !== "pro"} />
          </section>
        ))}
      </div>
    </div>
  );
}

/* C: one banner, three steps that rise with the promise. */
function Steps() {
  const top = PRIVATE.points;
  return (
    <div className={styles.ads} data-look="c">
      <section className={styles.rise}>
        <p className={styles.kicker}>Guaranteed</p>
        <h2>The more help, the bigger the promise.</h2>
        <div className={styles.steps}>
          {OFFERS.map((o) => (
            <div key={o.key} className={styles.step} data-lead={o.key === "pro" || undefined}>
              <Points o={o} />
              <i style={{ height: `${Math.round((o.points / top) * 120)}px` }} aria-hidden="true" />
              <b>{o.name}</b>
              <small>
                {o.price}, {o.per}
              </small>
            </div>
          ))}
        </div>
        <div className={styles.riseGo}>
          <button type="button" className={kit.go}>
            Get Pro
          </button>
          <button type="button" className={styles.quiet}>
            See the Cohort
          </button>
          <button type="button" className={styles.quiet}>
            See Private
          </button>
        </div>
      </section>
      <div className={styles.trio}>
        {OFFERS.map((o) => (
          <section key={o.key} className={styles.small}>
            <p className={styles.kicker}>{o.name}</p>
            <Lines o={o} />
          </section>
        ))}
      </div>
    </div>
  );
}

export function GuaranteeAd({ look }: { look: AdLook }) {
  return look === "a" ? <Banner /> : look === "b" ? <Posters /> : <Steps />;
}
