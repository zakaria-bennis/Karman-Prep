// The slow asks of a status (POST /api/tutor/status), each a request of its own: a server action would hold
// up every other press in the portal until the AI or Zoom had answered.
import type { OwnWritten, StatusAsk } from "@/lib/tutor-portal/status-asks";
import type { StatusDraft } from "@/lib/tutor-portal/status-server";
import type { Done } from "./actions";

/** A little longer than the server ever takes, so a dead connection ends and can be tried again: a draft has its
 *  own limit there (ai.ts, DRAFT_MS), and Zoom's or Fireflies' transcript can take longer. */
const MOST_MS = { draft: 75_000, own: 75_000, transcript: 150_000 };

async function post<T>(ask: StatusAsk): Promise<Done<T>> {
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(), MOST_MS[ask.ask]);
  try {
    const res = await fetch("/api/tutor/status", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(ask),
      signal: stop.signal,
    });
    return (await res.json()) as Done<T>;
  } finally {
    clearTimeout(late);
  }
}

export const askDraft = (input: { bookingId: string; reviewed?: number; fresh?: boolean }) =>
  post<StatusDraft>({ ask: "draft", ...input });
export const askTranscript = (input: { bookingId: string; from: "zoom" | "fireflies" }) =>
  post<undefined>({ ask: "transcript", ...input });
export const askOwnStatus = (input: { sessionId: string }) =>
  post<OwnWritten>({ ask: "own", ...input });
