// On the day the scores come out, only a student whose portal takes the report is asked for it. Made-up people.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ phase: {} as Record<string, string> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/guarantee/late-buyers", () => ({ lateBuyers: async () => new Set() }));
vi.mock("@/lib/pro-guarantee/store", () => ({
  loadProGuarantee: async (id: string) => ({ standing: { phase: t.phase[id] } }),
}));
import { memorySupabase } from "@/test/memory-supabase";
import { drawMail } from "../mail";
import type { Run } from "./kit";
import { parentScoresOut, studentScoresOut } from "./scores";

// March 19, noon Central: the scores of March 6 are out
const now = new Date("2027-03-19T17:00:00Z");
const NAMES = ["cora", "pia", "early", "fay"];
const person = (id: string) => ({
  ...{ id, clerk_id: `c_${id}`, first_name: id[0].toUpperCase() + id.slice(1), last_name: null },
  ...{ email: `${id}@example.com`, time_zone: "America/Chicago", role: "student" },
});
let run: Run;
beforeEach(() => {
  t.phase = { c_pia: "ready", c_early: "working" };
  const { client } = memorySupabase({
    users: [...NAMES, ...NAMES.map((n) => `${n}-mom`)].map(person),
    student_test_dates: NAMES.map((n) => ({
      ...{ user_id: n, test_date: "2027-03-06", removed_at: null },
    })),
    plan_grants: [
      {
        ...{ id: "g", user_id: "c_cora", plan_id: "cohort", revoked_at: null },
        starts_at: "2027-01-04",
      },
    ],
    pro_guarantees: ["pia", "early"].map((n) => ({
      ...{ id: `s_${n}`, student_clerk_id: `c_${n}`, voided_at: null },
    })),
    parent_student_links: NAMES.map((n) => ({ parent_user_id: `${n}-mom`, student_user_id: n })),
    parent_invites: [],
  });
  run = { db: client, now, since: "" } as unknown as Run;
});
const said = async (read: typeof studentScoresOut) =>
  Object.fromEntries((await read(run)).map((d) => [d.userId, drawMail(d.mail).text]));

it("asks a student for the report only where a page takes it", async () => {
  const to = await said(studentScoresOut);
  expect(Object.keys(to).sort()).toEqual(["cora", "pia"]);
  expect(to.cora).toContain("folder=sat");
  expect(to.pia).toContain("folder=guarantee");
});

it("tells every parent, and sends only some of them to a page for it", async () => {
  const to = await said(parentScoresOut);
  expect(Object.keys(to).sort()).toEqual(["cora-mom", "early-mom", "fay-mom", "pia-mom"]);
  expect(to["cora-mom"]).toContain("under Settings, Guarantee, by May 5");
  expect(to["pia-mom"]).toContain("under Settings, Guarantee. If");
  for (const who of ["early-mom", "fay-mom"]) expect(to[who]).not.toContain("Settings");
});
