// The four paid ways to do Karman, each with its price and what it promises from a given starting score:
// the rows of the proposed home page's price section (PricePromise.tsx). Every number comes from offer.ts;
// the words are the page's own (src/app/(site)/preview/home-funnel/words.ts). Worked out on the server and
// handed to the page, so offer.ts stays out of the browser.
import {
  formatPrice,
  GUARANTEE,
  guaranteedGain,
  MARCH_PROGRAM,
  PRIVATE_PACKAGES,
  PRO_DEFAULT_TERM,
  PRO_GUARANTEE,
  PRO_PLAN,
  PRO_TERMS,
  type GuaranteePlanId,
} from "@/lib/marketing/offer";
import { ROUTES } from "@/components/site/routes";
import type { Deal } from "./promised";

/** "$497.50", "$1,247.50", "$995": cents only when there are some. */
export const money = (n: number) =>
  Number.isInteger(n)
    ? formatPrice(n)
    : `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function deals(): Deal[] {
  const [small, large] = PRIVATE_PACKAGES;
  const pro = PRO_TERMS.find((t) => t.term === PRO_DEFAULT_TERM) ?? PRO_TERMS[0];
  const taught = (id: GuaranteePlanId, name: string, price: number, href: string): Deal => ({
    id,
    name,
    price: money(price),
    halfPrice: money(price / 2),
    bands: GUARANTEE.bands.map((b) => ({
      upTo: b.upTo,
      gain: guaranteedGain(b.upTo, GUARANTEE.trackOf[id]) ?? 0,
    })),
    above: "rises",
    href,
  });
  return [
    {
      id: "pro",
      name: PRO_PLAN.name,
      price: money(pro.price),
      halfPrice: "",
      bands: PRO_GUARANTEE.bands.map((b) => ({ upTo: b.upTo, gain: b.gain })),
      above: "none",
      href: ROUTES.pricing,
    },
    taught("cohort", MARCH_PROGRAM.planName, MARCH_PROGRAM.price, ROUTES.program),
    taught(small.id, small.name, small.price, ROUTES.private),
    taught(large.id, large.name, large.price, ROUTES.private),
  ];
}
