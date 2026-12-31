// When a parent hears that their student is behind on what the guarantee needs. Made-up people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import type { GuaranteeView } from "@/lib/guarantee/claim-rules";

const m = vi.hoisted(() => ({ view: null as unknown, planId: "cohort", loads: 0 }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/guarantee/claim-store", () => ({
  loadGuarantee: async () => {
    m.loads++;
    if (m.view === "down") throw new Error("down");
    return m.view;
  },
}));
vi.mock("@/lib/plans", async (real) => ({
  ...(await real<typeof import("@/lib/plans")>()),
  getPlan: async () => ({ planId: m.planId }),
}));

import { TEST_TO_MAKE_UP } from "@/lib/parent/promise";
import { drawMail } from "../mail";
import type { Run } from "./kit";
import { guaranteeBehind } from "./guarantee-behind";

/** Wednesday, February 10, 5:10 pm Central. */
const EVENING = new Date("2027-02-10T23:10:00Z");
const DAY = 86_400_000;
type Behind = GuaranteeView["behind"];
const practice: Behind[number] = {
  key: "practice",
  state: "warn",
  say: "Practice at 81%, 90% needed",
};
const classes: Behind[number] = {
  key: "classes",
  state: "warn",
  say: "No more classes can be missed",
};
const view = (behind: Behind, over = {}) => ({
  plan: "cohort",
  state: "attention",
  behind,
  claim: null,
  afterSat: false,
  ...over,
});

let log: { key: string; mail: string; user_id: string; created_at: string }[];
const run = async (now = EVENING, zone: string | null = "America/Chicago") => {
  const person = { goal_sat_score: null, created_at: "2026-12-01", last_name: null };
  const db = memorySupabase({
    plan_grants: [{ user_id: "clerk_1", plan_id: "cohort", revoked_at: null }],
    users: [
      {
        ...person,
        id: "u1",
        clerk_id: "clerk_1",
        first_name: "Alexandria",
        email: "a@example.com",
        role: "student",
        time_zone: null,
      },
      {
        ...person,
        id: "p1",
        clerk_id: "clerk_p",
        first_name: "Rosalind",
        email: "p@example.com",
        role: "parent",
        time_zone: zone,
      },
    ],
    parent_student_links: [{ parent_user_id: "p1", student_user_id: "u1" }],
    mail_log: log,
  }).client;
  // every run of that hour: a student is read in one of them
  const hour = Math.floor(now.getTime() / 3_600_000) * 3_600_000;
  const out = [];
  for (let i = 0; i < 6; i++)
    out.push(
      ...(await guaranteeBehind({
        db,
        now: new Date(hour + i * 600_000),
        since: "",
      } as unknown as Run))
    );
  return out;
};
const tell = (due: Awaited<ReturnType<typeof run>>, at: Date) =>
  due.forEach((d) =>
    log.push({
      key: `parent/guarantee-behind:${d.about}:${d.userId}`,
      mail: "parent/guarantee-behind",
      user_id: d.userId!,
      created_at: at.toISOString(),
    })
  );

beforeEach(() => {
  log = [];
  Object.assign(m, { view: view([practice]), planId: "cohort", loads: 0 });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("a student behind on the guarantee", () => {
  it("is told to the parent, with what to do about it", async () => {
    m.view = view([classes, practice]);
    const [due] = await run();
    expect(m.loads).toBe(1);
    expect(due).toMatchObject({ userId: "p1", about: "u1:classes+practice-2027-02-07" });
    const { text, subject } = drawMail(due.mail);
    expect(subject).toBe("Alexandria is behind on the guarantee");
    expect(text).toContain("Alexandria can still catch up");
    expect(text).toContain("Practice at 81%, 90% needed");
    expect(text).toContain("Alexandria needs to be at every class that is left.");
    // no order to them, so no numbers
    expect(text).not.toMatch(/^\d+\. /m);
  });

  it("waits for the parent's own early evening, and reads nothing before it", async () => {
    expect(await run(EVENING, "America/New_York")).toEqual([]);
    expect(m.loads).toBe(0);
  });

  it("is told at most once a week, and never the same thing twice", async () => {
    m.view = view([classes]);
    tell(await run(), EVENING);
    m.view = view([classes, practice]);
    expect(await run(new Date(EVENING.getTime() + DAY))).toEqual([]);
    // the next week: practice is new
    const later = new Date(EVENING.getTime() + 7 * DAY);
    const again = await run(later);
    expect(again).toHaveLength(1);
    tell(again, later);
    m.view = view([classes]);
    expect(await run(new Date(later.getTime() + 7 * DAY))).toEqual([]);
  });

  it("says once that a requirement was missed for good, and nothing after", async () => {
    m.view = view(
      [{ key: "classes", state: "missed", say: "3 classes missed, 2 allowed" }, practice],
      { state: "lost" }
    );
    const due = await run();
    const { text, subject } = drawMail(due[0].mail);
    expect(subject).toBe("The guarantee no longer covers Alexandria");
    expect(text).toContain("3 classes missed, 2 allowed");
    expect(text).not.toContain("Practice at");
    expect(text).toContain("guarantee@karmanprep.com");
    tell(due, EVENING);
    expect(await run(new Date(EVENING.getTime() + 8 * DAY))).toEqual([]);
  });

  it("says nothing when all is well, after the SAT, off the plan, or when it could not be read", async () => {
    m.view = view([]);
    expect(await run()).toEqual([]);
    m.view = view([practice], { afterSat: true });
    expect(await run()).toEqual([]);
    // a history the founder weighs by hand, and a week nobody can make up any more
    m.view = view([practice], { byHand: true });
    expect(await run()).toEqual([]);
    m.view = view([{ key: "tests", state: "warn", say: "1 week with no test", over: true }]);
    expect(await run()).toEqual([]);
    // nor while a test missed can no longer be made up, whatever else is behind; one that can still is told
    const test = (say: string): Behind[number] => ({ key: "tests", state: "warn", say });
    m.view = view([test("1 week with no test"), practice]);
    expect(await run()).toEqual([]);
    m.view = view([test(TEST_TO_MAKE_UP)]);
    expect(await run()).toHaveLength(1);
    m.view = "down";
    expect(await run()).toEqual([]);
    Object.assign(m, { view: view([practice]), planId: "free" });
    expect(await run()).toEqual([]);
  });
});
