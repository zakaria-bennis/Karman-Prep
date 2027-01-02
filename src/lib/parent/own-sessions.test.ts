import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
import { ownSessionsFor } from "./own-sessions";

const now = new Date("2027-01-04T18:00:00Z");
const row = (id: string, starts_at: string, over: object = {}) => ({
  id,
  tutor_user_id: "tutor",
  student_user_id: "kid",
  starts_at,
  minutes: 60,
  join_url: "https://zoom.us/j/1",
  canceled_at: null,
  no_show_at: null,
  ...over,
});
const tables = (removed_at: string | null = null) => ({
  users: [{ id: "tutor", first_name: "Afton" }],
  tutor_affiliates: [{ id: "a1", tutor_user_id: "tutor" }],
  tutor_affiliate_redemptions: [{ affiliate_id: "a1", student_user_id: "kid", removed_at }],
  tutor_own_sessions: [
    row("next", "2027-01-06T22:00:00Z"),
    row("on now", "2027-01-04T17:30:00Z"),
    row("held", "2027-01-02T22:00:00Z"),
    row("missed", "2026-12-30T22:00:00Z", { no_show_at: "2026-12-30T22:20:00Z" }),
    row("off", "2027-01-07T22:00:00Z", { canceled_at: "2027-01-03T00:00:00Z" }),
    row("another tutor's", "2027-01-08T22:00:00Z", { tutor_user_id: "before" }),
    row("another child's", "2027-01-08T22:00:00Z", { student_user_id: "sister" }),
  ],
});
const read = (t: Parameters<typeof memorySupabase>[0]) =>
  ownSessionsFor(memorySupabase(t).client as never, "kid", now);

it("gives a parent the day, the time and the tutor's name, and never the way in", async () => {
  const all = await read(tables());
  expect(all.map((s) => [s.id, s.status, s.with])).toEqual([
    ["missed", "no_show", "Afton"],
    ["held", "completed", "Afton"],
    ["on now", "scheduled", "Afton"],
    ["next", "scheduled", "Afton"],
  ]);
  expect(all.every((s) => s.own)).toBe(true);
  expect(all[3].endsAt).toBe("2027-01-06T23:00:00.000Z");
  expect(JSON.stringify(all)).not.toContain("zoom");
});

it("shows none once the child has left the tutor's code", async () => {
  expect(await read(tables("2027-01-03T00:00:00Z"))).toEqual([]);
});
