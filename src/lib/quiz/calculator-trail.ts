// What a student typed into a question's calculator, kept even after it is deleted, so "Check my work" can
// look at it (founder, 2026-12-24). In this tab only, and gone with it; it reaches the server only when the
// student asks for the check. The calculator writes it (components/calculator/host/quiz-host.ts); light
// enough for any page to read.

const KEY = "karman.calculator.trail";
/** Questions kept, and lines for each. */
const QUESTIONS = 40;
const LINES = 30;
const LONGEST = 200;

export type TypedRow = { id: string; latex: string };
/** `now`: what stands in the calculator. `typed`: every finished line, oldest first. */
export type Trail = { now: string[]; typed: TypedRow[] };

/** A pause in the typing: each row as it stands. A line still being typed, or being rubbed out, is the same
 *  line; one that turned into something else is a new one, and the old one stays. */
export function after(trail: Trail | undefined, rows: readonly TypedRow[]): Trail {
  const typed = [...(trail?.typed ?? [])];
  const now = rows.filter((r) => r.latex.trim() && r.latex.length <= LONGEST);
  for (const row of now) {
    const at = typed.findLastIndex((t) => t.id === row.id);
    const old = at < 0 ? null : typed[at].latex;
    if (old?.startsWith(row.latex)) continue;
    const entry = { id: row.id, latex: row.latex };
    if (old !== null && row.latex.startsWith(old)) typed[at] = entry;
    else typed.push(entry);
  }
  return { now: now.map((r) => r.latex), typed: typed.slice(-LINES) };
}

type Pair = [string, Trail];
const isTrail = (v: unknown): v is Trail =>
  !!v && Array.isArray((v as Trail).now) && Array.isArray((v as Trail).typed);

function all(): Pair[] {
  try {
    const kept: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(kept)
      ? kept.filter((p): p is Pair => Array.isArray(p) && typeof p[0] === "string" && isTrail(p[1]))
      : [];
  } catch {
    return []; // no storage, or a value that is not ours
  }
}

export function noteTyped(questionKey: string, rows: readonly TypedRow[]): void {
  const pairs = all();
  const old = pairs.find(([k]) => k === questionKey)?.[1];
  const next = after(old, rows);
  if (!next.typed.length) return;
  const rest = pairs.filter(([k]) => k !== questionKey);
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...rest, [questionKey, next]].slice(-QUESTIONS)));
  } catch {
    // storage is full or off: the check goes on without it
  }
}

/** Every line typed for a question, and whether it is still there. */
export function typedFor(questionKey: string): { math: string; gone: boolean }[] {
  const trail = all().find(([k]) => k === questionKey)?.[1];
  if (!trail) return [];
  const lines = [...new Set(trail.typed.map((t) => t.latex))];
  return lines.map((math) => ({ math, gone: !trail.now.includes(math) }));
}
