import { describe, expect, it } from "vitest";
import {
  GUARANTEE,
  PRO_GUARANTEE,
  PRO_GUARANTEE_EARLIER,
  PRO_NO_TARGET_FROM,
  guaranteedGain,
  proGuaranteedGain,
} from "@/lib/marketing/offer";
import {
  addDays,
  claimOf,
  claimSchema,
  decisionSchema,
  standingOf,
  windowOf,
  type ProFacts,
  type ProStart,
} from "./rules";
import {
  PRO_CARD_LINE,
  PRO_EARLIER_CLAIM,
  PRO_FREE,
  PRO_ONE_LINE,
  PRO_REMEDY,
  PRO_REQUIREMENTS,
  PRO_TERMS,
  PRO_WORDS,
} from "./words";

const START_DAY = "2027-01-04";
const start = (over: Partial<ProStart> = {}): ProStart => ({
  id: "s1",
  score: 1100,
  startDay: START_DAY,
  lapsedDay: null,
  proEndedDay: null,
  ...over,
});
const days = (n: number, from = START_DAY) => Array.from({ length: n }, (_, i) => addDays(from, i));
const { lastDay } = windowOf(START_DAY);
const worked = (today: string): ProFacts => ({
  dailyTenDays: days(PRO_GUARANTEE.dailyTenDays),
  examDays: days(PRO_GUARANTEE.fullExams, addDays(START_DAY, 7)),
  today,
});

describe("a student who started before the rules changed", () => {
  const { until, dailyTenDays, fullExams } = PRO_GUARANTEE_EARLIER;
  const before = addDays(until, -1);
  /** The earlier counts, met exactly, on the last day. */
  const facts = (from: string): ProFacts => ({
    dailyTenDays: days(dailyTenDays, from),
    examDays: days(fullExams, from),
    today: windowOf(from).lastDay,
  });

  it("is judged by the rules they started with, to the end", () => {
    const s = standingOf(start({ startDay: before }), facts(before));
    expect(s).toMatchObject({ phase: "ready", earlier: true });
    expect(s.items.map((i) => i.of)).toEqual([PRO_GUARANTEE.windowDays, 60, 8]);
  });

  it("the same work from the day of the change on is not enough", () => {
    const s = standingOf(start({ startDay: until }), facts(until));
    expect(s).toMatchObject({ phase: "working", earlier: false });
    expect(s.items.map((i) => i.of)).toEqual([PRO_GUARANTEE.windowDays, 75, 10]);
  });

  it("is told both things they may choose", () => {
    expect(PRO_EARLIER_CLAIM.owed).toMatch(/payments for those 90 days back, or 3 more months/);
    expect(JSON.stringify(PRO_EARLIER_CLAIM)).not.toMatch(/promis/i);
  });
});

describe("the Pro targets", () => {
  it("are what offer.ts says, and nothing from the high start", () => {
    expect(proGuaranteedGain(900)).toBe(PRO_GUARANTEE.bands[0].gain);
    expect(proGuaranteedGain(PRO_GUARANTEE.bands[0].upTo)).toBe(PRO_GUARANTEE.bands[0].gain);
    expect(proGuaranteedGain(PRO_GUARANTEE.bands[0].upTo + 10)).toBe(PRO_GUARANTEE.bands[1].gain);
    expect(proGuaranteedGain(PRO_NO_TARGET_FROM)).toBeNull();
    expect(proGuaranteedGain(PRO_NO_TARGET_FROM - 10)).toBe(PRO_GUARANTEE.bands[1].gain);
  });

  it("begin on the same day in the steps and in the Terms", () => {
    // a report we could not read starts the days when an admin accepts it (store.ts lockStartFromReport)
    expect(PRO_REQUIREMENTS[0]).toContain("the day we accept it");
    expect(PRO_TERMS.content).toContain("beginning the day we accept that report");
  });

  it("stay below the Cohort's at every starting score", () => {
    for (let s = 400; s < GUARANTEE.noGuaranteeFrom; s += 10) {
      const pro = proGuaranteedGain(s);
      const cohort = guaranteedGain(s, "cohort");
      if (pro !== null && cohort !== null) expect(pro, `start ${s}`).toBeLessThanOrEqual(cohort);
    }
  });
});

describe("standingOf", () => {
  it("counts only what happened inside the days", () => {
    const s = standingOf(start(), {
      dailyTenDays: [addDays(START_DAY, -1), START_DAY, START_DAY, lastDay, addDays(lastDay, 1)],
      examDays: [addDays(START_DAY, -3), addDays(START_DAY, 2)],
      today: addDays(START_DAY, 9),
    });
    expect(s.phase).toBe("working");
    expect(s.items.map((i) => [i.key, i.count])).toEqual([
      ["pro", 10],
      ["daily", 2],
      ["exams", 1],
    ]);
    expect(s.target).toBe(1200);
    expect(s.daysLeft).toBe(PRO_GUARANTEE.windowDays - 9);
    expect(s.lastDay).toBe(lastDay);
  });

  it("is ready once every box is ticked and the days are over", () => {
    expect(standingOf(start(), worked(addDays(lastDay, -1))).phase).toBe("working");
    const s = standingOf(start(), worked(lastDay));
    expect(s.phase).toBe("ready");
    expect(s.items.every((i) => i.done)).toBe(true);
  });

  it("is missed when the days end with a box open", () => {
    const facts = { ...worked(addDays(lastDay, 1)), examDays: days(PRO_GUARANTEE.fullExams - 1) };
    expect(standingOf(start(), facts).phase).toBe("missed");
  });

  it("ends with a gap in Pro, and stops counting Pro days there", () => {
    const s = standingOf(start({ lapsedDay: addDays(START_DAY, 30) }), worked(lastDay));
    expect(s.phase).toBe("lapsed");
    expect(s.items[0]).toMatchObject({ count: 30, done: false });
  });

  it("has no target from a high start", () => {
    const s = standingOf(start({ score: PRO_NO_TARGET_FROM }), worked(lastDay));
    expect(s.phase).toBe("no-target");
    expect(s.target).toBeNull();
  });

  it("never sets a target above the top score", () => {
    expect(standingOf(start({ score: 1400 }), worked(lastDay)).target).toBe(1450);
    expect(standingOf(start({ score: 1400 }), worked(lastDay)).target).toBeLessThanOrEqual(
      GUARANTEE.topScore
    );
  });
});

describe("claimOf", () => {
  const ready = standingOf(start(), worked(lastDay));
  const report = (over: object = {}) => ({
    total: 1150,
    testDate: addDays(lastDay, 10),
    sentDay: addDays(lastDay, 25),
    fake: false,
    ...over,
  });

  it("is owed when the work is done and the target was missed", () => {
    expect(claimOf(ready, report())).toEqual({ owed: true, gained: 50 });
  });

  it("is not owed when the target was reached", () => {
    expect(claimOf(ready, report({ total: 1200 }))).toMatchObject({ owed: false, why: "kept" });
  });

  it("refuses for each rule, and says which", () => {
    const working = standingOf(start(), { ...worked(lastDay), examDays: [] });
    expect(claimOf(working, report())).toMatchObject({ why: "work" });
    expect(claimOf(ready, report({ fake: true }))).toMatchObject({ why: "fake" });
    expect(claimOf(ready, report({ total: null }))).toMatchObject({ why: "unread" });
    expect(claimOf(ready, report({ testDate: addDays(lastDay, -1) }))).toMatchObject({
      why: "sat-early",
    });
    expect(
      claimOf(ready, report({ sentDay: addDays(report().testDate, GUARANTEE.claimDays + 1) }))
    ).toMatchObject({ why: "sent-late" });
    const high = standingOf(start({ score: 1500 }), worked(lastDay));
    expect(claimOf(high, report())).toMatchObject({ why: "no-target" });
  });

  it("wants the SAT while on Pro, or within 14 days of Pro ending", () => {
    // still on Pro the day the report came in: any test day so far counts, however late
    const late = addDays(lastDay, 120);
    const sent = { testDate: late, sentDay: addDays(late, 14) };
    expect(claimOf(ready, report(sent))).toEqual({ owed: true, gained: 50 });
    const ended = (day: string) => standingOf(start({ proEndedDay: day }), worked(lastDay));
    const within = addDays(late, -PRO_GUARANTEE.satAfterProDays);
    expect(ended(within).satBy).toBe(late);
    expect(claimOf(ended(within), report(sent))).toEqual({ owed: true, gained: 50 });
    expect(claimOf(ended(addDays(within, -1)), report(sent))).toMatchObject({ why: "sat-late" });
  });

  it("closes once the time to send a score after Pro ended has passed", () => {
    const day = addDays(lastDay, 5);
    const last = addDays(day, PRO_GUARANTEE.satAfterProDays + GUARANTEE.claimDays);
    expect(standingOf(start({ proEndedDay: day }), worked(last)).phase).toBe("ready");
    expect(standingOf(start({ proEndedDay: day }), worked(addDays(last, 1))).phase).toBe("closed");
    // still on Pro: it never closes on its own
    expect(standingOf(start(), worked(addDays(lastDay, 400))).phase).toBe("ready");
  });

  it("is paid once: a second claim is refused", () => {
    const claimed = standingOf(start(), worked(lastDay), {
      id: "c1",
      status: "paid",
      finalScore: 1150,
      sentAt: "2027-04-20T00:00:00Z",
      decidedAt: null,
      reason: null,
    });
    expect(claimed.phase).toBe("claimed");
    expect(claimOf(claimed, report())).toMatchObject({ owed: false, why: "claimed" });
  });
});

describe("the schemas", () => {
  const id = "3f0e0a52-6f0b-4c53-9d0c-0d5c2e1f7a11";
  it("take a claim with its report, and never a choice of money", () => {
    expect(claimSchema.safeParse({ reportId: id }).success).toBe(true);
    expect(claimSchema.safeParse({ reportId: id, remedy: "refund" }).success).toBe(false);
  });

  it("need a reason to refuse, and take no amount", () => {
    expect(decisionSchema.safeParse({ id, decision: "refused", reason: "" }).success).toBe(false);
    expect(
      decisionSchema.safeParse({ id, decision: "refused", reason: "SAT taken too early" }).success
    ).toBe(true);
    expect(decisionSchema.safeParse({ id, decision: "paid" }).success).toBe(true);
    expect(decisionSchema.safeParse({ id, decision: "paid", amount: 199 }).success).toBe(false);
  });
});

describe("the words", () => {
  it("offer a free month on Pro, and never money back or a promise", () => {
    const { claim, ...rest } = PRO_WORDS;
    const all = JSON.stringify([
      ...[PRO_CARD_LINE, PRO_REMEDY, PRO_ONE_LINE, PRO_REQUIREMENTS, PRO_TERMS, rest, claim],
    ]);
    expect(all).toContain(PRO_FREE);
    expect(all).not.toMatch(/money back|payments (come )?back|promis/i);
  });

  it("say what the days are before saying when they start", () => {
    expect(PRO_REQUIREMENTS[0]).toMatch(/runs for 90 days, and day 1 is the day we accept it/);
  });
});
