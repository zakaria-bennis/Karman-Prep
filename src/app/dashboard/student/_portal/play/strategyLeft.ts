// A strategy quiz left halfway (quiz's finding, 2026-12-31: leaving one lost its answers). It is graded in the
// browser and the server hears of its score only at the end, so each answer is kept with the account
// (src/lib/student/strategy-left.ts), and on this device for a line that drops. Let go once it is finished.
import { actionKeepStrategy, actionStrategyLeft } from "@/lib/student/strategy-left-actions";
import {
  leftSchema,
  signOf,
  together,
  type KeptLeft,
  type Left,
} from "@/lib/student/strategy-left";
import { ownKey } from "../browserKeys";

const KEY = "kp:strategy-left";
/** The most kept here: a student who opens every quiz and finishes none does not fill the browser. */
const MOST = 30;
/** The account's answer is waited for this long; then the quiz opens with what this device holds. */
const WAIT_MS = 2500;

type Questions = Parameters<typeof signOf>[0];
/** `done`: finished, and the account does not know it yet. */
type Row = { left: KeptLeft; sent: boolean; at: number; done?: true };

function all(): Record<string, Row> {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(ownKey(KEY)) ?? "{}");
    return kept && typeof kept === "object" && !Array.isArray(kept)
      ? (kept as Record<string, Row>)
      : {};
  } catch {
    return {};
  }
}
function write(skill: string, row: Row | null) {
  const { [skill]: _, ...rest } = all();
  const last = Object.entries(row ? { ...rest, [skill]: row } : rest)
    .sort(([, a], [, b]) => b.at - a.at)
    .slice(0, MOST);
  try {
    localStorage.setItem(ownKey(KEY), JSON.stringify(Object.fromEntries(last)));
  } catch {
    /* storage blocked or full: the account has it */
  }
}
const rowOf = (skill: string): Row | null => {
  const row = all()[skill];
  return row && leftSchema.safeParse(row.left).success ? row : null;
};

const send = (skill: string, row: Row) =>
  void actionKeepStrategy({ skillId: skill, left: row.done ? null : row.left })
    .then(({ ok }) => {
      // only if nothing newer was kept meanwhile
      if (!ok || all()[skill]?.at !== row.at) return;
      write(skill, row.done ? null : { ...row, sent: true });
    })
    .catch(() => {});

/** Where the quiz was left, on this device or another; null for a fresh one. Never throws. */
export async function readLeft(skill: string, questions: Questions): Promise<Left | null> {
  const here = rowOf(skill);
  // finished here with the line gone: the account is told now, and it starts anew
  if (here?.done) {
    send(skill, here);
    return null;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const there = await Promise.race([
    actionStrategyLeft(skill).catch(() => null),
    new Promise<null>((none) => (timer = setTimeout(() => none(null), WAIT_MS))),
  ]);
  clearTimeout(timer);
  const device = here && { ...here.left, sent: there?.ok === true && here.sent };
  return together(there?.ok ? there.left : null, device, signOf(questions), questions.length);
}

export function keepLeft(skill: string, questions: Questions, { answers, index }: Left) {
  // opened and left without an answer: nothing to come back to
  if (!answers.some(Boolean)) return;
  const parsed = leftSchema.safeParse({ of: signOf(questions), answers, index });
  if (!parsed.success) return;
  const was = rowOf(skill);
  // just opened where it was left: nothing new to say
  if (was?.sent && JSON.stringify(was.left) === JSON.stringify(parsed.data)) return;
  const row: Row = { left: parsed.data, sent: false, at: Math.max(Date.now(), (was?.at ?? 0) + 1) };
  write(skill, row);
  send(skill, row);
}

export function dropLeft(skill: string, questions: Questions) {
  const was = rowOf(skill);
  const row: Row = {
    left: was?.left ?? { of: signOf(questions), answers: questions.map(() => null), index: 0 },
    sent: false,
    at: Math.max(Date.now(), (was?.at ?? 0) + 1),
    done: true,
  };
  write(skill, row);
  send(skill, row);
}
