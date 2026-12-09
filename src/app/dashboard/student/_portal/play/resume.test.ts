// @vitest-environment jsdom
// What a tab remembers of the activity it had open, and when it lets it go (play/resume.ts).
import { beforeEach, describe, expect, it } from "vitest";
import {
  KEEP_MS,
  firstLook,
  forget,
  loadLocal,
  recall,
  remember,
  resetFirstLook,
  saveLocal,
} from "./resume";

const daily = { kind: "daily" } as const;
const run = { kind: "run", runId: "8d7f0c1e-0000-4000-8000-000000000001", seed: "s" } as const;

beforeEach(() => {
  sessionStorage.clear();
  resetFirstLook();
});

describe("remembering the activity on screen", () => {
  it("brings it back for the same student", () => {
    remember("user_a", daily, run, 1000);
    expect(recall("user_a", 2000)).toMatchObject({ who: "user_a", request: daily, reopen: run });
  });
  it("reopens over the moving landscape, never see-through onto whatever page is underneath", () => {
    // the Homework card's challenge plays over the card's city; a reload does not bring the card back
    remember("user_a", { kind: "challenge", noWorld: true }, { kind: "challenge" }, 1000);
    expect(recall("user_a", 2000)?.request).toEqual({ kind: "challenge" });
  });
  it("never keeps a made-up play", () => {
    remember("user_a", { kind: "demo", title: "D", questions: [] }, run, 1000);
    expect(recall("user_a", 2000)).toBeNull();
  });
  it("keeps nothing with nobody signed in", () => {
    remember("", daily, run, 1000);
    expect(sessionStorage.length).toBe(0);
  });
});

describe("letting it go", () => {
  it("is let go once forgotten (Exit, Done, the ending, leaving the page)", () => {
    remember("user_a", daily, run, 1000);
    forget();
    expect(recall("user_a", 2000)).toBeNull();
  });
  it("another student signed in on the same tab: not theirs, and let go for good", () => {
    remember("user_a", daily, run, 1000);
    expect(recall("user_b", 2000)).toBeNull();
    expect(recall("user_a", 2000)).toBeNull();
  });
  it("nobody known yet (Clerk still loading): nothing reopens, nothing is let go", () => {
    remember("user_a", daily, run, 1000);
    expect(recall(undefined, 2000)).toBeNull();
    expect(recall(null, 2000)).toBeNull();
    expect(recall("user_a", 2000)).not.toBeNull();
  });
  it("too old: a tab left open for days does not pull the student back in", () => {
    remember("user_a", daily, run, 1000);
    expect(recall("user_a", 1000 + KEEP_MS)).toBeNull();
    expect(sessionStorage.getItem("karman-play-open")).toBeNull();
  });
  it("unreadable or from another version: let go", () => {
    sessionStorage.setItem("karman-play-open", "{not json");
    expect(recall("user_a")).toBeNull();
    sessionStorage.setItem(
      "karman-play-open",
      JSON.stringify({ v: 0, who: "user_a", request: daily, reopen: run, at: Date.now() })
    );
    expect(recall("user_a")).toBeNull();
    expect(sessionStorage.getItem("karman-play-open")).toBeNull();
  });
  it("a run kept without its id is let go", () => {
    sessionStorage.setItem(
      "karman-play-open",
      JSON.stringify({ v: 1, who: "user_a", request: daily, reopen: { kind: "run" }, at: 1 })
    );
    expect(recall("user_a", 2)).toBeNull();
  });
});

describe("a local play's answers", () => {
  it("survive a reload under the play's key, and go when the play is forgotten", () => {
    const strategy = { kind: "strategy" as const, skillId: "k", skill: "K", questions: [] };
    remember("user_a", strategy, { kind: "local", key: "k1" }, 1000);
    saveLocal("k1", { answers: { q1: "B" }, index: 1 });
    expect(loadLocal("k1")).toEqual({ answers: { q1: "B" }, index: 1 });
    forget();
    expect(loadLocal("k1")).toEqual({ answers: {}, index: 0 });
  });
});

it("only the page's first look reopens anything", () => {
  expect(firstLook()).toBe(true);
  expect(firstLook()).toBe(false);
});
