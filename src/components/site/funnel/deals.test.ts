// The proposed home page's price list promises exactly what the guarantee does (offer.ts), from every
// starting score a family can slide to, and splits every price into money that can be paid back.
import { describe, expect, it } from "vitest";
import {
  GUARANTEE,
  guaranteedGain,
  PRIVATE_PACKAGES,
  proGuaranteedGain,
} from "@/lib/marketing/offer";
import { deals, money } from "./deals";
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

  it("writes half a price to the cent", () => {
    expect(money(995 / 2)).toBe("$497.50");
    expect(money(1495)).toBe("$1,495");
    const small = deals().find((d) => d.id === "private-10");
    expect(small?.halfPrice).toBe(money(PRIVATE_PACKAGES[0].price / 2));
  });

  it("fills only the slots it knows", () => {
    expect(fill("{a} to {b}", { a: 1 })).toBe("1 to {b}");
  });
});
