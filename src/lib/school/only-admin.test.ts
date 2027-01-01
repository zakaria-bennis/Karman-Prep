// The only administrator of a school that is paid by invoice cannot go, though nobody else is in it yet.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
vi.mock("server-only", () => ({}));
import { onlySchoolAdmin } from "./only-admin";

const school = (time: object, more: object = {}) =>
  memorySupabase({
    school_members: [{ school_id: "s", user_id: "u", role: "admin" }],
    school_seats: [],
    schools: [{ id: "s", free_until: "2099-01-01", paid_at: null, closed_at: null, ...time }],
    ...more,
  }).client as never;

it("keeps the only administrator of a paid school, though nobody else is in it yet", async () => {
  expect(await onlySchoolAdmin(school({ paid_at: "2027-01-01T00:00:00Z" }), "u")).toBe(true);
});

it("lets them go when nobody uses the school and nothing is paid, or its time is over", async () => {
  const paid_at = "2026-01-01T00:00:00Z";
  expect(await onlySchoolAdmin(school({}), "u")).toBe(false);
  expect(await onlySchoolAdmin(school({ paid_at, free_until: "2026-06-01" }), "u")).toBe(false);
  expect(await onlySchoolAdmin(school({ paid_at, closed_at: paid_at }), "u")).toBe(false);
});

it("lets them go when another administrator stays", async () => {
  const two = ["u", "v"].map((user_id) => ({ school_id: "s", user_id, role: "admin" }));
  const db = school({ paid_at: "2027-01-01T00:00:00Z" }, { school_members: two });
  expect(await onlySchoolAdmin(db, "u")).toBe(false);
});
