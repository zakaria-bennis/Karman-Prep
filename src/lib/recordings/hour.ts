import "server-only";
/*
 * The hourly work on session recordings. Our own copies are deleted when their 3 months are over, whether the
 * switch is on or off. With it on, for each session that ended:
 *   a private one   its video is copied from Karman's Zoom to our private storage, and deleted from Zoom only once
 *                   our copy is whole and its transcript has been fetched.
 *   a class         its video is never copied; it is deleted from Zoom once its transcript has been fetched.
 * Anything that fails is written on the row, for the founder's Today, and tried again the next hour. Never throws.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { outcomesOf } from "@/lib/attendance/read";
import { shownStatus } from "@/lib/attendance/rules";
import { readAll, readByIds } from "@/lib/db/read-all";
import {
  deleteZoomRecording,
  listUserRecordings,
  openZoomFile,
  zoomKeysSet,
} from "@/lib/integrations/zoom/adapter";
import { untypedAdmin } from "@/lib/school/db";
import { besideSession, recordingsFor, type Meeting } from "@/lib/tutor-portal/zoom-parts";
import { copiesOf, dropFiles, removeCopy } from "./erase";
import { missingTable } from "./read";
import { filesOf, monthsAfter, recordingsOn, type RecordingState } from "./rules";
import { fileOf, recordingStore, type RecordingStore } from "./store";

const HOUR = 3_600_000;
/** Sessions looked at for the first time: those that ended within this. */
const BACK_MS = 36 * HOUR;
/** With nothing in Zoom this long after its session, there is no recording. */
const NONE_MS = 36 * HOUR;
/** A transcript is not waited for longer: the hourly look for one stops at a day and a half. */
const UNREAD_MS = 48 * HOUR;
const MIN = 60_000;

type Row = {
  id: string;
  booking_id: string | null;
  session_id: string | null;
  state: RecordingState;
  parts: { seconds: number; bytes: number }[];
  zoom_uuids: string[];
  zoom_left: boolean;
  tries: number;
  problem: string | null;
  problem_at: string | null;
};
const COLUMNS =
  "id, booking_id, session_id, state, parts, zoom_uuids, zoom_left, tries, problem, problem_at";
type Booking = {
  id: string;
  student_id: string;
  tutor_id: string;
  status: string;
  scheduled_start: string;
  scheduled_end: string;
  zoom_meeting_id: string | null;
};

type Got = { data: unknown; error: { message: string; code?: string } | null };
async function read<T>(q: PromiseLike<Got>): Promise<T[]> {
  const { data, error } = await q;
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return (data ?? []) as T[];
}
const iso = (ms: number) => new Date(ms).toISOString();

/** `until`: nothing new is begun after it, and a copy still going then is stopped. */
export async function recordingsHour(until: number, now = Date.now()): Promise<void> {
  try {
    const d = untypedAdmin();
    const store = await recordingStore();
    await clearOld(d, store, now);
    if (!recordingsOn()) return;
    if (!store || !zoomKeysSet()) {
      console.error("[recordings] on, but the storage or Zoom's keys are missing");
      return;
    }
    await clearTranscripts(d, now);
    await noteNew(d, now);
    const open = await read<Row>(
      d
        .from("session_recordings")
        .select(COLUMNS)
        .or("state.eq.making,zoom_left.eq.true")
        // one that keeps failing does not hold up the others
        .order("tries")
        .order("created_at")
        .limit(200)
    );
    const lists = new Map<string, Promise<Meeting[] | null>>();
    for (const row of open) {
      if (Date.now() >= until) break;
      try {
        await work(d, store, row, lists, until, now);
      } catch (e) {
        await failed(d, row, e);
      }
    }
  } catch (e) {
    if (missingTable(e as { code?: string }) && !recordingsOn()) return;
    console.error("[recordings] the hourly look failed:", (e as Error).message);
  }
}

const change = async (d: SupabaseClient, id: string, to: Partial<Row>) => {
  const { error } = await d.from("session_recordings").update(to).eq("id", id);
  if (error) throw new Error(error.message);
};
const WELL = { tries: 0, problem: null, problem_at: null };

/** Written once for each thing that goes wrong, so one he has marked done does not come back every hour. */
async function failed(d: SupabaseClient, row: Row, e: unknown) {
  const why = e instanceof Trouble ? e.message : "Zoom or the storage did not answer.";
  console.error("[recordings] a recording failed:", (e as Error).message);
  await change(d, row.id, {
    tries: row.tries + 1,
    problem: why,
    problem_at: (row.problem === why && row.problem_at) || iso(Date.now()),
  }).catch((x: Error) => console.error("[recordings] and was not written down:", x.message));
}
/** Its words are read by the founder. */
class Trouble extends Error {}

/** Our copies whose time is over, whose session is gone, or whose student's account was deleted. */
async function clearOld(d: SupabaseClient, store: RecordingStore | null, now: number) {
  const ours = () => d.from("session_recordings").select(COLUMNS).neq("parts", "[]");
  const over = await read<Row>(ours().lte("delete_after", iso(now)).limit(200));
  const alone = await read<Row>(ours().is("booking_id", null).limit(200));
  // a copy that was finishing just as the account was deleted
  const gone = await read<{ id: string }>(
    d
      .from("users")
      .select("id")
      .gte("erased_at", iso(now - 48 * HOUR))
  );
  const late = gone.length
    ? await copiesOf(
        d,
        gone.map((u) => u.id)
      )
    : [];
  const all = new Map([...over, ...alone].map((r) => [r.id, r]));
  for (const { id } of late)
    if (!all.has(id)) for (const r of await read<Row>(ours().eq("id", id))) all.set(id, r);
  for (const row of all.values())
    try {
      if (!store) throw new Trouble("Our copy could not be deleted: its storage was not found.");
      await removeCopy(d, store, row);
    } catch (e) {
      await failed(
        d,
        row,
        e instanceof Trouble ? e : new Trouble("Our copy could not be deleted yet.")
      );
    }
}

/** Transcripts are kept as long as the videos. */
async function clearTranscripts(d: SupabaseClient, now: number) {
  const { error } = await d
    .from("session_transcripts")
    .delete()
    .lt("created_at", iso(monthsAfter(now, -3)));
  if (error) console.error("[recordings] old transcripts were not deleted:", error.message);
}

const NEW = { state: "making", parts: [], zoom_uuids: [], zoom_left: false, tries: 0 };
/** A row for each private session that just ended, and for each class whose transcript just came. */
async function noteNew(d: SupabaseClient, now: number) {
  const [bookings, classes] = await Promise.all([
    readAll<{ id: string; scheduled_end: string }>((a, b) =>
      d
        .from("bookings")
        .select("id, scheduled_end")
        .is("cohort_id", null)
        .neq("status", "cancelled")
        .gte("scheduled_end", iso(now - BACK_MS))
        .lte("scheduled_end", iso(now))
        .order("id")
        .range(a, b)
    ),
    readAll<{ id: string; session_id: string }>((a, b) =>
      d
        .from("session_transcripts")
        .select("id, session_id")
        .eq("source", "zoom")
        .not("session_id", "is", null)
        .not("cohort_id", "is", null)
        .gte("created_at", iso(now - BACK_MS))
        .order("id")
        .range(a, b)
    ),
  ]);
  const from = await readByIds(
    classes.map((c) => c.id),
    (some) =>
      read<{ recording_uuid: string; transcript_id: string }>(
        d
          .from("zoom_recordings_kept")
          .select("recording_uuid, transcript_id")
          .in("transcript_id", some)
      )
  );
  const keep = async (rows: object[], onConflict: string) => {
    if (!rows.length) return;
    const { error } = await d
      .from("session_recordings")
      .upsert(rows, { onConflict, ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  };
  await keep(
    bookings.map((b) => ({
      ...NEW,
      booking_id: b.id,
      delete_after: iso(monthsAfter(Date.parse(b.scheduled_end))),
    })),
    "booking_id"
  );
  await keep(
    classes.map((c) => ({
      ...NEW,
      session_id: c.session_id,
      state: "gone",
      zoom_left: true,
      zoom_uuids: from.filter((f) => f.transcript_id === c.id).map((f) => f.recording_uuid),
      delete_after: iso(monthsAfter(now)),
    })),
    "session_id"
  );
}

async function work(
  d: SupabaseClient,
  store: RecordingStore,
  row: Row,
  lists: Map<string, Promise<Meeting[] | null>>,
  until: number,
  now: number
) {
  // a class, or a session deleted since: only Zoom's own is left
  if (!row.booking_id) {
    if (row.state === "making") await change(d, row.id, { ...WELL, state: "gone" });
    return row.zoom_left ? clearZoom(d, row) : undefined;
  }
  const [b] = await read<Booking>(
    d
      .from("bookings")
      .select("id, student_id, tutor_id, status, scheduled_start, scheduled_end, zoom_meeting_id")
      .eq("id", row.booking_id)
  );
  if (!b) return;
  const over = now - Date.parse(b.scheduled_end);
  const [student] = await read<{ erased_at: string | null }>(
    d.from("users").select("erased_at").eq("id", b.student_id)
  );
  const erased = !student || !!student.erased_at;
  let at = row;
  if (row.state === "making") {
    const outcome = (await outcomesOf(d, [b.id], true)).get(b.id);
    const status = shownStatus(b.status, outcome);
    // canceled since; or nobody has decided yet what became of it
    const none = async (problem: string | null = null) => {
      await dropFiles(store, row);
      await change(d, row.id, {
        ...WELL,
        state: "none",
        parts: [],
        problem,
        problem_at: problem && iso(Date.now()),
      });
    };
    if (status === "cancelled") return none();
    if (!erased && (status === "scheduled" || status === "unclear")) return;
    const found = await inZoom(d, b, lists);
    if (found === "elsewhere") return change(d, row.id, { ...WELL, state: "elsewhere" });
    // a room others use too could hold another student: that is never shown to a family, and never deleted
    if (found === "shared")
      return none("It was held in a room used for other sessions, so it was not copied.");
    const files = found && filesOf(found.meetings, over >= NONE_MS);
    if (!files) {
      if (over < NONE_MS) return;
      return none(!erased && status === "completed" ? "Zoom has no recording of it." : null);
    }
    const zoom_uuids = found.meetings.flatMap((m) => m.uuid ?? []);
    const keep = !erased && status === "completed";
    if (!keep) await dropFiles(store, row);
    const parts = keep ? await copy(d, store, { ...row, zoom_uuids }, files, until) : [];
    const next = {
      state: parts.length ? ("ready" as const) : ("gone" as const),
      parts,
      zoom_uuids,
      zoom_left: true,
    };
    await change(d, row.id, { ...WELL, ...next });
    at = { ...row, ...WELL, ...next };
  }
  if (!at.zoom_left) return;
  if (!erased && over < UNREAD_MS) {
    const read_ = await read(
      d
        .from("session_transcripts")
        .select("id")
        .eq("booking_id", b.id)
        .eq("source", "zoom")
        .limit(1)
    );
    if (!read_.length) return;
  }
  await clearZoom(d, at);
}

async function clearZoom(d: SupabaseClient, row: Row) {
  try {
    for (const uuid of row.zoom_uuids) await deleteZoomRecording(uuid);
  } catch (e) {
    console.error("[recordings] Zoom:", (e as Error).message);
    throw new Trouble("Zoom has not deleted its own copy yet.");
  }
  await change(d, row.id, { ...WELL, zoom_left: false });
}

/** This session's recordings in Karman's Zoom, or null when there are none yet. */
async function inZoom(
  d: SupabaseClient,
  b: Booking,
  lists: Map<string, Promise<Meeting[] | null>>
): Promise<{ meetings: Meeting[] } | "elsewhere" | "shared" | null> {
  const [zoom] = await read<{ zoom_user_id: string | null; zoom_account_email: string | null }>(
    d
      .from("tutor_settings")
      .select("zoom_user_id, zoom_account_email")
      .eq("tutor_user_id", b.tutor_id)
  );
  const [tutor] = await read<{ email: string | null }>(
    d.from("users").select("email").eq("id", b.tutor_id)
  );
  const user = zoom?.zoom_user_id ?? zoom?.zoom_account_email ?? tutor?.email;
  if (!user) return "elsewhere";
  const start = Date.parse(b.scheduled_start);
  const day = (ms: number) => iso(ms).slice(0, 10);
  const [from, to] = [day(start - 24 * HOUR), day(start + 24 * HOUR)];
  const key = `${user} ${from}`;
  const list = lists.get(key) ?? listUserRecordings<Meeting>(user, from, to);
  lists.set(key, list);
  const meetings = await list;
  if (!meetings) return "elsewhere";
  const session = {
    id: b.id,
    start: b.scheduled_start,
    end: b.scheduled_end,
    meetingId: b.zoom_meeting_id,
  };
  const beside = await besideSession(d, b.tutor_id, session);
  if (!beside) throw new Error("the tutor's other sessions could not be read");
  const found = recordingsFor(meetings, session, beside);
  if (!found.length) return null;
  return b.zoom_meeting_id && beside.alone ? { meetings: found } : "shared";
}

/** Copies every part, and proves each one: the storage holds exactly as many bytes as Zoom says there are. */
async function copy(
  d: SupabaseClient,
  store: RecordingStore,
  row: Row,
  files: NonNullable<ReturnType<typeof filesOf>>,
  until: number
): Promise<Row["parts"]> {
  const left = until - Date.now();
  if (left < MIN) throw new Trouble("There was no time left to copy it.");
  const parts = files.map(({ seconds, bytes }) => ({ seconds, bytes }));
  // written first: a job that is stopped in the middle leaves its trace, and which files it may have made
  await change(d, row.id, {
    parts,
    zoom_uuids: row.zoom_uuids,
    zoom_left: true,
    tries: row.tries + 1,
    problem: "The copy was cut short.",
    problem_at: row.problem_at ?? iso(Date.now()),
  });
  const signal = AbortSignal.timeout(left);
  for (const [i, file] of files.entries()) {
    const key = fileOf(row.id, i);
    if ((await store.head(key))?.size === file.bytes) continue;
    const res = await openZoomFile(file.url, signal);
    await store.put(key, sized(res.body!, file.bytes), {
      httpMetadata: { contentType: "video/mp4" },
    });
    const kept = await store.head(key);
    if (kept?.size !== file.bytes)
      throw new Trouble("The copy was not whole. Zoom still has the recording.");
  }
  return parts;
}

/** Cloudflare's storage takes a stream only when its length is known, and refuses one that is longer or shorter. */
function sized(body: ReadableStream, bytes: number): ReadableStream {
  const Fixed = (globalThis as { FixedLengthStream?: new (n: number) => ReadableWritablePair })
    .FixedLengthStream;
  return Fixed ? body.pipeThrough(new Fixed(bytes)) : body;
}
