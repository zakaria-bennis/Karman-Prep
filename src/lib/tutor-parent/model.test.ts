import { describe, expect, it } from "vitest";
import { KIND_LABEL } from "@/lib/parent/messages-model";
import {
  MISSES,
  copyToSupport,
  isOverdue,
  isTwice,
  tooFast,
  waitingSince,
  type Row,
} from "./model";
import { isAboutPayment } from "./payment-words";

const NOW = Date.parse("2026-12-30T18:00:00Z");
const ago = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();
const row = (author_role: Row["author_role"], hours: number, over: Partial<Row> = {}): Row => ({
  author_role,
  kind: "message",
  settled_at: null,
  created_at: ago(hours),
  ...over,
});

it("says a class will be missed in the words the parent picked", () => {
  expect(MISSES).toBe(KIND_LABEL.miss_class);
});

describe("a message about a payment", () => {
  it.each([
    "Can I get a refund?",
    "My card was charged twice",
    "I need the invoice for December",
    "How do I cancel?",
    "What's the PRICE of ten more hours",
    "They billed me $49",
    "I paid 200 dollars already",
    "we want to switch to a cheaper plan",
    "please send a reciept",
    "The payment didn’t go through",
    "Quiero un reembolso",
    // not clear: the copy goes
    "Can we cancel Thursday?",
    "Is there a discount for his brother?",
  ])("is seen: %s", (said) => expect(isAboutPayment(said)).toBe(true));

  it.each([
    "Is she paying attention in class?",
    "Please pay close attention to grammar",
    "Do the flash cards help?",
    "His report card came home",
    "What is the study plan for this week?",
    "She plans to study on Sunday",
    "Nora said the last module felt long",
    "Thank you!",
  ])("studying is not: %s", (said) => expect(isAboutPayment(said)).toBe(false));

  it("takes along what follows it within the hour, and no more", () => {
    const paid = { created_at: ago(0.5), support_at: ago(0.5) };
    expect(copyToSupport("Can you fix that?", paid, NOW)).toBe(true);
    expect(copyToSupport("Can you fix that?", { ...paid, created_at: ago(2) }, NOW)).toBe(false);
    expect(copyToSupport("Can you fix that?", { ...paid, support_at: null }, NOW)).toBe(false);
    expect(copyToSupport("Can you fix that?", null, NOW)).toBe(false);
  });
});

describe("a parent waiting for the tutor", () => {
  it("counts from the first message not answered", () => {
    expect(waitingSince([row("parent", 1), row("parent", 30), row("tutor", 40)])).toBe(ago(30));
    expect(waitingSince([row("tutor", 1), row("parent", 30)])).toBeNull();
    expect(waitingSince([])).toBeNull();
  });
  it("a session's status is no answer", () =>
    expect(waitingSince([row("tutor", 1, { kind: "status" }), row("parent", 30)])).toBe(ago(30)));
  it("one that needs no answer does not wait", () =>
    expect(waitingSince([row("parent", 30, { settled_at: ago(2) })])).toBeNull());
  it("is a task after one day, not before", () => {
    expect(isOverdue(ago(23.9), NOW)).toBe(false);
    expect(isOverdue(ago(24), NOW)).toBe(true);
    expect(isOverdue(null, NOW)).toBe(false);
  });
});

describe("how fast one may write", () => {
  it("a parent: ten in ten minutes, sixty a day", () => {
    const many = (n: number, hours: number) => Array.from({ length: n }, () => ago(hours));
    expect(tooFast("parent", many(9, 0.1), NOW)).toBe(false);
    expect(tooFast("parent", many(10, 0.1), NOW)).toBe(true);
    expect(tooFast("parent", many(59, 3), NOW)).toBe(false);
    expect(tooFast("parent", many(60, 3), NOW)).toBe(true);
    expect(tooFast("tutor", many(39, 0.1), NOW)).toBe(false);
  });
  it("the same words pressed twice are one", () => {
    const hi = (hours: number) => ({
      author_role: "parent" as const,
      body: "Hi",
      created_at: ago(hours),
    });
    expect(isTwice("Hi", "parent", hi(0.01), NOW)).toBe(true);
    expect(isTwice("Hi", "parent", hi(1), NOW)).toBe(false);
    expect(isTwice("Hi", "parent", null, NOW)).toBe(false);
    // the other side said it last: this is an answer
    expect(isTwice("Hi", "tutor", hi(0.01), NOW)).toBe(false);
  });
});
