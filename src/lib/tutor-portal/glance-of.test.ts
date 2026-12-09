import { describe, expect, it, vi } from "vitest";

/** The tutor's exam glance skips a result missing a section instead of failing the student page
 *  (before, examGlance read before.reading.score and threw on the older exam). Invented results. */
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: () => undefined }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));

import type { ExamResult } from "@/lib/exams/result";
import { glanceOf } from "./student";

const section = (score: number) => ({ score, right: 30, scored: 50 });
const exam = (total: number, sections = true) =>
  ({
    form: 1,
    total,
    improvement: null,
    ...(sections ? { reading: section(total / 2), math: section(total / 2) } : {}),
  }) as unknown as ExamResult;

describe("the tutor's exam glance", () => {
  it("compares the latest scored exam with the one before", () => {
    const g = glanceOf([
      { completed_at: "2026-11-27T15:00:00Z", result: exam(1200) },
      { completed_at: "2026-11-20T15:00:00Z", result: exam(1100) },
    ]);
    expect(g).toMatchObject({ total: 1200, change: 100 });
  });

  it("leaves out an older exam missing a section, never throwing", () => {
    const g = glanceOf([
      { completed_at: "2026-11-27T15:00:00Z", result: exam(1200) },
      { completed_at: "2026-11-20T15:00:00Z", result: exam(1100, false) },
    ]);
    expect(g).toMatchObject({ total: 1200, change: null });
  });

  it("reads a latest exam missing a section as not yet scored", () => {
    const g = glanceOf([
      { completed_at: "2026-11-27T15:00:00Z", result: exam(1200, false) },
      { completed_at: "2026-11-20T15:00:00Z", result: exam(1100) },
    ]);
    expect(g).toMatchObject({ total: 1100, change: null });
  });
});
