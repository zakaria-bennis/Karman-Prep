import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";

/** The admin pages' own figures and long lists on a launch day, when a read stops at 1,000 rows. */
const m = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  down: null as string | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase(m.tables, { fails: (table) => table === m.down }).client;
  return { createAdminClient: () => db };
});
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
  usePathname: () => "/admin",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/admin/portal/guard", () => ({ adminPage: async () => ({}) }));
vi.mock("@/lib/admin/money/load", () => ({
  loadRevenueOrNull: async () => ({ subs: [], purchases: [], refunds: [] }),
}));
vi.mock("@/lib/admin/money/made-up", () => ({ readMadeUp: async () => () => false }));
vi.mock("@/lib/scholarship/queries", () => ({ listClaimsForAdmin: async () => [] }));
vi.mock("@/lib/pro-guarantee/store", () => ({ adminClaims: async () => [] }));
// as the store hands them over: the newest two hundred
vi.mock("@/lib/score-reports/store", () => ({
  adminReports: async () =>
    Array.from({ length: 200 }, (_, i) => ({
      id: String(i),
      kind: "before",
      total: 1200,
      flags: [],
      uploadedAt: "2027-01-01T00:00:00Z",
      reviewVerdict: "real",
    })),
}));
vi.mock("../claims/ReportVerdict", () => ({ default: () => null }));
vi.mock("../claims/ProClaimDecision", () => ({ default: () => null }));
vi.mock("../people/[id]/StartSet", () => ({ StartSet: () => null }));
vi.mock("../schools/NewSchool", () => ({ NewSchool: () => null }));
vi.mock("@/lib/admin/school-requests", () => ({
  loadSchoolRequests: async () => ({ rows: [] }),
  loadSchoolsOnFile: async () => ({
    rows: ["Big", "Small"].map((name) => ({
      id: name.toLowerCase(),
      name: `${name} School`,
      until: "2027-06-30",
      standing: "paid",
      closedAt: null,
      createdAt: "2026-12-01T12:00:00Z",
      admins: [],
      invited: [],
    })),
  }),
}));

import ClaimsPage from "../claims/page";
import { Due, Ledger } from "../money/tabs";
import SchoolsPage from "../schools/page";
import { First } from "./First";
import { shownOf } from "./shown";

const NOW = Date.parse("2027-01-10T18:00:00Z");
const many = (n: number, one: (i: number) => Record<string, unknown>) =>
  Array.from({ length: n }, (_, i) => ({ id: String(i).padStart(5, "0"), ...one(i) }));
const asks = (tab?: string) => ({ searchParams: Promise.resolve(tab ? { tab } : {}) });
/** The words of a page, one space between. */
const words = (page: React.ReactNode) =>
  renderToStaticMarkup(page)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

beforeEach(() => {
  for (const k of Object.keys(m.tables)) delete m.tables[k];
  m.down = null;
});

it("says how many a long list shows, and nothing when it shows them all", () => {
  expect(words(<First n={200} of={1212} />)).toContain("The first 200 of 1,212 are shown.");
  expect(words(<First n={50} of={null} />)).toContain("The first 50 are shown.");
  expect(words(<First n={12} of={12} />)).toBe("");
  expect(words(<First n={0} of={null} />)).toBe("");
});

it("offers the next ones, of the same list", () => {
  const link = renderToStaticMarkup(<First n={200} of={275} path="/admin/people?q=zoe" />);
  expect(link).toContain("Show 75 more");
  expect(link).toContain('href="/admin/people?q=zoe&amp;show=400"');
  expect([undefined, "400", "450", "-5", "x", "1e99"].map((x) => shownOf(x))).toEqual([
    200, 400, 400, 200, 200, 20_000,
  ]);
});

it("Schools: every seat, and the last school's own", async () => {
  m.tables.school_seats = many(2007, (i) => ({
    school_id: i < 1969 ? "big" : "small",
    removed_at: null,
  }));
  const said = words(await SchoolsPage(asks()));
  expect(said).toContain("2,007");
  expect(said).toContain("38 seats");
  m.down = "school_seats";
  expect(words(await SchoolsPage(asks()))).not.toContain("0 seats");
});

it("Claims: counts every report to check, and says the list stops", async () => {
  m.tables.score_reports = many(260, () => ({ reviewed_at: null }));
  const said = words(await ClaimsPage(asks("reports")));
  expect(said).toMatch(/Reports to check 260|260 Reports to check/);
  expect(said).toContain("The first 200 of 260 are shown.");
});

it("Money, due: every renewal and what they come to, never $0 for a failed read", async () => {
  const renew = { plan_id: "pro", billing_term: "month", status: "active" };
  m.tables.subscriptions = many(1500, (i) => ({
    ...renew,
    user_id: `user_${i}`,
    cancel_at_period_end: false,
    cancel_at: null,
    current_period_end: "2027-01-20T00:00:00Z",
  }));
  const said = words(await Due({ now: NOW }));
  expect(said).toContain("1,500");
  expect(said).toContain("The first 150 of 1,500 are shown.");
  m.down = "subscriptions";
  expect(words(await Due({ now: NOW }))).toContain("The money could not be read");
});

it("Money, ledger: says the alerts go on", async () => {
  m.tables.webhook_events = many(1300, () => ({
    source: "billing-alert",
    event_type: "sale",
    received_at: "2027-01-10T00:00:00Z",
    raw_payload: { subject: "SALE: Pro" },
  }));
  expect(words(await Ledger({ now: NOW }))).toContain("The first 150 of 1,300 are shown.");
});
