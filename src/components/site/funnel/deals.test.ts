// The proposed home page's list of plans promises exactly what the guarantee does (offer.ts), from every
// starting score a family can slide to, and shows no price.
import { describe, expect, it } from "vitest";
import { GUARANTEE, guaranteedGain, proGuaranteedGain } from "@/lib/marketing/offer";
import { section } from "@/lib/marketing/site-copy";
import { DEAL } from "@/app/(site)/preview/home-funnel/words";
import { deals } from "./deals";
import { fill, promisedFrom } from "./promised";

const starts = Array.from({ length: 76 }, (_, i) => 800 + i * 10);

describe("deals", () => {
  it("promises what the guarantee promises, at every starting score", () => {
    for (const deal of deals())
      for (const start of starts) {
        const points =
          deal.id === "pro"
            ? proGuaranteedGain(start)
            : guaranteedGain(start, GUARANTEE.trackOf[deal.id]);
        const got = promisedFrom(deal, start);
        expect(got.kind === "points" ? got.gain : null, `${deal.id} from ${start}`).toBe(points);
        if (points === null) expect(got.kind).toBe(deal.id === "pro" ? "none" : "rises");
      }
  });

  it("halves every target into whole steps of ten, so the outcomes read as real scores", () => {
    for (const deal of deals())
      for (const { gain } of deal.bands) if (deal.id !== "pro") expect((gain / 2) % 10).toBe(0);
  });

  it("keeps every price off the page: the founder gives first", () => {
    expect(JSON.stringify([deals(), DEAL, section(13).opener])).not.toMatch(/\$\d/);
  });

  it("fills only the slots it knows", () => {
    expect(fill("{a} to {b}", { a: 1 })).toBe("1 to {b}");
  });
});
