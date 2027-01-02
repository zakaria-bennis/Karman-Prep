import "server-only";
/*
 * A parent hears when their Cohort or Private student falls behind on what the guarantee needs, with what to do
 * about each thing while it can still be put right. In the early evening where the parent is, when something is
 * new to them, and at most once a week for a student, except a test that must be made up within days. Once a
 * requirement is missed for good the guarantee has ended: that is said once, and nothing after it. Counted fresh, from the same records as the Guarantee page (guarantee/facts.ts).
 */
import { addDayKey } from "@/lib/dates/calendar-days";
import { centralDay } from "@/lib/dates/test-day";
import { isPromisePlan } from "@/lib/parent/promise";
import { GUARANTEE } from "@/lib/marketing/offer";
import type { GuaranteeView } from "@/lib/guarantee/claim-rules";
import { loadGuarantee } from "@/lib/guarantee/claim-store";
import { todoFor } from "@/lib/guarantee/claim-words";
import { getClaimPurchases, getPlan } from "@/lib/plans";
import { guaranteeBehind as mailOf } from "../parent";
import {
  DAY,
  ago,
  between,
  links,
  nameOf,
  parentsOf,
  people,
  rows,
  slices,
  today,
  type Due,
  type Reader,
} from "./kit";

const ID = "parent/guarantee-behind";
const FROM = 17;
const TO = 18;
/** The runs in that hour (isMailTick, run.ts). A student is read in one of them, another each day: once an evening,
 *  and never all of them at once. One that fails is read again the next evening. */
const RUNS = 6;
const runOf = (id: string, day: string) =>
  [...`${id}${day}`].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % RUNS;
/** Students read at once. */
const AT_ONCE = 5;

const sundayOf = (day: string) => addDayKey(day, -new Date(`${day}T12:00:00Z`).getUTCDay());

/** What is told, a word for each thing: the same word is never told twice. Practice may come again another week. */
export function newsOf(behind: GuaranteeView["behind"], lost: boolean, week: string): string[] {
  if (lost) return ["lost"];
  return behind.map((b) => (b.key === "practice" ? `practice-${week}` : b.key));
}

/** A Cohort whose SAT was in the last week: its plan is over, and its claim days are not. */
const justOver = async (clerkId: string, now: Date) =>
  (await getClaimPurchases(clerkId, undefined, now)).some(
    (p) =>
      p.plan === "cohort" &&
      p.satDay !== null &&
      p.satDay < centralDay(now) &&
      centralDay(now) <= addDayKey(p.satDay, 7)
  );

export const guaranteeBehind: Reader = async ({ db, now }) => {
  const grants = await rows<{ user_id: string }>(
    db
      .from("plan_grants")
      .select("user_id")
      .in("plan_id", [...GUARANTEE.planIds])
      .is("revoked_at", null)
      .limit(1000)
  );
  if (!grants.length) return [];
  const students = [
    ...(
      await people(
        db,
        grants.map((g) => g.user_id),
        "clerk_id"
      )
    ).values(),
  ];
  const parents = await parentsOf(
    db,
    students.map((s) => s.id)
  );
  const thisRun = Math.floor(now.getUTCMinutes() / 10);
  const inTime = (id: string) =>
    (parents.get(id) ?? []).filter(
      (p) => between(now, p.time_zone, FROM, TO) && runOf(id, today(now, p.time_zone)) === thisRun
    );
  const due = students.filter((s) => inTime(s.id).length);
  if (!due.length) return [];

  // everything said about these students before: "parent/guarantee-behind:<student>:<words>:<parent>"
  const said = await rows<{ key: string; user_id: string | null; created_at: string }>(
    db
      .from("mail_log")
      .select("key, user_id, created_at")
      .eq("mail", ID)
      .gte("created_at", ago(now, 200 * DAY))
      .order("created_at", { ascending: false })
      .limit(1000)
  );
  const toldOf = (student: string, parent: string) =>
    said.flatMap((r) => {
      const [, who, words] = r.key.split(":");
      return who === student && r.user_id === parent
        ? [{ words: (words ?? "").split("+"), at: r.created_at }]
        : [];
    });

  const read = async (s: (typeof due)[number]): Promise<Due[]> => {
    const listening = inTime(s.id).filter(
      (p) => !toldOf(s.id, p.id).some((x) => x.words.includes("lost"))
    );
    if (!listening.length) return [];
    // while the plan runs, and for a week after a Cohort's SAT: what its last days ended is still to be said
    if (!isPromisePlan((await getPlan(s.clerk_id)).planId) && !(await justOver(s.clerk_id, now)))
      return [];
    const v = await loadGuarantee({ id: s.id, clerkId: s.clerk_id }, now);
    // a Cohort bought too late for the guarantee has nothing to be behind on; a history the founder weighs by hand is
    // never told as behind
    if (!v || v.late || v.claim || v.byHand) return [];
    const lost = v.state === "lost";
    // after the SAT nothing can be caught up: only that the guarantee ended is told
    if (v.afterSat && !lost) return [];
    const behind = v.behind.filter((b) => !lost || b.state === "missed");
    if (!behind.length) return [];
    return listening.flatMap((p): Due[] => {
      const words = newsOf(behind, lost, sundayOf(today(now, p.time_zone)));
      const before = toldOf(s.id, p.id);
      const told = new Set(before.flatMap((x) => x.words));
      if (words.every((w) => told.has(w))) return [];
      // a test to make up has days, not weeks, and an ended guarantee is not news to hold back
      const urgent = lost || behind.some((b) => b.makeUp && !told.has(b.key));
      if (!urgent && before.some((x) => x.at > ago(now, 7 * DAY - DAY / 2))) return [];
      return [
        {
          about: `${s.id}:${words.join("+")}`,
          userId: p.id,
          to: p.email,
          mail: mailOf({
            student: nameOf(s),
            behind: behind.map((b) => ({ say: b.say, todo: todoFor(b, v.plan, nameOf(s)) })),
            lost,
            claimEmail: GUARANTEE.claimEmail,
            url: links.parent(s.id, "guarantee"),
          }),
        },
      ];
    });
  };
  const out: Due[] = [];
  for (const part of slices(due, AT_ONCE)) {
    const got = await Promise.allSettled(part.map(read));
    for (const r of got) {
      if (r.status === "fulfilled") out.push(...r.value);
      else console.error("[mail] a guarantee was not read", r.reason);
    }
  }
  return out;
};
