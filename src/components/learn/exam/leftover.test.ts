// @vitest-environment jsdom
// What a dead battery leaves behind: the answers of a module that ended meanwhile are sent when the exam is
// opened again (leftover.ts), and stay on the device until Karman has heard them.
import { beforeEach, expect, it, vi } from "vitest";
import { keepAnswerTime } from "@/lib/quiz/answer-times";
import { keptOnDevice } from "@/lib/quiz/kept-on-device";
import type { SittingView } from "@/lib/exams/service";
import { leftoverOf, sendLeftover } from "./leftover";

const AT = "2027-01-04T15:10:00.000Z";
const view = (key: string) =>
  ({ stage: "module", sittingId: "sit", module: { key } }) as unknown as SittingView;
const answer = vi.fn();

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  answer.mockReset().mockResolvedValue({ json: async () => ({ ok: false, kind: "late" }) });
  vi.stubGlobal("fetch", answer);
  keepAnswerTime("sit:rw1", "q1", AT, "C");
  // the battery takes the tab's memory
  sessionStorage.clear();
});

it("sends the answers of the module before, once", async () => {
  await sendLeftover(view("rw2"));
  const body = JSON.parse(answer.mock.calls[0][1].body);
  expect(body).toMatchObject({ sittingId: "sit", module: "rw1", save: true });
  expect(body.answers).toMatchObject([{ questionId: "q1", answer: "C", answeredAt: AT }]);
  expect(leftoverOf(view("rw2"))).toEqual([]);
});

it("keeps them while nobody answers", async () => {
  answer.mockRejectedValue(new TypeError("Failed to fetch"));
  await sendLeftover(view("rw2"));
  expect(keptOnDevice("sit:rw1")).toEqual({ q1: { answer: "C", at: AT } });
});

it("leaves the open module to its own screen, and a finished exam alone", () => {
  expect(leftoverOf(view("rw1"))).toEqual([]);
  expect(leftoverOf({ stage: "done", sittingId: "sit" } as unknown as SittingView)).toEqual([]);
});
