// Who may check connections and hold a private calendar link.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  caller: null as null | Record<string, unknown>,
  check: vi.fn(),
  read: vi.fn(),
  make: vi.fn(async () => "T".repeat(43)),
  reset: vi.fn(async () => "N".repeat(43)),
  remove: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: async () => m.caller,
  tutorWriter: async () => (!m.caller ? "Sign in." : m.caller.readOnly ? "Viewing." : m.caller),
}));
vi.mock("@/lib/tutor-connections/server", () => ({
  checkConnections: m.check,
  connectionsOf: m.read,
}));
vi.mock("@/lib/calendar-feed/server", () => ({
  getOrCreateFeedToken: m.make,
  resetFeedToken: m.reset,
  removeFeedToken: m.remove,
}));
import { actionAppleLink, actionCheckConnections } from "./connection-actions";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://karmanprep.com");
  m.caller = { userId: "priya", role: "affiliate_tutor", kind: "affiliate", readOnly: false };
  m.check.mockResolvedValue([]);
  m.read.mockResolvedValue([]);
});

it("a tutor's own link only: none for a visitor, an admin, or someone viewing as them", async () => {
  expect(await actionAppleLink({ do: "show" })).toMatchObject({
    ok: true,
    value: { open: `webcal://karmanprep.com/api/calendar/feed/${"T".repeat(43)}.ics` },
  });
  expect(m.make).toHaveBeenCalledWith("priya");
  await actionAppleLink({ do: "off" });
  expect(m.remove).toHaveBeenCalledWith("priya");
  vi.clearAllMocks();
  for (const caller of [null, { ...m.caller, readOnly: true }, { ...m.caller, role: "admin" }]) {
    m.caller = caller;
    for (const what of ["show", "reset", "off"] as const)
      expect((await actionAppleLink({ do: what })).ok).toBe(false);
  }
  expect((await actionAppleLink({ do: "all" as never })).ok).toBe(false);
  expect(m.make).not.toHaveBeenCalled();
  expect(m.reset).not.toHaveBeenCalled();
  expect(m.remove).not.toHaveBeenCalled();
});

it("asks at most every five minutes, sooner when they are back from mending one; viewing asks no one", async () => {
  await actionCheckConnections({ again: false });
  expect(m.check).toHaveBeenLastCalledWith(m.caller, 300_000);
  await actionCheckConnections({ again: true });
  expect(m.check).toHaveBeenLastCalledWith(m.caller, 15_000);
  vi.clearAllMocks();
  m.caller = { ...m.caller, readOnly: true };
  expect((await actionCheckConnections({ again: true })).ok).toBe(true);
  expect(m.check).not.toHaveBeenCalled();
});
