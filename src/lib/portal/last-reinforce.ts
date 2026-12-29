import type { ExamResult } from "@/lib/exams/result";
import { scoredResult } from "@/lib/exams/scored-result";

/** The latest finished exam's three costliest Reinforce skills (src/lib/exams/reinforce.ts). */
export function lastReinforce(
  sittings: readonly { completed_at: string; form: number; result: ExamResult | null }[]
) {
  // only a scored exam's Reinforce skills, as the prediction counts it (scored-result.ts)
  const last = [...sittings]
    .sort((a, b) => b.completed_at.localeCompare(a.completed_at))
    .map((x) => scoredResult(x.result, { form: x.form, at: x.completed_at, where: "portal" }))
    .find((r) => r?.reinforce);
  return (last?.reinforce ?? [])
    .slice(0, 3)
    .map(({ skillId, name, points }) => ({ skillId, name, points }));
}
