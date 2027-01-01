import { describe, expect, it } from "vitest";
import type { PdfFacts } from "@/lib/scholarship/pdf-check";
import { correctionSchema, fileFlags, readingFlags, verdictOf, type ReportReading } from "./rules";

const facts = (over: Partial<PdfFacts> = {}): PdfFacts => ({
  loadError: null,
  pageCount: 2,
  encrypted: false,
  producer: "Report Server",
  creator: null,
  creationDate: "2026-10-20T12:00:00.000Z",
  modDate: "2026-10-20T12:00:00.000Z",
  eofCount: 1,
  linearized: false,
  annotationSubtypes: [],
  formFieldCount: 0,
  hasJavaScript: false,
  hasEmbeddedFiles: false,
  text: "College Board SAT Score Report Maya Carter Test date: October 4, 2026 Total Score 1340 Reading and Writing 650 Math 690",
  textError: null,
  ...over,
});
const rec = {
  firstName: "Maya",
  lastName: "Carter",
  declaredTotal: null,
  now: new Date("2026-11-28"),
};

const read: ReportReading = {
  is_sat_score_report: true,
  student_name: "Maya Carter",
  test_date: "2026-10-04",
  total: 1340,
  reading_writing: 650,
  math: 690,
  signs_of_editing: [],
  note: "A clean report.",
};
const ctx = { kind: "before" as const, textTotal: 1340, today: "2026-11-28" };

describe("fileFlags", () => {
  it("passes a clean report with the student's name", () => {
    const { flags, extracted } = fileFlags(facts(), rec);
    expect(flags).toEqual([]);
    expect(extracted.total).toBe(1340);
  });

  it("flags a document app, a later change and typed-on text", () => {
    const codes = fileFlags(
      facts({
        producer: "Microsoft Word",
        modDate: "2026-11-10T09:00:00.000Z",
        annotationSubtypes: ["FreeText"],
      }),
      rec
    ).flags.map((f) => f.code);
    expect(codes).toEqual(
      expect.arrayContaining(["authoring_tool", "modified_after_creation", "text_overlay"])
    );
  });

  it("flags a score that differs from the one given at registration", () => {
    const codes = fileFlags(facts(), { ...rec, declaredTotal: 1400 }).flags.map((f) => f.code);
    expect(codes).toContain("declared_score_mismatch");
  });

  it("leaves out the scholarship's own date window", () => {
    const codes = fileFlags(facts(), rec).flags.map((f) => f.code);
    expect(codes).not.toContain("window_unknown");
  });
});

describe("readingFlags and verdictOf", () => {
  it("passes a clean, recent report that adds up", () => {
    expect(verdictOf(readingFlags(read, ctx))).toBe("looks-real");
  });

  it("flags sections that do not add up", () => {
    const flags = readingFlags({ ...read, total: 1400 }, ctx);
    expect(flags.map((f) => f.code)).toContain("sums");
    expect(verdictOf(flags)).toBe("needs-look");
  });

  it("flags a starting score older than six months, but not a final one", () => {
    const old = { ...read, test_date: "2026-03-01" };
    expect(readingFlags(old, ctx).map((f) => f.code)).toContain("old");
    expect(readingFlags(old, { ...ctx, kind: "after" }).map((f) => f.code)).not.toContain("old");
  });

  it("flags an unread total and what the model saw", () => {
    const codes = readingFlags(
      { ...read, total: null, signs_of_editing: ["Total in another font"] },
      ctx
    ).map((f) => f.code);
    expect(codes).toEqual(expect.arrayContaining(["unread", "model"]));
  });

  it("flags a total that differs from the report's own text", () => {
    const codes = readingFlags(read, { ...ctx, textTotal: 1240 }).map((f) => f.code);
    expect(codes).toContain("disagree");
  });

  it("flags something that is not an SAT score report", () => {
    expect(readingFlags({ ...read, is_sat_score_report: false }, ctx).map((f) => f.code)).toContain(
      "not-report"
    );
  });
});

describe("correctionSchema", () => {
  const ok = {
    id: "6f1c8f62-4a8e-4b8c-9a55-0b1f2e3d4c5b",
    total: 1340,
    readingWriting: 650,
    math: 690,
    testDate: "2026-10-04",
  };
  it("takes scores that add up", () => {
    expect(correctionSchema.safeParse(ok).success).toBe(true);
  });
  it("refuses scores that do not add up or are off the scale", () => {
    expect(correctionSchema.safeParse({ ...ok, total: 1350 }).success).toBe(false);
    expect(correctionSchema.safeParse({ ...ok, math: 695, total: 1345 }).success).toBe(false);
  });
  it("refuses a test day that has not come, and says so", () => {
    const ahead = correctionSchema.safeParse({ ...ok, testDate: "2999-03-06" });
    expect(ahead.error?.issues).toMatchObject([
      { path: ["testDate"], message: "The test date can't be in the future." },
    ]);
  });
});
