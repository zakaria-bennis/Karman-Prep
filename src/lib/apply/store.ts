import "server-only";
// Applications to teach: the row. Its files are in files.ts, the three rounds in rounds.ts.
// Migrations: 20261224090100, 20261231210000, 20270101050000.
import { exactly } from "@/lib/db/exact-email";
import { okEmail } from "@/lib/marketing/lead-rules";
import { untypedAdmin } from "@/lib/school/db";
import { emptyFolder } from "./bucket";
import { oldFiles, removeOldFiles } from "./old-files";
import { stageOf, type ApplyStatus, type Stage, type Typed } from "./rules";

const TABLE = "tutor_applications";

export interface Application {
  id: string;
  status: ApplyStatus;
  name: string;
  email: string;
  phone: string | null;
  first_name: string | null;
  last_name: string | null;
  adult: boolean;
  country: string | null;
  state: string | null;
  zone: string | null;
  allowed: string | null;
  visa: string | null;
  hours: string | null;
  times: string[];
  starts: string | null;
  setup: Record<string, string>;
  heard: string | null;
  step: string;
  rev: number;
  note: string;
  submitted_at: string | null;
  created_at: string;
  decided_at: string | null;
  /** An accepted applicant has opened their tutor account. */
  account_opened_at: string | null;
  call_times: string[] | null;
  call_join: string | null;
  call_at: string | null;
  call_held_at: string | null;
  call_card_at: string | null;
  interview_why: string;
  interview_student: string;
  through_at: string | null;
  exam_times: string[] | null;
  exam_join: string | null;
  exam_at: string | null;
  exam_held_at: string | null;
  exam_card_at: string | null;
  exam_score: number | null;
  decide_by: string | null;
  files_gone_at: string | null;
}
export const COLUMNS =
  "id, status, name, email, phone, first_name, last_name, adult, country, state, zone, allowed, visa, hours, times, starts, setup, heard, step, rev, note, submitted_at, created_at, decided_at, account_opened_at, call_times, call_join, call_at, call_held_at, call_card_at, interview_why, interview_student, through_at, exam_times, exam_join, exam_at, exam_held_at, exam_card_at, exam_score, decide_by, files_gone_at";

export const table = () => untypedAdmin().from(TABLE);
const now = () => new Date().toISOString();

export const firstNameOf = (a: Pick<Application, "first_name" | "name">) =>
  a.first_name || a.name.trim().split(/\s+/)[0] || "";

/* ---------- what is filled in ---------- */

const SETUP = ["computer", "camera", "microphone", "internet", "tablet"] as const;
const PLAIN = [
  "email",
  "phone",
  "country",
  "state",
  "zone",
  "allowed",
  "visa",
  "hours",
  "starts",
  "heard",
] as const;

/** The row as the page holds it. */
export function typedOf(a: Application): Typed {
  const said: Record<string, unknown> = {
    first: a.first_name,
    last: a.last_name,
    ...Object.fromEntries(PLAIN.map((k) => [k, a[k]])),
    ...Object.fromEntries(SETUP.map((k) => [k, a.setup[k]])),
    times: a.times.length ? a.times : null,
    adult: a.adult || null,
  };
  return Object.fromEntries(Object.entries(said).filter(([, v]) => v != null && v !== "")) as Typed;
}

/** What the page sent, as the row keeps it: only what was sent is changed. */
function rowOf(t: Typed, was: Application | null): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const k of PLAIN) if (t[k] !== undefined) row[k] = t[k] || null;
  // a name and an email are never taken away again, and one that is half typed waits until it is whole
  if (row.email !== undefined) {
    if (okEmail(String(row.email ?? ""))) row.email = String(row.email).toLowerCase();
    else delete row.email;
  }
  if (t.first) row.first_name = t.first;
  if (t.last) row.last_name = t.last;
  if (row.first_name || row.last_name)
    row.name = `${row.first_name ?? was?.first_name ?? ""} ${row.last_name ?? was?.last_name ?? ""}`
      .trim()
      .slice(0, 80);
  if (t.adult !== undefined) row.adult = t.adult;
  if (t.times !== undefined) row.times = t.times;
  const setup = SETUP.filter((k) => t[k] !== undefined).map((k) => [k, t[k]]);
  if (setup.length) row.setup = { ...was?.setup, ...Object.fromEntries(setup) };
  return row;
}

/** The first screen is done: the application is made, and this browser holds its key. */
export async function begin(t: Typed, ownerHash: string): Promise<Application> {
  const { data, error } = await table()
    .insert({ ...rowOf(t, null), owner_hash: ownerHash, step: "reach" })
    .select(COLUMNS)
    .single();
  if (error) throw new Error(`apply begin: ${error.message}`);
  return data as Application;
}

/** The application this key opens: as the browser that began it, or as the laptop its link was opened on (`guest`). */
export async function heldBy(hash: string): Promise<(Application & { guest: boolean }) | null> {
  const { data, error } = await table()
    .select(`${COLUMNS}, guest_hash`)
    .or(`owner_hash.eq.${hash},guest_hash.eq.${hash}`)
    .maybeSingle();
  if (error) throw new Error(`apply held: ${error.message}`);
  if (!data) return null;
  const { guest_hash, ...app } = data as unknown as Application & { guest_hash: string | null };
  return { ...app, guest: guest_hash === hash };
}

/** Saves what was sent over what is there, field by field, so the last change to each wins. Null once it is sent, or
 *  gone. `behind`: somebody changed it in another window since `rev`. */
export async function save(
  id: string,
  change: { rev: number; step: string; answers: Typed }
): Promise<{ now: Application; behind: boolean } | null> {
  for (let round = 0; round < 5; round++) {
    const was = await getApplication(id);
    if (!was || was.status !== "started") return null;
    const { data, error } = await table()
      .update({
        ...rowOf(change.answers, was),
        step: change.step,
        rev: was.rev + 1,
        updated_at: now(),
      })
      .match({ id, status: "started", rev: was.rev })
      .select(COLUMNS)
      .maybeSingle();
    if (error) throw new Error(`apply save: ${error.message}`);
    if (data) return { now: data as Application, behind: was.rev !== change.rev };
  }
  throw new Error("apply save: it kept changing");
}

/** Sent. Null when it was already sent, so nobody is told twice. The link to a laptop ends here. */
export async function submit(id: string): Promise<Application | null> {
  const { data, error } = await table()
    .update({
      status: "new",
      step: "sent",
      submitted_at: now(),
      updated_at: now(),
      link_hash: null,
      link_until: null,
    })
    .match({ id, status: "started" })
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw new Error(`apply submit: ${error.message}`);
  return data as Application | null;
}

/* ---------- the private link to a laptop ---------- */

/** A new link ends the one before it, and the laptop that one was opened on. Only the browser that began the application
 *  makes one or ends one: whoever a link reached cannot take it over. False for anybody else. */
export async function makeLink(id: string, held: string, link: string, until: string) {
  const { data, error } = await table()
    .update({ guest_hash: null, link_hash: link, link_until: until })
    .match({ id, owner_hash: held, status: "started" })
    .select("id");
  if (error) throw new Error(`apply link: ${error.message}`);
  return !!data?.length;
}
export async function endLink(id: string, held: string) {
  const { error } = await table()
    .update({ guest_hash: null, link_hash: null, link_until: null })
    .match({ id, owner_hash: held, status: "started" });
  if (error) throw new Error(`apply end link: ${error.message}`);
}
/** Whether this is the application's link right now. */
export async function isLink(id: string, link: string): Promise<boolean> {
  const { count, error } = await table()
    .select("id", { count: "exact", head: true })
    .match({ id, link_hash: link, status: "started" })
    .gt("link_until", now());
  if (error) throw new Error(`apply link: ${error.message}`);
  return !!count;
}

export type Opened = { app: Application } | "used" | "over";
/** One browser opens it, once: that browser then holds a key of its own, and the link opens nothing for anybody else.
 *  `held` is the key this browser has already, if any. */
export async function openLink(link: string, held: string | null, key: string): Promise<Opened> {
  const { data, error } = await table()
    .select("id, owner_hash, guest_hash")
    .match({ link_hash: link, status: "started" })
    .gt("link_until", now())
    .maybeSingle();
  if (error) throw new Error(`apply open link: ${error.message}`);
  if (!data) return "over";
  if (held && (held === data.owner_hash || held === data.guest_hash))
    return { app: (await getApplication(data.id))! };
  if (data.guest_hash) return "used";
  const taken = await table()
    .update({ guest_hash: key })
    .match({ id: data.id, link_hash: link, status: "started" })
    .is("guest_hash", null)
    .select(COLUMNS)
    .maybeSingle();
  if (taken.error) throw new Error(`apply open link: ${taken.error.message}`);
  return taken.data ? { app: taken.data as Application } : "used";
}

/* ---------- the applicant's page after sending ---------- */

/** All the page behind the emails says. Nothing of the exam's score, and nothing of his notes. */
export interface Ahead {
  stage: Stage;
  first: string;
  zone: string | null;
  sent: string;
  times: string[];
  at: string | null;
  /** They gave a teaching call. */
  met: boolean;
  /** The gift card of the round that is over has been sent. */
  card: boolean;
  decideBy: string | null;
}
export function aheadOf(a: Application, at = Date.now()): Ahead | null {
  if (!a.submitted_at) return null;
  const stage = stageOf(a);
  const exam = a.status === "exam";
  return {
    stage,
    first: firstNameOf(a),
    zone: a.zone,
    sent: a.submitted_at,
    times:
      stage === "call" || stage === "exam"
        ? ((exam ? a.exam_times : a.call_times) ?? []).filter((t) => Date.parse(t) > at)
        : [],
    at: stage === "sat" ? a.exam_at : stage === "booked" ? a.call_at : null,
    met: !!a.call_held_at,
    card: !!(exam ? a.exam_card_at : a.call_card_at),
    decideBy: stage === "done" ? a.decide_by : null,
  };
}

/* ---------- the admin's side: every caller has checked the role ---------- */

export async function listApplications(): Promise<Application[]> {
  const { data, error } = await table()
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(`applications: ${error.message}`);
  return (data ?? []) as Application[];
}

export async function getApplication(id: string): Promise<Application | null> {
  const { data, error } = await table().select(COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(`application: ${error.message}`);
  return data as Application | null;
}

/** The account opened from an application: "tutor" while it is still one, "closed" once it is not. Null: none was. */
export async function openedAccount(id: string): Promise<"tutor" | "closed" | null> {
  const { data, error } = await table()
    .select("email, account_opened_at, account_user_id")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`application: ${error.message}`);
  if (!data?.account_opened_at) return null;
  const tutors = untypedAdmin()
    .from("users")
    .select("id")
    .eq("role", "tutor")
    .is("erased_at", null)
    .limit(1);
  const still = await (data.account_user_id
    ? tutors.eq("id", data.account_user_id)
    : tutors.ilike("email", exactly(data.email)));
  if (still.error) throw new Error(`application: ${still.error.message}`);
  return still.data?.length ? "tutor" : "closed";
}

export async function saveNote(id: string, note: string): Promise<void> {
  const { error } = await table().update({ note, updated_at: now() }).eq("id", id);
  if (error) throw new Error(`note: ${error.message}`);
}

/** The two thank-yous already sent to this person, on this application or on another one with the same email. */
export async function cardsOf(
  email: string
): Promise<{ call: string | null; exam: string | null }> {
  const { data, error } = await table()
    .select("call_card_at, exam_card_at")
    .ilike("email", exactly(email));
  if (error) throw new Error(`gift cards: ${error.message}`);
  const first = (k: "call_card_at" | "exam_card_at") =>
    ((data ?? []) as Record<typeof k, string | null>[]).map((r) => r[k]).find(Boolean) ?? null;
  return { call: first("call_card_at"), exam: first("exam_card_at") };
}

/* ---------- deleting ---------- */

/** Every file of an application. Throws unless they are gone: storage can answer without an error and leave one. */
export async function removeFiles(id: string): Promise<void> {
  await emptyFolder(id);
  await removeOldFiles(id);
}
export { oldFiles };

/** Those of somebody whose account is being deleted: the application that opened it, and any sent with exactly their
 *  email. */
export async function applicationsOf(userId: string, email: string): Promise<string[]> {
  const found = await Promise.all([
    table().select("id").eq("account_user_id", userId),
    table().select("id").ilike("email", exactly(email)),
  ]);
  const ids = new Set<string>();
  for (const { data, error } of found) {
    if (error) throw new Error(`their application: ${error.message}`);
    for (const r of (data ?? []) as { id: string }[]) ids.add(r.id);
  }
  return [...ids];
}

/** Gone for good: the files first, so a row never disappears and leaves its video behind; then the row, and the name in
 *  the founder's log about it. */
export async function remove(id: string): Promise<void> {
  await removeFiles(id);
  const { error } = await table().delete().eq("id", id);
  if (error) throw new Error(`delete: ${error.message}`);
  // a part that was on its way while the row was going
  await emptyFolder(id);
  const log = await untypedAdmin()
    .from("admin_activity")
    .update({ words: "Deleted" })
    .eq("subject", `apply:${id}`);
  if (log.error) throw new Error(`delete log: ${log.error.message}`);
}
