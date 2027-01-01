import { fresh } from "./fresh";

/** How long before the one more try: long enough for a dropped connection to come back. */
export const TWICE_MS = 250;

/** A read that several parts of a page are worked out from, tried once more when it fails: one dropped
 *  connection would otherwise empty them all. `read` makes a fresh query each time and throws when it
 *  fails; the second failure is the caller's. */
export async function twice<T>(read: () => Promise<T>, wait: number = TWICE_MS): Promise<T> {
  try {
    return await read();
  } catch {
    await new Promise((done) => setTimeout(done, wait));
    return fresh(read);
  }
}
