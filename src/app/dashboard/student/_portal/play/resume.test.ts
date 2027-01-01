// @vitest-environment jsdom
// What a tab remembers of the activity it had open, and when it lets it go (play/resume.ts).
import { beforeEach, describe, expect, it } from "vitest";
import {
  KEEP_MS,
  forget,
  dayOf,
  forgetLocal,
  loadLocal,
  putBack,
  recall,
  remember,
  saveLocal,
  strategyKey,
  take,
} from "./resume";
import { firstLook, resetFirstLook } from "./resumeLook";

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
      JSON.stringify({ v: 1, who: "user_a", request: daily, reopen: run, at: Date.now() })
    );
    expect(recall("user_a")).toBeNull();
    expect(sessionStorage.getItem("karman-play-open")).toBeNull();
  });
  it("a run kept without its id is let go", () => {
    sessionStorage.setItem(
      "karman-play-open",
      JSON.stringify({
        v: 3,
        who: "user_a",
        request: daily,
        reopen: { kind: "run" },
        at: 1,
        day: dayOf(1),
      })
    );
    expect(recall("user_a", 2)).toBeNull();
  });
});

describe("a kept request in a shape this version does not know", () => {
  // an older portal's request could crash the quiz screen, and the crash would repeat each reload
  const keep = (request: unknown, reopen: unknown = run) =>
    sessionStorage.setItem(
      "karman-play-open",
      JSON.stringify({ v: 3, who: "user_a", request, reopen, at: 1000, day: dayOf(1000) })
    );
  it.each([
    [
      "a strategy quiz whose questions lost their choices",
      {
        kind: "strategy",
        skillId: "k",
        skill: "K",
        questions: [{ text: "t", right: 0, why: "w" }],
      },
    ],
    ["a trial on a scope that is not one", { kind: "trial", scope: { kind: "planet" } }],
    ["an activity kind that no longer exists", { kind: "node-map", node: "ma-00" }],
    ["a set with no skill", { kind: "set", skill: "K" }],
  ])("%s: let go, never reopened", (_, request) => {
    keep(request);
    expect(recall("user_a", 2000)).toBeNull();
    expect(sessionStorage.getItem("karman-play-open")).toBeNull();
  });
  it("a review of one exam's mistakes comes back as that exam's", () => {
    const review = { kind: "review", exam: 3 } as const;
    remember("user_a", review, run, 1000);
    expect(recall("user_a", 2000)?.request).toEqual(review);
    keep({ kind: "review", exam: 0 });
    expect(recall("user_a", 2000)).toBeNull();
  });
  it("a tutor's mistake set comes back as that homework's", () => {
    const review = { kind: "review", homeworkId: "11111111-1111-4111-8111-111111111111" } as const;
    remember("user_a", review, run, 1000);
    expect(recall("user_a", 2000)?.request).toEqual(review);
  });
  it("a well-formed one comes back", () => {
    keep({ kind: "endless", scope: { kind: "section", section: "Math" } });
    expect(recall("user_a", 2000)?.request.kind).toBe("endless");
  });
});

describe("across midnight", () => {
  const evening = new Date(2026, 11, 8, 23, 50).getTime();
  const after = new Date(2026, 11, 9, 0, 10).getTime();
  it("yesterday's challenge does not reopen as today's", () => {
    remember("user_a", { kind: "challenge" }, { kind: "challenge" }, evening);
    expect(recall("user_a", after)).toBeNull();
  });
  it("yesterday's Daily 10 does not reopen either: the Library opens today's", () => {
    remember("user_a", daily, run, evening);
    expect(recall("user_a", after)).toBeNull();
  });
  it("a skill set started before midnight still reopens after it", () => {
    remember("user_a", { kind: "set", skillId: "k", skill: "K" }, run, evening);
    expect(recall("user_a", after)?.reopen).toEqual(run);
  });
});

describe("taking it to reopen", () => {
  it("clears the mark at once, so a reopen that crashes the page lands on the portal next time", () => {
    remember("user_a", daily, run, 1000);
    const kept = take("user_a", 2000);
    expect(kept?.reopen).toEqual(run);
    expect(sessionStorage.getItem("karman-play-open")).toBeNull();
    expect(take("user_a", 3000)).toBeNull();
  });
  it("keeps a local play's answers while it reopens", () => {
    const strategy = {
      kind: "strategy" as const,
      keep: "abcd1234",
      skillId: "k",
      skill: "K",
      questions: [{ text: "t", choices: ["a", "b", "c", "d"], right: 1, why: "w" }],
    };
    remember("user_a", strategy, { kind: "local", key: "abcd1234" }, 1000);
    saveLocal("abcd1234", { answers: { q1: "B" }, index: 1, sitting: "s" });
    take("user_a", 2000);
    expect(loadLocal("abcd1234")).toEqual({ answers: { q1: "B" }, index: 1, sitting: "s" });
  });
  it("put back as it was when it could not be reached", () => {
    remember("user_a", daily, run, 1000);
    const kept = take("user_a", 2000)!;
    putBack(kept);
    expect(recall("user_a", 3000)).toEqual(kept);
  });
});

describe("a local play's answers", () => {
  const state = { answers: { q1: "B" }, index: 1, sitting: "s" };
  it("stay when the quiz is left or the tab is gone, until it is finished", () => {
    saveLocal("abcd1234", state, 1000);
    forget();
    sessionStorage.clear();
    expect(loadLocal("abcd1234", 2000)).toEqual(state);
    forgetLocal("abcd1234");
    const again = loadLocal("abcd1234", 2000);
    expect(again).toMatchObject({ answers: {}, index: 0 });
    // the next time through has no crossed-out choices from this one
    expect(again.sitting).not.toBe("s");
  });
  it("go after half a day", () => {
    saveLocal("abcd1234", state, 1000);
    expect(loadLocal("abcd1234", 1000 + KEEP_MS).index).toBe(0);
  });
  it("are kept apart by student, skill and questions", () => {
    const keys = [
      strategyKey("user_a", "k", [{ text: "t" }]),
      strategyKey("user_b", "k", [{ text: "t" }]),
      strategyKey("user_a", "l", [{ text: "t" }]),
      strategyKey("user_a", "k", [{ text: "u" }]),
    ];
    expect(new Set(keys).size).toBe(4);
    for (const key of keys) expect(key).toMatch(/^[0-9a-f]{8}$/);
  });
});

it("only the page's first look reopens anything", () => {
  expect(firstLook()).toBe(true);
  expect(firstLook()).toBe(false);
});
