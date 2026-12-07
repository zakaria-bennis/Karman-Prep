import { beforeEach, describe, expect, it, vi } from "vitest";

// loadAdmittedSample stands in for the database; separateVariants is the real one
const sample = vi.hoisted(() => vi.fn());
vi.mock("./bank", async (real) => ({
  ...(await real<typeof import("./bank")>()),
  loadAdmittedSample: sample,
}));
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import type { AdmittedBank } from "./bank";
type BankItem = AdmittedBank["items"][number];
import {
  DAILY_WIDE_PER_SKILL,
  dailyPerSkill,
  loadDailyBank,
  skillsIn,
  spentSkills,
} from "./daily-ten-bank";
import { POOL_READ_LIMIT_MS } from "@/lib/supabase/queries/catalog-pool-rows";

const reading = CATALOG_SKILLS.filter((s) => s.subject !== "math").map((s) => s.id);
const math = CATALOG_SKILLS.filter((s) => s.subject === "math").map((s) => s.id);
const first = [...reading.slice(0, 5), ...math.slice(0, 5)];
const rest = CATALOG_SKILLS.map((s) => s.id).filter((id) => !first.includes(id));
const access = { maxDifficulty: 6, practiceSet: true };
/** One of each level the plan reaches: 6 here. */
const DAILY_PER_SKILL = dailyPerSkill(access.maxDifficulty);

const item = (skillId: string, n: number): BankItem => ({
  id: `${skillId}#${n}`,
  skillId,
  domainId: "d",
  section: math.includes(skillId) ? "math" : "reading",
  difficulty: 1 + (n % 6),
  family: `${skillId}#${n}`,
});
/** `per` questions of each skill, numbered from `start`. */
function bankOf(ids: readonly string[], per: number, start = 0): AdmittedBank {
  const items = ids.flatMap((id) => Array.from({ length: per }, (_, n) => item(id, start + n)));
  return { items, snapshots: new Map(items.map((i) => [i.id, {} as never])) };
}
const answeredOf = (ids: string[]) => new Set(ids);

beforeEach(() => sample.mockReset());

describe("loadDailyBank", () => {
  it("asks only for the picker's skills, one per level each, when every skill has an unanswered question", async () => {
    sample.mockResolvedValueOnce(bankOf(first, DAILY_PER_SKILL));
    const bank = await loadDailyBank(first, access, answeredOf([]));
    expect(sample).toHaveBeenCalledTimes(1);
    expect(sample.mock.calls[0].slice(0, 4)).toEqual([first, 6, true, DAILY_PER_SKILL]);
    expect(bank.items).toHaveLength(first.length * DAILY_PER_SKILL);
  });

  it("widens a skill alone when its sample is all answered, replacing its light rows", async () => {
    const spent = first[1];
    const answered = answeredOf(Array.from({ length: DAILY_PER_SKILL }, (_, n) => `${spent}#${n}`));
    sample
      .mockResolvedValueOnce(bankOf(first, DAILY_PER_SKILL))
      .mockResolvedValueOnce(bankOf([spent], DAILY_WIDE_PER_SKILL));
    const bank = await loadDailyBank(first, access, answered);
    expect(sample).toHaveBeenCalledTimes(2);
    expect(sample.mock.calls[1].slice(0, 4)).toEqual([[spent], 6, true, DAILY_WIDE_PER_SKILL]);
    const ids = bank.items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(bank.items.filter((i) => i.skillId === spent)).toHaveLength(DAILY_WIDE_PER_SKILL);
    expect(bank.items.some((i) => i.skillId === spent && !answered.has(i.id))).toBe(true);
  });

  it("does not widen a skill whose light read came back empty", async () => {
    const empty = reading[5];
    const six = [...first, empty];
    sample.mockResolvedValueOnce(bankOf(first, DAILY_PER_SKILL));
    await loadDailyBank(six, access, answeredOf([]));
    expect(sample).toHaveBeenCalledTimes(1);
  });

  it("keeps the light bank when the widened read fails", async () => {
    const spent = first[1];
    const answered = answeredOf(Array.from({ length: DAILY_PER_SKILL }, (_, n) => `${spent}#${n}`));
    vi.spyOn(console, "error").mockImplementation(() => {});
    sample
      .mockResolvedValueOnce(bankOf(first, DAILY_PER_SKILL))
      .mockRejectedValueOnce(new Error("timed out"));
    const bank = await loadDailyBank(first, access, answered);
    expect(bank.items).toHaveLength(first.length * DAILY_PER_SKILL);
  });

  it("fails the start when the light read fails", async () => {
    sample.mockRejectedValueOnce(new Error("timed out"));
    await expect(loadDailyBank(first, access, answeredOf([]))).rejects.toThrow("timed out");
  });

  it("gives every read of one start the same deadline, within the read limit", async () => {
    const spent = first[0];
    const answered = answeredOf(Array.from({ length: DAILY_PER_SKILL }, (_, n) => `${spent}#${n}`));
    const before = Date.now();
    sample
      .mockResolvedValueOnce(bankOf(first, DAILY_PER_SKILL))
      .mockResolvedValueOnce(bankOf([spent], DAILY_WIDE_PER_SKILL, DAILY_PER_SKILL));
    await loadDailyBank(first, access, answered);
    const after = Date.now();
    const deadlines = sample.mock.calls.map((call) => call[4].deadline as number);
    expect(deadlines).toHaveLength(2);
    expect(deadlines[1]).toBe(deadlines[0]);
    expect(deadlines[0]).toBeGreaterThanOrEqual(before + POOL_READ_LIMIT_MS);
    expect(deadlines[0]).toBeLessThanOrEqual(after + POOL_READ_LIMIT_MS);
  });

  it("reads every other skill when a section has too few skills, however many questions each has", async () => {
    // two math skills with 7 questions each: 14 questions, but only two of the five math picks
    const few = [...reading.slice(0, 5), ...math.slice(0, 2)];
    sample.mockResolvedValueOnce(bankOf(few, 7)).mockResolvedValueOnce(bankOf(rest, 1));
    const bank = await loadDailyBank(few, access, answeredOf([]));
    expect(sample).toHaveBeenCalledTimes(2);
    expect(sample.mock.calls[1][0]).not.toContain(few[0]);
    expect(sample.mock.calls[1][3]).toBe(DAILY_PER_SKILL);
    expect(skillsIn(bank, "math")).toBeGreaterThanOrEqual(5);
  });

  it("fails the start when the every-other-skill read fails and a section is short", async () => {
    const few = [...reading.slice(0, 5), ...math.slice(0, 3)];
    sample.mockResolvedValueOnce(bankOf(few, 3)).mockRejectedValueOnce(new Error("timed out"));
    await expect(loadDailyBank(few, access, answeredOf([]))).rejects.toThrow("timed out");
  });

  it("fails the start when a section is still short after every skill is read", async () => {
    const few = [...reading.slice(0, 5), ...math.slice(0, 3)];
    sample.mockResolvedValueOnce(bankOf(few, 3)).mockResolvedValueOnce(
      bankOf(
        rest.filter((id) => reading.includes(id)),
        1
      )
    );
    await expect(loadDailyBank(few, access, answeredOf([]))).rejects.toThrow(
      "No distinct approved questions"
    );
  });

  it("does not read every other skill when the light bank fills both sections, even if a widen fails", async () => {
    const spent = first[1];
    const answered = answeredOf(Array.from({ length: DAILY_PER_SKILL }, (_, n) => `${spent}#${n}`));
    vi.spyOn(console, "error").mockImplementation(() => {});
    sample
      .mockResolvedValueOnce(bankOf(first, DAILY_PER_SKILL))
      .mockRejectedValueOnce(new Error("timed out"));
    const bank = await loadDailyBank(first, access, answered);
    expect(sample).toHaveBeenCalledTimes(2);
    expect(skillsIn(bank, "reading")).toBe(5);
    expect(skillsIn(bank, "math")).toBe(5);
  });

  it("passes the plan's limits to every read", async () => {
    const spent = first[0];
    const few = [...reading.slice(0, 5), ...math.slice(0, 3)];
    sample
      .mockResolvedValueOnce(bankOf(few, 1))
      .mockResolvedValueOnce(bankOf([spent], 3, 1))
      .mockResolvedValueOnce(bankOf(rest, 1));
    await loadDailyBank(few, { maxDifficulty: 6, practiceSet: true }, answeredOf([`${spent}#0`]));
    expect(sample.mock.calls[0][3]).toBe(6);
    expect(sample).toHaveBeenCalledTimes(3);
    for (const call of sample.mock.calls) expect(call.slice(1, 3)).toEqual([6, true]);
  });

  it("ends the reads before the start's own limit when the start is already late", async () => {
    const { timedStart, START_LIMIT_MS } = await import("@/lib/perf/start-timing");
    const { START_AFTER_BANK_MS } = await import("./daily-ten-bank");
    sample.mockResolvedValueOnce(bankOf(first, DAILY_PER_SKILL));
    vi.spyOn(console, "log").mockImplementation(() => {});
    const before = Date.now();
    await timedStart("daily", () => loadDailyBank(first, access, answeredOf([])), 2000);
    const deadline = sample.mock.calls[0][4].deadline as number;
    expect(deadline).toBeLessThanOrEqual(before + 2000 - START_AFTER_BANK_MS + 50);
    expect(START_LIMIT_MS).toBeGreaterThan(POOL_READ_LIMIT_MS);
  });
});

describe("spentSkills", () => {
  it("names skills with questions, all answered; a skill with none is not spent", () => {
    const bank = bankOf(first.slice(0, 2), 2);
    const answered = answeredOf([`${first[0]}#0`, `${first[0]}#1`, `${first[1]}#0`]);
    expect(spentSkills(bank, first.slice(0, 3), answered)).toEqual([first[0]]);
  });
});
