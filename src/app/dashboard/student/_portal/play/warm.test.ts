import { afterEach, beforeEach, expect, it, vi } from "vitest";

const post = vi.hoisted(() => vi.fn());
vi.mock("./strategyLeft", () => ({ readLeft: async () => null }));
vi.mock("./postStart", () => ({ postStart: post }));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isLoaded: true, userId: "a" }) }));
vi.mock("@/app/learn/play-actions", () => ({}));
vi.mock("@/app/learn/remix-actions", () => ({ actionOpenRemix: vi.fn() }));
vi.mock("@/app/learn/quiz-run-actions", () => ({}));
vi.mock("@/lib/portal/review-set-actions", () => ({}));

import { openActivity } from "./openActivity";
import { forgetWarm, resetWarm, warm } from "./warm";

const set = (skillId: string) => ({ kind: "set", skillId, skill: skillId }) as const;
const answer = (id: string) => ({ ok: true, value: { view: { id }, seed: "s" } });

beforeEach(() => {
  let asks = 0;
  post.mockReset().mockImplementation(async () => answer(`ask ${++asks}`));
});
afterEach(() => {
  resetWarm();
  vi.useRealTimers();
});
const opened = async (id: string, who = "a") => {
  const r = await openActivity(set(id), who);
  return r && "view" in r ? r.view.id : r;
};

it("a press takes what was made ready, once", async () => {
  warm(set("circles"), "a");
  warm(set("circles"), "a");
  expect(post).toHaveBeenCalledOnce();
  expect(await opened("circles")).toBe("ask 1");
  expect(post).toHaveBeenCalledOnce();
  expect(await opened("circles")).toBe("ask 2");
});

it("never hands one student's to another, nor an old one, nor one from before a play", async () => {
  vi.useFakeTimers();
  warm(set("circles"), "a");
  expect(await opened("circles", "b")).toBe("ask 2");
  vi.advanceTimersByTime(11 * 60_000);
  expect(await opened("circles")).toBe("ask 3");
  warm(set("circles"), "a");
  forgetWarm();
  expect(await opened("circles")).toBe("ask 5");
});

it("one that failed is asked for again by the press", async () => {
  post.mockResolvedValueOnce({ ok: false, error: "no" });
  warm(set("circles"), "a");
  expect(await opened("circles")).toBe("ask 1");
  post.mockRejectedValueOnce(new TypeError("offline"));
  warm(set("circles"), "a");
  expect(await opened("circles")).toBe("ask 2");
});

it("guesses never use up the student's own starts: four a minute at most", () => {
  for (const id of ["a", "b", "c", "d", "e", "f"]) warm(set(id), "a");
  expect(post).toHaveBeenCalledTimes(4);
});

it("a tutor's mistake set is not chosen before it is started", () => {
  warm({ kind: "review", homeworkId: "11111111-1111-4111-8111-111111111111" }, "a");
  expect(post).not.toHaveBeenCalled();
});
