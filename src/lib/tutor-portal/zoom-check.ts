// The constant check on a tutor's own Zoom: is Karman still let in, whose account is it, is the plan a paid one,
// and is each recording setting on. The last answer is kept (tutor_settings.zoom_*), so Account and Today open at
// once with it. Run by the hourly job for those not asked in a while, and again as either page opens. No answer
// is kept apart from a refusal: it never reads as disconnected. Server only; never throws.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { giveUp } from "@/lib/integrations/outside";
import { createAdminClient } from "@/lib/supabase/server";
import { LOOK_EVERY_MS } from "@/lib/tutor-connections/health";
import { askAccess, linkReady } from "./links";
import type { ZoomFacts } from "./zoom-setup";

const API = "https://api.zoom.us/v2";
const DAY = 86_400_000;
/** The most in one hourly run, a few at once: it shares its half minute with other work. */
const MOST = 40;
const AT_ONCE = 5;
const RUN_MS = 15_000;

const db = () => createAdminClient() as unknown as SupabaseClient;
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

type Me = { id?: string; email?: string; type?: number };

/** One question. The answer, "spent" when the way in no longer works, or null for no answer. */
async function ask<T>(access: string, path: string): Promise<T | "spent" | null> {
  try {
    const res = await fetch(`${API}${path}`, {
      signal: giveUp(),
      headers: { authorization: `Bearer ${access}` },
    });
    if (res.status === 401) return "spent";
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Asks Zoom about one tutor, unless it was asked less than `olderThanMs` ago. */
export async function checkZoom(tutorUserId: string, olderThanMs: number): Promise<void> {
  if (!linkReady("zoom")) return;
  try {
    const now = Date.now();
    // taken by whoever writes the time first, so two pages open at once ask once
    const { data, error } = await db()
      .from("tutor_settings")
      .update({ zoom_tried_at: new Date(now).toISOString() })
      .eq("tutor_user_id", tutorUserId)
      .not("zoom_connected_at", "is", null)
      .or(`zoom_tried_at.is.null,zoom_tried_at.lt.${new Date(now - olderThanMs).toISOString()}`)
      .select("zoom_check, zoom_user_id");
    const row = (
      data as { zoom_check: ZoomFacts | null; zoom_user_id: string | null }[] | null
    )?.[0];
    if (error || !row) return;
    const got = await look(tutorUserId, row.zoom_check);
    // refused: links.ts has already written it down
    if (got === "gone") return;
    await db()
      .from("tutor_settings")
      .update(
        got
          ? {
              zoom_check: got.facts,
              zoom_checked_at: new Date().toISOString(),
              zoom_unsure_at: null,
              ...(got.me.email ? { zoom_account_email: got.me.email.slice(0, 320) } : {}),
              ...(got.me.id && !row.zoom_user_id ? { zoom_user_id: got.me.id } : {}),
            }
          : { zoom_unsure_at: new Date().toISOString() }
      )
      .eq("tutor_user_id", tutorUserId)
      // disconnected while Zoom was asked: nothing to say
      .not("zoom_connected_at", "is", null);
  } catch (e) {
    console.error("[tutor-zoom] a check failed:", e instanceof Error ? e.message : "failed");
  }
}

async function look(
  tutorUserId: string,
  before: ZoomFacts | null
): Promise<{ me: Me; facts: ZoomFacts } | "gone" | null> {
  let spent: string | undefined;
  for (let round = 0; round < 2; round += 1) {
    const way = await askAccess("zoom", tutorUserId, spent);
    if (way === "unsure") return null;
    if (typeof way === "string") return "gone";
    const now = Date.now();
    const [me, settings, recent] = await Promise.all([
      ask<Me>(way.access, "/users/me"),
      ask<NonNullable<ZoomFacts["settings"]>>(way.access, "/users/me/settings"),
      // once a test has come through there is nothing left to look for
      before?.recentTranscript
        ? null
        : ask<{ meetings?: { recording_files?: { file_type?: string }[] }[] }>(
            way.access,
            `/users/me/recordings?from=${day(now - 14 * DAY)}&to=${day(now + DAY)}`
          ),
    ]);
    if (me === "spent" || settings === "spent") {
      spent = way.access;
      continue;
    }
    if (!me || !settings) return null;
    const rec = settings.recording;
    return {
      me,
      facts: {
        user: { type: me.type },
        settings: {
          recording: {
            cloud_recording: rec?.cloud_recording,
            recording_audio_transcript: rec?.recording_audio_transcript,
            auto_recording: rec?.auto_recording,
          },
        },
        recentTranscript:
          before?.recentTranscript ||
          (recent && recent !== "spent"
            ? (recent.meetings ?? []).some((m) =>
                (m.recording_files ?? []).some((f) => f.file_type === "TRANSCRIPT")
              )
            : null),
      },
    };
  }
  return null;
}

/** The hourly job's part: those not asked in six hours, the longest waiting first. */
export async function checkZooms(): Promise<number> {
  if (!linkReady("zoom")) return 0;
  try {
    const { data, error } = await db()
      .from("tutor_settings")
      .select("tutor_user_id")
      .not("zoom_connected_at", "is", null)
      .or(
        `zoom_tried_at.is.null,zoom_tried_at.lt.${new Date(Date.now() - LOOK_EVERY_MS).toISOString()}`
      )
      .order("zoom_tried_at", { ascending: true, nullsFirst: true })
      .limit(MOST);
    if (error) throw new Error(error.message);
    const queue = ((data ?? []) as { tutor_user_id: string }[]).map((r) => r.tutor_user_id);
    const until = Date.now() + RUN_MS;
    let asked = 0;
    await Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
        for (let id = queue.shift(); id && Date.now() < until; id = queue.shift()) {
          await checkZoom(id, LOOK_EVERY_MS);
          asked += 1;
        }
      })
    );
    return asked;
  } catch (e) {
    console.error(
      "[tutor-zoom] the hourly check failed:",
      e instanceof Error ? e.message : "failed"
    );
    return 0;
  }
}
