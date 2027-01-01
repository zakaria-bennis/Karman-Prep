import { describe, expect, it, vi } from "vitest";

/** 375 M2: a variant missed in a set shows in the Mistake Log under its real question's skill, from
 *  the origin joined on the sittings' own read (no other read). Invented question text; the real
 *  question's id comes from no bank row. */
const REAL = "00000000-0000-4000-8000-0000000000aa";
const VARIANT = "ffffffff-0000-4000-8000-000000000001";

vi.mock("server-only", () => ({}));

import { approvedCatalogEvidence, catalogQuestion } from "../../../tests/fixtures/approved-catalog";
import { buildCatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { catalogQuestionPayloadHash } from "@/lib/question-bank/catalog-question-scope";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { lastSetOn } from "@/app/dashboard/student/_portal/mistakeLogData";
import { loadSittings } from "./mistakes";

const [HOME, OTHER] = [SKILLS72[0].id, SKILLS72[1].id];

const reads: string[] = [];
function fakeDb(snapshot: unknown, scope?: string) {
  const tables: Record<string, unknown[]> = {
    catalog_practice_sessions: [],
    student_saved_questions: [],
    quiz_runs: [
      {
        id: "run-1",
        kind: "practice-set",
        scope,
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
            // the join on this same read (variant-source.ts QUESTION_ORIGIN)
            quiz_questions: {
              origin: "generated",
              checks: { source_id: REAL, variant_family: `vf:${REAL}` },
            },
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
      reads.push(table);
      const state: { ids?: string[] } = {};
      const q = {
        select: () => q,
        eq: () => q,
        not: () => q,
        lt: () => q,
        lte: () => q,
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

const asSnapshot = () => {
  const question = {
    ...catalogQuestion(VARIANT),
    question_text: "Invented question: what is 2 plus 3?",
  } as unknown as QuizQuestionWithChoices;
  const evidence = approvedCatalogEvidence("stable-variant");
  evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(question);
  return buildCatalogDeliverySnapshot(question, evidence);
};

describe("the Mistake Log", () => {
  it("files a missed variant under its real question's skill", async () => {
    const snapshot = asSnapshot();
    const sittings = await loadSittings(fakeDb(snapshot) as never, "user_invented", () => 0);
    const asked = sittings.flatMap((s) => s.asked);
    // the log names a skill by its name
    expect(asked.map((a) => [a.questionId, a.skill])).toEqual([[VARIANT, SKILLS72[0].name]]);
    // nothing read the bank to find which answers are variants
    expect(reads).not.toContain("quiz_questions");
  });

  // A set on one of the 12 newest skills was named after, and found only under, the older skill its questions
  // are still filed under, so its own page said "Last set: None yet" (gap G169, 2026-12-30)
  it("names a set for the skill it was started for, and that skill's page finds it", async () => {
    const newest = SKILLS72.find((s) => s.id === "m-meaning-linear")!;
    const db = fakeDb(asSnapshot(), `set72:${newest.id}`);
    const sittings = await loadSittings(db as never, "user_invented", () => 0);
    expect(sittings[0]).toMatchObject({ name: newest.name, setOn: newest.name });
    expect(lastSetOn(newest.name, sittings)?.asked).toHaveLength(1);
    // the one still going on is no last set: the one before it is
    expect(lastSetOn(newest.name, sittings, 1)).toBeNull();
    const before = { ...sittings[0], id: "before" };
    expect(lastSetOn(newest.name, [sittings[0], before], 1)?.id).toBe("before");
    // the skill its question is filed under had no set of its own
    expect(lastSetOn(SKILLS72[0].name, sittings)).toBeNull();
  });

  it("says when a quiz was worked on, not when it was made ready", async () => {
    const days: string[] = [];
    const [sitting] = await loadSittings(
      fakeDb(asSnapshot()) as never,
      "user_invented",
      (at) => (days.push(at), 0)
    );
    // made at 4:00 AM Central, its first answer a minute after
    expect(sitting).toMatchObject({ at: 4 * 60 + 1, began: "2026-12-02T10:00:00Z" });
    expect(days).toContain("2026-12-02T10:01:00Z");
  });

  it("shows a question with no tag under the skill its quiz asked it for", async () => {
    const snapshot = asSnapshot() as unknown as { binding: { catalogSkillId?: string } };
    delete snapshot.binding.catalogSkillId;
    const db = fakeDb(snapshot);
    const untagged = {
      from: (table: string) =>
        table === "question_skills72"
          ? {
              select: () => ({
                in: () => Promise.resolve({ data: [], error: null }),
              }),
            }
          : db.from(table),
    };
    const sittings = await loadSittings(untagged as never, "user_invented", () => 0);
    expect(sittings.flatMap((s) => s.asked)).toHaveLength(1);
  });
});
