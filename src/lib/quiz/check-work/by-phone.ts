import "server-only";
/*
 * A photo of paper work, taken with the student's phone while the quiz is on their computer (founder,
 * 2026-12-25). The computer shows a code to scan; the phone that opens it needs no account, since the code
 * says whose work it is and which question it is for. The code lasts a quarter of an hour and takes one
 * photo that can be read. The photo is read once and kept nowhere (work.ts); what was found waits here for
 * the computer to pick up, and the row is deleted within the day. Only a fingerprint of the code is stored.
 */
import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { aiOn } from "@/lib/ai/switches";
import { untypedAdmin } from "@/lib/school/db";
import type { Top } from "./read";
import { checkStudentWork, workInput, type WorkResult } from "./work";

const LASTS_MS = 15 * 60_000;
/** A photo as the phone makes it small (work/photo.ts); the same as workInput takes. */
export const PHOTO_BYTES = 670_000;

export const phoneInput = workInput.omit({ picture: true });
type About = z.infer<typeof phoneInput>;

/** What the computer is told while it waits. */
export type PhoneLook =
  | { state: "waiting" | "open" | "reading" | "gone" }
  | { state: "done"; result: Extract<WorkResult, { ok: true }> };
/** What the phone is told. "again": it could not be read, so take another. "turned": the phone turns the
 *  photo upright by itself and sends it once more. */
export type PhoneSaid = {
  state: "open" | "done" | "limit" | "blank" | "again" | "gone" | "turned";
  top?: Top;
  /** They may be in danger: shown in place of everything else. */
  urgent?: string;
};

type Row = {
  id: string;
  student_id: string;
  about: unknown;
  state: "waiting" | "open" | "reading" | "done";
  result: Extract<WorkResult, { ok: true }> | null;
};
const COLUMNS = "id, student_id, about, state, result";
const table = (db: SupabaseClient) => db.from("work_photo_codes");
const hashOf = (code: string) => createHash("sha256").update(code).digest("hex");

export async function openCode(
  studentId: string,
  about: About,
  db: SupabaseClient = untypedAdmin(),
  now = Date.now()
): Promise<{ id: string; code: string } | null> {
  if (!(await aiOn("work", studentId))) return null;
  // one at a time: a new code ends the one before it
  const old = await table(db).delete().eq("student_id", studentId);
  if (old.error) throw new Error(old.error.message);
  const code = randomBytes(16).toString("base64url");
  const { data, error } = await table(db)
    .insert({
      student_id: studentId,
      code_hash: hashOf(code),
      about,
      expires_at: new Date(now + LASTS_MS).toISOString(),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return { id: (data as { id: string }).id, code };
}

export async function lookAt(
  studentId: string,
  id: string,
  db: SupabaseClient = untypedAdmin(),
  now = Date.now()
): Promise<PhoneLook> {
  const { data, error } = await table(db)
    .select(COLUMNS)
    .eq("id", id)
    .eq("student_id", studentId)
    .gt("expires_at", new Date(now).toISOString())
    .maybeSingle();
  if (error) throw new Error(error.message);
  const row = data as Row | null;
  if (!row) return { state: "gone" };
  if (row.state !== "done") return { state: row.state };
  return row.result ? { state: "done", result: row.result } : { state: "gone" };
}

/** The row a phone's code opens; null once it is used, too old or replaced. */
async function rowOf(code: string, db: SupabaseClient, now: number): Promise<Row | null> {
  if (!/^[\w-]{22}$/.test(code)) return null;
  const { data, error } = await table(db)
    .select(COLUMNS)
    .eq("code_hash", hashOf(code))
    .neq("state", "done")
    .gt("expires_at", new Date(now).toISOString())
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as Row | null;
}

async function put(db: SupabaseClient, id: string, to: Partial<Row>) {
  const { error } = await table(db).update(to).eq("id", id);
  if (error) throw new Error(error.message);
}

/** The phone has opened the code: the computer says to take the photo there. */
export async function phoneOpened(
  code: string,
  db: SupabaseClient = untypedAdmin(),
  now = Date.now()
): Promise<PhoneSaid> {
  const row = await rowOf(code, db, now);
  if (!row) return { state: "gone" };
  if (row.state === "waiting") await put(db, row.id, { state: "open" });
  return { state: "open" };
}

export async function photoFrom(
  code: string,
  jpeg: Uint8Array,
  db: SupabaseClient = untypedAdmin(),
  check: typeof checkStudentWork = checkStudentWork,
  now = Date.now()
): Promise<PhoneSaid> {
  const row = await rowOf(code, db, now);
  const about = row && phoneInput.safeParse(row.about);
  if (!row || !about?.success) return { state: "gone" };
  await put(db, row.id, { state: "reading" });
  const picture = `data:image/jpeg;base64,${Buffer.from(jpeg).toString("base64")}`;
  const result = await check(row.student_id, { ...about.data, picture }).catch(() => null);
  // the computer goes on saying that it is being read
  if (result && !result.ok && result.why === "turned") return { state: "turned", top: result.top };
  // not read: the code stays good for another try
  const again = !result || (result.ok ? result.unread === "error" : result.why === "error");
  if (again || (result.ok && result.unread === "blank")) {
    await put(db, row.id, { state: "open" });
    return { state: again ? "again" : "blank" };
  }
  if (!result.ok) return { state: "gone" };
  await put(db, row.id, { state: "done", result });
  return {
    state: result.unread === "limit" ? "limit" : "done",
    ...(result.urgent ? { urgent: result.urgent } : {}),
  };
}

/** The daily job, /api/cron/sync-sat-dates. */
export async function dropOldCodes(db: SupabaseClient, now = Date.now()): Promise<void> {
  const { error } = await table(db).delete().lt("expires_at", new Date(now).toISOString());
  if (error) throw new Error(error.message);
}
