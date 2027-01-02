import "server-only";
/*
 * What a parent reads under their student's plan: who gives it and until when, and the last day of a plan that was
 * canceled (2027-01-01: a student with Pro from a school had only "Get Pro" beside the name, and a canceled plan
 * still read "Active"). Never an amount or a card: those are the payer's.
 */
import { PRO_PLAN } from "@/lib/marketing/offer";
import { getPlan } from "@/lib/plans";

const FROM: Record<string, string> = {
  school: " from their school",
  "tutor-affiliate": " from their tutor",
  admin: "",
};
const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    ...{ month: "long", day: "numeric", year: "numeric", timeZone: "America/Chicago" },
  });

/** `paidEnds`: the last day of a paid plan that does not go on, null for none or one that renews. */
export async function planHeldLine(
  studentClerkId: string,
  paid: { renewing: boolean; endsAt: string | null }
): Promise<string | null> {
  const plan = await getPlan(studentClerkId, undefined, undefined, {});
  const last = (s: { endsAt: string | null }) => (s.endsAt ? Date.parse(s.endsAt) : Infinity);
  const [given] = plan.sources
    .filter((s) => s.kind in FROM && s.planId !== "free")
    .sort((a, b) => last(b) - last(a));
  const ends = paid.renewing && paid.endsAt ? `Ends ${dayOf(paid.endsAt)}.` : null;
  if (!given) return ends;
  const until = given.endsAt ? ` until ${dayOf(given.endsAt)}` : "";
  const name = `${PRO_PLAN.name}${FROM[given.kind]}`;
  if (!paid.renewing) return `${name}${until}.`;
  // beside a paid plan that goes on, the given one changes nothing for the family
  return ends && last(given) > Date.parse(paid.endsAt!)
    ? `${ends} The ${name} stays on${until}.`
    : ends;
}
