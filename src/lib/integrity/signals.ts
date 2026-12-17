// The kinds of evidence that a student's answers may not be their own (founder, 2026-11-17: "know
// with as much information as possible if the student is cheating"; 2026-12-16: "foolproof ... a
// reasonable expectation of cheating before we tell the tutor").
//
// Each kind below finds one pattern and says how often an honest student would show it by chance.
// No single kind is ever enough: the bar for telling a tutor is in verdict.ts. Nothing here changes
// a grade, a level, a score or access, and students and parents never see it.
//
// Pure: plain arithmetic over answers already recorded (quiz_run_responses, quiz_response_signals,
// exam_responses). It records nothing new. Every number is in RULES; they were tuned on simulated
// students (simulate.ts), never on real ones.

export const RULES = {
  /** A hard question is level 5, 6 or 7 of 7; an easy one is 1, 2 or 3. */
  hardLevel: 5,
  easyLevel: 3,
  /** Evidence comes from the last 30 days; the 30 before are read only for comparison. */
  showDays: 30,
  /** A kind counts only when an honest student would show it less often than this. */
  chance: 0.001,
  /** One kind on its own needs this, and three sets on three days. */
  aloneChance: 0.000001,
  fast: {
    /** A quick reader takes in about five words a second; nobody takes in twelve. */
    wordsASecond: 12,
    /** Never call an answer fast above this floor, however short the question. */
    floorMs: 3000,
    /** Hard questions answered right under reading time, in one set. */
    min: 3,
    /** Clicking through at random is right about a quarter of the time. */
    rightShare: 0.6,
  },
  steady: {
    /** Answers in one set with a browser timing, and the share within a fifth of the middle time. */
    min: 10,
    share: 0.9,
    band: 0.2,
    /** Only quick, mostly right sets: a slow, careful rhythm is how many honest students work. */
    underMs: 25_000,
    rightShare: 0.8,
  },
  away: {
    /** Time off the page on one question, and how many such answers are needed. */
    awayMs: 10_000,
    min: 6,
    /** Room given to an honest student: their usual accuracy plus this. */
    slack: 0.1,
  },
  switch: {
    /** Wrong first choices changed to the right one on a question where the page was left. */
    min: 3,
    slack: 0.15,
    floor: 0.25,
  },
  split: {
    /** Per skill: hard and easy first meetings needed, and the easy share at or under which it counts. */
    hardMin: 6,
    easyMin: 5,
    easyMax: 0.5,
    slack: 0.2,
  },
  gap: {
    /** Per skill, hard questions: answered alone, and in an exam or a live session. */
    aloneMin: 8,
    watchedMin: 4,
    /** Time pressure alone costs an honest student up to this much. */
    slack: 0.25,
  },
  classmate: {
    /** Questions both missed within two days of each other. */
    withinMs: 48 * 3_600_000,
    min: 8,
    /** When too few wrong answers are kept to know how popular one is. */
    unknownShare: 0.6,
    /** Friends who learned it the same way share a wrong answer more than strangers do. */
    slack: 0.1,
  },
  captured: {
    /** Questions in one set copied or captured, in this many sets; or typed answers pasted in. */
    perSet: 3,
    sets: 2,
    pasted: 3,
  },
  /** Answers from two devices in turn: one, the other, the first again, each within 10 minutes. */
  devices: { withinMs: 10 * 60_000, min: 2 },
  rise: {
    min: 6,
    share: 0.85,
    before: 20,
    beforeMin: 12,
    beforeShare: 0.45,
  },
} as const;

export type Kind =
  | "fast"
  | "steady"
  | "away"
  | "switch"
  | "split"
  | "gap"
  | "classmate"
  | "devices"
  | "captured"
  | "rise";

/** Kinds in one family share an innocent cause, so two of them never make two kinds of evidence.
 *  A rise on hard questions, a second device and copying have no family: they show a chance to
 *  cheat or a change, never that an answer came from somewhere else, so they only ever support.
 *  The classmate check only supports too (review, 2026-12-17): friends who learned a topic
 *  together share wrong answers for honest reasons. */
export const FAMILY: Record<Kind, string | null> = {
  fast: "timing",
  steady: "timing",
  away: "leaving",
  switch: "leaving",
  split: "pattern",
  gap: "watched",
  classmate: null,
  devices: null,
  captured: null,
  rise: null,
};

/** The family that points at where an answer came from: the page was left. Timing, the hard and
 *  easy split and "better alone than watched" all follow from knowing the questions already (seen
 *  elsewhere, an official test practiced outside Karman), an honest cause, so no two of them are
 *  ever enough: one of the two kinds must be leaving the page. In the simulation, counting
 *  "watched" as direct too flagged students who knew the questions 1.2 to 1.8 times in 1,000. */
export const DIRECT: ReadonlySet<string> = new Set(["leaving"]);

export interface Device {
  touch: boolean;
  width: number;
  height: number;
  /** Minutes behind UTC, as the browser reports it. */
  utcOffset: number;
}

/** One answer, with whatever was recorded beside it. */
export interface Answer {
  setId: string;
  /** "Daily 10", "Practice set", "Exam 3". */
  setName: string;
  setAt: number;
  /** Its place in the set (or in its part of an exam), from 1. */
  number: number;
  /** The part of an exam ("Math, module 2"); null elsewhere. */
  part: string | null;
  questionId: string;
  skill: string | null;
  /** 1 to 7; 0 when unknown. */
  level: number;
  right: boolean;
  answer: string;
  /** A typed answer, not a choice. */
  typed: boolean;
  at: number;
  /** Words in the question and its passage; null when not read. */
  words: number | null;
  /** Time on it before answering, by the browser's own stopwatch; null when not kept. */
  ms: number | null;
  /** alone: practice on their own. exam: a timed exam. session: during a live session, where
   *  a tutor may help, so it is never evidence against them, only a fair comparison. */
  where: "alone" | "exam" | "session";
  /** Left out of every kind: a hint was open, or it was a time trial (racing on purpose). */
  excused: boolean;
  /** From the browser's record of the question; null on an exam or when none was kept. */
  record: {
    activeMs: number;
    awayMs: number;
    aways: number;
    /** The first choice picked was wrong (it was changed, or the answer is wrong). */
    firstWrong: boolean | null;
    copies: number;
    screenshotKeys: number;
    toolKeys: number;
    pastes: number;
    device: Device | null;
  } | null;
}

/** A classmate's wrong answer to a question this student also missed. */
export interface ClassmateMiss {
  id: string;
  classmate: string;
  questionId: string;
  answer: string;
  at: number;
  /** Of every student's wrong answers to this question, the share that are this one; null when
   *  too few are kept to say. Two strangers share a popular wrong answer often. */
  share: number | null;
}

/** One question behind a finding, as the tutor sees it side by side. */
export interface Shown {
  questionId: string;
  set: string;
  at: number;
  number: number;
  part: string | null;
  skill: string | null;
  level: number;
  right: boolean;
  answer: string;
  /** Time on it. */
  ms: number | null;
  /** What it is compared with: reading time, time off the page, a classmate's answer. */
  compare: string | null;
  /** The question's opening words, filled in by the loader. */
  opening?: string;
}

export interface Finding {
  kind: Kind;
  /** One line, number first, about ten words. */
  line: string;
  /** How often an honest student would show this much by chance; null when it cannot be put as
   *  a number but the rule itself is strict enough (see each kind). */
  chance: number | null;
  sets: string[];
  days: string[];
  shown: Shown[];
  latest: number;
}

// ── helpers ────────────────────────────────────────────────────────────────────────────────

/** Whole seconds, rounded down: "at least 3s to read" and "off the page 37s" stay true, with no
 *  false precision. */
const secs = (ms: number) => `${Math.floor(ms / 1000)}s`;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const uniq = <T>(xs: T[]) => [...new Set(xs)];
const isHard = (a: Answer) => a.level >= RULES.hardLevel;
const isEasy = (a: Answer) => a.level > 0 && a.level <= RULES.easyLevel;
const band = (a: Answer) => (isHard(a) ? "hard" : isEasy(a) ? "easy" : "mid");

export function readingFloorMs(words: number): number {
  return Math.max(RULES.fast.floorMs, (words / RULES.fast.wordsASecond) * 1000);
}

/** The chance of `k` or more successes when each try succeeds with its own probability. */
export function tail(ps: readonly number[], k: number): number {
  if (k <= 0) return 1;
  let dist = [1];
  for (const p of ps) {
    const next = new Array(dist.length + 1).fill(0);
    for (let i = 0; i < dist.length; i++) {
      next[i] += dist[i] * (1 - p);
      next[i + 1] += dist[i] * p;
    }
    dist = next;
  }
  return dist.slice(k).reduce((s, x) => s + x, 0);
}
/** The same with one probability for every try. */
export const tailOf = (n: number, p: number, k: number) => tail(new Array(n).fill(p), k);

const capP = (p: number) => Math.min(0.97, Math.max(0.03, p));
/** A share with a little smoothing, so three answers never read as 100%. */
const share = (right: number, n: number, prior = 0.6) => (right + prior * 2) / (n + 2);

function bySet(answers: readonly Answer[]): Answer[][] {
  const sets = new Map<string, Answer[]>();
  for (const a of answers) {
    const list = sets.get(a.setId);
    if (list) list.push(a);
    else sets.set(a.setId, [a]);
  }
  return [...sets.values()].map((list) => list.sort((x, y) => x.number - y.number));
}

function bySkill(answers: readonly Answer[]): Map<string, Answer[]> {
  const out = new Map<string, Answer[]>();
  for (const a of answers) {
    if (!a.skill) continue;
    const list = out.get(a.skill);
    if (list) list.push(a);
    else out.set(a.skill, [a]);
  }
  return out;
}

/** The first time each question was met: a question met again is left out of every accuracy and
 *  speed kind, since knowing it already is the plain reason. */
export function firstMeetings(answers: readonly Answer[]): Set<Answer> {
  const seen = new Set<string>();
  const first = new Set<Answer>();
  for (const a of [...answers].sort((x, y) => x.at - y.at)) {
    if (!seen.has(a.questionId)) first.add(a);
    seen.add(a.questionId);
  }
  return first;
}

export const show = (a: Answer, compare: string | null = null): Shown => ({
  questionId: a.questionId,
  set: a.setName,
  at: a.at,
  number: a.number,
  part: a.part,
  skill: a.skill,
  level: a.level,
  right: a.right,
  answer: a.answer,
  ms: a.ms,
  compare,
});

const finding = (
  kind: Kind,
  line: string,
  chance: number | null,
  used: readonly Answer[],
  shown: Shown[]
): Finding => ({
  kind,
  line,
  chance,
  sets: uniq(used.map((a) => a.setId)),
  days: uniq(used.map((a) => dayOf(a.at))),
  shown,
  latest: Math.max(...used.map((a) => a.at)),
});

// ── the kinds ───────────────────────────────────────────────────────────────────────────────

/** Hard questions answered right in less time than their words take to read. Only the browser's
 *  own stopwatch counts: a server's time can be cut short when a dropped connection resends an
 *  answer. No chance is given: under twelve words a second nobody has read the question. Speed
 *  never stands alone: a student who saw the questions earlier is fast too (verdict.ts). */
export function fast(alone: readonly Answer[]): Finding | null {
  const used: Answer[] = [];
  for (const set of bySet(alone)) {
    const quick = set.filter(
      (a) =>
        isHard(a) && a.record && a.words !== null && a.ms !== null && a.ms < readingFloorMs(a.words)
    );
    const right = quick.filter((a) => a.right);
    if (right.length >= RULES.fast.min && right.length / quick.length >= RULES.fast.rightShare)
      used.push(...right);
  }
  if (used.length === 0) return null;
  // what was measured: the slowest of them, rounded up to a whole second
  const under = Math.ceil(Math.max(...used.map((a) => a.ms!)) / 1000);
  return finding(
    "fast",
    `${used.length} hard questions right in under ${under} seconds each`,
    null,
    used,
    used.map((a) => show(a, `At least ${secs(readingFloorMs(a.words!))} to read`))
  );
}

/** A set answered at one fixed pace, quick and mostly right, as if read off a list. */
export function steady(alone: readonly Answer[]): Finding | null {
  const R = RULES.steady;
  const used: Answer[] = [];
  let pace = 0;
  for (const set of bySet(alone)) {
    const timed = set.filter((a) => a.record && a.ms !== null);
    if (timed.length < R.min) continue;
    const ms = timed.map((a) => a.ms!).sort((x, y) => x - y);
    const mid = ms[Math.floor(ms.length / 2)];
    const close = timed.filter((a) => Math.abs(a.ms! - mid) <= mid * R.band);
    const right = timed.filter((a) => a.right).length;
    if (
      mid < R.underMs &&
      close.length / timed.length >= R.share &&
      right / timed.length >= R.rightShare
    ) {
      used.push(...close);
      pace = mid;
    }
  }
  if (used.length === 0) return null;
  return finding(
    "steady",
    `${used.length} answers each took about ${Math.round(pace / 1000)} seconds`,
    null,
    used,
    used.map((a) => show(a))
  );
}

/** Right far more often after leaving the page than they are otherwise, at the same levels. */
export function away(alone: readonly Answer[]): Finding | null {
  const R = RULES.away;
  const left = alone.filter((a) => a.record && a.record.awayMs >= R.awayMs);
  if (left.length < R.min) return null;
  const stayed = alone.filter((a) => a.record && a.record.awayMs < R.awayMs);
  const usual = new Map<string, number>();
  for (const b of ["hard", "mid", "easy"]) {
    const list = stayed.filter((a) => band(a) === b);
    usual.set(b, share(list.filter((a) => a.right).length, list.length));
  }
  const right = left.filter((a) => a.right);
  const chance = tail(
    left.map((a) => capP(usual.get(band(a))! + R.slack)),
    right.length
  );
  const all = stayed.length ? stayed.filter((a) => a.right).length / stayed.length : 0;
  return finding(
    "away",
    `${right.length} of ${left.length} right after leaving the page, ${pct(all)} otherwise`,
    chance,
    right,
    left.map((a) => show(a, `Off the page ${secs(a.record!.awayMs)}`))
  );
}

/** A wrong first choice changed to the right one on a question where the page was left, far more
 *  often than this student changes to the right one when they stay. */
export function switched(alone: readonly Answer[]): Finding | null {
  const R = RULES.switch;
  const wrongFirst = alone.filter((a) => a.record?.firstWrong === true);
  const leftFirst = wrongFirst.filter((a) => a.record!.awayMs >= RULES.away.awayMs);
  const fixed = leftFirst.filter((a) => a.right);
  if (fixed.length < R.min) return null;
  const stay = wrongFirst.filter((a) => a.record!.awayMs < RULES.away.awayMs);
  const usual = share(stay.filter((a) => a.right).length, stay.length, R.floor);
  const chance = tailOf(leftFirst.length, capP(Math.max(R.floor, usual + R.slack)), fixed.length);
  return finding(
    "switch",
    `${fixed.length} wrong answers changed to right after leaving the page`,
    chance,
    fixed,
    fixed.map((a) => show(a, `Off the page ${secs(a.record!.awayMs)}, then changed`))
  );
}

/** In one skill, hard questions nearly all right while easy ones mostly go wrong. */
export function split(alone: readonly Answer[]): Finding | null {
  const R = RULES.split;
  let best: { chance: number; hard: Answer[]; easy: Answer[]; skill: string } | null = null;
  for (const [skill, list] of bySkill(alone)) {
    const hard = list.filter(isHard);
    const easy = list.filter(isEasy);
    if (hard.length < R.hardMin || easy.length < R.easyMin) continue;
    const easyRight = easy.filter((a) => a.right).length;
    if (easyRight / easy.length > R.easyMax) continue;
    const hardRight = hard.filter((a) => a.right).length;
    const chance = tailOf(hard.length, capP(easyRight / easy.length + R.slack), hardRight);
    if (!best || chance < best.chance) best = { chance, hard, easy, skill };
  }
  if (!best) return null;
  const hr = best.hard.filter((a) => a.right).length;
  const er = best.easy.filter((a) => a.right).length;
  return finding(
    "split",
    `${hr} of ${best.hard.length} hard right, ${er} of ${best.easy.length} easy, ${best.skill}`,
    best.chance,
    [...best.hard, ...best.easy],
    [...best.hard, ...best.easy].map((a) => show(a, isHard(a) ? "Hard" : "Easy"))
  );
}

/** In one skill, hard questions far better answered alone than in a timed exam or a live
 *  session. Left out for a student with extra time set: timed work is not a fair comparison. */
export function gap(alone: readonly Answer[], watched: readonly Answer[]): Finding | null {
  const R = RULES.gap;
  const watchedBySkill = bySkill(watched.filter(isHard));
  let best: { chance: number; a: Answer[]; w: Answer[]; skill: string } | null = null;
  for (const [skill, list] of bySkill(alone.filter(isHard))) {
    const w = watchedBySkill.get(skill) ?? [];
    if (list.length < R.aloneMin || w.length < R.watchedMin) continue;
    const wShare = share(w.filter((a) => a.right).length, w.length, 0.4);
    const chance = tailOf(list.length, capP(wShare + R.slack), list.filter((a) => a.right).length);
    if (!best || chance < best.chance) best = { chance, a: list, w, skill };
  }
  if (!best) return null;
  const ar = best.a.filter((a) => a.right).length;
  const wr = best.w.filter((a) => a.right).length;
  return finding(
    "gap",
    `${ar} of ${best.a.length} hard ${best.skill} right alone, ${wr} of ${best.w.length} watched`,
    best.chance,
    [...best.a, ...best.w],
    [
      ...best.a.map((a) => show(a, "Alone")),
      ...best.w.map((a) => show(a, a.where === "exam" ? "Exam" : "Live session")),
    ]
  );
}

/** The same wrong answers as one classmate, on questions both missed within two days. */
export function classmate(
  mine: readonly Answer[],
  misses: readonly ClassmateMiss[]
): Finding | null {
  const R = RULES.classmate;
  const wrong = new Map<string, Answer>();
  for (const a of mine) if (!a.right && a.answer.trim()) wrong.set(a.questionId, a);
  const byMate = new Map<string, { mine: Answer; theirs: ClassmateMiss }[]>();
  for (const m of misses) {
    const a = wrong.get(m.questionId);
    if (!a || Math.abs(a.at - m.at) > R.withinMs) continue;
    const list = byMate.get(m.id) ?? [];
    if (!list.some((p) => p.mine === a)) list.push({ mine: a, theirs: m });
    byMate.set(m.id, list);
  }
  const norm = (v: string) => v.trim().toLowerCase();
  let best: { chance: number; shared: { mine: Answer; theirs: ClassmateMiss }[] } | null = null;
  for (const shared of byMate.values()) {
    if (shared.length < R.min) continue;
    const same = shared.filter((p) => norm(p.mine.answer) === norm(p.theirs.answer)).length;
    const chance = tail(
      shared.map((p) => capP((p.theirs.share ?? R.unknownShare) + R.slack)),
      same
    );
    if (!best || chance < best.chance) best = { chance, shared };
  }
  if (!best) return null;
  const same = best.shared.filter((p) => norm(p.mine.answer) === norm(p.theirs.answer));
  const name = best.shared[0].theirs.classmate;
  return finding(
    "classmate",
    `${same.length} of ${best.shared.length} shared misses match ${name}'s wrong answers`,
    best.chance,
    same.map((p) => p.mine),
    best.shared.map((p) => show(p.mine, `${name}: ${p.theirs.answer}`))
  );
}

const sameDevice = (a: Device, b: Device) => {
  if (a.utcOffset !== b.utcOffset) return false;
  if (a.touch === b.touch) return true;
  // a tablet with a keyboard attached changes how it points but not its size
  const near = (x: number, y: number) => Math.abs(x - y) <= Math.max(x, y) * 0.1;
  return near(a.width, b.width) && near(a.height, b.height);
};
const deviceName = (d: Device) => `${d.touch ? "Touch screen" : "Mouse or keys"}, ${d.width} wide`;

/** Answers from one device, then another, then the first again, minutes apart, more than once.
 *  Moving once from a phone to a laptop, or a family laptop on another day, never counts. */
export function devices(alone: readonly Answer[]): Finding | null {
  const seq = alone
    .filter((a) => a.record?.device)
    .sort((x, y) => x.at - y.at)
    .map((a) => ({ a, d: a.record!.device! }));
  const used: Answer[] = [];
  let turns = 0;
  let last = -1;
  for (let i = 2; i < seq.length; i++) {
    const [x, y, z] = [seq[i - 2], seq[i - 1], seq[i]];
    if (i - 2 <= last) continue;
    const close =
      y.a.at - x.a.at <= RULES.devices.withinMs && z.a.at - y.a.at <= RULES.devices.withinMs;
    if (!close || sameDevice(x.d, y.d) || !sameDevice(x.d, z.d)) continue;
    last = i;
    turns += 1;
    used.push(x.a, y.a, z.a);
  }
  if (turns < RULES.devices.min) return null;
  return finding(
    "devices",
    `${turns} times answers went to a second device and back`,
    null,
    used,
    used.map((a) => show(a, deviceName(a.record!.device!)))
  );
}

/** Questions copied, screenshot or developer-tool keys pressed, in several sets; or typed answers
 *  with something pasted in. */
export function captured(alone: readonly Answer[]): Finding | null {
  const R = RULES.captured;
  const used: Answer[] = [];
  let sets = 0;
  for (const set of bySet(alone)) {
    const hit = set.filter(
      (a) => a.record && a.record.copies + a.record.screenshotKeys + a.record.toolKeys > 0
    );
    if (hit.length >= R.perSet) {
      sets += 1;
      used.push(...hit);
    }
  }
  const pasted = alone.filter((a) => a.typed && (a.record?.pastes ?? 0) > 0);
  const copiedOk = sets >= R.sets;
  const pastedOk = pasted.length >= R.pasted;
  if (!copiedOk && !pastedOk) return null;
  const all = [...(copiedOk ? used : []), ...(pastedOk ? pasted : [])];
  const line =
    copiedOk && pastedOk
      ? `${used.length} questions copied or captured, ${pasted.length} answers pasted`
      : copiedOk
        ? `${used.length} questions copied or screenshotted, in ${sets} sets`
        : `${pasted.length} typed answers pasted in`;
  return finding(
    "captured",
    line,
    null,
    all,
    all.map((a) => {
      const r = a.record!;
      const what = [
        r.copies > 0 && "copied",
        r.screenshotKeys > 0 && "screenshot keys",
        r.toolKeys > 0 && "developer keys",
        a.typed && r.pastes > 0 && "pasted",
      ].filter(Boolean);
      return show(a, what.join(", "));
    })
  );
}

/** A set where hard questions suddenly go right after a run of them mostly going wrong. Steady
 *  practice explains this often enough that it only ever supports other evidence. */
export function rise(all: readonly Answer[], alone: readonly Answer[]): Finding | null {
  const R = RULES.rise;
  const hard = all.filter(isHard).sort((x, y) => x.at - y.at);
  for (const set of bySet(alone).reverse()) {
    const mine = set.filter(isHard);
    if (mine.length < R.min) continue;
    const right = mine.filter((a) => a.right).length;
    if (right / mine.length < R.share) continue;
    const starts = Math.min(...set.map((a) => a.at));
    const before = hard.filter((a) => a.at < starts && a.setId !== set[0].setId).slice(-R.before);
    if (before.length < R.beforeMin) continue;
    const beforeRight = before.filter((a) => a.right).length;
    if (beforeRight / before.length > R.beforeShare) continue;
    return finding(
      "rise",
      `${pct(beforeRight / before.length)} to ${pct(right / mine.length)} right on hard questions`,
      null,
      mine,
      [
        ...before.map((a) => show(a, "Earlier hard question")),
        ...mine.map((a) =>
          show(
            a,
            a.record && a.record.awayMs >= RULES.away.awayMs
              ? "After leaving the page"
              : "In the set that rose"
          )
        ),
      ]
    );
  }
  return null;
}
