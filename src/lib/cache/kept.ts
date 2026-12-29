/*
 * A small table that is the same for every student and changes at most once a day (the SAT dates, the
 * learned pace of each skill), kept for some minutes: in this server's memory and in the Worker's shared
 * cache (shared.ts), so a page does not read it again on every load (speed round, 2026-12-27). Only the
 * answer is kept, never the read itself: on Cloudflare Workers one request must not await another's.
 * A failed read is not kept.
 */
import "server-only";
import { readShared, writeShared } from "./shared";

type Copy<T> = { at: number; value: T };
const copies = new Map<string, Copy<unknown>>();

/** `read` throws when it fails; so does this then. */
export async function keptFor<T>(ms: number, name: string, read: () => Promise<T>): Promise<T> {
  const fresh = (copy: Copy<T> | null | undefined) =>
    copy && typeof copy.at === "number" && Date.now() - copy.at < ms ? copy : null;
  let copy = fresh(copies.get(name) as Copy<T> | undefined);
  if (!copy) {
    copy = fresh(await readShared<Copy<T>>(name));
    if (!copy) {
      copy = { at: Date.now(), value: await read() };
      await writeShared(name, copy, ms / 1000);
    }
    copies.set(name, copy);
  }
  return copy.value;
}

/** Forget every copy in memory (tests only). */
export const forgetKept = () => copies.clear();
