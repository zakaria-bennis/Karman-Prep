// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearWorkspaces,
  emptyWorkspace,
  keepIndex,
  keptIndex,
  leaveSection,
  loadWorkspaces,
  saveWorkspaces,
  sectionStart,
  workspaceReducer,
} from "./workspace";

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe("workspaceReducer", () => {
  it("crossing out the selected answer clears the answer", () => {
    let ws = workspaceReducer({}, "q1", { type: "answer", value: "B" });
    ws = workspaceReducer(ws, "q1", { type: "toggleCross", letter: "B" });
    expect(ws.q1.answer).toBeNull();
    expect(ws.q1.crossedOut).toEqual(["B"]);
    ws = workspaceReducer(ws, "q1", { type: "toggleCross", letter: "B" });
    expect(ws.q1.crossedOut).toEqual([]);
  });
  it("writing that is undone and then written over is still known, once, and not on the page", () => {
    const add = (id: number) => ({
      type: "inkOp" as const,
      op: {
        kind: "add" as const,
        stroke: {
          id,
          pen: 1 as const,
          anchor: { kind: "block" as const, blockId: "stem" },
          points: [{ x: 0, y: 0 }],
        },
      },
    });
    let ws = workspaceReducer({}, "q1", add(1));
    ws = workspaceReducer(ws, "q1", { type: "undo" });
    ws = workspaceReducer(ws, "q1", add(2));
    ws = workspaceReducer(ws, "q1", add(3));
    expect(ws.q1.ink.strokes.map((s) => s.id)).toEqual([2, 3]);
    expect(ws.q1.undone?.map((s) => s.id)).toEqual([1]);
  });
  it("leaves other questions untouched", () => {
    const before = { q2: emptyWorkspace() };
    const after = workspaceReducer(before, "q1", { type: "answer", value: "A" });
    expect(after.q2).toBe(before.q2);
  });
});

describe("taking back a squared-up shape", () => {
  const stroke = {
    id: 1,
    pen: 1 as const,
    anchor: { kind: "block" as const, blockId: "stem" },
    points: [{ x: 0, y: 0 }],
  };
  it("shows what the student drew, and the next Undo takes that away", () => {
    let ws = workspaceReducer({}, "q1", { type: "inkOp", op: { kind: "add", stroke } });
    ws = workspaceReducer(ws, "q1", { type: "keepInk", id: 1 });
    expect(ws.q1.ink.strokes).toEqual([{ ...stroke, keep: true }]);
    ws = workspaceReducer(ws, "q1", { type: "undo" });
    expect(ws.q1.ink.strokes).toEqual([]);
  });
});

describe("session storage mirror", () => {
  it("round-trips", () => {
    const ws = workspaceReducer({}, "q1", { type: "answer", value: "C" });
    saveWorkspaces("att-1", ws);
    expect(loadWorkspaces("att-1")).toEqual(ws);
  });
  it("loads empty when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(loadWorkspaces("att-1")).toEqual({});
  });
  it("save does not throw when storage throws", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => saveWorkspaces("att-1", {})).not.toThrow();
  });
  it("clear removes the key", () => {
    saveWorkspaces("att-1", workspaceReducer({}, "q1", { type: "answer", value: "C" }));
    clearWorkspaces("att-1");
    expect(sessionStorage.getItem("karman-quiz-ws:att-1")).toBeNull();
  });
});

describe("section start", () => {
  it("does not count the time away from a section that was left", () => {
    const at = 1_000_000;
    expect(sectionStart("att-3", at)).toBe(at);
    leaveSection("att-3", at + 60_000);
    // an hour later: the clock goes on from a minute, and the hour is taken off once
    const back = at + 60_000 + 3_600_000;
    expect(back - sectionStart("att-3", back)).toBe(60_000);
    expect(back + 5_000 - sectionStart("att-3", back + 5_000)).toBe(65_000);
    // a reload with nothing left behind counts on
    clearWorkspaces("att-3");
    leaveSection("att-3", back);
    expect(sectionStart("att-3", back + 9)).toBe(back + 9);
  });
  it("clearing a section also forgets its start time", () => {
    sessionStorage.setItem("karman-quiz-start:att-9", "123");
    clearWorkspaces("att-9");
    expect(sessionStorage.getItem("karman-quiz-start:att-9")).toBeNull();
  });
});

describe("the question a time trial was on", () => {
  it("comes back after a reload, in range, and goes when the section is cleared", () => {
    keepIndex("att-7", 3);
    expect(keptIndex("att-7", 10)).toBe(3);
    expect(keptIndex("att-7", 3)).toBe(0);
    expect(keptIndex("att-7", 10, 5)).toBe(3);
    expect(keptIndex("another-device", 10, 5)).toBe(5);
    clearWorkspaces("att-7");
    expect(keptIndex("att-7", 10)).toBe(0);
  });
});
