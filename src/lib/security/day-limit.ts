import "server-only";
/*
 * How much one key may do in a day on the public pages: a message sent, an application begun. Counted beside
 * the asks (question-ask/limit.ts). A count that could not be read turns nobody away: a real message or
 * application must never be lost because a counter was down.
 */
import { takeAsk } from "@/lib/question-ask/limit";
import { visitorKey, visitorSecret } from "@/lib/site-ask/limit";

/** Whether this key may go on today; this one is counted when it may. */
export async function roomToday(key: string, most: number): Promise<boolean> {
  const taken = await takeAsk(key, most);
  return taken.ok || taken.why !== "limit";
}

/** The same for a visitor's connection, kept as a one-way hash that changes each day, never the address. */
export async function connectionRoomToday(
  what: string,
  address: string,
  most: number
): Promise<boolean> {
  const secret = visitorSecret();
  if (address === "unknown" || !secret) return true;
  return roomToday(`${what}:${await visitorKey(address, secret)}`, most);
}
