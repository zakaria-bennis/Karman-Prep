import "server-only";
/*
 * A parent and the student's tutor: reads and writes of tutor_parent_messages (founder, 2026-12-30).
 *
 * Who may read and write, decided here for every caller:
 *   the parent    their own conversation about a student they are linked to. The other parent of the same
 *                 student has another one.
 *   the tutor     their own part of it, while they are the student's tutor (tutorOf: the class's, or the
 *                 Private one). A new tutor begins a new one; the parent goes on reading the old one.
 *   the founder   what a parent wrote about a payment, with the messages just before it (supportNotes).
 * A parent's chat with Karman support is another table (family_messages): nothing here reads it, so a tutor
 * never sees it.
 */
import { tutorOf } from "@/lib/chat/extras";
import { closedAmong } from "@/lib/chat/refunded";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { stillTeaches } from "@/lib/supabase/queries/chat";
import { neededOf, pagesOf } from "@/lib/tutor-portal/paged";
import { fullNameOr } from "@/lib/tutor-portal/person-name";
import {
  copyToSupport,
  isTwice,
  tooFast,
  waitingSince,
  type LineKind,
  type Row,
  type TutorFamily,
  type TutorParentLine,
} from "./model";

type One<T> = T | T[] | null;
const pick = <T>(v: One<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
const must = <T>({ data, error }: { data: unknown; error: unknown }): T => {
  if (error) throw error;
  return (data ?? []) as T;
};

const TABLE = "tutor_parent_messages";
const DAY = 86_400_000;
/** The most lines a conversation shows. */
const SHOWN = 200;
/** How many of the messages before it the founder reads with one about a payment. */
const CONTEXT = 4;

interface LineRow extends Row {
  id: string;
  session_starts_at: string | null;
  body: string;
  read_at: string | null;
  tutor: One<{ first_name: string | null }>;
}
const LINE =
  "id, author_role, kind, session_starts_at, body, read_at, settled_at, created_at, tutor:users!tutor_parent_messages_tutor_user_id_fkey (first_name)";

const toLine = (r: LineRow): TutorParentLine => ({
  id: r.id,
  from: r.author_role,
  who: pick(r.tutor)?.first_name ?? null,
  kind: r.kind,
  sessionStartsAt: r.session_starts_at,
  body: r.body,
  at: r.created_at,
  readAt: r.read_at,
});

/** The tutor a parent of this student writes to now, or null: none yet, one who has left, or a class whose
 *  payment was given back. Throws when it cannot be read. */
export async function tutorToWrite(
  studentUserId: string,
  db: UntypedAdmin = untypedAdmin()
): Promise<{ id: string; first: string } | null> {
  const found = await tutorOf(studentUserId, { strict: true });
  if (!found || !(await stillTeaches(found.tutorUuid))) return null;
  const { data, error } = await db
    .from("users")
    .select("first_name")
    .eq("id", found.tutorUuid)
    .maybeSingle();
  if (error) throw error;
  const first = (data as { first_name: string | null } | null)?.first_name?.trim();
  return { id: found.tutorUuid, first: first || "Tutor" };
}

/** The parent's whole conversation with the student's tutors, oldest first. */
export async function parentThread(
  parentUserId: string,
  studentUserId: string,
  db: UntypedAdmin = untypedAdmin()
): Promise<TutorParentLine[]> {
  const rows = must<LineRow[]>(
    await db
      .from(TABLE)
      .select(LINE)
      .eq("parent_user_id", parentUserId)
      .eq("student_user_id", studentUserId)
      .order("created_at", { ascending: false })
      .limit(SHOWN)
  );
  return rows.reverse().map(toLine);
}

/** The parent opened the conversation: what the tutor wrote is read. */
export async function parentRead(parentUserId: string, studentUserId: string): Promise<void> {
  must(
    await untypedAdmin()
      .from(TABLE)
      .update({ read_at: new Date().toISOString() })
      .eq("parent_user_id", parentUserId)
      .eq("student_user_id", studentUserId)
      .eq("author_role", "tutor")
      .is("read_at", null)
  );
}

/** When this person wrote in the last day, in either of a parent's chats. */
export async function sentLately(
  table: "tutor_parent_messages" | "family_messages",
  authorUserId: string,
  now: number
): Promise<string[]> {
  return must<{ created_at: string }[]>(
    await untypedAdmin()
      .from(table)
      .select("created_at")
      .eq("author_user_id", authorUserId)
      .gt("created_at", new Date(now - DAY).toISOString())
      .order("created_at", { ascending: false })
      .limit(500)
  ).map((r) => r.created_at);
}

/** The last message of a parent and a tutor, whoever wrote it. */
const newestOf = async (db: UntypedAdmin, part: ReturnType<typeof partOf>) =>
  must<(Pick<Row, "author_role" | "created_at"> & { body: string })[]>(
    await db
      .from(TABLE)
      .select("author_role, body, created_at")
      .match(part)
      .order("created_at", { ascending: false })
      .limit(1)
  )[0] ?? null;

export type Sent = "sent" | "no_tutor" | "too_fast" | "not_yours";

/** A parent writes to the tutor. The caller has checked the parent's link to the student. */
export async function parentWrites(
  m: {
    parentUserId: string;
    studentUserId: string;
    kind: Exclude<LineKind, "status">;
    sessionRef: string | null;
    sessionStartsAt: string | null;
    body: string;
  },
  now = Date.now()
): Promise<Sent> {
  const tutor = await tutorToWrite(m.studentUserId);
  if (!tutor) return "no_tutor";
  const db = untypedAdmin();
  const part = partOf(tutor.id, { parentId: m.parentUserId, studentId: m.studentUserId });
  const [here, support, before, newest] = await Promise.all([
    sentLately(TABLE, m.parentUserId, now),
    sentLately("family_messages", m.parentUserId, now),
    db
      .from(TABLE)
      .select("created_at, support_at, kind, session_ref")
      .match({ ...part, author_role: "parent" })
      .order("created_at", { ascending: false })
      .limit(1),
    newestOf(db, part),
  ]);
  const [last = null] = must<
    {
      created_at: string;
      support_at: string | null;
      kind: LineKind;
      session_ref: string | null;
    }[]
  >(before);
  // the same words about another class are another message
  const same = last?.kind === m.kind && last.session_ref === m.sessionRef;
  if (same && isTwice(m.body, "parent", newest, now)) return "sent";
  if (tooFast("parent", [...here, ...support], now)) return "too_fast";
  must(
    await db.from(TABLE).insert({
      ...part,
      author_user_id: m.parentUserId,
      author_role: "parent",
      kind: m.kind,
      session_ref: m.sessionRef,
      session_starts_at: m.sessionStartsAt,
      body: m.body,
      support_at: copyToSupport(m.body, last, now) ? new Date(now).toISOString() : null,
    })
  );
  return "sent";
}

// ── The tutor ───────────────────────────────────────────────

interface Chat {
  parentId: string;
  studentId: string;
}

/** Whether this tutor may open this conversation: they are the student's tutor now, and the parent is linked
 *  to the student. */
export async function mayAnswer(tutorUserId: string, chat: Chat): Promise<boolean> {
  const [tutor, link] = await Promise.all([
    tutorToWrite(chat.studentId),
    untypedAdmin()
      .from("parent_student_links")
      .select("parent_user_id")
      .eq("parent_user_id", chat.parentId)
      .eq("student_user_id", chat.studentId)
      .limit(1),
  ]);
  return tutor?.id === tutorUserId && must<unknown[]>(link).length > 0;
}

const partOf = (tutorUserId: string, chat: Chat) => ({
  parent_user_id: chat.parentId,
  student_user_id: chat.studentId,
  tutor_user_id: tutorUserId,
});

/** The tutor's own part of a conversation, oldest first, or null when it is not theirs. `look` leaves the
 *  unread marks as they are (someone viewing as the tutor). */
export async function tutorOpens(
  tutorUserId: string,
  chat: Chat,
  { look = false }: { look?: boolean } = {}
): Promise<{ lines: TutorParentLine[]; waiting: string | null } | null> {
  if (!(await mayAnswer(tutorUserId, chat))) return null;
  const db = untypedAdmin();
  const mine = partOf(tutorUserId, chat);
  const rows = must<LineRow[]>(
    await db
      .from(TABLE)
      .select(LINE)
      .match(mine)
      .order("created_at", { ascending: false })
      .limit(SHOWN)
  );
  // only what is shown is read: one that arrives meanwhile stays new
  const newest = rows[0]?.created_at;
  if (!look && newest && rows.some((r) => r.author_role === "parent" && !r.read_at))
    must(
      await db
        .from(TABLE)
        .update({ read_at: new Date().toISOString() })
        .match(mine)
        .eq("author_role", "parent")
        .is("read_at", null)
        .lte("created_at", newest)
    );
  return { lines: [...rows].reverse().map(toLine), waiting: waitingSince(rows) };
}

export async function tutorWrites(
  tutorUserId: string,
  chat: Chat,
  body: string,
  now = Date.now()
): Promise<Sent> {
  if (!(await mayAnswer(tutorUserId, chat))) return "not_yours";
  const db = untypedAdmin();
  const mine = partOf(tutorUserId, chat);
  const [lately, newest] = await Promise.all([
    sentLately(TABLE, tutorUserId, now),
    newestOf(db, mine),
  ]);
  if (isTwice(body, "tutor", newest, now)) return "sent";
  if (tooFast("tutor", lately, now)) return "too_fast";
  must(
    await db
      .from(TABLE)
      .insert({ ...mine, author_user_id: tutorUserId, author_role: "tutor", body })
  );
  return "sent";
}

/** The tutor says the parent's last messages need no answer. */
export async function tutorSettles(tutorUserId: string, chat: Chat): Promise<boolean> {
  if (!(await mayAnswer(tutorUserId, chat))) return false;
  must(
    await untypedAdmin()
      .from(TABLE)
      .update({ settled_at: new Date().toISOString() })
      .match({ ...partOf(tutorUserId, chat), author_role: "parent" })
      .is("settled_at", null)
  );
  return true;
}

/** The students of these whose parents write to this tutor: the same answer as tutorToWrite for each, read
 *  for the whole list at once. */
async function theirsOf(
  tutorUserId: string,
  ids: readonly string[],
  db: UntypedAdmin
): Promise<Set<string>> {
  const [seats, own, refunds] = await Promise.all([
    neededOf<{ user_id: string; cohorts: One<{ tutor_user_id: string | null }> }>(ids, (some) =>
      db
        .from("cohort_members")
        .select("user_id, cohorts(tutor_user_id)")
        .in("user_id", some)
        .is("left_at", null)
        .order("joined_at", { ascending: false })
    ),
    neededOf<{ student_user_id: string; tutor_user_id: string }>(ids, (some) =>
      db
        .from("tutor_assignments")
        .select("student_user_id, tutor_user_id")
        .in("student_user_id", some)
        .is("ended_at", null)
    ),
    closedAmong(tutorUserId, ids),
  ]);
  const classTutor = new Map<string, string | null>();
  for (const s of seats)
    if (!classTutor.has(s.user_id))
      classTutor.set(s.user_id, pick(s.cohorts)?.tutor_user_id ?? null);
  const ownTutor = new Map(own.map((a) => [a.student_user_id, a.tutor_user_id]));
  const theirs = new Set<string>();
  for (const id of ids) {
    const inClass = classTutor.get(id);
    const alone = ownTutor.get(id);
    if (inClass && alone && inClass !== alone) {
      // two tutors: the class's comes first unless its payment was given back
      if ((await tutorOf(id, { strict: true }).catch(() => null))?.tutorUuid === tutorUserId)
        theirs.add(id);
    } else if (alone === tutorUserId) theirs.add(id);
    else if (inClass === tutorUserId && !refunds.closed.has(id) && !refunds.unread.has(id))
      theirs.add(id);
  }
  return theirs;
}

/** Every parent of the tutor's students: the ones waiting for an answer, then the newest, then the rest by name. */
export async function familiesOf(
  tutorUserId: string,
  students: readonly { id: string; first: string; name: string }[],
  db: UntypedAdmin = untypedAdmin()
): Promise<TutorFamily[]> {
  if (students.length === 0) return [];
  const ids = students.map((s) => s.id);
  type Said = Row & {
    parent_user_id: string;
    student_user_id: string;
    body: string;
    read_at: string | null;
  };
  type Link = {
    parent_user_id: string;
    student_user_id: string;
    parent: One<Omit<Named, "email">>;
  };
  const [links, theirs, rows] = await Promise.all([
    neededOf<Link>(ids, (some) =>
      db
        .from("parent_student_links")
        .select(
          "parent_user_id, student_user_id, parent:users!parent_student_links_parent_user_id_fkey (first_name, last_name)"
        )
        .in("student_user_id", some)
    ),
    theirsOf(tutorUserId, ids, db),
    // all of it: a family who wrote before the others is still on the list with what they said
    pagesOf<Said>(
      ids,
      (some, from, to) =>
        db
          .from(TABLE)
          .select(
            "parent_user_id, student_user_id, author_role, kind, body, read_at, settled_at, created_at"
          )
          .eq("tutor_user_id", tutorUserId)
          .in("student_user_id", some)
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, to),
      { strict: true }
    ),
  ]);
  const said = new Map<string, Said[]>();
  for (const r of rows) {
    const key = `${r.parent_user_id}:${r.student_user_id}`;
    const list = said.get(key);
    if (list) list.push(r);
    else said.set(key, [r]);
  }
  const firsts = new Map<string, number>();
  for (const s of students) firsts.set(s.first, (firsts.get(s.first) ?? 0) + 1);
  const by = new Map(students.map((s) => [s.id, s]));
  return links
    .filter((l) => theirs.has(l.student_user_id))
    .map((l): TutorFamily => {
      const s = by.get(l.student_user_id)!;
      const lines = said.get(`${l.parent_user_id}:${l.student_user_id}`) ?? [];
      return {
        parentId: l.parent_user_id,
        parent: fullNameOr(pick(l.parent), "Parent"),
        studentId: s.id,
        student: (firsts.get(s.first) ?? 0) > 1 ? s.name : s.first,
        last: lines[0]?.body.slice(0, 140) ?? null,
        lastMine: lines[0]?.author_role === "tutor",
        at: lines[0]?.created_at ?? null,
        unread: lines.filter((r) => r.author_role === "parent" && !r.read_at).length,
        waitingSince: waitingSince(lines),
      };
    })
    .sort(
      (a, b) =>
        Number(b.waitingSince !== null) - Number(a.waitingSince !== null) ||
        (b.at ?? "").localeCompare(a.at ?? "") ||
        a.parent.localeCompare(b.parent) ||
        a.student.localeCompare(b.student)
    );
}

// ── Karman support (the founder) ────────────────────────────

/** A parent's message to the tutor about a payment, not dealt with yet. */
export interface SupportNote {
  id: string;
  parentUserId: string;
  studentUserId: string;
  parentName: string;
  studentName: string;
  tutor: string | null;
  body: string;
  at: string;
}

type Named = { first_name: string | null; last_name: string | null; email: string | null };
/** As the founder reads it. */
const nameOf = (u: Named | null, none: string) =>
  [u?.first_name, u?.last_name].filter(Boolean).join(" ") || u?.email || none;

type NoteRow = {
  id: string;
  parent_user_id: string;
  student_user_id: string;
  body: string;
  created_at: string;
  tutor: One<{ first_name: string | null }>;
  parent: One<Named>;
  student: One<Named>;
};

/** Every one that waits, newest first; of one family when it is named. */
export async function supportNotes(
  family?: { parentUserId: string; studentUserId: string },
  db: UntypedAdmin = untypedAdmin()
): Promise<SupportNote[]> {
  let q = db
    .from(TABLE)
    .select(
      "id, parent_user_id, student_user_id, body, created_at, tutor:users!tutor_parent_messages_tutor_user_id_fkey (first_name), parent:users!tutor_parent_messages_parent_user_id_fkey (first_name, last_name, email), student:users!tutor_parent_messages_student_user_id_fkey (first_name, last_name, email)"
    )
    .not("support_at", "is", null)
    .is("support_done_at", null);
  if (family)
    q = q.match({ parent_user_id: family.parentUserId, student_user_id: family.studentUserId });
  return must<NoteRow[]>(await q.order("created_at", { ascending: false }).limit(1000)).map(
    (r) => ({
      id: r.id,
      parentUserId: r.parent_user_id,
      studentUserId: r.student_user_id,
      parentName: nameOf(pick(r.parent), "A parent"),
      studentName: nameOf(pick(r.student), "A student"),
      tutor: pick(r.tutor)?.first_name ?? null,
      body: r.body,
      at: r.created_at,
    })
  );
}

/** What the founder reads with a family's waiting notes: from the few messages before the first of them to
 *  the last one, and no more of the conversation. */
export async function supportContext(parentUserId: string, studentUserId: string) {
  const notes = await supportNotes({ parentUserId, studentUserId });
  if (notes.length === 0) return null;
  const db = untypedAdmin();
  const of = { parent_user_id: parentUserId, student_user_id: studentUserId };
  const first = notes[notes.length - 1].at;
  const [before, since] = await Promise.all([
    db
      .from(TABLE)
      .select(LINE)
      .match(of)
      .lt("created_at", first)
      .order("created_at", { ascending: false })
      .limit(CONTEXT),
    db
      .from(TABLE)
      .select(LINE)
      .match(of)
      .gte("created_at", first)
      .lte("created_at", notes[0].at)
      .order("created_at", { ascending: true })
      .limit(50),
  ]);
  const about = new Set(notes.map((n) => n.id));
  return {
    tutor: notes[0].tutor,
    lines: [...must<LineRow[]>(before).reverse(), ...must<LineRow[]>(since)].map((r) => ({
      ...toLine(r),
      about: about.has(r.id),
    })),
  };
}
export type SupportContext = NonNullable<Awaited<ReturnType<typeof supportContext>>>;

/** The founder answered, or it needs no answer: the family's notes stop waiting. */
export async function supportDone(parentUserId: string, studentUserId: string): Promise<void> {
  must(
    await untypedAdmin()
      .from(TABLE)
      .update({ support_done_at: new Date().toISOString() })
      .match({ parent_user_id: parentUserId, student_user_id: studentUserId })
      .not("support_at", "is", null)
      .is("support_done_at", null)
  );
}
