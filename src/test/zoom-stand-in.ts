// A stand-in for Zoom, for tests: it answers the addresses our code calls as Zoom's docs describe them
// (developers.zoom.us: OAuth, Meetings API, Cloud Recording). Access tokens last an hour, a refresh token
// works once, and a wrong token is refused. No network and nobody real.
import { createHmac } from "node:crypto";

export interface StandInRecording {
  id: number;
  uuid: string;
  start_time: string;
  /** How long it ran. */
  minutes?: number;
  /** What was said, one line a cue ("Name: words"); null while the transcript is not ready. */
  said: string[] | null;
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

export function zoomStandIn(user: { id: string; type?: number }) {
  let made = 0;
  let access = "";
  let refresh = "";
  let until = 0;
  const calls: string[] = [];
  const recordings: StandInRecording[] = [];
  const meetings: Record<string, unknown>[] = [];
  /** Zoom refuses the refresh: the 90 days are over, or the tutor removed the app. */
  const state = { refused: false };

  const tokens = () => {
    made += 1;
    access = `access-${made}`;
    refresh = `refresh-${made}`;
    until = Date.now() + 3_600_000;
    return { access_token: access, token_type: "bearer", refresh_token: refresh, expires_in: 3600 };
  };
  const shaped = (r: StandInRecording) => ({
    id: r.id,
    uuid: r.uuid,
    host_id: user.id,
    start_time: r.start_time,
    duration: r.minutes ?? 55,
    recording_files: [
      {
        file_type: "MP4",
        status: "completed",
        download_url: "https://zoom.us/rec/video",
        recording_start: r.start_time,
        recording_end: new Date(
          Date.parse(r.start_time) + (r.minutes ?? 55) * 60_000
        ).toISOString(),
      },
      ...(r.said
        ? [
            {
              file_type: "TRANSCRIPT",
              recording_type: "audio_transcript",
              status: "completed",
              recording_start: r.start_time,
              download_url: `https://zoom.us/rec/download/${encodeURIComponent(r.uuid)}`,
            },
          ]
        : []),
    ],
  });
  const vtt = (said: string[]) =>
    `WEBVTT\r\n\r\n${said
      .map((line, i) => {
        const at = (n: number) =>
          `00:${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}.000`;
        return `${i + 1}\r\n${at(i * 5)} --> ${at(i * 5 + 4)}\r\n${line}\r\n`;
      })
      .join("\r\n")}`;

  const answer = async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(input));
    const method = init.method ?? "GET";
    const path = url.pathname.replace(/^\/v2/, "");
    calls.push(`${method} ${path}`);
    const auth = new Headers(init.headers).get("authorization") ?? "";
    if (path === "/oauth/token") {
      const form = new URLSearchParams(String(init.body));
      const basic = `Basic ${Buffer.from("client:shh").toString("base64")}`;
      if (auth !== basic) return json({ reason: "Invalid client", error: "invalid_client" }, 401);
      const good =
        form.get("grant_type") === "authorization_code"
          ? form.get("code") === "good-code" && !!form.get("redirect_uri")
          : form.get("refresh_token") === refresh && !state.refused;
      return good
        ? json(tokens())
        : json({ reason: "Invalid Token!", error: "invalid_grant" }, 400);
    }
    if (auth !== `Bearer ${access}` || Date.now() >= until)
      return json({ code: 124, message: "Access token is expired." }, 401);
    if (path === "/users/me") return json({ id: user.id, type: user.type ?? 2 });
    if (path === "/users/me/meetings" && method === "POST") {
      const id = 85_000_000_000 + meetings.length;
      meetings.push({ id, ...JSON.parse(String(init.body)) });
      return json(
        {
          id,
          join_url: `https://us02web.zoom.us/j/${id}`,
          start_url: `https://us02web.zoom.us/s/${id}?zak=host`,
        },
        201
      );
    }
    if (path === "/users/me/recordings") {
      const day = (r: StandInRecording) => r.start_time.slice(0, 10);
      const [from, to] = [url.searchParams.get("from")!, url.searchParams.get("to")!];
      const size = Number(url.searchParams.get("page_size") ?? 30);
      return json({
        meetings: recordings
          .filter((r) => day(r) >= from && day(r) <= to)
          .slice(0, size)
          .map(shaped),
      });
    }
    const own = /^\/meetings\/([^/]+)\/recordings$/.exec(path)?.[1];
    if (own) {
      // by its id, Zoom answers with the latest time the meeting was held
      const last = recordings.filter((r) => String(r.id) === decodeURIComponent(own)).at(-1);
      return last
        ? json(shaped(last))
        : json({ code: 3301, message: "There is no recording for this meeting." }, 404);
    }
    const file = /^\/rec\/download\/(.+)$/.exec(path)?.[1];
    const said = recordings.find((r) => r.uuid === decodeURIComponent(file ?? ""))?.said;
    return said ? new Response(vtt(said)) : json({ code: 404, message: "Not found" }, 404);
  };

  return { answer, calls, recordings, meetings, state };
}

/** The database's keep_zoom_transcript (migration 20261229110000) on a test's tables: the transcript and every
 *  recording it came from together, or nothing when one of them already serves another session. */
export const keepsTranscripts = (tables: () => Record<string, Record<string, unknown>[]>) => ({
  keep_zoom_transcript: (a: Record<string, unknown>) => {
    const t = tables();
    const used = (t.zoom_recordings_kept ??= []);
    const parts = a.p_recordings as string[];
    if (parts.some((p) => used.some((u) => u.recording_uuid === p))) return false;
    if (a.p_own_session) {
      const own = t.tutor_own_sessions.find((s) => s.id === a.p_own_session && !s.transcript);
      if (!own) return false;
      Object.assign(own, {
        transcript: a.p_body,
        zoom_meeting_uuid: parts[0],
        transcript_at: new Date().toISOString(),
      });
    } else
      (t.session_transcripts ??= []).push({
        tutor_user_id: a.p_tutor,
        student_user_id: a.p_student ?? undefined,
        booking_id: a.p_booking ?? undefined,
        cohort_id: a.p_cohort ?? undefined,
        session_id: a.p_session ?? undefined,
        source: "zoom",
        zoom_meeting_uuid: parts[0],
        body: a.p_body,
      });
    used.push(...parts.map((recording_uuid) => ({ recording_uuid })));
    return true;
  },
});

/** A webhook as Zoom sends it, signed with the app's secret token. */
export function zoomEvent(
  secret: string,
  event: string,
  payload: object,
  now = Date.now()
): Request {
  const body = JSON.stringify({ event, event_ts: now, payload });
  const ts = String(Math.floor(now / 1000));
  const signature = createHmac("sha256", secret).update(`v0:${ts}:${body}`).digest("hex");
  return new Request("https://karman.test/api/webhooks/tutor-zoom", {
    method: "POST",
    headers: { "x-zm-request-timestamp": ts, "x-zm-signature": `v0=${signature}` },
    body,
  });
}
