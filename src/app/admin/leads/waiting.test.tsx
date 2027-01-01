// The number beside Leads in the menu is on the page, taken apart. Invented people.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase(m.tables).client;
  return { createAdminClient: () => db };
});
vi.mock("next/font/local", () => ({ default: () => ({ variable: "", className: "" }) }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
  usePathname: () => "/admin/leads",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/admin/portal/guard", () => ({ adminPage: async () => ({}) }));
vi.mock("@/lib/admin/crm/load", () => ({
  loadCrm: async () => ({
    contacts: Array.from({ length: 450 }, (_, i) => ({
      id: `l-${i}`,
      name: `Lead ${i}`,
      email: null,
      accounts: [],
      sources: [],
      stage: "lead",
      lastActivity: null,
    })),
  }),
}));
vi.mock("@/lib/parent/messages", () => ({ listFamilies: async () => [] }));
vi.mock("@/lib/tutor-parent/server", () => ({ supportNotes: async () => [] }));
vi.mock("@/lib/admin/portal/needs-read", () => ({ readTriage: async () => [] }));
vi.mock("@/lib/admin/portal/inbox", () => ({ inboxOf: () => [], waitingCount: () => 11 }));
vi.mock("@/lib/admin/portal/to-place", () => ({ seatsToPlace: async () => [] }));
vi.mock("@/lib/admin/portal/private", () => ({ waitingForTutor: async () => [] }));
vi.mock("@/lib/admin/portal/workshops", () => ({ workshopsToSet: async () => ({ list: [] }) }));

import { callsWaiting } from "@/lib/admin/portal/waiting";
import LeadsPage from "./page";

const page = async (ask: Record<string, string> = {}) =>
  renderToStaticMarkup(await LeadsPage({ searchParams: Promise.resolve(ask) }));
const words = (html: string) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");

it("says who waits: the messages, and the calls and applications on Today", async () => {
  const lead = (id: string, source: string) => ({ id, source, updated_at: "2026-12-30T10:00:00Z" });
  m.tables.marketing_leads = [
    lead("1", "private"),
    lead("2", "cohort-march-2027"),
    lead("3", "private"),
    lead("4", "newsletter"),
  ];
  // one of them he marked done on Today
  m.tables.admin_activity = [
    { id: "a", action: "settled", subject: "call:3", at: "2026-12-31T10:00:00Z" },
  ];
  expect(await callsWaiting()).toBe(2);
  expect(words(await page())).toContain(
    "Waiting on you: 13. Calls and applications, on Today: 2. Messages: 11."
  );
});

it("goes past the first two hundred, and keeps the stage and the search", async () => {
  const first = await page({ stage: "lead", q: "lead" });
  expect(first).toContain("The first 200 of 450 are shown.");
  expect(first).toContain('href="/admin/leads?stage=lead&amp;q=lead&amp;show=400"');
  const more = await page({ stage: "lead", show: "400" });
  expect(more.match(/href="\/admin\/crm\//g)).toHaveLength(400);
  expect(more).toContain("Show 50 more");
});
