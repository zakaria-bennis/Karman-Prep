import "server-only";
// The files of an application: each is asked for, sent in parts to private storage, and looked at once it is whole.
// A lesson's file is asked for when its recording begins, and the question is given in the same breath.
import { untypedAdmin } from "@/lib/school/db";
import { bucket, keyOf } from "./bucket";
import { secondsOf, typeOf } from "./look";
import { QUESTIONS, type Shown } from "./questions";
import {
  LESSON,
  LESSON_SLACK,
  MIME,
  MOST_BYTES,
  PART,
  TYPES,
  triesOf,
  type Arrived,
  type Files,
  type FileType,
  type Kind,
  type Subject,
} from "./rules";

const TABLE = "tutor_application_files";
const now = () => new Date().toISOString();

export interface FileRow {
  id: string;
  application_id: string;
  kind: Kind;
  way: "recorded" | "chosen";
  try: number;
  question_id: string | null;
  name: string | null;
  type: FileType | null;
  upload_id: string | null;
  parts: Record<string, { etag: string; size: number }>;
  bytes: number | null;
  seconds: number | null;
  created_at: string;
  stopped_at: string | null;
  arrived_at: string | null;
}
const COLUMNS =
  "id, application_id, kind, way, try, question_id, name, type, upload_id, parts, bytes, seconds, created_at, stopped_at, arrived_at";

const isVideo = (kind: Kind): kind is Subject => kind === "reading" || kind === "math";

export async function rowsOf(application: string): Promise<FileRow[]> {
  const { data, error } = await untypedAdmin()
    .from(TABLE)
    .select(COLUMNS)
    .eq("application_id", application)
    .order("created_at");
  if (error) throw new Error(`apply files: ${error.message}`);
  return (data ?? []) as FileRow[];
}

/** The newest whole file of each kind: what is read, and what the applicant is shown. */
export function newest(rows: readonly FileRow[]): Files {
  const out: Files = {};
  for (const r of rows)
    if (r.arrived_at) out[r.kind] = { name: r.name ?? "", seconds: r.seconds } satisfies Arrived;
  return out;
}

/** A place for one file, or null when there have been too many. Of two presses at once, one is refused by the row's own
 *  rule and looks again. */
async function place(
  application: string,
  kind: Kind,
  way: FileRow["way"],
  more: { name?: string; question_id?: string }
): Promise<FileRow | null> {
  for (let round = 0; round < 4; round++) {
    const before = (await rowsOf(application)).filter((r) => r.kind === kind && r.way === way);
    if (before.length >= triesOf(kind, way)) return null;
    const { data, error } = await untypedAdmin()
      .from(TABLE)
      .insert({
        application_id: application,
        kind,
        way,
        try: Math.max(0, ...before.map((r) => r.try)) + 1,
        ...more,
      })
      .select(COLUMNS)
      .single();
    if (!error) return data as FileRow;
    if (error.code !== "23505") throw new Error(`apply file: ${error.message}`);
  }
  throw new Error("apply file: too many at once");
}

/** A score report, a resume, or a lesson from the device where its camera does not work. */
export const beginFile = (application: string, kind: Kind, name: string) =>
  place(application, kind, "chosen", { name: name.slice(0, 160) });

/** Record was pressed. The question is one this applicant has not seen, and the answer stays here. */
export async function beginLesson(
  application: string,
  of: Subject
): Promise<{ id: string; question: Shown } | null> {
  const seen = (await rowsOf(application)).map((r) => r.question_id);
  const fresh = QUESTIONS.filter((q) => q.subject === of && !seen.includes(q.id));
  const question = fresh[Math.floor(Math.random() * fresh.length)];
  if (!question) return null;
  const row = await place(application, of, "recorded", { question_id: question.id });
  return row && { id: row.id, question };
}

/** One of this application's files; null when it is not. */
async function mine(application: string, id: string): Promise<FileRow | null> {
  const { data, error } = await untypedAdmin()
    .from(TABLE)
    .select(COLUMNS)
    .match({ id, application_id: application })
    .maybeSingle();
  if (error) throw new Error(`apply file: ${error.message}`);
  return data as FileRow | null;
}

/** Finish was pressed: the server's own clock of it. */
export async function stopped(application: string, id: string): Promise<void> {
  const { error } = await untypedAdmin()
    .from(TABLE)
    .update({ stopped_at: now() })
    .match({ id, application_id: application, way: "recorded" })
    .is("stopped_at", null);
  if (error) throw new Error(`apply stop: ${error.message}`);
}

export type Refused = "gone" | "type" | "size" | "long" | "short";

/** One part has come. Every part but the last is exactly PART long; `n` counts from 1. */
export async function putPart(
  application: string,
  id: string,
  n: number,
  bytes: Uint8Array
): Promise<"ok" | Refused> {
  const row = await mine(application, id);
  if (!row || row.arrived_at) return "gone";
  if (!bytes.length || bytes.length > PART || (n - 1) * PART + bytes.length > MOST_BYTES[row.kind])
    return "size";
  const to = await bucket();
  let upload = row.upload_id;
  if (!upload) {
    // what it is, is in its first bytes, so the first part opens the file
    const type = n === 1 ? typeOf(bytes) : null;
    if (!type || !TYPES[row.kind].includes(type)) return "type";
    const made = await to.createMultipartUpload(keyOf(application, id), {
      httpMetadata: { contentType: MIME[type] },
    });
    const { data, error } = await untypedAdmin()
      .from(TABLE)
      .update({ upload_id: made.uploadId, type })
      .eq("id", id)
      .is("upload_id", null)
      .select("upload_id")
      .maybeSingle();
    if (error) throw new Error(`apply part: ${error.message}`);
    if (!data) {
      // the same first part came twice at once: the other one opened it
      await made.abort();
      upload = (await mine(application, id))?.upload_id ?? null;
      if (!upload) return "gone";
    } else upload = made.uploadId;
  } else if (n === 1 && typeOf(bytes) !== row.type) return "type";
  const part = await to.resumeMultipartUpload(keyOf(application, id), upload).uploadPart(n, bytes);
  const { data, error } = await untypedAdmin().rpc("tutor_application_part", {
    p_file: id,
    p_n: n,
    p_etag: part.etag,
    p_size: bytes.length,
  });
  if (error) throw new Error(`apply part: ${error.message}`);
  return data ? "ok" : "gone";
}

/** Every part is in: the file is put together and looked at. Asked again, it says the same again. Nothing that is
 *  refused stays in storage. */
export async function finish(
  application: string,
  id: string,
  count: number
): Promise<Arrived | Refused | "parts"> {
  const row = await mine(application, id);
  if (!row) return "gone";
  const done = (r: Pick<FileRow, "name" | "seconds">): Arrived => ({
    name: r.name ?? "",
    seconds: r.seconds,
  });
  if (row.arrived_at) return done(row);
  const parts = Array.from({ length: count }, (_, i) => row.parts[i + 1]);
  if (!row.upload_id || !row.type || parts.some((p) => !p)) return "parts";
  if (parts.slice(0, -1).some((p) => p.size !== PART)) return "size";
  const key = keyOf(application, id);
  const from = await bucket();
  await from
    .resumeMultipartUpload(key, row.upload_id)
    .complete(parts.map((p, i) => ({ partNumber: i + 1, etag: p.etag })))
    .catch(async (e) => {
      // put together before, by a press whose answer was lost
      if (!(await from.head(key))) throw e;
    });
  const bytes = parts.reduce((sum, p) => sum + p.size, 0);
  let seconds: number | null = null;
  if (isVideo(row.kind)) {
    const read = async (offset: number, length: number) => {
      const got = await from.get(key, { range: { offset, length } });
      return new Uint8Array(await new Response(got!.body).arrayBuffer());
    };
    const long = await secondsOf(row.type, read, bytes);
    // a file from the device must say how long it is; for one made here, our own clock knows as well
    const clock = row.stopped_at
      ? (Date.parse(row.stopped_at) - Date.parse(row.created_at)) / 1000
      : null;
    const n = long ?? (row.way === "recorded" ? clock : null);
    const problem: Refused | null =
      n === null
        ? "type"
        : n > LESSON.most + LESSON_SLACK
          ? "long"
          : n < LESSON.least - 1
            ? "short"
            : null;
    if (problem) {
      await from.delete([key]);
      await forget(id);
      return problem;
    }
    seconds = Math.min(LESSON.most, Math.round(n!));
  }
  const { data, error } = await untypedAdmin()
    .from(TABLE)
    .update({ bytes, seconds, arrived_at: now() })
    .eq("id", id)
    .select("name, seconds")
    .maybeSingle();
  if (error) throw new Error(`apply finish: ${error.message}`);
  // deleted while it was being put together: the file goes too
  if (!data) await from.delete([key]);
  return data ? done(data) : "gone";
}

/** The try stays written down; the file it had is no more. */
async function forget(id: string): Promise<void> {
  const { error } = await untypedAdmin()
    .from(TABLE)
    .update({ upload_id: null, parts: {} })
    .eq("id", id);
  if (error) throw new Error(`apply forget: ${error.message}`);
}

/** For an admin with a pass: where the file stands and what it is. */
export async function wholeFile(
  id: string
): Promise<{ key: string; type: FileType; name: string } | null> {
  const { data, error } = await untypedAdmin()
    .from(TABLE)
    .select("application_id, type, kind, arrived_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`apply file: ${error.message}`);
  if (!data?.arrived_at || !data.type) return null;
  return {
    key: keyOf(data.application_id, id),
    type: data.type as FileType,
    name: `${data.kind}.${data.type}`,
  };
}
