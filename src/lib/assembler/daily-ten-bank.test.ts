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
  DAILY_PER_SKILL,
  DAILY_WIDE_PER_SKILL,
  loadDailyBank,
  spentSkills,
} from "./daily-ten-bank";

const reading = CATALOG_SKILLS.filter((s) => s.subject !== "math").map((s) => s.id);
const math = CATALOG_SKILLS.filter((s) => s.subject === "math").map((s) => s.id);
const first = [...reading.slice(0, 3), ...math.slice(0, 3)];
const access = { maxDifficulty: 6, practiceSet: true };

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
  it("asks only for the picker's skills, 4 each, when every skill has an unanswered question", async () => {
    sample.mockResolvedValueOnce(bankOf(first, DAILY_PER_SKILL));
    const bank = await loadDailyBank(first, access, answeredOf([]));
    expect(sample).toHaveBeenCalledTimes(1);
    expect(sample.mock.calls[0].slice(0, 4)).toEqual([first, 6, true, DAILY_PER_SKILL]);
    expect(bank.items).toHaveLength(first.length * DAILY_PER_SKILL);
  });

  it("widens a skill alone when its 4 are all answered, replacing its light rows", async () => {
    const spent = first[1];
    const answered = answeredOf(Array.from({ length: 4 }, (_, n) => `${spent}#${n}`));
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

  it("widens a skill whose light read came back empty", async () => {
    const empty = first[4];
    sample
      .mockResolvedValueOnce(
        bankOf(
          first.filter((id) => id !== empty),
          DAILY_PER_SKILL
        )
      )
      .mockResolvedValueOnce(bankOf([empty], DAILY_WIDE_PER_SKILL));
    await loadDailyBank(first, access, answeredOf([]));
    expect(sample.mock.calls[1][0]).toEqual([empty]);
  });

  it("reads every other skill when a section is still short of ten", async () => {
    sample.mockResolvedValueOnce(bankOf(first, 2)).mockResolvedValueOnce(
      bankOf(
        CATALOG_SKILLS.map((s) => s.id).filter((id) => !first.includes(id)),
        1
      )
    );
    const bank = await loadDailyBank(first, access, answeredOf([]));
    expect(sample).toHaveBeenCalledTimes(2);
    expect(sample.mock.calls[1][0]).not.toContain(first[0]);
    expect(sample.mock.calls[1][3]).toBe(DAILY_PER_SKILL);
    expect(bank.items.length).toBeGreaterThan(first.length * 2);
  });

  it("passes the plan's limits to every read", async () => {
    const spent = first[0];
    sample
      .mockResolvedValueOnce(
        bankOf(
          first.filter((id) => id !== spent),
          DAILY_PER_SKILL
        )
      )
      .mockResolvedValueOnce(bankOf([spent], 3));
    await loadDailyBank(first, { maxDifficulty: 5, practiceSet: true }, answeredOf([]));
    for (const call of sample.mock.calls) expect(call.slice(1, 3)).toEqual([5, true]);
  });
});

describe("spentSkills", () => {
  it("names skills with no unanswered question", () => {
    const bank = bankOf(first.slice(0, 2), 2);
    const answered = answeredOf([`${first[0]}#0`, `${first[0]}#1`, `${first[1]}#0`]);
    expect(spentSkills(bank, first.slice(0, 3), answered)).toEqual([first[0], first[2]]);
  });
});
