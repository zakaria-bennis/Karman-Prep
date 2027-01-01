import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
const held = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("./db", () => ({ untypedAdmin: () => held.client }));
import { hiddenFromParents, hiddenFromStudent } from "./offers";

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
const hidden = async (at: string) => [...(await hiddenFromParents(ALL, new Date(at)))];

it("offers a parent nothing while a school's time runs, for that child alone", async () => {
  expect(await hidden("2027-03-01T12:00:00Z")).toEqual(["kid", "both"]);
  expect(await hiddenFromParents([])).toEqual(new Set());
});

it("brings a parent's offers back the moment the school's Pro ends, and no sooner", async () => {
  // Pro ends 36 hours after the last day begins in UTC (set_school_time)
  expect(await hidden("2027-06-01T11:59:00Z")).toEqual(["kid", "both"]);
  expect(await hidden("2027-06-01T12:00:00Z")).toEqual([]);
});

it("offers the student nothing for as long as they sit in an open school's class", async () => {
  const said = await Promise.all(ALL.map((id) => hiddenFromStudent(`c_${id}`)));
  expect(ALL.filter((_, i) => said[i])).toEqual(["kid", "late", "both"]);
  expect(await hiddenFromStudent("c_nobody")).toBe(false);
});

it("never takes a failed read for no school", async () => {
  down = "school_seats";
  await expect(hiddenFromParents(["none"])).rejects.toThrow("school seats");
  expect(await hiddenFromStudent("c_none")).toBe(true);
  down = "users";
  expect(await hiddenFromStudent("c_none")).toBe(true);
});
