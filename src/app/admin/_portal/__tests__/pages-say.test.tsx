// What a person's page, the People list and a class's page say, drawn from rows. Invented people.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
vi.mock("next/font/local", () => ({ default: () => ({ className: "", variable: "" }) }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
  usePathname: () => "/admin",
  useSearchParams: () => new URLSearchParams(),
  notFound: () => {
    throw new Error("not found");
  },
}));
vi.mock("@/lib/admin/portal/guard", () => ({ adminPage: async () => ({}) }));
vi.mock("@/lib/homework/queries", async (real) => ({
  ...(await real<object>()),
  fetchHomeworkForStudent: async () => [],
}));
vi.mock("@/lib/guarantee/official-start", async (real) => {
  const r = await real<typeof import("@/lib/guarantee/official-start")>();
  return {
    ...r,
    loadOfficialStart: async () => ({
      ...r.NO_START,
      start: { id: "s", score: 1140, source: "placement", at: "2026-12-01T18:00:00Z" },
    }),
    loadOfficialStarts: async (_: unknown, ids: string[]) =>
      new Map(ids.map((id) => [id, { ...r.NO_START, start: { score: 1140 } }])),
  };
});

import ClassPage from "../../cohorts/[id]/page";
import PeoplePage from "../../people/page";
import PersonPage from "../../people/[id]/page";
import { historyOf, lastSeen } from "@/lib/admin/crm/history";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const [MAYA, TIA, CLASS, SCHOOL, ADMIN] = [1, 2, 3, 4, 5].map(id);
const words = (page: React.ReactNode) =>
  renderToStaticMarkup(page)
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ");
const at = (who: string) => ({ params: Promise.resolve({ id: who }) });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.down = null;
  for (const k of Object.keys(m.tables)) delete m.tables[k];
  const joined = { created_at: "2026-11-01T00:00:00Z", last_name: null };
  Object.assign(m.tables, {
    users: [
      {
        id: MAYA,
        clerk_id: "c_maya",
        role: "student",
        first_name: "Maya",
        email: "m@example.com",
        ...joined,
      },
      {
        id: TIA,
        clerk_id: "c_tia",
        role: "tutor",
        first_name: "Tia",
        email: "t@example.com",
        ...joined,
      },
    ],
    cohorts: [
      {
        id: CLASS,
        name: "Tuesday",
        status: "forming",
        max_size: 6,
        sat_date: "2099-03-14",
        ended_at: null,
        archived_at: null,
        setup_completed_at: null,
        tutor_user_id: TIA,
        created_at: "2026-11-01T00:00:00Z",
      },
    ],
    cohort_members: [
      { cohort_id: CLASS, user_id: MAYA, joined_at: "2026-11-02T00:00:00Z", left_at: null },
    ],
    plan_grants: [
      {
        id: "g",
        user_id: "c_maya",
        plan_id: "cohort",
        source: "admin",
        source_ref: ADMIN,
        starts_at: "2026-12-01T10:00:00Z",
        created_at: "2026-12-01T10:00:00Z",
        expires_at: null,
        revoked_at: null,
      },
    ],
    admin_activity: [
      {
        at: "2026-12-01T10:00:01Z",
        admin_id: ADMIN,
        action: "plan given",
        subject: `person:${MAYA}`,
        words: "Gave Maya Cohort. Why: She tests the class pages",
      },
    ],
    exam_responses: [
      { id: "1", student_id: "c_maya", answer: "A", updated_at: new Date().toISOString() },
    ],
    schools: [{ id: SCHOOL, name: "Cedar Hill High" }],
    school_members: [
      { school_id: SCHOOL, user_id: TIA, role: "teacher", created_at: "2026-11-01T00:00:00Z" },
    ],
  });
});

describe("a person's page", () => {
  it("says why a plan was given, the scores in one style, and when they last practiced", async () => {
    const said = words(await PersonPage(at(MAYA)));
    expect(said).toContain("Given by you: She tests the class pages");
    expect(said).toMatch(/Started at 1140, target 1\d{3}\. No predicted score yet\./);
    expect(said).not.toContain("Predicted –");
    expect(said).not.toMatch(/Last practice\s+Not yet/);
  });

  it("calls a school's teacher what they are, with the school", async () => {
    const said = words(await PersonPage(at(TIA)));
    expect(said).toContain("Teacher");
    expect(said).toContain("Cedar Hill High");
    expect(said).toMatch(/^ T Tia Teacher See/); // and not Tutor beside it
    m.tables.school_members[0].role = "admin";
    expect(words(await PersonPage(at(TIA)))).toContain("School administrator");
  });
});

it("People says it did not load, never that nobody is here", async () => {
  m.down = "users";
  const said = words(await PeoplePage({ searchParams: Promise.resolve({}) }));
  expect(said).not.toContain("Nobody here yet");
  expect(said).toContain("This didn't load.");
});

it("People calls a school's teacher what they are", async () => {
  const said = words(await PeoplePage({ searchParams: Promise.resolve({}) }));
  expect(said).toMatch(/ Tia t@ example \.com Teacher /);
});

describe("a class's page", () => {
  it("says what is not there yet, and offers to add a student", async () => {
    const said = words(await ClassPage(at(CLASS)));
    expect(said).toContain("No attendance yet");
    expect(said).not.toContain("Not yet");
    expect(said).toContain("Not set up: no class days");
    expect(renderToStaticMarkup(await ClassPage(at(CLASS)))).toContain("Add a student by email");
    expect(said).not.toContain("Bring back");
  });

  it("once closed, offers to bring it back and nothing else", async () => {
    m.tables.cohorts[0].archived_at = "2026-12-20T00:00:00Z";
    m.tables.cohort_members = [];
    const page = renderToStaticMarkup(await ClassPage(at(CLASS)));
    expect(page).toContain("Bring back");
    expect(page).not.toMatch(/Add a student|[Ss]et up|Add class days|Add the class days/);
  });
});

describe("a contact's history", () => {
  const events = [
    { at: "2026-12-30T10:00:00Z", kind: "note" as const, title: "Note" },
    { at: "2026-12-20T10:00:00Z", kind: "form" as const, title: "Sent a form" },
    { at: "2027-02-01T10:00:00Z", kind: "form" as const, title: "Later" },
  ];
  it("sees them when they did something, never when he wrote a note", () => {
    const now = Date.parse("2026-12-31T00:00:00Z");
    expect(lastSeen(events, now)).toBe("2026-12-20T10:00:00Z");
    expect(lastSeen(events.slice(0, 1), now)).toBeNull();
  });

  it("holds every change of stage, owner and tag", async () => {
    const line = (time: string, action: string, said: string) => ({
      at: time,
      admin_id: ADMIN,
      action,
      subject: `contact:u-${MAYA}`,
      words: said,
    });
    m.tables.admin_activity = [
      line("2026-12-21T10:00:00Z", "contact stage", "Moved to Talking: Maya"),
      line("2026-12-22T10:00:00Z", "contact tag", "Tag vip added: Maya"),
      { ...line("2026-12-23T10:00:00Z", "contact tag", "Other"), subject: "contact:u-other" },
    ];
    const stage = { at: "2026-12-21T10:00:00Z", kind: "stage" as const, title: "Stage" };
    const all = await historyOf({ ids: [`u-${MAYA}`, "l-1"], events: [...events, stage] });
    expect(all.map((e) => e.title)).toEqual([
      "Later",
      "Note",
      "Tag vip added",
      "Moved to Talking",
      "Sent a form",
    ]);
  });
});
