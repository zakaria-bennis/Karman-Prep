import { afterEach, beforeEach, expect, it, vi } from "vitest";

const post = vi.hoisted(() => vi.fn());
const action = vi.hoisted(() => vi.fn());
vi.mock("./postStart", () => ({ postStart: post }));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isLoaded: true, userId: "a" }) }));
vi.mock("@/app/learn/play-actions", () => ({ actionStartSkillSet: action }));
vi.mock("@/app/learn/remix-actions", () => ({ actionOpenRemix: vi.fn() }));
vi.mock("@/app/learn/quiz-run-actions", () => ({}));
vi.mock("@/lib/portal/review-set-actions", () => ({}));

import { openActivity } from "./openActivity";
import { forgetWarm, resetWarm, warm } from "./warm";

const set = (skillId: string) => ({ kind: "set", skillId, skill: skillId }) as const;
const answer = (id: string) => ({ ok: true, value: { view: { id }, seed: "s" } });

beforeEach(() => {
  post.mockReset().mockImplementation(async () => answer("ahead"));
  action.mockReset().mockImplementation(async () => answer("asked"));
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
  expect(await opened("circles")).toBe("ahead");
  expect(action).not.toHaveBeenCalled();
  expect(await opened("circles")).toBe("asked");
});

it("never hands one student's to another, nor an old one, nor one from before a play", async () => {
  vi.useFakeTimers();
  warm(set("circles"), "a");
  expect(await opened("circles", "b")).toBe("asked");
  vi.advanceTimersByTime(11 * 60_000);
  expect(await opened("circles")).toBe("asked");
  warm(set("circles"), "a");
  forgetWarm();
  expect(await opened("circles")).toBe("asked");
});

it("one that failed is asked for again by the press", async () => {
  post.mockResolvedValueOnce({ ok: false, error: "no" });
  warm(set("circles"), "a");
  expect(await opened("circles")).toBe("asked");
  post.mockRejectedValueOnce(new TypeError("offline"));
  warm(set("circles"), "a");
  expect(await opened("circles")).toBe("asked");
});

it("guesses never use up the student's own starts: four a minute at most", () => {
  for (const id of ["a", "b", "c", "d", "e", "f"]) warm(set(id), "a");
  expect(post).toHaveBeenCalledTimes(4);
});
