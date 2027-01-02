import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
const held = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("./db", () => ({ untypedAdmin: () => held.client }));
const plans = vi.hoisted(() => ({ of: vi.fn() }));
vi.mock("@/lib/plans", () => ({ getPlan: plans.of }));
vi.mock("@/lib/plans/request-source", () => ({ requestPlanSource: () => ({}) }));
import { hiddenFromParents, hiddenFromStudent } from "./offers";

/** The plan each student is on, by Clerk id: Free, unless the test says so. */
const FREE = { planId: "free", sources: [] };
const given = (kind: string, planId = "practice") => ({ planId, sources: [{ kind, planId }] });
let on: Record<string, unknown> = {};

const seat = (student: string, school: string, removed: string | null = null) => ({
  id: `${student}-${school}`,
  class_id: `class-${school}`,
  student_user_id: student,
  joined_at: "2026-09-01T00:00:00Z",
  removed_at: removed,
});
const school = (id: string, free_until: string, closed_at: string | null = null) => ({
  id,
  free_until,
  closed_at,
});
let down = "";
beforeEach(() => {
  down = "";
  on = {};
  plans.of.mockImplementation(async (id: string) => on[id] ?? FREE);
  const schools = [
    school("runs", "2027-05-31"),
    school("over", "2027-01-31"),
    school("closed", "2027-05-31", "2027-02-01T00:00:00Z"),
  ];
  held.client = memorySupabase(
    {
      users: ["kid", "late", "shut", "gone", "both", "none"].map((id) => ({
        id,
        clerk_id: `c_${id}`,
        first_name: id,
        last_name: null,
      })),
      schools,
      school_classes: schools.map((s) => ({
        id: `class-${s.id}`,
        school_id: s.id,
        name: s.id,
        archived_at: null,
        meeting: null,
        teacher_user_id: null,
      })),
      school_seats: [
        seat("kid", "runs"),
        seat("late", "over"),
        seat("shut", "closed"),
        seat("gone", "runs", "2027-01-05T00:00:00Z"),
        seat("both", "over"),
        seat("both", "runs"),
      ],
    },
    { fails: (table: string) => table === down }
  ).client;
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const ALL = ["kid", "late", "shut", "gone", "both", "none"];
const hidden = async (at: string) => [...(await hiddenFromParents(ALL, new Date(at))).keys()];

it("offers a parent nothing while a school's time runs, for that child alone", async () => {
  expect(await hidden("2027-03-01T12:00:00Z")).toEqual(["kid", "both"]);
  expect(await hiddenFromParents([])).toEqual(new Map());
});

it("brings a parent's offers back the moment the school's Pro ends, and no sooner", async () => {
  // Pro ends 36 hours after the last day begins in UTC (set_school_time)
  expect(await hidden("2027-06-01T11:59:00Z")).toEqual(["kid", "both"]);
  expect(await hidden("2027-06-01T12:00:00Z")).toEqual([]);
});

it("offers the student nothing for as long as they sit in an open school's class", async () => {
  const said = await Promise.all(ALL.map((id) => hiddenFromStudent(`c_${id}`)));
  expect(ALL.filter((_, i) => said[i])).toEqual(["kid", "late", "both"]);
  expect(await hiddenFromStudent("c_nobody")).toBeNull();
});

it("never takes a failed read for no school", async () => {
  down = "school_seats";
  await expect(hiddenFromParents(["none"])).rejects.toThrow("school seats");
  expect(await hiddenFromStudent("c_none")).toBe("school");
  down = "users";
  expect(await hiddenFromStudent("c_none")).toBe("school");
});

it("offers nothing to an outside tutor's student and their parent, and the usual to a brother or sister", async () => {
  on = { c_none: given("tutor-affiliate"), c_gone: given("admin") };
  expect(await hiddenFromStudent("c_none")).toBe("tutor");
  expect(await hiddenFromStudent("c_gone")).toBeNull();
  expect(await hiddenFromParents(["none", "gone"])).toEqual(new Map([["none", "tutor"]]));
});

it("brings the offers back once the code no longer gives them Pro, and leaves a plan of their own alone", async () => {
  on = { c_none: FREE };
  expect(await hiddenFromStudent("c_none")).toBeNull();
  expect(await hiddenFromParents(["none"])).toEqual(new Map());
  on = {
    c_none: { planId: "pro", sources: [{ kind: "subscription" }, { kind: "tutor-affiliate" }] },
  };
  expect(await hiddenFromStudent("c_none")).toBeNull();
});

it("never takes an unread plan for one that is sold to", async () => {
  plans.of.mockRejectedValue(new Error("down"));
  await expect(hiddenFromParents(["none"])).rejects.toThrow("down");
  expect(await hiddenFromStudent("c_none")).not.toBeNull();
});
