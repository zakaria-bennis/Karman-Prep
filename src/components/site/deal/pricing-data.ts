// What the Pricing page shows, worked out on the server from offer.ts (numbers) and site-copy.ts section 58
// (words), then handed to PricingPage.tsx.
// Self-study is one plan, Pro, with three terms (founder, 2026-12-20).
// Each plan is written the way the trade writes them (Princeton Review, PrepScholar): its
// name, the result it promises, the price, the button, then the facts with numbers in them.
import { ROUTES } from "@/components/site/routes";
import {
  COHORT_SCHOLARSHIP as AWARD,
  formatPrice as $,
  MARCH_PROGRAM as MP,
  SCHOLARSHIP_COHORT,
  PRIVATE_PACKAGES,
  PRO_DEFAULT_TERM,
  PRO_PLAN as PRO,
  PRO_TERMS,
  proByTheMonth,
  type ProTerm,
} from "@/lib/marketing/offer";
import { RESERVE } from "@/lib/marketing/reserve-copy";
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

/** One way to pay for Pro: the price is what it comes to a month, the note what is billed. */
export interface PriceTerm {
  label: string;
  price: string;
  unit: string;
  note: string;
  /** What is billed, as the note writes it. */
  total: string;
  /** What the same months cost paid by the month: crossed out before the total, and as a sentence for a
   *  screen reader (BilledNote.tsx). Only on a term that costs less than that. */
  byMonth?: { price: string; said: string };
  /** A second line under the note: what happens at the end of the term. */
  more: string;
  /** A few words beside the plan's name while the term is picked: "Best value". */
  tag?: string;
  href: string;
}

/** One cohort, named by the SAT it ends on. */
export interface PriceCohort {
  /** The class in offer.ts, which Reserve opens on. */
  id: string;
  sat: string;
  /** The same SAT as a date: "2027-08-28". */
  satDate: string;
  starts: string;
  closes: string;
  /** The scholarship is offered for this cohort. */
  award: boolean;
}

export interface PricePlan {
  id: string;
  name: string;
  /** The guarantee, shown with a shield at the top of the card. */
  promise?: string;
  /** The free days a new account starts with. */
  trial?: string;
  price?: string;
  unit?: string;
  note?: string;
  /** Pro: monthly, 3 months, then 12 months (PRO_TERMS). */
  terms?: PriceTerm[];
  /** The term picked until the family picks another. */
  defaultTerm?: number;
  /** "Everything in Pro, plus": what the list adds to. */
  lead?: string;
  bullets: string[];
  cta: string;
  href: string;
  /** The plan we most want chosen on its side of the switch. */
  best?: boolean;
  /** A ribbon across the card's corner: "Save 16%". */
  ribbon?: string;
  cohorts?: PriceCohort[];
  /** No class is on sale: said where its dates stand. */
  closed?: string;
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

/** What each private package includes, in the words of the Private tutoring page's cards (site-copy.ts, section
 *  33). Every page that lists a package reads them here (founder, 2026-12-29: the same words everywhere). */
export function privatePack(id: "private-10" | "private-20") {
  const s = section(33);
  const k = id === "private-10" ? "small" : "large";
  return {
    /** "Everything in Pro, plus" */
    lead: s[`${k} lead`],
    bullets: list(s[`${k} bullets`]),
    /** "Up to +160 points, or money back or 5 free sessions": the last line of its list. */
    guarantee: s[`${k} guarantee`],
  };
}

/** What a plan includes, as one list for the payment pages: the same words as its card, so the two never
 *  disagree (founder, 2026-11-29). A private package's guarantee is left out: they show it on its own. */
export function planBullets(id: "pro" | "cohort" | "private-10" | "private-20"): string[] {
  const s = section(58);
  if (id === "pro") return list(s["pro bullets"]);
  const { lead, bullets } =
    id === "cohort"
      ? { lead: s["cohort lead"], bullets: list(s["cohort bullets"]) }
      : privatePack(id);
  return [lead.replace(/, plus$/, ""), ...bullets];
}

/** The same Pro facts, said to the parent who pays (/join/pay): each line that speaks to the student
 *  gives way, in order, to the one written for a parent. */
export function proForParents(): string[] {
  const said = list(section(58)["pro bullets for a parent"]);
  return planBullets("pro").map((line) =>
    /\byour?\b/i.test(line) ? (said.shift() ?? line) : line
  );
}

/** A cohort whose enrollment has closed by `now` (through its close day, Central) is left out, as on
 *  Reserve and the Program page (openPrograms). */
export function pricingData(now: Date): PriceProps {
  const s = section(58);
  const [P10, P20] = PRIVATE_PACKAGES;
  const each = (p: { price: number; hours: number }) => p.price / p.hours;
  const money = (n: number) =>
    Number.isInteger(n) ? $(n) : `$${n.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
  /** A private card's own list ends with its guarantee, as on the Private tutoring page. */
  const card = (id: Parameters<typeof privatePack>[0]) => {
    const { lead, bullets, guarantee } = privatePack(id);
    return { lead, bullets: [...bullets, guarantee] };
  };
  const saved = $(each(P10) * P20.hours - P20.price);
  const WORDS: Record<ProTerm, { label: string; billed: string; more: string; tag?: string }> = {
    year: {
      label: s["term year"],
      billed: s["billed year"],
      more: s["more year"],
      tag: s["tag year"],
    },
    quarter: {
      label: s["term three"],
      billed: s["billed three"],
      more: s["more renews"],
      tag: s["tag three"],
    },
    month: { label: s["term one"], billed: s["billed one"], more: s["more renews"] },
  };
  const terms: PriceTerm[] = PRO_TERMS.map((t) => ({
    label: WORDS[t.term].label,
    price: $(Math.round(t.price / t.months)),
    unit: s.month,
    note: WORDS[t.term].billed.replace("{total}", $(t.price)),
    total: $(t.price),
    byMonth:
      t.price < proByTheMonth(t.months)
        ? {
            price: $(proByTheMonth(t.months)),
            said: s["by the month"].replace("{price}", $(proByTheMonth(t.months))),
          }
        : undefined,
    more: WORDS[t.term].more,
    tag: WORDS[t.term].tag,
    href: `${ROUTES.checkout}?plan=${PRO.id}&term=${t.term}`,
  }));
  const defaultTerm = PRO_TERMS.findIndex((t) => t.term === PRO_DEFAULT_TERM);
  // the cohorts still open, from the same list Reserve sells from and the Program page names
  // (lib/reserve/programs.ts): the SAT each ends on, its start, and the day its enrollment closes
  const cohorts = openPrograms(now).map((p) => ({
    id: p.id,
    sat: p.sat,
    satDate: p.satDate,
    starts: satLabel(p.startDate),
    closes: satLabel(p.closeDay),
    award: p.id === SCHOLARSHIP_COHORT,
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
        id: PRO.id,
        name: PRO.name,
        promise: s["pro line"],
        trial: s["pro trial"],
        terms,
        defaultTerm,
        bullets: planBullets(PRO.id),
        cta: s["pro button"],
        href: terms[defaultTerm].href,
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
        lead: s["cohort lead"],
        bullets: list(s["cohort bullets"]),
        // with no class on sale there is nothing to reserve: Reserve's own closed words, and a call
        ...(cohorts.length
          ? { cta: s["cohort button"], href: ROUTES.reserve, cohorts }
          : {
              cta: RESERVE.closed.button,
              href: RESERVE.closed.href,
              closed: RESERVE.closed.headline,
            }),
        best: true,
        // no open cohort offers it: no badge, and no empty place where it stood
        award: cohorts.some((c) => c.award)
          ? {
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
            }
          : undefined,
      },
      {
        id: P10.id,
        name: P10.name,
        price: $(P10.price),
        unit: `${money(each(P10))} ${s["a session"]}`,
        ...card(P10.id),
        cta: s["private button"].replace("{plan}", P10.name),
        href: `${ROUTES.checkout}?plan=${P10.id}`,
      },
      {
        id: P20.id,
        name: P20.name,
        price: $(P20.price),
        unit: `${money(each(P20))} ${s["a session"]}`,
        ...card(P20.id),
        cta: s["private button"].replace("{plan}", P20.name),
        href: `${ROUTES.checkout}?plan=${P20.id}`,
        ribbon: `${s.save} ${saved}`,
      },
    ],
  };
}

/** The same plans for the "Every plan" slide-over (EveryPlan.tsx), which opens over the portal and the
 *  plan-finder. A private package's button goes to checkout there too (2026-12-19: no call needed). */
export const everyPlanData = (now: Date): PriceProps => pricingData(now);
