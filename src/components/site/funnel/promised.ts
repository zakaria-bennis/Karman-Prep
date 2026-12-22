// What a plan promises from a starting score. Pure, and safe in the browser: the numbers arrive from
// deals.ts, which reads offer.ts on the server.

export type DealId = "pro" | "cohort" | "private-10" | "private-20";

export interface Deal {
  id: DealId;
  name: string;
  price: string;
  /** Half the price, as money: what comes back when they get at least halfway. */
  halfPrice: string;
  /** Points promised, by the highest starting score each covers, lowest first. */
  bands: readonly { upTo: number; gain: number }[];
  /** Above the last band: the promise that the score rises, or none at all. */
  above: "rises" | "none";
  /** The page that says everything about it. */
  href: string;
}

export type Promised = { kind: "points"; gain: number } | { kind: "rises" } | { kind: "none" };

export function promisedFrom(deal: Pick<Deal, "bands" | "above">, start: number): Promised {
  const band = deal.bands.find((b) => start <= b.upTo);
  return band ? { kind: "points", gain: band.gain } : { kind: deal.above };
}

/** A sentence with its {slots} filled in. */
export const fill = (text: string, slots: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in slots ? String(slots[name]) : whole
  );
