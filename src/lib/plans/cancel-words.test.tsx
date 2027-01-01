// What comes back when a seat or a package is canceled before it starts (cancel-words.ts; founder, 2027-01-01:
// "Keep $95 once Pro has opened. Cancel earlier: everything back."): each case, and each page that says it.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/font/local", () => ({ default: () => ({ className: "", variable: "" }) }));

import RefundsPage from "@/app/(site)/refunds/page";
import TermsPage from "@/app/(site)/terms/page";
import { karmanFacts } from "@/lib/chat-assistant/facts";
import { NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { pairs, section } from "@/lib/marketing/site-copy";
import { CANCEL_COHORT, CANCEL_PRIVATE, CANCEL_TERMS, cancelSeatBefore } from "./cancel-words";
import { openingOf, opensOn } from "./cohort-opening";

const MARCH = NEXT_PROGRAMS[0].startDate;
const at = (iso: string) => new Date(iso);

describe("a seat's own words", () => {
  it("the deposit: free before the day it opens, kept from that day", () => {
    expect(cancelSeatBefore(MARCH, false, at("2027-01-02T18:00:00Z"))).toBe(
      "Free to cancel before February 15, when Pro opens. From that day until the first class, the $95 deposit is kept."
    );
    expect(cancelSeatBefore(MARCH, false, at("2027-02-20T18:00:00Z"))).toBe(
      "Pro opens right away with this seat. If you cancel before the first class, the $95 deposit is kept."
    );
  });

  it("paid in full: free before its own, earlier day, then all but $95", () => {
    expect(cancelSeatBefore(MARCH, true, at("2027-01-02T18:00:00Z"))).toBe(
      "Free to cancel before February 1, when Pro opens. From that day until the first class, $95 is kept and you get the rest back."
    );
    const late = cancelSeatBefore(MARCH, true, at("2027-02-10T18:00:00Z"));
    expect(late).toContain("Pro opens right away");
    expect(late).not.toContain("Free to cancel");
  });

  it("changes at the very moment Pro opens, midnight Central", () => {
    for (const full of [true, false]) {
      const opens = opensOn(MARCH, full)!.getTime();
      const seat = { paidInFull: full, monthWhenFull: true, startDay: MARCH, opensAt: null };
      for (const ms of [opens - 1000, opens]) {
        const now = new Date(ms);
        expect(cancelSeatBefore(MARCH, full, now).startsWith("Free to cancel")).toBe(
          !openingOf(seat, now).open
        );
      }
    }
    // 11:59 pm on January 31 in Central is February 1 in UTC: still free
    expect(cancelSeatBefore(MARCH, true, at("2027-02-01T05:59:00Z"))).toContain("Free to cancel");
    expect(cancelSeatBefore(MARCH, true, at("2027-02-01T06:00:00Z"))).toContain("right away");
  });

  it("with no class chosen yet, names no day", () => {
    expect(cancelSeatBefore(null, true)).toContain("until Pro opens, one month before the first");
    expect(cancelSeatBefore(null, false)).toContain("until Pro opens, two weeks before the first");
  });
});

describe("the rule on each page", () => {
  const text = (el: React.ReactElement) =>
    renderToStaticMarkup(el)
      .replace(/<[^>]+>/g, "")
      .replaceAll("&#x27;", "'");

  it("gives $900 of $995 back, nothing of a deposit, all but $95 of a package", () => {
    expect(CANCEL_COHORT).toContain("a $95 deposit isn't refunded");
    expect(CANCEL_COHORT).toContain("paid $995 gets $900 back");
    expect(CANCEL_PRIVATE).toBe(
      "Pro opens the day you pay. If you cancel before the first session, you get everything back except $95."
    );
    expect(CANCEL_TERMS).toEqual({ cancelKeeps: "95" });
  });

  it.each([
    ["the Terms", () => text(<TermsPage />)],
    ["the Refunds page", () => text(<RefundsPage />)],
    ["the assistants", () => karmanFacts(at("2027-01-02T18:00:00Z"))],
  ])("%s", (_name, said) => {
    const t = said();
    expect(t).toContain(CANCEL_COHORT);
    expect(t).toContain(CANCEL_PRIVATE);
    expect(t).toContain("billing@karmanprep.com");
    expect(t).toContain("sold before this rule keeps the terms it was sold with");
    expect(t).not.toContain("refundable deposit");
    // in full before the first class: only for a seat sold before this rule
    expect(t.split("refunded in full if you cancel before the first class")).toHaveLength(2);
  });

  it("the FAQ no longer says a plain yes", () => {
    const a = pairs(section(71).money).find(([q]) => q === "Is the $95 deposit refundable?")?.[1];
    expect(a).toContain(CANCEL_COHORT);
    expect(a).toContain("To cancel, write to billing@karmanprep.com.");
    expect(a).not.toMatch(/^Yes\./);
  });
});
