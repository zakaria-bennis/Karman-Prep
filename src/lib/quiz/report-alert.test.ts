// A quiz report tells the founder (review of PR 406, 2026-12-17): one alert per report row, with the
// reason, the question's id and the reports page; never the student's name or their free-text note;
// and ten reports in a minute are one email, not ten.
import { beforeEach, describe, expect, it, vi } from "vitest";

const sent = vi.hoisted(() => ({
  claimed: new Set<string>(),
  inserts: [] as { source: string; external_event_id: string; raw_payload: unknown }[],
  emails: [] as { subject: string; lines: string[] }[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      insert: async (row: { source: string; external_event_id: string; raw_payload: unknown }) => {
        const key = `${row.source}/${row.external_event_id}`;
        if (sent.claimed.has(key)) return { error: { code: "23505", message: "taken" } };
        sent.claimed.add(key);
        sent.inserts.push(row);
        return { error: null };
      },
    }),
  }),
}));
vi.mock("@/lib/reserve/notify", () => ({
  tellFounder: async (subject: string, lines: string[]) =>
    void sent.emails.push({ subject, lines }),
  captured: async () => false,
}));
vi.mock("@/lib/integrations/resend/client", () => ({ FROM: "x", resend: {} }));

const { alertQuizReport } = await import("./report-alert");
const { reasonOf } = await import("./report-reasons");

const Q = "11111111-2222-4333-8444-555555555555";
const NOW = 1_797_000_000_000;

beforeEach(() => {
  sent.claimed.clear();
  sent.inserts.length = 0;
  sent.emails.length = 0;
});

describe("a quiz report's alert", () => {
  it("says the reason, the question and the reports page, and nothing of the student", async () => {
    await alertQuizReport(
      { id: "flag_1", questionId: Q, note: "The answer key looks wrong: Maya Johnson thinks C" },
      NOW
    );
    expect(sent.emails).toHaveLength(1);
    const [email] = sent.emails;
    expect(email.subject).toBe("A question was reported: The answer key looks wrong");
    expect(email.lines).toContain(`Question: ${Q}`);
    expect(email.lines.join("\n")).toContain("/admin/bank/reports");
    expect(JSON.stringify(sent.inserts)).not.toContain("Maya");
    expect(email.lines.join("\n")).not.toContain("Maya");
  });

  it("ten reports in a minute: ten alerts kept, one email", async () => {
    for (let i = 0; i < 10; i++)
      await alertQuizReport(
        { id: `flag_${i}`, questionId: Q, note: "Typo or wording" },
        NOW + i * 6000
      );
    expect(sent.emails).toHaveLength(1);
    expect(sent.inserts.filter((r) => r.source === "quiz-report")).toHaveLength(10);
    // kept apart from the payment alerts, and so is the email's claim
    expect(sent.inserts.filter((r) => r.source === "alert-group")).toHaveLength(1);
  });

  it("one alert per report row, however often it is sent; a later window emails again", async () => {
    await alertQuizReport({ id: "flag_1", questionId: Q, note: "Typo or wording" }, NOW);
    await alertQuizReport(
      { id: "flag_1", questionId: Q, note: "Typo or wording" },
      NOW + 20 * 60_000
    );
    expect(sent.inserts.filter((r) => r.source === "quiz-report")).toHaveLength(1);
    await alertQuizReport(
      { id: "flag_2", questionId: Q, note: "Typo or wording" },
      NOW + 20 * 60_000
    );
    expect(sent.emails).toHaveLength(2);
  });

  it("reads the reason a report starts with, or none for a note alone", () => {
    expect(reasonOf("Figure or graph problem")).toBe("Figure or graph problem");
    expect(reasonOf("Something else: the timer froze")).toBe("Something else");
    expect(reasonOf("Choice C is cut off")).toBeNull();
  });
});
