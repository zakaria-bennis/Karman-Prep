import "server-only";
/* The day an SAT's scores come out (sat-scores-out.ts). The report is asked for only where a page takes it: My SAT for
 * a Cohort or Private student, the Guarantee page for a student on Pro whose guarantee waits for it. The others have
 * nowhere to put it, so the student is not written to, and the parent reads only that the score is out. */
import { addDayKey, daysBetween, dayStart } from "@/lib/dates/calendar-days";
import { GUARANTEE } from "@/lib/marketing/offer";
import { settingsHref } from "@/lib/portal/settings-rules";
import { loadProGuarantee } from "@/lib/pro-guarantee/store";
import { appUrl } from "@/lib/reserve/notify";
import { SCORES_OUT } from "@/lib/sat-scores-out";
import * as parentSay from "../parent";
import * as studentSay from "../student";
import { dayOf, links, nameOf, parentsOf, rowsOf, today, type Reader, type Run } from "./kit";
import { guaranteed } from "./parent";
import { satIn } from "./student";

/** Everyone whose SAT's scores come out today, from ten in the morning. */
async function scoresToday(run: Run) {
  const tests = Object.entries(SCORES_OUT).filter(([, out]) => out === today(run.now, null));
  const all = [];
  for (const [date, out] of tests)
    all.push(
      ...(await satIn(run, -daysBetween(dayStart(date), dayStart(out)), 10, 18)).filter(
        (x) => x.date === date
      )
    );
  return all;
}
/** Of these, by Clerk id: where the report goes, for those who have somewhere to put it. */
async function takes(run: Run, clerkIds: string[]): Promise<Map<string, "program" | "pro">> {
  if (!clerkIds.length) return new Map();
  const [program, starts] = await Promise.all([
    guaranteed(run, clerkIds),
    rowsOf<{ student_clerk_id: string }>(clerkIds, (part, from, to) =>
      run.db
        .from("pro_guarantees")
        .select("student_clerk_id")
        .in("student_clerk_id", part)
        .is("voided_at", null)
        .order("id")
        .range(from, to)
    ),
  ]);
  const out = new Map<string, "program" | "pro">();
  for (const id of program.keys()) out.set(id, "program");
  for (const { student_clerk_id: id } of starts)
    if (!out.has(id) && (await loadProGuarantee(id, run.now)).standing.phase === "ready")
      out.set(id, "pro");
  return out;
}

async function due(run: Run) {
  const got = await scoresToday(run);
  const to = await takes(
    run,
    got.map((g) => g.p.clerk_id)
  );
  return got.map((g) => ({ ...g, takes: to.get(g.p.clerk_id) ?? null }));
}

export const studentScoresOut: Reader = async (run) =>
  (await due(run)).flatMap(({ p, date, takes }) =>
    takes
      ? [
          {
            about: `sat:${date}`,
            userId: p.id,
            to: p.email,
            mail: studentSay.scoresOut({
              first: p.first_name?.trim() || null,
              url: `${appUrl()}${settingsHref(takes === "pro" ? "guarantee" : "sat")}`,
            }),
          },
        ]
      : []
  );

export const parentScoresOut: Reader = async (run) => {
  const got = await due(run);
  const parents = await parentsOf(
    run.db,
    got.map((g) => g.p.id)
  );
  return got.flatMap(({ p: student, date, takes }) =>
    (parents.get(student.id) ?? []).map((p) => ({
      about: `sat:${date}:${student.id}`,
      userId: p.id,
      to: p.email,
      mail: parentSay.scoresOut({
        student: nameOf(student, p.calls),
        url: links.parent(student.id, "progress"),
        report: takes !== null,
        claimBy:
          takes === "program" ? dayOf(addDayKey(date, GUARANTEE.claimDays)).split(", ")[1] : null,
      }),
    }))
  );
};
