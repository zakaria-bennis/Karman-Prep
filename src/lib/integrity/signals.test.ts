import { describe, expect, it } from "vitest";
import {
  away,
  captured,
  classmate,
  devices,
  fast,
  gap,
  readingFloorMs,
  rise,
  split,
  steady,
  switched,
  tail,
  tailOf,
  type Answer,
  type ClassmateMiss,
  type Device,
} from "./signals";

// Every answer below is made up.
const NOW = Date.parse("2026-12-01T18:00:00Z");
const DAY = 86_400_000;
let n = 0;
const rec = (over: Partial<NonNullable<Answer["record"]>> = {}): Answer["record"] => ({
  activeMs: 60_000,
  awayMs: 0,
  aways: 0,
  firstWrong: false,
  copies: 0,
  screenshotKeys: 0,
  toolKeys: 0,
  pastes: 0,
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
    where: "alone",
    excused: false,
    record: rec(),
    ...over,
  };
};
const many = (k: number, over: Partial<Answer> | ((i: number) => Partial<Answer>)) =>
  Array.from({ length: k }, (_, i) => ans(typeof over === "function" ? over(i) : over));

describe("chance", () => {
  it("is exact for small counts", () => {
    expect(tailOf(3, 0.5, 3)).toBeCloseTo(0.125);
    expect(tailOf(4, 0.5, 2)).toBeCloseTo(11 / 16);
    expect(tail([0.5, 1], 2)).toBeCloseTo(0.5);
    expect(tailOf(5, 0.3, 0)).toBe(1);
  });
});

describe("faster than reading", () => {
  it("reads 120 words in no less than ten seconds, and never calls three seconds fast", () => {
    expect(readingFloorMs(120)).toBe(10_000);
    expect(readingFloorMs(6)).toBe(3000);
  });

  it("finds three hard questions right under reading time, with the reading time beside each", () => {
    const f = fast([...many(3, { ms: 2500 }), ans()]);
    expect(f?.line).toBe("3 hard questions right faster than anyone can read them");
    expect(f?.shown[0].compare).toBe("Reading takes 10s");
  });

  it("says nothing about two, easy questions, a guesser, or a time with no browser stopwatch", () => {
    expect(fast(many(2, { ms: 2500 }))).toBeNull();
    expect(fast(many(4, { ms: 2500, level: 3 }))).toBeNull();
    expect(fast(many(12, (i) => ({ ms: 2000, right: i < 3 })))).toBeNull();
    expect(fast(many(4, { ms: 2500, record: null }))).toBeNull();
  });
});

describe("one fixed pace", () => {
  it("finds a quick set answered at the same speed, nearly all right", () => {
    const f = steady(many(12, (i) => ({ ms: 4000 + (i % 3) * 200 })));
    expect(f?.line).toBe("12 answers each took about 4 seconds");
  });

  it("says nothing about an honest spread of times or a slow careful rhythm", () => {
    expect(steady(many(12, (i) => ({ ms: 5000 + i * 4000 })))).toBeNull();
    expect(steady(many(12, { ms: 60_000 }))).toBeNull();
  });
});

describe("right after leaving the page", () => {
  const stayed = () => many(14, (i) => ({ right: i < 4 }));
  it("finds a student right every time they leave, and mostly wrong when they stay", () => {
    const f = away([...stayed(), ...many(10, { record: rec({ awayMs: 40_000 }) })]);
    expect(f?.line).toBe("10 of 10 right after leaving the page, 29% otherwise");
    expect(f!.chance!).toBeLessThan(0.001);
    expect(f?.shown[0].compare).toBe("Off the page 40s");
  });

  it("does not hold leaving against a student who is as good away as on the page", () => {
    const f = away([
      ...many(20, (i) => ({ right: i % 3 !== 0 })),
      ...many(10, (i) => ({ right: i % 3 !== 0, record: rec({ awayMs: 40_000 }) })),
    ]);
    expect(f!.chance!).toBeGreaterThan(0.1);
  });

  it("needs six times away", () => {
    expect(away([...stayed(), ...many(5, { record: rec({ awayMs: 40_000 }) })])).toBeNull();
  });
});

describe("changed to right after leaving", () => {
  it("finds wrong first choices changed to right on questions where the page was left", () => {
    const f = switched([
      ...many(14, { right: false, record: rec({ firstWrong: true }) }),
      ...many(6, { record: rec({ firstWrong: true, awayMs: 30_000 }) }),
    ]);
    expect(f?.line).toBe("6 wrong answers changed to right after leaving the page");
    expect(f!.chance!).toBeLessThan(0.001);
  });

  it("does not count it against a student who often fixes answers on the page too", () => {
    const f = switched([
      ...many(14, (i) => ({ right: i < 8, record: rec({ firstWrong: true }) })),
      ...many(4, { record: rec({ firstWrong: true, awayMs: 30_000 }) }),
    ]);
    expect(f!.chance!).toBeGreaterThan(0.05);
  });
});

describe("hard right, easy wrong", () => {
  it("finds a skill with hard questions nearly all right and easy ones mostly wrong", () => {
    const f = split([...many(8, {}), ...many(6, (i) => ({ level: 2, right: i < 1 }))]);
    expect(f?.line).toBe("8 of 8 hard right, 1 of 6 easy, Linear equations");
    expect(f!.chance!).toBeLessThan(0.001);
  });

  it("says nothing when easy questions go right as they should", () => {
    expect(split([...many(8, {}), ...many(6, { level: 2 })])).toBeNull();
  });
});

describe("alone against watched", () => {
  it("finds hard questions far better alone than in an exam on the same skill", () => {
    const f = gap(
      many(10, {}),
      many(6, (i) => ({ where: "exam", right: i < 1, setName: "Exam 2", record: null }))
    );
    expect(f?.line).toBe("10 of 10 hard Linear equations right alone, 1 of 6 watched");
    expect(f!.chance!).toBeLessThan(0.001);
  });

  it("allows for time pressure: a fair drop in an exam is not evidence", () => {
    const f = gap(
      many(10, (i) => ({ right: i < 7 })),
      many(6, (i) => ({ where: "exam", right: i < 3, record: null }))
    );
    expect(f!.chance!).toBeGreaterThan(0.1);
  });

  it("needs both sides on the same skill", () => {
    expect(gap(many(10, {}), many(6, { where: "exam", skill: "Ratios", right: false }))).toBeNull();
  });
});

describe("the same wrong answers as a classmate", () => {
  const mine = () => many(12, { right: false, answer: "C" });
  const theirs = (list: Answer[], over: (i: number) => Partial<ClassmateMiss>) =>
    list.map(
      (a, i): ClassmateMiss => ({
        id: "ben",
        classmate: "Ben R.",
        questionId: a.questionId,
        answer: "C",
        at: a.at + 3_600_000,
        share: 0.3,
        ...over(i),
      })
    );

  it("finds the same rare wrong answers, with the classmate's beside each", () => {
    const list = mine();
    const f = classmate(
      list,
      theirs(list, () => ({}))
    );
    expect(f?.line).toBe("12 of 12 shared misses match Ben R.'s wrong answers");
    expect(f!.chance!).toBeLessThan(0.001);
    expect(f?.shown[0].compare).toBe("Ben R.: C");
  });

  it("does not count a popular wrong answer two friends both fell for", () => {
    const list = mine();
    const f = classmate(
      list,
      theirs(list, () => ({ share: 0.9 }))
    );
    expect(f!.chance!).toBeGreaterThan(0.1);
  });

  it("says nothing about a few shared misses, or ones days apart", () => {
    const few = many(5, { right: false, answer: "C" });
    expect(
      classmate(
        few,
        theirs(few, () => ({}))
      )
    ).toBeNull();
    const list = mine();
    expect(
      classmate(
        list,
        theirs(list, () => ({ at: NOW + 10 * DAY }))
      )
    ).toBeNull();
  });
});

describe("support only", () => {
  const laptop: Device = { touch: false, width: 1440, height: 900, utcOffset: 360 };
  const phone: Device = { touch: true, width: 390, height: 844, utcOffset: 360 };
  it("counts turns between two devices, minutes apart", () => {
    const seq = [laptop, phone, laptop, laptop, phone, laptop].map((d, i) =>
      ans({ at: NOW + i * 60_000, record: rec({ device: d }) })
    );
    expect(devices(seq)?.line).toBe("2 times answers went to a second device and back");
    expect(devices(seq.slice(0, 3))).toBeNull();
  });

  it("counts copies in two sets, or three typed answers pasted in", () => {
    const one = many(3, { record: rec({ copies: 1 }) });
    expect(captured(one)).toBeNull();
    expect(
      captured([...one, ...many(3, { setId: "s2", record: rec({ screenshotKeys: 1 }) })])?.line
    ).toBe("6 questions copied or screenshotted, in 2 sets");
    expect(captured(many(3, { typed: true, record: rec({ pastes: 1 }) }))?.line).toBe(
      "3 typed answers pasted in"
    );
  });

  it("finds a rise from mostly wrong to nearly all right", () => {
    const before = many(14, (i) => ({ setId: "old", at: NOW - 20 * DAY + i, right: i < 4 }));
    const now = many(8, {});
    expect(rise([...before, ...now], now)?.line).toBe("29% to 100% right on hard questions");
  });
});
