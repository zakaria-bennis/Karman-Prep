// One student's page, asked for by a request of its own (GET /api/tutor/student): a server action would hold up
// every other press in the portal until it had loaded.
import type { StudentView } from "@/lib/tutor-portal/types";
import type { Done } from "./actions";

/** One that has not come by then is given up, and can be tried again. */
export const PAGE_GIVES_UP_MS = 30_000;

export async function askStudent(clerkId: string, words = false): Promise<Done<StudentView>> {
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(), PAGE_GIVES_UP_MS);
  try {
    const q = new URLSearchParams({ student: clerkId, ...(words && { words: "1" }) });
    const res = await fetch(`/api/tutor/student?${q}`, { cache: "no-store", signal: stop.signal });
    return (await res.json()) as Done<StudentView>;
  } finally {
    clearTimeout(late);
  }
}
