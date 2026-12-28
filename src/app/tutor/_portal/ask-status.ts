// How a status is asked for: requests of their own (/api/tutor/status, /api/tutor/own-status), because
// writing one may wait on the AI, and a server action would hold up every other press meanwhile.
import { post } from "@/lib/post";
import type { StatusDraft } from "@/lib/tutor-portal/status-server";
import type { Done } from "./actions";

/** Longer than the server ever waits for the AI (./ai.ts: 20 seconds for homework, 120 for the words). */
const MOST_MS = 170_000;

/** The ones being written now: opened again meanwhile, a status is waited for, not written twice. */
const under = new Map<string, Promise<Done<StatusDraft>>>();

export function askStatus(input: {
  bookingId: string;
  reviewed: number;
  /** Write it again from what is known now, over the kept one. */
  fresh?: boolean;
}): Promise<Done<StatusDraft>> {
  const key = `${input.bookingId} ${input.reviewed}`;
  const now = input.fresh ? undefined : under.get(key);
  if (now) return now;
  const asked = post<Done<StatusDraft>>("/api/tutor/status", input, MOST_MS);
  if (input.fresh) return asked;
  under.set(key, asked);
  const over = () => void under.delete(key);
  asked.then(over, over);
  return asked;
}

export const askOwnStatus = (sessionId: string) =>
  post<Done<string | null>>("/api/tutor/own-status", { sessionId }, MOST_MS);
