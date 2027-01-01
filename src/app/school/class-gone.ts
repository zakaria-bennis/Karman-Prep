import "server-only";
// Why a class a press was meant for is not among the member's open ones: closed since the page was read, or
// not theirs: given to another teacher, or never theirs.
import { closedClasses, type SchoolContext } from "@/lib/school/access";
import type { Result } from "./actions";

export async function classGone(
  ctx: SchoolContext,
  ...ids: string[]
): Promise<Result & { ok: false }> {
  const closed = (await closedClasses(ctx)).some((c) => ids.includes(c.id));
  return {
    ok: false,
    message: closed ? "That class is closed." : "That class is not one of yours.",
  };
}
