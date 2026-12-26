// The founder's inbox of parent conversations (Leads, Messages). Every family with a message a
// parent wrote is listed, whether or not the assistant has read it: the assistant only sorts and
// drafts, and it can be off, over its daily limit, or fail. A parent's message it never read still
// waits on him, so it counts as "needs you". Pure, so it can be unit-tested.

export type InboxState = "needs_you" | "for_you_to_know" | "handled";

export interface InboxFamily {
  parentUserId: string;
  studentUserId: string;
  parentName: string;
  studentName: string;
  /** Parent messages nobody has marked handled. */
  open: number;
  lastAt: string;
  lastFrom: "parent" | "staff";
  lastBody: string;
}

export interface InboxTriage {
  parent_user_id: string;
  student_user_id: string;
  state: string;
  summary: string | null;
  asking: string | null;
  updated_at: string;
}

export interface InboxRow {
  parentUserId: string;
  studentUserId: string;
  parentName: string;
  studentName: string;
  state: InboxState;
  detail: string | null;
  at: string;
}

const key = (parent: string, student: string) => `${parent}:${student}`;
/** The assistant's word for each (family_message_triage.state); one it does not know needs him. */
const READ: Record<string, InboxState> = {
  needs_you: "needs_you",
  fyi: "for_you_to_know",
  handled: "handled",
};

/** The assistant's reading where there is one; otherwise the conversation itself. A conversation
 *  only the team has written in (a tutor's status with no reply) is not listed. */
export function inboxOf(
  families: readonly InboxFamily[],
  triage: readonly InboxTriage[]
): InboxRow[] {
  const read = new Map(triage.map((t) => [key(t.parent_user_id, t.student_user_id), t]));
  const out: InboxRow[] = [];
  for (const f of families) {
    const t = read.get(key(f.parentUserId, f.studentUserId));
    if (!t && f.open === 0 && f.lastFrom !== "parent") continue;
    // an open message newer than the assistant's reading has not been read by it
    const unread = f.open > 0 && (!t || f.lastAt > t.updated_at) && f.lastFrom === "parent";
    const state: InboxState =
      !t || unread ? (f.open > 0 ? "needs_you" : "handled") : (READ[t.state] ?? "needs_you");
    out.push({
      parentUserId: f.parentUserId,
      studentUserId: f.studentUserId,
      parentName: f.parentName,
      studentName: f.studentName,
      state,
      detail: (!unread && (t?.asking ?? t?.summary)) || f.lastBody.slice(0, 160) || null,
      at: t && !unread ? t.updated_at : f.lastAt,
    });
  }
  const rank: Record<InboxState, number> = { needs_you: 0, for_you_to_know: 1, handled: 2 };
  return out.sort((a, b) => rank[a.state] - rank[b.state] || b.at.localeCompare(a.at));
}

export const waitingCount = (rows: readonly InboxRow[]) =>
  rows.filter((r) => r.state === "needs_you").length;
