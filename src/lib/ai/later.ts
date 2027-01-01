import "server-only";
import { after } from "next/server";

/** Work that goes on once the answer is sent. Outside a request (a script or a test) it simply runs on. */
export function later(work: Promise<void>): void {
  try {
    after(() => work);
  } catch {
    void work;
  }
}
