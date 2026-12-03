import { describe, expect, it, vi } from "vitest";

/** 375 M2: a variant missed in a set shows in the Mistake Log under its real question's skill.
 *  Invented question text; the real question's id comes from no bank row. */
const REAL = "00000000-0000-4000-8000-0000000000aa";
const VARIANT = "ffffffff-0000-4000-8000-000000000001";

vi.mock("server-only", () => ({}));
// which answered questions are variants (variant-source.ts)
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const q = {
        select: () => q,
        filter: () => q,
        in: () => q,
        then: (ok: (r: unknown) => unknown) =>
          Promise.resolve({
            data: [
              {
                id: VARIANT,
                origin: "generated",
                generator: { checks: { source_id: REAL, variant_family: `vf:${REAL}` } },
              },
            ],
            error: null,
          }).then(ok),
      };
      return q;
    },
  }),
}));

import { approvedCatalogEvidence, catalogQuestion } from "../../../tests/fixtures/approved-catalog";
import { buildCatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { catalogQuestionPayloadHash } from "@/lib/question-bank/catalog-question-scope";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { loadSittings } from "./mistakes";

const [HOME, OTHER] = [SKILLS72[0].id, SKILLS72[1].id];

function fakeDb(snapshot: unknown) {
  const tables: Record<string, unknown[]> = {
    catalog_practice_sessions: [],
    student_saved_questions: [],
    quiz_runs: [
      {
        id: "run-1",
        kind: "practice-set",
        form: { play: { mode: "set" } },
        snapshots: [snapshot],
        started_at: "2026-12-02T10:00:00Z",
        result: null,
        quiz_run_responses: [
          {
            question_id: VARIANT,
            skill_id: "ma-skill-linear-equations-in-one-variable",
            student_answer: "B",
            is_correct: false,
            response_time_seconds: 30,
            answered_at: "2026-12-02T10:01:00Z",
            ordinal: 0,
          },
        ],
      },
    ],
    // the variant is tagged for the skill it was generated for; its real question elsewhere
    question_skills72: [
      { question_id: REAL, skill_id: HOME },
      { question_id: VARIANT, skill_id: OTHER },
    ],
  };
  return {
    from: (table: string) => {
      const state: { ids?: string[] } = {};
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        limit: () => q,
        in: (_c: string, ids: string[]) => ((state.ids = ids), q),
        then: (ok: (r: unknown) => unknown) => {
          let data = tables[table] ?? [];
          if (table === "question_skills72")
            data = data.filter((r) =>
              state.ids?.includes((r as { question_id: string }).question_id)
            );
          return Promise.resolve({ data, error: null }).then(ok);
        },
      };
      return q;
    },
  };
}

describe("the Mistake Log", () => {
  it("files a missed variant under its real question's skill", async () => {
    const question = {
      ...catalogQuestion(VARIANT),
      question_text: "Invented question: what is 2 plus 3?",
    } as unknown as QuizQuestionWithChoices;
    const evidence = approvedCatalogEvidence("stable-variant");
    evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(question);
    const snapshot = buildCatalogDeliverySnapshot(question, evidence);
    const sittings = await loadSittings(fakeDb(snapshot) as never, "user_invented", () => 0);
    const asked = sittings.flatMap((s) => s.asked);
    // the log names a skill by its name
    expect(asked.map((a) => [a.questionId, a.skill])).toEqual([[VARIANT, SKILLS72[0].name]]);
  });
});
