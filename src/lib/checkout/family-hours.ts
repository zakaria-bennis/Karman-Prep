import "server-only";
/*
 * Two people of one family paying for the same student's hours in the same second (2027-01-01): each page was asked
 * before the other's payment was written, and both were charged. So before hours are paid, the open hours checkouts
 * of everyone else who can pay for this student are closed. Their page then loads again and says what was added. Both
 * pressed at once may close each other: then nothing is charged.
 */
import { findCustomer, stripe } from "@/lib/integrations/stripe/client";
import { purchaseMetadataSchema } from "@/lib/integrations/stripe/schemas";
import { untypedAdmin } from "@/lib/school/db";

const DAY_S = 24 * 60 * 60;
type One<T> = T | T[] | null;

/** The student and their connected parents, without the one paying. */
async function theOthers(student: string, payer: string): Promise<string[]> {
  const { data, error } = await untypedAdmin()
    .from("parent_student_links")
    .select(
      "parent:users!parent_student_links_parent_user_id_fkey(clerk_id), student:users!parent_student_links_student_user_id_fkey!inner(clerk_id)"
    )
    .eq("student.clerk_id", student);
  if (error) throw error;
  const parents = ((data ?? []) as { parent: One<{ clerk_id: string | null }> }[]).flatMap(
    (l) => (Array.isArray(l.parent) ? l.parent[0] : l.parent)?.clerk_id ?? []
  );
  return [...new Set([student, ...parents])].filter((id) => id !== payer);
}

/** Whether a paid checkout is written down here, also one refunded since. */
async function written(sessionId: string): Promise<boolean> {
  const { data, error } = await untypedAdmin()
    .from("plan_grants")
    .select("id")
    .eq("source_ref", sessionId)
    .limit(1);
  if (error) throw error;
  return (data ?? []).length > 0;
}

/** Closes the others' open checkouts for this student's hours. False when one of them has just been paid: nothing may
 *  be charged here, and the page loads again. Throws when Stripe or the database does not answer. */
export async function closeOthersHours(student: string, payer: string): Promise<boolean> {
  const customers = await Promise.all((await theOthers(student, payer)).map(findCustomer));
  const lists = await Promise.all(
    customers.flatMap((c) =>
      c
        ? stripe.checkout.sessions.list({
            customer: c.id,
            limit: 100,
            created: { gte: Math.floor(Date.now() / 1000) - DAY_S },
          })
        : []
    )
  );
  const hours = lists
    .flatMap((l) => l.data)
    .filter(
      (s) =>
        s.mode === "payment" &&
        s.metadata?.userId === student &&
        s.metadata.planId !== "cohort" &&
        purchaseMetadataSchema.safeParse(s.metadata).success
    );
  const clear = await Promise.all(
    hours.map(async (s) => {
      if (s.status === "expired") return true;
      if (s.status === "open") {
        const closed = await stripe.checkout.sessions.expire(s.id).catch(() => null);
        if (closed?.status === "expired") return true;
        // paid, or closed by someone else, in between
        if ((await stripe.checkout.sessions.retrieve(s.id)).status === "expired") return true;
        return false;
      }
      // paid a moment ago and not written yet. One that is written is counted by hoursJustAdded
      return written(s.id);
    })
  );
  return clear.every(Boolean);
}
