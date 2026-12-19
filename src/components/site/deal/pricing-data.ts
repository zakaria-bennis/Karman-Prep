// What the Pricing page shows, worked out on the server from offer.ts (numbers) and site-copy.ts section 58
// (words), then handed to PricingPage.tsx.
// Each plan is written the way the trade writes them (Princeton Review, PrepScholar): its
// name, the result it promises, the price, the button, then the facts with numbers in them.
import { ROUTES } from "@/components/site/routes";
import {
  COHORT_SCHOLARSHIP as AWARD,
  formatPrice as $,
  MARCH_PROGRAM as MP,
  PRACTICE_PLAN as PP,
  PRIVATE_PACKAGES,
  PRO_PLAN as PRO,
} from "@/lib/marketing/offer";
import { openPrograms, satLabel } from "@/lib/reserve/programs";
import { list, section } from "@/lib/marketing/site-copy";

export interface PriceAward {
  /** On the badge. */
  badge: string;
  badgeSub: string;
  /** In the placard. */
  name: string;
  sub: string;
  parts: { amount: string; label: string }[];
  how: string[];
  close: string;
}

/** One way to pay for a self-study plan. */
export interface PriceTerm {
  label: string;
  price: string;
  unit: string;
  note: string;
  href: string;
}

/** One cohort, named by the SAT it ends on. */
export interface PriceCohort {
  sat: string;
  starts: string;
  closes: string;
  /** The scholarship is offered for this cohort. */
  award: boolean;
}

export interface PricePlan {
  id: string;
  name: string;
  /** The guarantee, shown with a shield at the top of the card. Practice carries none. */
  promise?: string;
  price?: string;
  unit?: string;
  note?: string;
  /** Self-study: 3 months first (the default), then monthly. */
  terms?: PriceTerm[];
  bullets: string[];
  cta: string;
  href: string;
  /** The plan we most want chosen on its side of the switch. */
  best?: boolean;
  /** A ribbon across the card's corner: "Save 16%". */
  ribbon?: string;
  cohorts?: PriceCohort[];
  award?: PriceAward;
}

export interface PriceProps {
  headline: string;
  sides: { self: string; tutor: string };
  self: PricePlan[];
  tutor: PricePlan[];
  words: {
    sat: string;
    starts: string;
    closes: string;
    link: string;
    /** The "Every plan" slide-over: its title, the plan that fits, and a plan the account already
     *  has ("You're on {plan}.", in place of its button), and a self-study plan theirs already
     *  includes ("Included in {plan}.", named for the plan they hold). */
    every: string;
    fits: string;
    yours: string;
    included: string;
  };
  links: { guarantee: string };
}

const BULLETS = {
  practice: "practice bullets",
  pro: "pro bullets",
  cohort: "cohort bullets",
  "private-10": "small bullets",
  "private-20": "large bullets",
} as const;

/** What a plan includes, as the Pricing page lists it. The payment pages show the same list, so the two
 *  never disagree (founder, 2026-11-29). */
export function planBullets(id: keyof typeof BULLETS): string[] {
  return list(section(58)[BULLETS[id]]);
}

/** A cohort whose enrollment has closed by `now` (through its close day, Central) is left out, as on
 *  Reserve and the Program page (openPrograms). */
export function pricingData(now: Date): PriceProps {
  const s = section(58);
  const [P10, P20] = PRIVATE_PACKAGES;
  const each = (p: { price: number; hours: number }) => p.price / p.hours;
  const money = (n: number) =>
    Number.isInteger(n) ? $(n) : `$${n.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
  const saved = $(each(P10) * P20.hours - P20.price);
  const terms = (plan: { id: string; monthly: number; threeMonths: number }): PriceTerm[] => [
    {
      label: s["term three"],
      price: $(Math.round(plan.threeMonths / 3)),
      unit: s.month,
      note: s["billed three"].replace("{total}", $(plan.threeMonths)),
      href: `${ROUTES.checkout}?plan=${plan.id}&term=quarter`,
    },
    {
      label: s["term one"],
      price: $(plan.monthly),
      unit: s.month,
      note: s["billed one"],
      href: `${ROUTES.checkout}?plan=${plan.id}&term=month`,
    },
  ];
  const call = `${ROUTES.private}#call`;
  // the cohorts still open, from the same list Reserve sells from and the Program page names
  // (lib/reserve/programs.ts): the SAT each ends on, its start, and the day its enrollment closes
  const cohorts = openPrograms(now).map((p) => ({
    sat: p.sat,
    starts: satLabel(p.startDate),
    closes: satLabel(p.closeDay),
    award: p.id === MP.id,
  }));

  return {
    headline: s.headline,
    sides: { self: s.self, tutor: s.tutor },
    words: {
      sat: s.sat,
      starts: s.starts,
      closes: s.closes,
      link: s.link,
      every: s.every,
      fits: s.fits,
      // /billing's line without its price (billing/page.tsx drops the ", ." the same way)
      yours: s["plan now"].replace("{price}", "").replace(/, \.$/, "."),
      included: s.included,
    },
    links: { guarantee: ROUTES.guarantee },
    self: [
      {
        id: PP.id,
        name: PP.name,
        terms: terms(PP),
        bullets: planBullets(PP.id),
        cta: s["practice button"],
        href: `${ROUTES.checkout}?plan=${PP.id}&term=quarter`,
      },
      {
        id: PRO.id,
        name: PRO.name,
        promise: s["pro line"],
        terms: terms(PRO),
        bullets: planBullets(PRO.id),
        cta: s["pro button"],
        href: `${ROUTES.checkout}?plan=${PRO.id}&term=quarter`,
        best: true,
      },
    ],
    tutor: [
      {
        id: "cohort",
        name: MP.planName,
        promise: s["cohort line"],
        price: $(MP.price),
        unit: s["cohort unit"],
        note: s["cohort note"],
        bullets: planBullets("cohort"),
        cta: s["cohort button"],
        href: ROUTES.reserve,
        best: true,
        cohorts,
        award: {
          badge: `${$(AWARD.amount)} ${s["award badge"]}`,
          badgeSub: s["award badge sub"],
          name: s["award name"],
          sub: s["award sub"].replace("{amount}", $(AWARD.amount)),
          parts: [
            { amount: $(AWARD.refund), label: s["award refund"] },
            { amount: $(AWARD.meritBonus), label: s["award bonus"] },
          ],
          how: list(s["award how"]),
          close: s["award close"],
        },
      },
      {
        id: P10.id,
        name: P10.name,
        promise: s["small line"],
        price: $(P10.price),
        unit: `${money(each(P10))} ${s["a session"]}`,
        bullets: planBullets(P10.id),
        cta: s["private button"],
        href: call,
      },
      {
        id: P20.id,
        name: P20.name,
        promise: s["large line"],
        price: $(P20.price),
        unit: `${money(each(P20))} ${s["a session"]}`,
        bullets: planBullets(P20.id),
        cta: s["private button"],
        href: call,
        ribbon: `${s.save} ${saved}`,
      },
    ],
  };
}

/** The same plans for the "Every plan" slide-over (EveryPlan.tsx), which opens over the portal and the
 *  plan-finder: a private plan's button books the free call by itself (/call), as the slide-over's
 *  always did, instead of the call form at the foot of the Private page. */
export function everyPlanData(now: Date): PriceProps {
  const data = pricingData(now);
  return {
    ...data,
    tutor: data.tutor.map((p) =>
      p.href === `${ROUTES.private}#call` ? { ...p, href: ROUTES.call } : p
    ),
  };
}
