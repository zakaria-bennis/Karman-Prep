import "server-only";

// The one gate every Page Studio action goes through. `run` lets in an admin or an invited helper
// (src/lib/page-studio/access.ts); `runAdmin` lets in an admin only, and refuses a helper with plain
// words. Nothing is read or written before the check passes.
import { StudioAccessError, requireStudioUser, type StudioUser } from "@/lib/page-studio/access";

/** `retry`: the save itself failed (not a refusal), so trying again later may work. */
export type Fail = { ok: false; error: string; retry?: boolean };
export type Result<T> = ({ ok: true } & T) | Fail;

/** A refusal whose words are shown to the person as they are. */
export class Refusal extends Error {}

export const bad = (error: string): Fail => ({ ok: false, error });

export const NOT_YOURS = "Only the founder can do that.";

export async function run<T>(
  what: string,
  fn: (user: StudioUser) => Promise<T>,
  opts: { adminOnly?: boolean } = {}
): Promise<Result<T>> {
  try {
    const user = await requireStudioUser();
    if (opts.adminOnly && user.kind !== "admin") return bad(NOT_YOURS);
    return { ok: true, ...(await fn(user)) };
  } catch (e) {
    if (e instanceof StudioAccessError)
      return bad("This studio is open only to people Zakaria invited.");
    if (e instanceof Refusal) return bad(e.message);
    console.error(`[studio] ${what} failed:`, e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't save. Try again in a moment.", retry: true };
  }
}

export const runAdmin = <T>(what: string, fn: (user: StudioUser) => Promise<T>) =>
  run(what, fn, { adminOnly: true });
