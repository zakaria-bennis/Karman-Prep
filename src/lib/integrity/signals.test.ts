import { describe, expect, it } from "vitest";
import {
  awayRight,
  captured,
  classmate,
  devices,
  fastRight,
  jump,
  pasted,
  readSignals,
  readingFloorMs,
  type Answer,
  type ClassmateMiss,
  type Device,
} from "./signals";

// Every answer below is made up. The thresholds have not been checked against real students.
const NOW = Date.parse("2026-12-01T18:00:00Z");
const DAY = 86_400_000;
let n = 0;
const rec = (over: Partial<NonNullable<Answer["record"]>> = {}): Answer["record"] => ({
  activeMs: 60_000,
  awayMs: 0,
  pastes: 0,
  copies: 0,
  screenshotKeys: 0,
  toolKeys: 0,
  device: null,
  ...over,
});
const ans = (over: Partial<Answer> = {}): Answer => {
  n += 1;
  return {
    setId: "set-1",
    setName: "Practice set",
    setAt: NOW - 2 * DAY,
    number: n,
    part: null,
    questionId: `q-${n}`,
    skill: "Linear equations",
    level: 6,
    right: true,
    answer: "B",
    typed: false,
    at: NOW - 2 * DAY + n * 60_000,
    words: 120,
    ms: 60_000,
    record: rec(),
    ...over,
  };
};
const all = (list: Answer[]) => new Set(list);

describe("right faster than reading", () => {
  it("reads 120 words in no less than ten seconds, and never calls three seconds fast", () => {
    expect(readingFloorMs(120)).toBe(10_000);
    expect(readingFloorMs(6)).toBe(3000);
  });

  it("raises three hard questions answered right under reading time", () => {
    const set = [ans({ ms: 2500 }), ans({ ms: 4000 }), ans({ ms: 3100 }), ans()];
    const s = fastRight(set, all(set));
    expect(s?.kind).toBe("fast-right");
    expect(s?.evidence[0].lines).toHaveLength(3);
    expect(s?.evidence[0].lines[0]).toContain("right in 2.5s");
    expect(s?.evidence[0].lines[0]).toContain("at least 10s");
  });

  it("says nothing about two, about easy questions, or about ordinary times", () => {
    const two = [ans({ ms: 2500 }), ans({ ms: 2500 }), ans()];
    expect(fastRight(two, all(two))).toBeNull();
    const easy = [1, 2, 3, 4].map(() => ans({ ms: 2500, level: 3 }));
    expect(fastRight(easy, all(easy))).toBeNull();
    const steady = [1, 2, 3, 4].map(() => ans({ ms: 45_000 }));
    expect(fastRight(steady, all(steady))).toBeNull();
  });

  it("says nothing about a student clicking through at random", () => {
    // twelve fast answers, three of them right: a guesser, not someone holding the answers
    const set = Array.from({ length: 12 }, (_, i) => ans({ ms: 2000, right: i < 3 }));
    expect(fastRight(set, all(set))).toBeNull();
  });

  it("leaves out questions met before, and answers with no time or no text", () => {
    const set = [ans({ ms: 2500 }), ans({ ms: 2500 }), ans({ ms: 2500 })];
    expect(fastRight(set, new Set())).toBeNull();
    const blank = [1, 2, 3].map(() => ans({ ms: null }));
    expect(fastRight(blank, all(blank))).toBeNull();
    const unread = [1, 2, 3].map(() => ans({ ms: 2500, words: null }));
    expect(fastRight(unread, all(unread))).toBeNull();
  });

  it("counts each set by itself", () => {
    const spread = [1, 2, 3].map((i) => ans({ ms: 2500, setId: `s${i}` }));
    expect(fastRight(spread, all(spread))).toBeNull();
  });
});

describe("a sudden rise on hard questions", () => {
  const before = (right: number, total = 20) =>
    Array.from({ length: total }, (_, i) =>
      ans({
        setId: `old-${i % 4}`,
        setAt: NOW - 20 * DAY,
        at: NOW - 20 * DAY + i,
        right: i < right,
      })
    );
  const set = (right: number, total = 8) =>
    Array.from({ length: total }, (_, i) => ans({ setId: "new", right: i < right }));

  it("raises a set nearly all right after hard questions mostly wrong", () => {
    const old = before(6);
    const now = set(8);
    const s = jump([...old, ...now], now, all([...old, ...now]));
    expect(s?.evidence[0].lines).toEqual([
      "8 of 8 hard questions right in this set.",
      "6 of the 20 hard questions before it were right.",
    ]);
  });

  it("says nothing when the student was already doing well", () => {
    const old = before(14);
    const now = set(8);
    expect(jump([...old, ...now], now, all([...old, ...now]))).toBeNull();
  });

  it("says nothing with too little before it, a short set, or a set that is only good", () => {
    const few = before(2, 8);
    const now = set(8);
    expect(jump([...few, ...now], now, all([...few, ...now]))).toBeNull();
    const old = before(6);
    const short = set(4, 4);
    expect(jump([...old, ...short], short, all([...old, ...short]))).toBeNull();
    const fair = set(6);
    expect(jump([...old, ...fair], fair, all([...old, ...fair]))).toBeNull();
  });

  it("does not count questions the student had met before", () => {
    const old = before(6);
    const now = set(8);
    expect(jump([...old, ...now], now, all(old))).toBeNull();
  });
});

describe("away, then right", () => {
  const away = (over: Partial<Answer> = {}) =>
    ans({ record: rec({ awayMs: 45_000, activeMs: 9000 }), ...over });

  it("raises two right answers with more time off the page than on it", () => {
    const s = awayRight([away(), away(), ans()]);
    expect(s?.evidence[0].lines[0]).toContain("off the page for 45s, worked on it for 9s");
  });

  it("says nothing about one, a wrong answer, a short break, or a long think", () => {
    expect(awayRight([away(), ans()])).toBeNull();
    expect(awayRight([away(), away({ right: false })])).toBeNull();
    const brief = () => ans({ record: rec({ awayMs: 12_000, activeMs: 5000 }) });
    expect(awayRight([brief(), brief()])).toBeNull();
    const worked = () => ans({ record: rec({ awayMs: 30_000, activeMs: 90_000 }) });
    expect(awayRight([worked(), worked()])).toBeNull();
  });

  it("says nothing where no record was kept (an exam)", () => {
    expect(awayRight([ans({ record: null }), ans({ record: null })])).toBeNull();
  });
});

describe("pasted answers", () => {
  const paste = (over: Partial<Answer> = {}) =>
    ans({ typed: true, record: rec({ pastes: 1 }), ...over });

  it("raises two typed answers with a paste", () => {
    const s = pasted([paste(), paste({ setId: "other", right: false })]);
    expect(s?.summary).toBe("2 typed answers had something pasted in.");
    expect(s?.evidence).toHaveLength(2);
  });

  it("says nothing about one, or about a paste on a multiple-choice question", () => {
    expect(pasted([paste(), ans()])).toBeNull();
    expect(pasted([paste({ typed: false }), paste({ typed: false })])).toBeNull();
  });
});

describe("copies and screenshots", () => {
  it("raises three questions in one set, and names what happened", () => {
    const s = captured([
      ans({ record: rec({ copies: 1 }) }),
      ans({ record: rec({ screenshotKeys: 2 }) }),
      ans({ record: rec({ toolKeys: 1, copies: 1 }) }),
    ]);
    expect(s?.evidence[0].lines[1]).toContain("screenshot keys 2 times");
    expect(s?.evidence[0].lines[2]).toContain("copied 1 time, developer-tool keys 1 time");
  });

  it("says nothing about a screenshot or two", () => {
    expect(
      captured([ans({ record: rec({ screenshotKeys: 1 }) }), ans({ record: rec({ copies: 1 }) })])
    ).toBeNull();
  });
});

describe("the same wrong answers as a classmate", () => {
  const wrong = (count: number) =>
    Array.from({ length: count }, () => ans({ right: false, answer: "C" }));
  const theirs = (mine: Answer[], same: number, over: Partial<ClassmateMiss> = {}) =>
    mine.map(
      (a, i): ClassmateMiss => ({
        id: "mate-1",
        classmate: "Maya R.",
        questionId: a.questionId,
        answer: i < same ? "C" : "A",
        at: a.at + 3_600_000,
        ...over,
      })
    );

  it("raises seven of eight shared misses with the same wrong answer", () => {
    const mine = wrong(8);
    const s = classmate(mine, theirs(mine, 7));
    expect(s?.summary).toContain("Maya R.");
    expect(s?.evidence[0].lines[0]).toBe(
      "7 of the 8 questions both missed have the same wrong answer."
    );
  });

  it("says nothing when the wrong answers differ about as chance would have it", () => {
    const mine = wrong(8);
    expect(classmate(mine, theirs(mine, 4))).toBeNull();
  });

  it("says nothing about a few shared misses, or ones days apart", () => {
    const few = wrong(4);
    expect(classmate(few, theirs(few, 4))).toBeNull();
    const mine = wrong(8);
    expect(classmate(mine, theirs(mine, 8, { at: NOW + 9 * DAY }))).toBeNull();
  });

  it("ignores answers the student got right and blank answers", () => {
    const right = Array.from({ length: 8 }, () => ans({ answer: "C" }));
    expect(classmate(right, theirs(right, 8))).toBeNull();
    const blank = Array.from({ length: 8 }, () => ans({ right: false, answer: "" }));
    expect(classmate(blank, theirs(blank, 8, { answer: "" }))).toBeNull();
  });

  it("keeps two classmates apart", () => {
    const mine = wrong(8);
    const split = theirs(mine, 8).map((m, i) => (i < 4 ? m : { ...m, id: "mate-2" }));
    expect(classmate(mine, split)).toBeNull();
  });
});

describe("two devices in turn", () => {
  const laptop: Device = { touch: false, width: 1440, height: 800, utcOffset: 360 };
  const phone: Device = { touch: true, width: 390, height: 760, utcOffset: 360 };
  const on = (device: Device, minute: number, over: Partial<Answer> = {}) =>
    ans({ at: NOW - DAY + minute * 60_000, record: rec({ device }), ...over });

  it("raises laptop, phone, laptop within minutes", () => {
    const s = devices([on(laptop, 0), on(phone, 2), on(laptop, 3)]);
    expect(s?.evidence[0].lines[1]).toContain("2 min later");
    expect(s?.evidence[0].lines[1]).toContain("a touch screen 390 wide");
  });

  it("raises the same kind of device in two time zones", () => {
    expect(
      devices([on(laptop, 0), on({ ...laptop, utcOffset: 0 }, 1), on(laptop, 2)])
    ).not.toBeNull();
  });

  it("says nothing about one device, or a move from one to another", () => {
    expect(devices([on(laptop, 0), on(laptop, 1), on(laptop, 2)])).toBeNull();
    expect(devices([on(laptop, 0), on(phone, 2), on(phone, 3)])).toBeNull();
  });

  it("says nothing when the answers are far apart", () => {
    expect(devices([on(laptop, 0), on(phone, 30), on(laptop, 60)])).toBeNull();
  });

  it("says nothing about a tablet with a keyboard attached, or a resized window", () => {
    const tablet: Device = { touch: true, width: 1024, height: 768, utcOffset: 360 };
    expect(devices([on(tablet, 0), on({ ...tablet, touch: false }, 1), on(tablet, 2)])).toBeNull();
    expect(devices([on(laptop, 0), on({ ...laptop, width: 900 }, 1), on(laptop, 2)])).toBeNull();
  });
});

describe("everything for one student", () => {
  it("is empty for an ordinary student", () => {
    const set = Array.from({ length: 10 }, (_, i) => ans({ right: i % 3 !== 0 }));
    expect(readSignals(set, [], NOW)).toEqual([]);
  });

  it("is empty with nothing answered", () => {
    expect(readSignals([], [], NOW)).toEqual([]);
  });

  it("only raises sets from the last 30 days, newest first", () => {
    const old = [1, 2, 3].map(() => ans({ setId: "old", setAt: NOW - 40 * DAY, ms: 2500 }));
    expect(readSignals(old, [], NOW)).toEqual([]);
    const fast = [1, 2, 3].map((i) => ans({ setId: "a", ms: 2500, at: NOW - 5 * DAY + i }));
    const away = [1, 2].map((i) =>
      ans({ setId: "b", at: NOW - DAY + i, record: rec({ awayMs: 45_000, activeMs: 9000 }) })
    );
    expect(readSignals([...fast, ...away], [], NOW).map((s) => s.kind)).toEqual([
      "away-right",
      "fast-right",
    ]);
  });

  it("does not call a question fast the second time it is met", () => {
    const firstTime = [1, 2, 3].map((i) =>
      ans({ setId: "first", questionId: `again-${i}`, at: NOW - 6 * DAY + i, setAt: NOW - 6 * DAY })
    );
    const again = [1, 2, 3].map((i) =>
      ans({ setId: "second", questionId: `again-${i}`, ms: 2500 })
    );
    expect(readSignals([...firstTime, ...again], [], NOW)).toEqual([]);
  });
});
