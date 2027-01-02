// The founder's daily email about classes not marked as set up names only what is on the class's page.
import { expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ send: vi.fn(async (_: { subject: string; html: string }) => ({})) }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/observability/cron", () => ({
  withCronInstrumentation: (_: string, run: unknown) => run,
}));
vi.mock("@/lib/security/cron-secret", () => ({ fromOurCron: () => true }));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "a@example.com",
  resend: { emails: { send: t.send } },
}));
vi.mock("@/lib/supabase/queries/cohorts", () => ({
  listCohortsNeedingSetup: async () => [
    {
      ...{ id: "k", name: "Made-up class", tier: "small_group", sat_date: "2027-03-06" },
      ...{ created_at: "2027-01-01T00:00:00Z", tutor_email: "t@example.com" },
    },
  ],
}));
import { POST } from "./route";

it("sends the founder to the button that is there", async () => {
  vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "a@example.com");
  await POST(new Request("https://example.com") as never);
  const { subject, html } = t.send.mock.calls[0][0];
  expect(subject).toBe("[Karman] 1 cohort not marked as set up");
  expect(html).toContain("<strong>Mark set up</strong>");
  expect(html).not.toMatch(/Cal\.com|event-type|Mark setup complete|Needs setup|banner/);
});
