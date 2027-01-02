// A tutor's sessions that can't be read fail the student's page. Without them a status that went out would open as one
// to send, and the parents would get it twice. Made-up people.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ client: null as unknown, own: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/portal/student-summary", () => ({
  loadStudentSummary: async () => ({
    ...{ data: { student: { days: 0, sittings: [] } }, weakest: [] },
  }),
}));
vi.mock("./findings-server", () => ({ loadFindings: async () => null }));
vi.mock("./flagged", () => ({ loadFlagged: async () => [] }));
vi.mock("./finished-sets", () => ({ finishedSets: async () => [] }));
vi.mock("@/lib/student/sat-dates", () => ({ readSatDates: async () => null }));
vi.mock("./own-sessions", () => ({ ownSessions: m.own, zoomFor: vi.fn() }));

import { loadStudentView } from "./student";

it("fails the page, and never shows it as if there were none", async () => {
  m.client = memorySupabase({
    users: [{ id: "leo", clerk_id: "c-leo", first_name: "Leo" }],
  }).client;
  m.own.mockRejectedValue(new Error("the sessions could not be read"));
  const caller = {
    kind: "affiliate",
    userId: "priya",
    clerkId: "c-priya",
    zone: "America/Chicago",
  };
  await expect(
    loadStudentView(caller as Parameters<typeof loadStudentView>[0], "c-leo")
  ).rejects.toThrow("the sessions could not be read");
});

it("gives a status the first session that has not begun, and the page the one going on", async () => {
  m.client = memorySupabase({
    users: [{ id: "leo", clerk_id: "c-leo", first_name: "Leo" }],
  }).client;
  const at = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
  const session = (id: string, min: number, missed = false) => ({
    ...{ id, studentId: "leo", start: at(min), end: at(min + 60), minutes: 60, join: null },
    ...{ written: null, sent: false, byHand: null, missed },
  });
  const later = session("later", 2 * 1440);
  m.own.mockResolvedValue([session("on", -30), session("off", 1440, true), later]);
  const caller = {
    kind: "affiliate",
    userId: "priya",
    clerkId: "c-priya",
    zone: "America/Chicago",
  };
  const view = await loadStudentView(caller as Parameters<typeof loadStudentView>[0], "c-leo");
  expect(view?.next?.id).toBe("on");
  expect(view?.code?.next).toEqual({ id: later.id, start: later.start, end: later.end });
  // the clock their status goes by: a zone someone lives in, or none
  for (const [time_zone, zone] of [
    ["America/Denver", "America/Denver"],
    ["UTC", null],
    [null, null],
  ]) {
    const users = [{ id: "leo", clerk_id: "c-leo", first_name: "Leo", time_zone }];
    m.client = memorySupabase({ users }).client;
    const v = await loadStudentView(caller as Parameters<typeof loadStudentView>[0], "c-leo");
    expect(v?.code?.zone).toBe(zone);
  }
});
