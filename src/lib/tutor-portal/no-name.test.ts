// A person with no name on file is called what they are: a student "Student", a tutor "Tutor". And a class kept as a
// student's own booking is no session with a status, there or on the student's page. Made-up people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "c-tutor" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (clerkId: string) => ({ clerkId, isImpersonating: false }),
}));
vi.mock("@/lib/supabase/queries/tutor", () => ({ fetchTutorScope: vi.fn() }));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({}));
vi.mock("@/lib/portal/student-summary", () => ({
  loadStudentSummary: async () => ({
    data: { student: { days: 0, sittings: [] }, skills: [] },
    weakest: [],
    weeks: [],
  }),
}));
vi.mock("./findings-server", () => ({ loadFindings: async () => null }));
vi.mock("./flagged", () => ({ loadFlagged: async () => [] }));
vi.mock("./finished-sets", () => ({ finishedSets: async () => [] }));
vi.mock("@/lib/student/sat-dates", () => ({ readSatDates: async () => null }));
vi.mock("./own-sessions", () => ({ ownSessions: async () => [], zoomFor: vi.fn() }));
vi.mock("./links", () => ({ linkReady: () => false, zoomOpenTo: () => false }));

import { actionStatusList } from "@/app/tutor/_portal/status-actions";
import { tutorById, tutorCaller } from "./access";
import { fullNameOr } from "./person-name";
import { loadStudentView } from "./student";

const person = (id: string, role: string, last_name: string | null = null) => ({
  id,
  clerk_id: `c-${id}`,
  role,
  first_name: null,
  last_name,
  email: `${id}.account@example.invalid`,
});

const world = (plan_tier = "private") => {
  const start = Date.now() - 86_400_000;
  m.client = memorySupabase({
    users: [person("tutor", "tutor"), person("kid", "student"), person("kim", "student", "Kim")],
    bookings: [
      {
        id: "b1",
        tutor_id: "tutor",
        student_id: "kid",
        cohort_id: null,
        plan_tier,
        status: "completed",
        scheduled_start: new Date(start).toISOString(),
        scheduled_end: new Date(start + 3_600_000).toISOString(),
      },
    ],
  }).client;
};
beforeEach(() => world());

it("a tutor is Tutor, in what they send too", async () => {
  expect(await tutorCaller()).toMatchObject({ first: "Tutor", name: "Tutor" });
  expect(await tutorById("tutor")).toMatchObject({ first: "Tutor", name: "Tutor" });
});

it("a student is Student on their own page", async () => {
  const caller = (await tutorCaller())!;
  expect(await loadStudentView(caller, "c-kid")).toMatchObject({
    name: "Student",
    first: "Student",
  });
  expect(await loadStudentView(caller, "c-kim")).toMatchObject({ name: "Kim", first: "Kim" });
});

it("a student is Student among the statuses", async () => {
  const list = await actionStatusList();
  expect(list.ok && JSON.stringify(list.value)).toContain('"who":"Student"');
});

it("a class kept as a student's own booking is not among the statuses, nor on the student's page", async () => {
  const seen = async () => [
    JSON.stringify(await actionStatusList()).includes('"b1"'),
    JSON.stringify(await loadStudentView((await tutorCaller())!, "c-kid")).includes('"b1"'),
  ];
  expect(await seen()).toEqual([true, true]);
  world("small_group");
  expect(await seen()).toEqual([false, false]);
});

it("a name of spaces is no name", () => {
  expect(fullNameOr({ first_name: " ", last_name: "" }, "Student")).toBe("Student");
  expect(fullNameOr({ first_name: " Maya ", last_name: "Kim" }, "Student")).toBe("Maya Kim");
  expect(fullNameOr(null, "Student")).toBe("Student");
});
