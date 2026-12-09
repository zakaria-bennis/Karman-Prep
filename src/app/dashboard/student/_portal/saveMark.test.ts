// A bookmark or flag that does not save is told apart from one that did, so the Mistake Log can put
// it back and say so (sweep, 2026-12-09). Invented ids.
import { beforeEach, describe, expect, it, vi } from "vitest";

const fail = vi.hoisted(() => ({ now: false }));
vi.mock("@/app/learn/saved-question-actions", () => {
  const act = async () => {
    if (fail.now) throw new TypeError("Load failed");
    return { saved: null };
  };
  return { actionFlagForTutor: act, actionRemoveTutorFlag: act, actionSetBookmark: act };
});

import { saveMark } from "./saveMark";
import type { Asked } from "./mistakeLogData";

const q = { id: "a1", questionId: "q-invented-1" } as unknown as Asked;
const off = { bookmarked: false, flagged: false };
const on = { bookmarked: true, flagged: false };

beforeEach(() => {
  fail.now = false;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("saving a mark", () => {
  it("answers true when it was kept", async () => {
    expect(await saveMark(q, off, on)).toBe(true);
  });

  it("answers false when it was not", async () => {
    fail.now = true;
    expect(await saveMark(q, off, on)).toBe(false);
    expect(await saveMark(q, off, { bookmarked: false, flagged: true })).toBe(false);
  });

  it("keeps a made-up question's mark on the page alone", async () => {
    fail.now = true;
    expect(await saveMark({ id: "x" } as unknown as Asked, off, on)).toBe(true);
  });
});
