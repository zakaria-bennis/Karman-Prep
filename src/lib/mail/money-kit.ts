import "server-only";
/* What the emails about money share (billing.ts, plan-told.ts): their switches, the reader, and a day in Central. */
import { untypedAdmin } from "@/lib/school/db";
import { mailsOn } from "./post";
import type { MailId } from "./switches";

type On = Map<MailId, Date>;
/** Runs `work` only when one of these emails is on. Never throws. */
export async function ifOn(
  ids: readonly MailId[],
  work: (on: On) => Promise<unknown>
): Promise<void> {
  try {
    const on = await mailsOn();
    if (ids.some((id) => on.has(id))) await work(on);
  } catch (e) {
    console.error(`[mail] ${ids[0]} was not sent`, e);
  }
}

interface User {
  id: string;
  clerk_id: string;
  email: string | null;
  first_name: string | null;
}
export async function one<T>(
  read: PromiseLike<{ data: unknown; error: { message: string } | null }>
): Promise<T | null> {
  const { data, error } = await read;
  if (error) throw new Error(error.message);
  return (data as T | null) ?? null;
}
export const userBy = (clerkId: string) =>
  one<User>(
    untypedAdmin()
      .from("users")
      .select("id, clerk_id, email, first_name")
      .eq("clerk_id", clerkId)
      .maybeSingle()
  );

export const day = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "America/Chicago",
  });
export const name = (first: string | null | undefined) => first?.trim() || "Your student";
