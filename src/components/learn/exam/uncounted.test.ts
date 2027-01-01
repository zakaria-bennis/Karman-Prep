import { expect, it } from "vitest";
import type { SittingView } from "@/lib/exams/service";
import { uncounted } from "./uncounted";

const time = (at: string) => `2026-12-12T${at}.000Z`;
const from = {
  stage: "module",
  module: { key: "m2", saved: { a: { answeredAt: time("15:01:00") } } },
} as unknown as Parameters<typeof uncounted>[0];
const now = (stage: string, serverNow = "15:11:00") =>
  ({
    stage,
    serverNow: time(serverNow),
    ended: { m2: time("15:10:00") },
  }) as unknown as SittingView;
const answers = [
  { questionId: "a", answeredAt: time("15:01:00") },
  { questionId: "b", answeredAt: time("15:09:58") },
  { questionId: "c", answeredAt: time("15:10:02") },
  { questionId: "d", answeredAt: null },
];

it("counts what was given after the hand-in", () => {
  expect(uncounted(from, answers, {}, now("module"))).toBe(1);
});

it("once the exam has its result the same, and long after it every answer that never arrived", () => {
  expect(uncounted(from, answers, {}, now("done"))).toBe(1);
  expect(uncounted(from, answers, {}, now("done", "15:21:00"))).toBe(2);
  expect(uncounted(from, answers, { b: time("15:09:58") }, now("done", "15:21:00"))).toBe(1);
});
