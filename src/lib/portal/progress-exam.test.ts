// Every number on Progress after a full-length exam and the daily challenge, from fixture rows shaped
// like the real ones (invented ids, no real questions). The page shows ledger()'s last value for each
// stat and the day card shows that day's log and the streak, so those are what is checked here.
import { describe, expect, it } from "vitest";
import { activity, streakOf } from "@/app/dashboard/student/_portal/progressData";
import { ledger } from "@/app/dashboard/student/_portal/progressStats";
import { buildStudent, type ProgressInput } from "./progress";
import {
  challengeCounted,
  challengeDaysCentral,
  examAnswersCounted,
  type ChallengeRow,
  type ExamResponseRow,
} from "./progress-counted";

// 7 pm Central on Wednesday, December 9 (01:00 UTC on the 10th)
const NOW = Date.parse("2026-12-10T01:00:00Z");
const SITTING = { id: "sitting-1", completed_at: "2026-12-10T00:07:19Z" };

/** A 98-question exam: modules of 27, 27, 22 and 22, two trial items in each, `blank` left empty and
 *  `right` answered correctly, `seconds` on each answered one. */
function exam(blank: number, right: number, seconds: number): ExamResponseRow[] {
  const rows: ExamResponseRow[] = [];
  for (let i = 0; i < 98; i++) {
    const empty = i < blank;
    rows.push({
      sitting_id: SITTING.id,
      answer: empty ? null : "A",
      is_correct: empty ? false : i - blank < right,
      seconds: empty ? 0 : seconds,
    });
  }
  return rows;
}

const base: ProgressInput = {
  nowMs: NOW,
  answers: [],
  exams: [],
  kept: [],
  dailyDays: [],
  challengeDays: [],
  sets: [],
  bursts: [],
  testDate: null,
  proficientAt: () => 0,
  proficientNow: 0,
};

/** What the page shows: each stat's value today, and today's day card. */
function page(input: ProgressInput) {
  const s = buildStudent(input);
  const book = ledger(s, activity(s));
  const last = <K extends keyof typeof book>(k: K) => book[k][book[k].length - 1];
  const day = activity(s)[s.days];
  return {
    time: last("time"),
    questions: last("questions"),
    skills: last("skills"),
    pace: last("pace"),
    days: last("days"),
    exams: last("exams"),
    accuracy: last("accuracy"),
    card: {
      questions: day.questions,
      minutes: day.minutes,
      exam: day.exam,
      challenge: day.challenge,
    },
    streak: streakOf(s, activity(s)).current,
  };
}

const scored = { at: SITTING.completed_at, total: 830, rw: 400, math: 430, right: 20, asked: 90 };

describe("Progress after a full-length exam", () => {
  it("counts every answered question with its time, and no blank", () => {
    const { counted } = examAnswersCounted(exam(4, 20, 12), [SITTING]);
    const p = page({
      ...base,
      counted,
      exams: [{ ...scored, right: undefined, asked: undefined }],
      kept: ["2026-12-09"],
    });
    // 98 served, 4 left blank: 94 answered, trial items included
    expect(p.questions).toBe(94);
    expect(p.card.questions).toBe(94);
    // 94 answers at 12 seconds: 1,128 s, 19 minutes
    expect(p.time).toBe(19);
    expect(p.card.minutes).toBe(19);
    expect(p.pace).toBe(12);
    expect(p.accuracy).toBe(Math.round((20 / 94) * 100));
    expect(p.exams).toBe(1);
    expect(p.days).toBe(1);
    // an exam never moves a skill
    expect(p.skills).toBe(0);
    // a finished exam is a finished task: it keeps the day (founder, 2026-12-23)
    expect(p.streak).toBe(1);
  });

  it("keeps a long exam question's real seconds (the module clock bounds them)", () => {
    const { counted } = examAnswersCounted(exam(0, 0, 300), [SITTING]);
    expect(page({ ...base, counted, exams: [scored] }).time).toBe(Math.round((98 * 300) / 60));
  });

  it("ignores the answers of a sitting that is not finished", () => {
    const { counted, answered } = examAnswersCounted(exam(0, 0, 10), []);
    expect(counted).toHaveLength(0);
    expect(answered.size).toBe(0);
  });

  it("an older exam with no answers read still adds its scored count, untimed", () => {
    const p = page({ ...base, exams: [scored] });
    expect(p.questions).toBe(90);
    expect(p.time).toBe(0);
    // no timed answer yet: pacing has no value, and the page shows its empty state
    expect(p.pace).toBe(0);
  });
});

describe("Progress after the daily challenge", () => {
  const rows: ChallengeRow[] = [
    // answered at 6:44 pm Central on Dec 9: the challenge's own day had already turned (UTC)
    {
      day: "2026-12-10",
      is_correct: false,
      answered_at: "2026-12-10T00:44:46Z",
      active_ms: 2_048_969,
    },
    { day: "2026-12-10", is_correct: true, answered_at: "2026-12-10T00:46:00Z", active_ms: 45_000 },
  ];

  it("counts both answers as questions, on the Central day they were given", () => {
    const p = page({
      ...base,
      counted: challengeCounted(rows),
      challengeDays: challengeDaysCentral(rows),
    });
    expect(p.questions).toBe(2);
    expect(p.card.challenge).toBe(true);
    // 34 minutes sitting on one question counts as two at most: 120 + 45 seconds
    expect(p.time).toBe(3);
    expect(p.pace).toBe(83);
    expect(p.accuracy).toBe(50);
  });

  it("dates by the moment answered, not the stored day key", () => {
    expect(challengeDaysCentral(rows)).toEqual(["2026-12-09"]);
    // an older row with no moment keeps its own day
    expect(
      challengeDaysCentral([
        { day: "2026-12-01", is_correct: true, answered_at: null, active_ms: null },
      ])
    ).toEqual(["2026-12-01"]);
  });

  it("an older row with no time counts as a question with none", () => {
    expect(
      challengeCounted([
        { day: "2026-12-01", is_correct: true, answered_at: null, active_ms: null },
      ])
    ).toEqual([{ at: "2026-12-01T12:00:00Z", correct: true, seconds: 0 }]);
  });
});

describe("a mixed day", () => {
  it("adds practice, the exam and the challenge together, and only practice moves skills", () => {
    const { counted } = examAnswersCounted(exam(0, 50, 20), [SITTING]);
    const practice = [
      { at: "2026-12-09T15:00:00Z", correct: true, seconds: 60 },
      { at: "2026-12-09T15:02:00Z", correct: true, seconds: 30 },
    ];
    let skillsFrom = -1;
    const p = page({
      ...base,
      answers: practice,
      counted: [
        ...counted,
        ...challengeCounted([
          {
            day: "2026-12-10",
            is_correct: true,
            answered_at: "2026-12-10T00:30:00Z",
            active_ms: 30_000,
          },
        ]),
      ],
      exams: [{ ...scored, right: undefined, asked: undefined }],
      kept: ["2026-12-09"],
      dailyDays: ["2026-12-09"],
      proficientAt: (so) => {
        skillsFrom = so.length;
        return 1;
      },
      proficientNow: 1,
    });
    expect(skillsFrom).toBe(2);
    expect(p.questions).toBe(2 + 98 + 1);
    // 60 + 30 + 98 × 20 + 30 = 2,080 seconds: 35 minutes
    expect(p.time).toBe(35);
    expect(p.pace).toBe(Math.round(2080 / 101));
    expect(p.days).toBe(1);
    expect(p.streak).toBe(1);
  });

  it("splits at midnight Central, not midnight UTC", () => {
    const p = buildStudent({
      ...base,
      nowMs: Date.parse("2026-12-10T07:00:00Z"), // 1 am Central, Dec 10
      counted: [
        { at: "2026-12-10T05:30:00Z", correct: true, seconds: 10 }, // 11:30 pm Central, Dec 9
        { at: "2026-12-10T06:30:00Z", correct: true, seconds: 10 }, // 12:30 am Central, Dec 10
      ],
    });
    expect(activity(p).map((d) => d.questions)).toEqual([1, 1]);
  });
});
