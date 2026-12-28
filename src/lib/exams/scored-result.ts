// A finished exam's saved result, as the portals read it. A result missing a section (or a number in
// one) must never take a whole page down: the sitting reads as not yet scored, and the fault is told
// to Sentry once per sitting, so we hear about it (founder's orchestrator, 2026-12-09). Shared by the
// student and parent portals (src/lib/portal/load.ts) and the tutor's brief (tutor-portal/student.ts).
import * as Sentry from "@sentry/nextjs";
import { inTens, reinforceOfToday } from "./reinforce";
import type { ExamResult } from "./result";

const told = new Set<string>();

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);

function sectionOk(s: unknown): boolean {
  if (!s || typeof s !== "object") return false;
  const x = s as Record<string, unknown>;
  return num(x.score) && num(x.right) && num(x.scored);
}

/** A result saved before 2026-12-25 kept its skills' points to the single point: they are shown in tens. */
function tens(result: ExamResult): ExamResult {
  if (!result.reinforce?.some((s) => s.exact === undefined)) return result;
  const scores = { reading: result.reading.score, math: result.math.score };
  return { ...result, reinforce: inTens(result.reinforce, scores) };
}

/** The result when it has a total and both sections' numbers; otherwise null, told once. A sitting
 *  with no result yet is simply null and tells nothing. */
export function scoredResult(
  result: ExamResult | null | undefined,
  sitting: { form: number | null; at: string | null; where: string }
): ExamResult | null {
  if (!result) return null;
  if (num(result.total) && sectionOk(result.reading) && sectionOk(result.math))
    return tens(
      result.reinforce?.length
        ? { ...result, reinforce: reinforceOfToday(result.reinforce) }
        : result
    );
  const key = `${sitting.form}:${sitting.at}`;
  if (!told.has(key)) {
    told.add(key);
    Sentry.captureMessage("exam result missing a section", {
      level: "error",
      tags: { area: "exams", where: sitting.where },
      extra: {
        form: sitting.form,
        completedAt: sitting.at,
        has: {
          total: num(result.total),
          reading: sectionOk(result.reading),
          math: sectionOk(result.math),
        },
      },
    });
  }
  return null;
}

/** For tests only: forget which sittings were told. */
export function forgetTold() {
  told.clear();
}
