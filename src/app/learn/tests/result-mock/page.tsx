// /learn/tests/result-mock: three mock-ups of what follows the placement exam's score, for the founder
// to pick from (2026-11-28: show that everything is tracked, give advice, then pitch the plan).
// ?v=a|b|c. A made-up student: 1090 on the exam, wants 1400, 14 weeks left. 404 in production.
import { notFound } from "next/navigation";
import { FlowStage } from "@/components/quiz-flows/FlowStage";
import { ExamEnding } from "@/components/learn/exam/ExamEnding";
import type { ExamResult } from "@/lib/exams/result";
import type { Mark } from "@/lib/exams/pacing";
import { PLACEMENT_FORM } from "@/lib/exams/placement";
import {
  MARCH_PROGRAM,
  PRACTICE_PLAN,
  PRIVATE_PACKAGES,
  PRO_PLAN,
  formatPrice,
} from "@/lib/marketing/offer";
import { Pitch } from "./Pitch";

export const dynamic = "force-dynamic";

const marks = (n: number, seed: number): Mark[] =>
  Array.from({ length: n }, (_, i) => {
    const x = (i * 7 + seed * 13) % 11;
    return x < 6 ? "pace" : x < 8 ? "slow" : x < 10 ? "fast" : i > n - 3 ? "blank" : "pace";
  });

const RESULT: ExamResult = {
  version: 1,
  form: PLACEMENT_FORM,
  total: 1090,
  low: 1050,
  high: 1130,
  reading: {
    score: 560,
    low: 540,
    high: 580,
    right: 31,
    scored: 50,
    route: "easier",
    theta: 0,
    se: 0.3,
    domains: [
      { id: "craft_structure", name: "Craft and Structure", right: 9, total: 14 },
      { id: "info_ideas", name: "Information and Ideas", right: 8, total: 13 },
      { id: "conventions", name: "Standard English Conventions", right: 6, total: 12 },
      { id: "expression_ideas", name: "Expression of Ideas", right: 8, total: 11 },
    ],
  },
  math: {
    score: 530,
    low: 510,
    high: 550,
    right: 22,
    scored: 40,
    route: "easier",
    theta: 0,
    se: 0.3,
    domains: [
      { id: "algebra", name: "Algebra", right: 8, total: 14 },
      { id: "advanced_math", name: "Advanced Math", right: 6, total: 14 },
      { id: "data_analysis", name: "Problem-Solving and Data Analysis", right: 5, total: 6 },
      { id: "geometry", name: "Geometry and Trigonometry", right: 3, total: 6 },
    ],
  },
  previousTotal: null,
  improvement: null,
  coins: 600,
  predicted: { before: null, after: null },
  reinforce: [
    { skillId: "a", name: "Nonlinear functions", points: 40, missed: 5, total: 7 },
    { skillId: "b", name: "Boundaries", points: 30, missed: 4, total: 6 },
    { skillId: "c", name: "Linear equations in two variables", points: 30, missed: 3, total: 5 },
    { skillId: "d", name: "Inferences", points: 20, missed: 3, total: 6 },
  ],
  pacing: {
    modules: [
      { key: "rw1", marks: marks(27, 1) },
      { key: "rw2", marks: marks(27, 2) },
      { key: "m1", marks: marks(22, 3) },
      { key: "m2", marks: marks(22, 4) },
    ],
    slowest: [
      { module: "m1", number: 14, seconds: 252, expected: 95, skill: "Nonlinear functions" },
      { module: "rw2", number: 9, seconds: 188, expected: 71, skill: "Inferences" },
      { module: "m2", number: 19, seconds: 231, expected: 110, skill: "Circles" },
    ],
  },
  minutes: { rw1: 31, rw2: 30, m1: 35, m2: 34 },
  completedAt: new Date().toISOString(),
};

export default async function ResultMockPage({
  searchParams,
}: {
  searchParams: Promise<{ v?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { v = "a" } = await searchParams;
  const p20 = PRIVATE_PACKAGES.find((p) => p.id === "private-20")!;
  return (
    <FlowStage back={{ href: "/learn/tests", label: "Exams" }}>
      <ExamEnding result={RESULT} />
      <Pitch
        v={v === "b" || v === "c" ? v : "a"}
        plans={[
          {
            name: PRACTICE_PLAN.name,
            price: `${formatPrice(PRACTICE_PLAN.monthly)} a month`,
            what: "The core questions with written explanations",
          },
          {
            name: PRO_PLAN.name,
            price: `${formatPrice(PRO_PLAN.monthly)} a month`,
            what: "Every question, the hardest included",
          },
          {
            name: MARCH_PROGRAM.planName,
            price: formatPrice(MARCH_PROGRAM.price),
            what: `${MARCH_PROGRAM.totalClasses} live classes in a small group`,
          },
          {
            name: p20.name,
            price: formatPrice(p20.price),
            what: `${p20.hours} hours with your own tutor`,
          },
        ]}
      />
    </FlowStage>
  );
}
