// The design page's stand-in for a Cohort or Private guarantee (SettingsProgramGuarantee.tsx, ?gstate=).
import type { GuaranteeView } from "@/lib/guarantee/claim-rules";
import type { Plan } from "./plans";

const gauges = (cohort: boolean, classes: number, tests: number, practice: number | null) =>
  [
    { key: "classes", count: classes, of: cohort ? 16 : 10, done: classes >= (cohort ? 16 : 10) },
    { key: "tests", count: tests, of: cohort ? 9 : Math.max(1, tests), done: tests >= 9 },
    { key: "practice", count: practice, of: 90, done: (practice ?? 0) >= 90 },
  ] satisfies GuaranteeView["gauges"];

export function programGuaranteeStandIn(plan: Plan, state: string): GuaranteeView {
  const cohort = plan === "cohort";
  const base: GuaranteeView = {
    plan: cohort ? "cohort" : "private-10",
    startState: "in",
    startWhy: null,
    start: 1180,
    target: 1340,
    state: "on-track",
    gauges: gauges(cohort, 9, 5, 94),
    behind: [],
    byHand: false,
    late: false,
    satDay: cohort ? "2027-03-06" : null,
    satBy: null,
    afterSat: false,
    earlierSat: null,
    report: null,
    why: null,
    result: null,
    claim: null,
    takes: { start: true, final: true },
  };
  const over: GuaranteeView = {
    ...base,
    gauges: gauges(cohort, cohort ? 16 : 10, 9, 94),
    satBy: cohort ? null : "2027-04-10",
    afterSat: true,
  };
  const report = {
    id: "stand-in",
    total: 1240,
    testDate: "2027-03-06",
    sentAt: "2027-03-20T15:00:00Z",
  };
  const claim = {
    id: "stand-in",
    plan: base.plan,
    finalScore: 1240,
    result: "full" as const,
    remedy: null,
    reason: null,
    sentAt: "2027-03-20T15:00:00Z",
    reportId: "stand-in",
  };
  switch (state) {
    case "late":
      return { ...base, late: true };
    case "none":
      return {
        ...base,
        startState: "none",
        start: null,
        target: null,
        state: "starting",
        gauges: gauges(cohort, 0, 0, null),
      };
    case "behind":
      return {
        ...base,
        state: "attention",
        gauges: gauges(cohort, 7, 4, 81),
        behind: [
          {
            key: "classes",
            state: "warn",
            say: "2 live classes were missed, the most the guarantee allows.",
          },
          {
            key: "practice",
            state: "warn",
            say: "Weekly practice is at 81%. The guarantee requires 90%.",
          },
        ],
      };
    case "lost":
      return {
        ...base,
        state: "lost",
        gauges: gauges(cohort, 6, 5, 94),
        behind: [
          {
            key: "classes",
            state: "missed",
            say: "3 live classes were missed, the latest on February 10. The guarantee allows 2.",
          },
        ],
      };
    case "high":
      return { ...base, start: 1480, target: null };
    case "owed":
      return { ...over, report, result: "full" };
    case "refused":
      return {
        ...over,
        report,
        why: "answered",
        claim: {
          ...claim,
          status: "refused",
          reason: "The name on the report is not the student's.",
        },
      };
    // the same, once the claim days are over
    case "late":
      return { ...programGuaranteeStandIn(plan, "refused"), takes: { start: false, final: false } };
    case "sent":
      return { ...over, report, claim: { ...claim, status: "submitted" } };
    default:
      return base;
  }
}
