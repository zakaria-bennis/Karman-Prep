// What the founder decided on 2026-12-30: any number of hours, the packages' prices added up, then his discount.
import { describe, expect, it } from "vitest";
import { PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { ORDER_HOURS_MAX, orderPrice, packFor, shares } from "./price";

const cost = (hours: number) => PRIVATE_PACKAGES.find((p) => p.hours === hours)!.price * 100;

describe("the price of an order", () => {
  it("adds up the packages: 30 hours is $3,990 and 50 is $6,485", () => {
    expect(orderPrice(10, null)?.due).toBe(cost(10));
    expect(orderPrice(20, null)?.due).toBe(cost(20));
    expect(orderPrice(30, null)?.due).toBe(3990_00);
    expect(orderPrice(50, null)?.due).toBe(6485_00);
  });

  it("never asks more for fewer hours", () => {
    let last = 0;
    for (let h = 1; h <= ORDER_HOURS_MAX; h++) {
      const { due } = orderPrice(h, null)!;
      expect(due).toBeGreaterThanOrEqual(last);
      last = due;
    }
    expect(orderPrice(18, null)?.due).toBe(cost(20));
  });

  it("takes a percent or dollars off, and never leaves nothing to pay", () => {
    expect(orderPrice(30, { percent: 10 })).toEqual({ list: 399000, cut: 39900, due: 359100 });
    expect(orderPrice(30, { cents: 5000 })?.due).toBe(394000);
    expect(orderPrice(10, { cents: cost(10) })).toBeNull();
    expect(orderPrice(10, { cents: -100 })).toBeNull();
    for (const h of [0, -1, 1.5, NaN, ORDER_HOURS_MAX + 1]) expect(orderPrice(h, null)).toBeNull();
  });

  it("20 hours and up carry Private 20's guarantee", () => {
    expect([5, 10, 19, 20, 30, 50].map(packFor)).toEqual([
      "private-10",
      "private-10",
      "private-10",
      "private-20",
      "private-20",
      "private-20",
    ]);
  });

  it("shares hours and money with nothing lost", () => {
    expect(shares(30, 2)).toEqual([15, 15]);
    expect(shares(31, 2)).toEqual([16, 15]);
    expect(shares(359101, 3).reduce((a, b) => a + b)).toBe(359101);
  });
});
