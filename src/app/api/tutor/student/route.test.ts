// A student's page in the tutor portal: refused to anyone who may not teach them, and read without the words of
// their questions, which are megabytes for a student with much work, but for the page that shows them. Made-up people.
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { MADE_UP, memoryStudent } from "@/test/memory-student";
import { memorySupabase } from "@/test/memory-supabase";

const NOW = Date.now();
const h = vi.hoisted(() => ({
  db: null as unknown,
  caller: null as object | null,
  no: null as string | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db }));
vi.mock("@/lib/tutor-portal/access", async (real) => ({
  ...(await real<object>()),
  tutorCaller: async () => h.caller,
}));
vi.mock("@/lib/tutor-portal/code-student", async (real) => ({
  ...(await real<object>()),
  whyNot: async () => h.no,
}));

import { GET } from "./route";

const tutor = {
  ...{ clerkId: "t", userId: "00000000-0000-4000-8000-0000000000aa", role: "tutor", kind: "staff" },
  ...{ first: "Ana", name: "Ana Cole", email: null, readOnly: false, zone: "America/Chicago" },
};
/** What was asked of the quiz runs. */
let asked: string[] = [];
const open = async (q: string) => {
  const res = await GET(new NextRequest(`https://karman.test/api/tutor/student?${q}`));
  const body = (await res.json()) as {
    ok: boolean;
    error?: string;
    value?: { student: { sittings: { asked: object[] }[] } };
  };
  return { status: res.status, ...body };
};

beforeEach(() => {
  asked = [];
  h.caller = tutor;
  h.no = null;
  h.db = memorySupabase(memoryStudent({ nowMs: NOW }), {
    fails: (table, columns) => (table === "quiz_runs" && asked.push(columns), false),
  }).client;
});

it("is refused to one who is not a tutor, for another's student, and with no student named", async () => {
  h.caller = null;
  expect(await open("student=kid")).toMatchObject({ status: 401, ok: false });
  h.caller = tutor;
  h.no = "This student isn't one of yours.";
  expect(await open("student=kid")).toMatchObject({ ok: false, error: h.no });
  expect(await open("")).toMatchObject({ status: 400, ok: false });
  expect(asked).toEqual([]);
});

it("never reads the questions' words for the page", async () => {
  const r = await open(`student=${MADE_UP.clerkId}`);
  expect(r.ok).toBe(true);
  expect(r.value!.student.sittings.length).toBeGreaterThan(0);
  expect(asked.length).toBeGreaterThan(0);
  expect(asked.filter((c) => c.includes("answered_snapshots"))).toEqual([]);
}, 30_000);

it("counts the same answers with the words and without", async () => {
  const counted = (r: Awaited<ReturnType<typeof open>>) =>
    r.value!.student.sittings.flatMap((s) =>
      s.asked.map((q) => {
        const { id, skill, right, seconds } = q as Record<string, unknown>;
        return { id, skill, right, seconds };
      })
    );
  const light = counted(await open(`student=${MADE_UP.clerkId}`));
  const whole = counted(await open(`student=${MADE_UP.clerkId}&words=1`));
  expect(asked.some((c) => c.includes("answered_snapshots"))).toBe(true);
  expect(light).toEqual(whole);
}, 30_000);
