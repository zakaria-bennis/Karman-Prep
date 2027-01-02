import "server-only";
// Applications to teach: the row, and the resume and video in the private bucket. The files never pass
// through our server: the browser sends each one straight to storage with a link made here, good for one
// place only. Migration: 20261224090100_tutor_applications.sql.
import { readAllCounted } from "@/lib/db/read-all";
import { exactly } from "@/lib/db/exact-email";
import { wouldWipe } from "@/lib/admin/changed";
import { untypedAdmin } from "@/lib/school/db";
import type { ApplyFile, ApplyStatus } from "./rules";

export const BUCKET = "tutor-applications";
const TABLE = "tutor_applications";

export interface Application {
  id: string;
  status: ApplyStatus;
  name: string;
  email: string;
  phone: string | null;
  occupation: string | null;
  subjects: string | null;
  sat_score: number | null;
  experience: string | null;
  video_seconds: number | null;
  note: string;
  submitted_at: string | null;
  created_at: string;
  /** An accepted applicant has opened their tutor account. */
  account_opened_at: string | null;
}
const COLUMNS =
  "id, status, name, email, phone, occupation, subjects, sat_score, experience, video_seconds, note, submitted_at, created_at, account_opened_at";

export interface Own {
  id: string;
  key: string;
}

const pathOf = (id: string, kind: ApplyFile) => `${id}/${kind}`;
const files = () => untypedAdmin().storage.from(BUCKET);
const now = () => new Date().toISOString();

type About = { name: string; email: string; phone: string | null };

/** The first step is done: the row is made, or changed when they came back to it. */
export async function saveAbout(about: About, own: Own | null): Promise<Own> {
  const db = untypedAdmin();
  if (own) {
    const { data, error } = await db
      .from(TABLE)
      .update({ ...about, updated_at: now() })
      .match({ ...own, status: "started" })
      .select("id, key")
      .maybeSingle();
    if (error) throw new Error(`apply about: ${error.message}`);
    if (data) return data as Own;
  }
  const { data, error } = await db.from(TABLE).insert(about).select("id, key").single();
  if (error) throw new Error(`apply start: ${error.message}`);
  return data as Own;
}

/** True when this is still an open application, held by the browser that began it. */
export async function isOpen(own: Own): Promise<boolean> {
  const { data, error } = await untypedAdmin()
    .from(TABLE)
    .select("id")
    .match({ ...own, status: "started" })
    .maybeSingle();
  if (error) throw new Error(`apply open: ${error.message}`);
  return Boolean(data);
}

/** Where the browser sends one file. Sending it again replaces it. */
export async function uploadLink(own: Own, kind: ApplyFile): Promise<string> {
  const { data, error } = await files().createSignedUploadUrl(pathOf(own.id, kind), {
    upsert: true,
  });
  if (error) throw new Error(`apply link: ${error.message}`);
  return data.signedUrl;
}

/** Which of the two files have arrived. */
export async function filesOf(id: string): Promise<Set<ApplyFile>> {
  const { data, error } = await files().list(id);
  if (error) throw new Error(`apply files: ${error.message}`);
  return new Set((data ?? []).map((f) => f.name as ApplyFile));
}

export interface Teaching {
  occupation: string;
  subjects: string;
  score: number | null;
  experience: string;
}

/** Sent. Null when it was already sent, or is not theirs, so nobody is told twice. */
export async function submit(
  own: Own,
  t: Teaching,
  videoSeconds: number | null
): Promise<Application | null> {
  const { data, error } = await untypedAdmin()
    .from(TABLE)
    .update({
      occupation: t.occupation,
      subjects: t.subjects,
      sat_score: t.score,
      experience: t.experience,
      video_seconds: videoSeconds,
      status: "new",
      submitted_at: now(),
      updated_at: now(),
    })
    .match({ ...own, status: "started" })
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw new Error(`apply submit: ${error.message}`);
  return data as Application | null;
}

/* ---------- the admin's side: every caller has checked the role ---------- */

/** Every application, the newest first: the page counts its tabs from this list, so it is never cut short. */
export async function listApplications(): Promise<Application[]> {
  const db = untypedAdmin();
  return readAllCounted<Application>((from, to, count) =>
    db
      .from(TABLE)
      .select(COLUMNS, count)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to)
      .returns<Application[]>()
  );
}

export async function getApplication(id: string): Promise<Application | null> {
  const { data, error } = await untypedAdmin()
    .from(TABLE)
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`application: ${error.message}`);
  return data as Application | null;
}

/** The account opened from an application: "tutor" while it is still one, "closed" once it is not. Null: none was. */
export async function openedAccount(id: string): Promise<"tutor" | "closed" | null> {
  const db = untypedAdmin();
  const { data, error } = await db
    .from(TABLE)
    .select("email, account_opened_at, account_user_id")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`application: ${error.message}`);
  if (!data?.account_opened_at) return null;
  const tutors = db.from("users").select("id").eq("role", "tutor").is("erased_at", null).limit(1);
  const still = await (data.account_user_id
    ? tutors.eq("id", data.account_user_id)
    : tutors.ilike("email", exactly(data.email)));
  if (still.error) throw new Error(`application: ${still.error.message}`);
  return still.data?.length ? "tutor" : "closed";
}

/** A link to one file, good for two hours; null when it is not there. */
export async function fileLink(id: string, kind: ApplyFile): Promise<string | null> {
  const { data } = await files().createSignedUrl(pathOf(id, kind), 2 * 3600);
  return data?.signedUrl ?? null;
}

/** Null when there is nothing to change: it is gone, or it stands there already (two presses, one email), or it is
 *  a no to someone who opened their tutor account from it. */
export async function decide(
  id: string,
  status: ApplyStatus,
  by: string
): Promise<{ name: string; email: string; at: string } | null> {
  const at = now();
  const change = untypedAdmin()
    .from(TABLE)
    .update({
      status,
      decided_by: by,
      decided_at: at,
      updated_at: at,
      ...(status === "accepted" ? { account_opened_at: null } : {}),
    })
    .eq("id", id)
    .neq("status", "started")
    .neq("status", status);
  const { data, error } = await (
    status === "declined" ? change.is("account_opened_at", null) : change
  )
    .select("name, email")
    .maybeSingle();
  if (error) throw new Error(`decide: ${error.message}`);
  const who = data as { name: string; email: string } | null;
  return who && { ...who, at };
}

/** False when the note is no longer the one he opened; nothing is written then. */
export async function saveNote(id: string, { note, was }: { note: string; was: string }) {
  const read = await untypedAdmin()
    .from(TABLE)
    .select("note, updated_at")
    .eq("id", id)
    .maybeSingle();
  if (read.error) throw new Error(`note: ${read.error.message}`);
  const row = read.data as { note: string; updated_at: string } | null;
  if (!row || wouldWipe(was, row.note, note)) return false;
  const { data, error } = await untypedAdmin()
    .from(TABLE)
    .update({ note, updated_at: now() })
    .eq("id", id)
    .eq("updated_at", row.updated_at)
    .select("id");
  if (error) throw new Error(`note: ${error.message}`);
  return !!(data as unknown[] | null)?.length;
}

/** Throws unless both are gone: storage can answer without an error and leave a file. */
async function removeFiles(id: string): Promise<void> {
  const gone = await files().remove([pathOf(id, "resume"), pathOf(id, "video")]);
  if (gone.error) throw new Error(`delete files: ${gone.error.message}`);
  if ((await filesOf(id)).size) throw new Error("delete files: one is still there");
}

/** The files of a tutor who is being deleted: of the application that opened their account, and of any sent with
 *  exactly their email. The rows go after, with the rest of theirs (erase_staff). */
export async function removeFilesOfTutor(userId: string, email: string): Promise<void> {
  const mine = () => untypedAdmin().from(TABLE).select("id");
  const found = await Promise.all([
    mine().eq("account_user_id", userId),
    mine().ilike("email", exactly(email)),
  ]);
  const ids = new Set<string>();
  for (const { data, error } of found) {
    if (error) throw new Error(`their application: ${error.message}`);
    for (const r of (data ?? []) as { id: string }[]) ids.add(r.id);
  }
  for (const id of ids) await removeFiles(id);
}

/** Gone for good: the files first, so a row never disappears and leaves its video behind. */
export async function remove(id: string): Promise<void> {
  await removeFiles(id);
  const { error } = await untypedAdmin().from(TABLE).delete().eq("id", id);
  if (error) throw new Error(`delete: ${error.message}`);
}
