// Variant separation and the exam scripts (scripts/exams). A generated number variant keeps its real
// question's wording, so it must never sit in an exam form beside that question. The exam scripts
// do not separate variant families: they take only original questions, so no generated row (a
// variant included) can enter an exam form or the Practice plan's fixed set. These tests hold that.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/supabase/queries/catalog-question-pool", () => ({
  fetchCatalogQuestionPool: vi.fn(),
}));
vi.mock("@/lib/catalog-practice/supabase-store", () => ({ loadCatalogQuestionEvidence: vi.fn() }));

import { attachMeta, type Meta } from "../../../scripts/exams/bank-pool";

const ROOT = join(__dirname, "..", "..", "..");
const item = (id: string) => ({
  id,
  section: "math" as const,
  domainId: "invented-domain",
  skillId: "invented-skill",
  difficulty: 3,
  format: "multiple-choice" as const,
  family: `text:${id}`,
});
const meta = (id: string, origin: string | null): Meta => ({
  id,
  answer_key_status: "printed_key_used_no_correction",
  answer_verification_status: null,
  pool: "practice",
  origin,
});

describe("exam pools take original questions only", () => {
  it("a generated question, a variant included, is never original; nor a row not read", () => {
    const pool = attachMeta(
      [item("real"), item("variant"), item("unread")],
      new Map([
        ["real", meta("real", "original")],
        ["variant", meta("variant", "generated")],
      ])
    );
    expect(pool.map((p) => [p.id, p.original])).toEqual([
      ["real", true],
      ["variant", false],
      ["unread", false],
    ]);
  });

  it("both exam scripts keep only original questions", () => {
    for (const file of ["scripts/exams/build-forms.ts", "scripts/exams/mark-practice-plan.ts"]) {
      const text = readFileSync(join(ROOT, file), "utf8").replace(/\s+/g, " ");
      expect(text, file).toMatch(/item\.original &&|&& item\.original\b/);
    }
  });

  it("the origin is always read: no fallback that would count every row as original", () => {
    const text = readFileSync(join(ROOT, "scripts/exams/bank-pool.ts"), "utf8");
    expect(text).toContain('"id, answer_key_status, answer_verification_status, pool, origin"');
    expect(text).not.toMatch(
      /columns = "id, answer_key_status, answer_verification_status, pool";/
    );
  });
});
