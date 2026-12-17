// "Possible academic dishonesty detected": off until the switch is on, for no one but the student's
// tutor or an admin, classmates only for the class's own tutor, and "Not an issue" refused to anyone
// else or to an admin only viewing as a tutor.
import { beforeEach, describe, expect, it, vi } from "vitest";

const writes = vi.hoisted(() => ({ upsert: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      upsert: (...a: unknown[]) => (writes.upsert(...a), Promise.resolve({ error: null })),
    }),
  }),
}));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: vi.fn(),
  mayTeach: vi.fn(),
  leadsClass: vi.fn(),
}));
vi.mock("@/lib/integrity/load", () => ({ loadDishonesty: vi.fn(async () => null) }));
const sw = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/integrity/switch", () => ({
  get DISHONESTY_CHECK_ON() {
    return sw.on;
  },
}));

import { leadsClass, mayTeach, tutorCaller, type TutorCaller } from "@/lib/tutor-portal/access";
import { loadDishonesty } from "@/lib/integrity/load";
import {
  actionDishonesty,
  actionDishonestyRoster,
  actionDismissDishonesty,
} from "./dishonesty-actions";

const ID = "11111111-1111-4111-8111-111111111111";
const tutor: TutorCaller = {
  clerkId: "tutor",
  userId: "22222222-2222-4222-8222-222222222222",
  role: "tutor",
  kind: "staff",
  first: "David",
  name: "David Cole",
  email: null,
  readOnly: false,
  zone: "America/Chicago",
};
const card = { name: "Sofia Reyes", lines: ["x"], findings: [], latest: 1_700_000_000_000 };

beforeEach(() => {
  vi.clearAllMocks();
  sw.on = true;
  vi.mocked(tutorCaller).mockResolvedValue(tutor);
  vi.mocked(mayTeach).mockResolvedValue(false);
  vi.mocked(leadsClass).mockResolvedValue(false);
});

describe("possible academic dishonesty", () => {
  it("is off by default: nothing is read or written, for anyone, until the switch is on", async () => {
    const real =
      await vi.importActual<typeof import("@/lib/integrity/switch")>("@/lib/integrity/switch");
    expect(real.DISHONESTY_CHECK_ON).toBe(false);
    sw.on = false;
    vi.mocked(mayTeach).mockResolvedValue(true);
    expect(await actionDishonesty({ clerkId: "s1", cohortId: ID })).toEqual({
      ok: true,
      value: null,
    });
    expect(await actionDishonestyRoster({ clerkIds: ["s1"] })).toEqual({ ok: true, value: [] });
    expect((await actionDismissDishonesty({ clerkId: "s1", through: 1 })).ok).toBe(false);
    expect(tutorCaller).not.toHaveBeenCalled();
    expect(loadDishonesty).not.toHaveBeenCalled();
    expect(writes.upsert).not.toHaveBeenCalled();
  });

  it("is read for no one but the student's tutor", async () => {
    vi.mocked(tutorCaller).mockResolvedValue(null);
    expect((await actionDishonesty({ clerkId: "s1", cohortId: null })).ok).toBe(false);
    vi.mocked(tutorCaller).mockResolvedValue(tutor);
    expect(await actionDishonesty({ clerkId: "someone-else", cohortId: ID })).toEqual({
      ok: false,
      error: "This student isn't one of yours.",
    });
    expect((await actionDishonesty({ clerkId: "s1", cohortId: "not-an-id" })).ok).toBe(false);
    expect(loadDishonesty).not.toHaveBeenCalled();
  });

  it("compares classmates only for the tutor who leads the class", async () => {
    vi.mocked(mayTeach).mockResolvedValue(true);
    await actionDishonesty({ clerkId: "s1", cohortId: ID });
    expect(loadDishonesty).toHaveBeenLastCalledWith("s1", { classmates: false });
    vi.mocked(leadsClass).mockResolvedValue(true);
    await actionDishonesty({ clerkId: "s1", cohortId: ID });
    expect(loadDishonesty).toHaveBeenLastCalledWith("s1", { classmates: true });
  });

  it("marks on the roster only the tutor's own students, never comparing classmates", async () => {
    vi.mocked(mayTeach).mockImplementation(async (_c, id) => id !== "not-mine");
    vi.mocked(loadDishonesty).mockImplementation(async (id) => (id === "s1" ? card : null));
    expect(await actionDishonestyRoster({ clerkIds: ["s1", "s2", "not-mine"] })).toEqual({
      ok: true,
      value: ["s1"],
    });
    expect(loadDishonesty).toHaveBeenCalledTimes(2);
    expect(loadDishonesty).toHaveBeenCalledWith("s1", { classmates: false });
    expect((await actionDishonestyRoster({ clerkIds: Array(61).fill("s") })).ok).toBe(false);
  });

  it("keeps a dismissal for the student's tutor only, and not while viewing as them", async () => {
    expect((await actionDismissDishonesty({ clerkId: "s1", through: 5 })).ok).toBe(false);
    vi.mocked(mayTeach).mockResolvedValue(true);
    vi.mocked(tutorCaller).mockResolvedValue({ ...tutor, readOnly: true });
    expect((await actionDismissDishonesty({ clerkId: "s1", through: 5 })).ok).toBe(false);
    expect(writes.upsert).not.toHaveBeenCalled();
    vi.mocked(tutorCaller).mockResolvedValue(tutor);
    expect((await actionDismissDishonesty({ clerkId: "s1", through: -1 })).ok).toBe(false);
    expect(await actionDismissDishonesty({ clerkId: "s1", through: 5 })).toEqual({
      ok: true,
      value: undefined,
    });
    expect(writes.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ student_id: "s1", through: new Date(5).toISOString() }),
      { onConflict: "student_id" }
    );
  });
});
