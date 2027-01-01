// A strategy quiz left halfway (quiz's finding, 2026-12-31: leaving one lost its answers). It is graded in the
// browser and the server hears of it only when it is finished, so what is answered is kept here, on this device, for
// this student, by the skill it belongs to. It is let go once finished, and when the lesson's questions change.
import { ownKey } from "../browserKeys";

const KEY = "kp:strategy-left";
/** The most kept: a student who opens every quiz and finishes none does not fill the browser. */
const MOST = 30;

/** The letter chosen for each question, first to last (null: not answered), and the question on screen. */
export type Left = { answers: (string | null)[]; index: number };
type Row = Left & { of: string; at: number };

/** Which questions they were, in a few letters. */
const sign = (questions: readonly { text: string; choices: readonly string[] }[]) => {
  let n = 5381;
  for (const c of JSON.stringify(questions.map((q) => [q.text, q.choices])))
    n = ((n * 33) ^ c.charCodeAt(0)) >>> 0;
  return n.toString(36);
};

function all(): Record<string, Row> {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(ownKey(KEY)) ?? "{}");
    return kept && typeof kept === "object" ? (kept as Record<string, Row>) : {};
  } catch {
    return {};
  }
}
function write(rows: Record<string, Row>) {
  try {
    const last = Object.entries(rows)
      .sort(([, a], [, b]) => b.at - a.at)
      .slice(0, MOST);
    localStorage.setItem(ownKey(KEY), JSON.stringify(Object.fromEntries(last)));
  } catch {
    /* storage blocked or full: kept for as long as the page is open */
  }
}

export function readLeft(skill: string, questions: Parameters<typeof sign>[0]): Left | null {
  const row = all()[skill];
  if (
    !row ||
    row.of !== sign(questions) ||
    !Array.isArray(row.answers) ||
    row.answers.length !== questions.length ||
    !row.answers.every((a) => a === null || /^[A-D]$/.test(String(a))) ||
    !Number.isInteger(row.index)
  )
    return null;
  return { answers: row.answers, index: Math.max(0, row.index) };
}

export function keepLeft(
  skill: string,
  questions: Parameters<typeof sign>[0],
  left: Left,
  now = Date.now()
) {
  // opened and left without an answer: nothing to come back to
  if (!left.answers.some(Boolean)) return;
  write({ ...all(), [skill]: { ...left, of: sign(questions), at: now } });
}

export function dropLeft(skill: string) {
  const { [skill]: gone, ...rest } = all();
  if (gone) write(rest);
}
