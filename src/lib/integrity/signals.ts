// Things in how a student answered that their tutor may want to look at (founder, 2026-11-17:
// "know with as much information as possible if the student is cheating").
//
// Every one of these has innocent explanations: a fast right answer can be a question seen in
// class, time away can be a parent at the door, a paste can be a number carried over from the
// calculator, two friends can share the same misunderstanding. So nothing here says a student
// cheated, nothing here changes a grade, a level or a score, and nothing here is ever shown to a
// student or a parent. Each signal is a pattern across several questions with the facts behind
// it, for a person to judge.
//
// Pure: plain arithmetic over answers already recorded (quiz_run_responses,
// quiz_response_signals, exam_responses). It records nothing new. The thresholds in RULES are
// first guesses and have not been checked against real students.

export const RULES = {
  /** A hard question is level 5, 6 or 7 of 7. */
  hardLevel: 5,
  /** Signals are drawn from sets finished in the last 30 days. */
  showDays: 30,
  fast: {
    /** A quick reader takes in about five words a second; nobody takes in twelve. */
    wordsASecond: 12,
    /** Never call an answer fast above this floor, however short the question. */
    floorMs: 3000,
    /** Hard questions answered right under reading time, in one set. */
    min: 3,
    /** Clicking through at random is right about a quarter of the time, so the fast answers
     *  must be right far more often than that. */
    rightShare: 0.6,
  },
  jump: {
    /** Hard questions in the set, and the share of them right. */
    min: 6,
    share: 0.85,
    /** The hard questions answered just before it: how many are read, how many are needed, and
     *  the share right at or under which the set counts as a jump. */
    before: 20,
    beforeMin: 12,
    beforeShare: 0.45,
  },
  away: {
    /** Time off the page on one question, longer than the time spent working on it. */
    awayMs: 20_000,
    /** Such questions answered right, in one set. */
    min: 2,
  },
  /** Typed answers with something pasted in, across the 30 days. */
  pasted: { min: 2 },
  /** Questions in one set with a copy, screenshot keys or developer-tool keys. */
  captured: { min: 3 },
  classmate: {
    /** Questions both missed within two days of each other, and the share with the same wrong
     *  answer. */
    withinMs: 48 * 3_600_000,
    min: 6,
    share: 0.85,
  },
  /** Answers coming in turn from two different devices: there, the other, and back, each within
   *  ten minutes of the last. */
  devices: { withinMs: 10 * 60_000 },
} as const;

export type SignalKind =
  | "fast-right"
  | "jump"
  | "away-right"
  | "pasted"
  | "captured"
  | "classmate"
  | "devices";

export interface Device {
  touch: boolean;
  width: number;
  height: number;
  /** Minutes behind UTC, as the browser reports it. */
  utcOffset: number;
}

/** One answer, with whatever was recorded beside it. */
export interface Answer {
  /** The quiz run or exam sitting it belongs to. */
  setId: string;
  /** "Daily 10", "Practice set", "Exam 3". */
  setName: string;
  /** When the set began (ms). */
  setAt: number;
  /** Its place in the set (or in its part of an exam), from 1. */
  number: number;
  /** The part of an exam it sits in ("Math, module 2"); null elsewhere. */
  part: string | null;
  questionId: string;
  /** The skill's name, when known. */
  skill: string | null;
  /** 1 to 7. */
  level: number;
  right: boolean;
  answer: string;
  /** A typed answer, not a choice. */
  typed: boolean;
  /** When it was answered (ms). */
  at: number;
  /** Words in the question and its passage; null when the text could not be read. */
  words: number | null;
  /** Time spent on it before answering; null when not recorded. */
  ms: number | null;
  /** From the browser's record of the question; null on an exam or when none was kept. */
  record: {
    activeMs: number;
    awayMs: number;
    pastes: number;
    copies: number;
    screenshotKeys: number;
    toolKeys: number;
    device: Device | null;
  } | null;
}

/** A classmate's wrong answer to a question this student also missed. */
export interface ClassmateMiss {
  /** The classmate's account, so two with the same name stay apart. */
  id: string;
  /** Their name as the tutor knows it. */
  classmate: string;
  questionId: string;
  answer: string;
  at: number;
}

export interface Evidence {
  /** The set the lines come from, and when it began; null when the lines span sets. */
  set: string | null;
  at: number | null;
  lines: string[];
}

export interface Signal {
  kind: SignalKind;
  title: string;
  /** The pattern in one sentence. */
  summary: string;
  evidence: Evidence[];
  /** The newest answer behind it, for ordering. */
  latest: number;
}

const s1 = (ms: number) => `${Math.round(ms / 100) / 10}s`;
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const where = (a: Answer) =>
  `${a.part ? `${a.part}, question` : "Question"} ${a.number}${a.skill ? `, ${a.skill}` : ""}, level ${a.level}`;

export function readingFloorMs(words: number): number {
  return Math.max(RULES.fast.floorMs, (words / RULES.fast.wordsASecond) * 1000);
}

function bySet(answers: readonly Answer[]): Answer[][] {
  const sets = new Map<string, Answer[]>();
  for (const a of answers) sets.set(a.setId, [...(sets.get(a.setId) ?? []), a]);
  return [...sets.values()].map((list) => list.sort((x, y) => x.number - y.number));
}

/** Question ids answered before, by the time of each answer: a question met a second time is
 *  left out of the speed and accuracy signals, since knowing it already is the plain reason. */
function firstMeetings(answers: readonly Answer[]): Set<Answer> {
  const seen = new Set<string>();
  const first = new Set<Answer>();
  for (const a of [...answers].sort((x, y) => x.at - y.at)) {
    if (!seen.has(a.questionId)) first.add(a);
    seen.add(a.questionId);
  }
  return first;
}

const evidenceOf = (set: Answer[], lines: string[]): Evidence => ({
  set: set[0].setName,
  at: set[0].setAt,
  lines,
});
const latestOf = (list: readonly Answer[]) => Math.max(...list.map((a) => a.at));

/** Hard questions answered right in less time than they take to read. */
export function fastRight(recent: readonly Answer[], first: Set<Answer>): Signal | null {
  const evidence: Evidence[] = [];
  const hits: Answer[] = [];
  for (const set of bySet(recent)) {
    const fast = set.filter(
      (a) =>
        first.has(a) &&
        a.level >= RULES.hardLevel &&
        a.words !== null &&
        a.ms !== null &&
        a.ms < readingFloorMs(a.words)
    );
    const right = fast.filter((a) => a.right);
    if (right.length < RULES.fast.min || right.length / fast.length < RULES.fast.rightShare)
      continue;
    hits.push(...right);
    evidence.push(
      evidenceOf(
        set,
        right.map(
          (a) =>
            `${where(a)}: right in ${s1(a.ms!)}. Its ${a.words} words take at least ${s1(readingFloorMs(a.words!))} to read.`
        )
      )
    );
  }
  if (hits.length === 0) return null;
  return {
    kind: "fast-right",
    title: "Right faster than reading",
    summary: `${many(hits.length, "hard question")} answered right in less time than the words take to read.`,
    evidence,
    latest: latestOf(hits),
  };
}

/** A set where hard questions suddenly go right, after a run of them mostly going wrong. */
export function jump(
  all: readonly Answer[],
  recent: readonly Answer[],
  first: Set<Answer>
): Signal | null {
  const hard = all
    .filter((a) => a.level >= RULES.hardLevel && first.has(a))
    .sort((x, y) => x.at - y.at);
  const evidence: Evidence[] = [];
  const hits: Answer[] = [];
  for (const set of bySet(recent)) {
    const mine = set.filter((a) => a.level >= RULES.hardLevel && first.has(a));
    if (mine.length < RULES.jump.min) continue;
    const right = mine.filter((a) => a.right).length;
    if (right / mine.length < RULES.jump.share) continue;
    const starts = Math.min(...set.map((a) => a.at));
    const before = hard
      .filter((a) => a.at < starts && a.setId !== set[0].setId)
      .slice(-RULES.jump.before);
    if (before.length < RULES.jump.beforeMin) continue;
    const beforeRight = before.filter((a) => a.right).length;
    if (beforeRight / before.length > RULES.jump.beforeShare) continue;
    hits.push(...mine);
    evidence.push(
      evidenceOf(set, [
        `${right} of ${mine.length} hard questions right in this set.`,
        `${beforeRight} of the ${before.length} hard questions before it were right.`,
      ])
    );
  }
  if (hits.length === 0) return null;
  return {
    kind: "jump",
    title: "Sudden rise on hard questions",
    summary: "Hard questions went from mostly wrong to nearly all right from one set to the next.",
    evidence,
    latest: latestOf(hits),
  };
}

/** Right answers on questions where more time was spent off the page than on it. */
export function awayRight(recent: readonly Answer[]): Signal | null {
  const evidence: Evidence[] = [];
  const hits: Answer[] = [];
  for (const set of bySet(recent)) {
    const found = set.filter(
      (a) =>
        a.right &&
        a.record !== null &&
        a.record.awayMs >= RULES.away.awayMs &&
        a.record.awayMs > a.record.activeMs
    );
    if (found.length < RULES.away.min) continue;
    hits.push(...found);
    evidence.push(
      evidenceOf(
        set,
        found.map(
          (a) =>
            `${where(a)}: off the page for ${s1(a.record!.awayMs)}, worked on it for ${s1(a.record!.activeMs)}, then right.`
        )
      )
    );
  }
  if (hits.length === 0) return null;
  return {
    kind: "away-right",
    title: "Away, then right",
    summary: `${many(hits.length, "question")} answered right after more time off the page than on it.`,
    evidence,
    latest: latestOf(hits),
  };
}

/** Typed answers with something pasted in. */
export function pasted(recent: readonly Answer[]): Signal | null {
  const hits = recent.filter((a) => a.typed && (a.record?.pastes ?? 0) > 0);
  if (hits.length < RULES.pasted.min) return null;
  return {
    kind: "pasted",
    title: "Pasted answers",
    summary: `${many(hits.length, "typed answer")} had something pasted in.`,
    evidence: bySet(hits).map((set) =>
      evidenceOf(
        set,
        set.map(
          (a) =>
            `${where(a)}: pasted ${many(a.record!.pastes, "time")}, ${a.right ? "right" : "wrong"}.`
        )
      )
    ),
    latest: latestOf(hits),
  };
}

/** Sets where several questions were copied, or screenshot or developer-tool keys were pressed. */
export function captured(recent: readonly Answer[]): Signal | null {
  const evidence: Evidence[] = [];
  const hits: Answer[] = [];
  for (const set of bySet(recent)) {
    const found = set.filter(
      (a) => a.record && a.record.copies + a.record.screenshotKeys + a.record.toolKeys > 0
    );
    if (found.length < RULES.captured.min) continue;
    hits.push(...found);
    evidence.push(
      evidenceOf(
        set,
        found.map((a) => {
          const r = a.record!;
          const what = [
            r.copies > 0 && `copied ${many(r.copies, "time")}`,
            r.screenshotKeys > 0 && `screenshot keys ${many(r.screenshotKeys, "time")}`,
            r.toolKeys > 0 && `developer-tool keys ${many(r.toolKeys, "time")}`,
          ].filter(Boolean);
          return `${where(a)}: ${what.join(", ")}.`;
        })
      )
    );
  }
  if (hits.length === 0) return null;
  return {
    kind: "captured",
    title: "Copies and screenshots",
    summary: `${many(hits.length, "question")} copied or captured. The questions may have gone somewhere else.`,
    evidence,
    latest: latestOf(hits),
  };
}

/** The same wrong answers as a classmate, on questions both missed within two days. */
export function classmate(
  recent: readonly Answer[],
  misses: readonly ClassmateMiss[]
): Signal | null {
  const wrong = new Map<string, Answer>();
  for (const a of recent) if (!a.right && a.answer.trim()) wrong.set(a.questionId, a);
  const byMate = new Map<string, { mine: Answer; theirs: ClassmateMiss }[]>();
  for (const m of misses) {
    const mine = wrong.get(m.questionId);
    if (!mine || Math.abs(mine.at - m.at) > RULES.classmate.withinMs) continue;
    byMate.set(m.id, [...(byMate.get(m.id) ?? []), { mine, theirs: m }]);
  }
  const evidence: Evidence[] = [];
  const hits: Answer[] = [];
  const names: string[] = [];
  const norm = (v: string) => v.trim().toLowerCase();
  for (const shared of byMate.values()) {
    const name = shared[0].theirs.classmate;
    const same = shared.filter((p) => norm(p.mine.answer) === norm(p.theirs.answer));
    if (shared.length < RULES.classmate.min || same.length / shared.length < RULES.classmate.share)
      continue;
    names.push(name);
    hits.push(...same.map((p) => p.mine));
    evidence.push({
      set: `With ${name}`,
      at: null,
      lines: [
        `${same.length} of the ${shared.length} questions both missed have the same wrong answer.`,
        ...same.map(
          (p) =>
            `${p.mine.setName}, ${where(p.mine).toLowerCase()}: both answered ${p.mine.answer}.`
        ),
      ],
    });
  }
  if (hits.length === 0) return null;
  return {
    kind: "classmate",
    title: "Same wrong answers as a classmate",
    summary: `Nearly every question missed with ${names.join(" and ")} has the same wrong answer.`,
    evidence,
    latest: latestOf(hits),
  };
}

const sameDevice = (a: Device, b: Device) => {
  if (a.utcOffset !== b.utcOffset) return false;
  if (a.touch === b.touch) return true;
  // a tablet with a keyboard attached changes how it points but not its size
  const near = (x: number, y: number) => Math.abs(x - y) <= Math.max(x, y) * 0.1;
  return near(a.width, b.width) && near(a.height, b.height);
};
const deviceName = (d: Device) => {
  const hours = -d.utcOffset / 60;
  return `${d.touch ? "a touch screen" : "a mouse or keyboard"} ${d.width} wide, UTC${hours >= 0 ? "+" : ""}${hours}`;
};

/** Answers coming from two devices in turn: one, the other, and the first again, minutes apart. */
export function devices(recent: readonly Answer[]): Signal | null {
  const seq = recent
    .filter((a) => a.record?.device)
    .sort((x, y) => x.at - y.at)
    .map((a) => ({ a, d: a.record!.device! }));
  const evidence: Evidence[] = [];
  const hits: Answer[] = [];
  let last = -1;
  for (let i = 2; i < seq.length; i++) {
    const [x, y, z] = [seq[i - 2], seq[i - 1], seq[i]];
    if (i - 2 <= last) continue;
    const close =
      y.a.at - x.a.at <= RULES.devices.withinMs && z.a.at - y.a.at <= RULES.devices.withinMs;
    if (!close || sameDevice(x.d, y.d) || !sameDevice(x.d, z.d)) continue;
    last = i;
    hits.push(x.a, y.a, z.a);
    evidence.push({
      set: x.a.setName,
      at: x.a.at,
      lines: [x, y, z].map((p, n) => {
        const gap = n === 0 ? "" : `${Math.round((p.a.at - x.a.at) / 60_000)} min later, `;
        return `${gap}${p.a.setName}, question ${p.a.number}: answered on ${deviceName(p.d)}.`;
      }),
    });
  }
  if (hits.length === 0) return null;
  return {
    kind: "devices",
    title: "Two devices in turn",
    summary: "Answers came from one device, then another, then the first again, minutes apart.",
    evidence,
    latest: latestOf(hits),
  };
}

/** Every signal for one student, newest first. `answers` is everything read (the last 60 days,
 *  so the earlier answers can be compared with); only sets from the last 30 days can raise one. */
export function readSignals(
  answers: readonly Answer[],
  misses: readonly ClassmateMiss[],
  nowMs: number
): Signal[] {
  const since = nowMs - RULES.showDays * 86_400_000;
  const recent = answers.filter((a) => a.setAt >= since);
  if (recent.length === 0) return [];
  const first = firstMeetings(answers);
  return [
    fastRight(recent, first),
    jump(answers, recent, first),
    awayRight(recent),
    pasted(recent),
    captured(recent),
    classmate(recent, misses),
    devices(recent),
  ]
    .filter((s): s is Signal => s !== null)
    .sort((a, b) => b.latest - a.latest);
}
