import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const read = vi.hoisted(() => ({ missed: vi.fn() }));
vi.mock("@/lib/play/server/missed", () => ({ missedQuestions: read.missed }));

import { examToFix } from "./left-to-fix";

const miss = (exam?: number) => ({
  questionId: "q",
  catalogSkillId: "s",
  sourceId: "s",
  at: "",
  exam,
});
const EXAMS = [
  { form: 1, completedAt: "2026-12-19T20:00:00Z" },
  { form: 2, completedAt: "2026-12-23T20:00:00Z" },
  { form: 3, completedAt: "2026-12-21T20:00:00Z" },
  // still being taken: never offered
  { form: 4, completedAt: null },
];

describe("what to practice until the next exam", () => {
  beforeEach(() => vi.clearAllMocks());

  it("is the last finished exam, with how many of its misses are left", async () => {
    read.missed.mockResolvedValue([miss(1), miss(2), miss(2), miss(), miss(4)]);
    expect(await examToFix("s", EXAMS)).toEqual({ form: 2, left: 2 });
  });

  it("goes to the exam before once the last one is all put right", async () => {
    read.missed.mockResolvedValue([miss(1), miss(3)]);
    expect(await examToFix("s", EXAMS)).toEqual({ form: 3, left: 1 });
  });

  it("is nothing when every miss is put right, or the read fails", async () => {
    read.missed.mockResolvedValue([miss(), miss(4)]);
    expect(await examToFix("s", EXAMS)).toBeNull();
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    read.missed.mockRejectedValue(new Error("down"));
    expect(await examToFix("s", EXAMS)).toBeNull();
    expect(said).toHaveBeenCalled();
    said.mockRestore();
  });
});
