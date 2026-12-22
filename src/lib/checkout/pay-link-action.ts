"use server";
/* A student's own link for a parent to pay for Pro (pay-link.ts). It is signed, so it is made fresh each
 * time and nothing is kept. */
import { offersPro } from "@/lib/portal/locks";
import { ownStudent } from "@/lib/portal/own-student";
import { getPlan } from "@/lib/plans";
import type { PlanId } from "@/lib/plans/catalog";
import { payPath, payToken } from "./pay-link";

const AGAIN = "The link didn't load. Try again in a moment.";

export async function payLinkAction(): Promise<
  { ok: true; path: string } | { ok: false; error: string }
> {
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    const { planId } = await getPlan(who.student.clerkId);
    if (!offersPro(planId as PlanId)) return { ok: false, error: "You already have all of Pro." };
    const token = payToken(who.student.id, process.env.CRON_SECRET);
    return token ? { ok: true, path: payPath(token) } : { ok: false, error: AGAIN };
  } catch (error) {
    console.error("[parent-pay] the student's link could not be made", error);
    return { ok: false, error: AGAIN };
  }
}
