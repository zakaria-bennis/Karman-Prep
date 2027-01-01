// What the tutor last did to a status on this page. The student's page is read once, so leaving Statuses and coming
// back would show the words as they were then; and a save may still be on its way. Kept while the page is open.
import type { DraftMark, OwnDraft, OwnSent, StudentView } from "@/lib/tutor-portal/types";

type Held = NonNullable<StudentView["code"]>["held"][number];

interface Kept {
  text: string | null;
  homework: string[] | null;
  /** Its last save went through. */
  saved: boolean;
  /** Every save of another page this one has seen: only one not among them is newer. */
  seen: DraftMark[];
  /** Sent from this page, before the student's page is read again. */
  went?: OwnSent;
  /** Typed here, when another page had sent or copied other words. */
  unsent?: string;
  /** When it was opened again as never sent. */
  reopened?: number;
}

const memory = new Map<string, Kept>();
let me = "";
let saves = 0;

/** The mark of this page's next save. */
export const nextMark = (): DraftMark => ({ by: (me ||= crypto.randomUUID()), n: ++saves });

const same = (a: DraftMark, b: DraftMark) => a.by === b.by && a.n === b.n;

export function remember(key: string, change: Partial<Kept>) {
  const was = memory.get(key) ?? { text: null, homework: null, saved: true, seen: [] };
  memory.set(key, { ...was, ...change });
}
export const remembered = (key: string) => memory.get(key);

/** The session as it stands: as it was read, unless this page knows better. */
export function asLeft(h: Held): Held {
  const m = memory.get(h.id);
  if (!m) return h;
  const went =
    h.went && !(m.reopened && Date.parse(h.went.at) <= m.reopened) ? h.went : (m.went ?? null);
  if (went) return { ...h, went };
  const read = h.draft;
  const newer = m.saved && read && read.by !== me && !m.seen.some((x) => same(x, read));
  if (newer) return { ...h, went };
  const draft: OwnDraft | null =
    m.text === null && m.homework === null
      ? null
      : { text: m.text, homework: m.homework, ...(m.seen.at(-1) ?? { by: me, n: 0 }) };
  return { ...h, draft, went };
}
