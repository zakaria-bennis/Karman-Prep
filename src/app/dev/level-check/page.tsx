// /dev/level-check: the level check's real result screen (LevelCheckReport.tsx) with a made-up
// student, for pictures and for clicking through without taking the 22 questions. The numbers are
// invented, and so are the few questions its review shows (../explanation-layouts/samples.ts).
//   ?score=1280        the estimated total (400 to 1600; 1280 is the default)
//   ?plan=free|paid    a Free student sees the free trial (the default); a paying one does not
// The goal comes from the plan questions, kept in the browser.
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { LevelCheckReport } from "@/components/quiz-flows/LevelCheckReport";
import type { RunView, SkillMove } from "@/lib/assembler/run-types";
import { SKILLS72 } from "@/lib/skills/ids72";
import { sampleQuestion, sampleReview } from "../explanation-layouts/sample";
import { LAYOUT_SAMPLES, SAMPLE_KEYS } from "../explanation-layouts/samples";

export const metadata: Metadata = {
  title: "Level check (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
  score: z.coerce.number().int().min(400).max(1600).default(1280),
  plan: z.enum(["free", "paid"]).default("free"),
});

const SKILLS: [string, string, number][] = [
  ["Rhetorical Synthesis: Explain or introduce", "reading", 2],
  ["Boundaries: Punctuation between clauses", "reading", 2],
  ["Words in Context: Most precise word", "reading", 2],
  ["Central Ideas and Details: Main idea", "reading", 2],
  ["Inferences: Finish the text logically", "reading", 2],
  ["Transitions: Connecting ideas", "reading", 2],
  ["Nonlinear functions: Quadratic graphs", "math", 2],
  ["Circles: Circle equations", "math", 2],
  ["Linear equations: Two variables", "math", 2],
  ["Ratios and rates: Unit conversion", "math", 2],
  ["Systems of equations: Word problems", "math", 2],
];

const RW72 = SKILLS72.filter((x) => x.section === "Reading and Writing")
  .filter((_, i) => i % 5 === 0)
  .map((x) => x.id);
const MATH72 = SKILLS72.filter((x) => x.section === "Math")
  .filter((_, i) => i % 6 === 0)
  .map((x) => x.id);

/** The invented questions of one subject, gone round until there are as many as the level check asks. */
const asked = (subject: "reading" | "math", total: number) => {
  const keys = SAMPLE_KEYS.filter((key) => LAYOUT_SAMPLES[key].subject === subject);
  return Array.from({ length: total }, (_, i) => {
    const sample = LAYOUT_SAMPLES[keys[i % keys.length]];
    const q = sampleQuestion(keys[i % keys.length], sample);
    return { sample, q: { ...q, id: `${q.id}-${i}` } };
  });
};

function fixture(score: number): RunView {
  // the two halves split the total, Math a little ahead; right answers follow each half's score
  const math = Math.min(800, Math.round((score / 2 + 30) / 10) * 10);
  const reading = score - math;
  const rightOf = (half: number, of: number) => Math.round(((half - 200) / 600) * of);
  const left = { reading: 12 - rightOf(reading, 12), math: 10 - rightOf(math, 10) };
  const skills: SkillMove[] = SKILLS.map(([label, subject, total], i) => {
    const key = subject as "reading" | "math";
    const missed = Math.min(total, left[key]);
    left[key] -= missed;
    return {
      skillId: `dev-${i}`,
      label,
      from: 0,
      to: missed ? 1 : 2,
      right: total - missed,
      total,
    };
  });
  const section = (key: string, title: string, subject: "reading" | "math", total: number) => ({
    key,
    title,
    subject,
    right: rightOf(subject === "math" ? math : reading, total),
    total,
  });
  const sections = [
    section("rw", "Reading and Writing", "reading", 12),
    section("math", "Math", "math", 10),
  ];
  // the same answers by the Library's skills, as a real level check keeps them
  const seen = { reading: 0, math: 0 };
  const tested72 = skills.map((k, i) => {
    const subject = SKILLS[i][1] as "reading" | "math";
    const id = (subject === "math" ? MATH72 : RW72)[seen[subject]++];
    return { id, right: k.right, total: k.total };
  });
  return {
    id: "dev",
    kind: "diagnostic",
    title: "Level check",
    scope: null,
    grading: "end",
    startedAt: "2026-12-21T00:00:00Z",
    completedAt: "2026-12-21T00:30:00Z",
    sections: sections.map((x) => ({
      ...x,
      seconds: null,
      breakBefore: false,
      done: true,
      topics: {},
      questions: asked(x.subject, x.total).map(({ q }) => q),
    })),
    current: null,
    reviews: Object.fromEntries(
      sections.flatMap((x) =>
        asked(x.subject, x.total).map(({ sample, q }, i) => {
          // the misses are spread over the section, as many as its count says
          const right =
            Math.floor(((i + 1) * x.right) / x.total) > Math.floor((i * x.right) / x.total);
          return [q.id, { ...sampleReview(sample, { parts: true, right }), questionId: q.id }];
        })
      )
    ),
    answered: 22,
    total: 22,
    result: {
      right: sections[0].right + sections[1].right,
      total: 22,
      sections,
      skills,
      tested72,
      tokens: 0,
      predicted: { reading, math, total: score },
    },
  };
}

export default async function LevelCheckDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = Params.safeParse(await searchParams);
  if (!p.success) notFound();
  return (
    <LevelCheckReport
      user={{ name: "Maya", email: null, free: p.data.plan === "free" }}
      run={fixture(p.data.score)}
      exitHref="/dashboard/student"
    />
  );
}
