// "Possible academic dishonesty detected": off until the switch is on, for no one but the student's
// tutor or an admin, classmates only for the class's own tutor, and "Not an issue" refused to anyone
// else or to an admin only viewing as a tutor.
import { beforeEach, describe, expect, it, vi } from "vitest";

const writes = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      insert: (...a: unknown[]) => (writes.insert(...a), Promise.resolve({ error: null })),
    }),
  }),
}));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: vi.fn(),
  mayTeach: vi.fn(),
  teachable: vi.fn(),
  leadsClass: vi.fn(),
}));
vi.mock("@/lib/integrity/saved", () => ({
  loadDishonesty: vi.fn(async () => null),
  rosterFlags: vi.fn(async () => []),
}));
const sw = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/integrity/switch", () => ({
  get DISHONESTY_CHECK_ON() {
    return sw.on;
  },
}));

import {
  leadsClass,
  mayTeach,
  teachable,
  tutorCaller,
  type TutorCaller,
} from "@/lib/tutor-portal/access";
import { loadDishonesty, rosterFlags } from "@/lib/integrity/saved";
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
const card = {
  name: "Sofia Reyes",
  lines: ["x"],
  findings: [],
  latest: 1_700_000_000_000,
  dismissed: [],
};
const me = { userId: "22222222-2222-4222-8222-222222222222", admin: false };

beforeEach(() => {
  vi.clearAllMocks();
  sw.on = true;
  vi.mocked(tutorCaller).mockResolvedValue(tutor);
  vi.mocked(mayTeach).mockResolvedValue(false);
  vi.mocked(leadsClass).mockResolvedValue(false);
});

describe("possible academic dishonesty", () => {
  it("is on (founder, 2026-12-17)", async () => {
    const real =
      await vi.importActual<typeof import("@/lib/integrity/switch")>("@/lib/integrity/switch");
    expect(real.DISHONESTY_CHECK_ON).toBe(true);
  });

  it("reads and writes nothing, for anyone, while the switch is off", async () => {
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
    expect(rosterFlags).not.toHaveBeenCalled();
    expect(writes.insert).not.toHaveBeenCalled();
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
    expect(loadDishonesty).toHaveBeenLastCalledWith("s1", {
      classmates: null,
      viewer: me,
      readOnly: false,
    });
    vi.mocked(leadsClass).mockResolvedValue(true);
    await actionDishonesty({ clerkId: "s1", cohortId: ID });
    expect(loadDishonesty).toHaveBeenLastCalledWith("s1", {
      classmates: ID,
      viewer: me,
      readOnly: false,
    });
  });

  it("marks on the roster only the tutor's own students, from saved results alone", async () => {
    vi.mocked(teachable).mockImplementation(async (_c, ids) =>
      ids.filter((id) => id !== "not-mine")
    );
    vi.mocked(rosterFlags).mockResolvedValue(["s1"]);
    expect(await actionDishonestyRoster({ clerkIds: ["s1", "s2", "not-mine", "s1"] })).toEqual({
      ok: true,
      value: ["s1"],
    });
    expect(rosterFlags).toHaveBeenCalledWith(["s1", "s2"], me);
    expect(loadDishonesty).not.toHaveBeenCalled();
    expect((await actionDishonestyRoster({ clerkIds: Array(61).fill("s") })).ok).toBe(false);
  });

  it("keeps a dismissal for the student's tutor only, and not while viewing as them", async () => {
    expect((await actionDismissDishonesty({ clerkId: "s1", through: 5 })).ok).toBe(false);
    vi.mocked(mayTeach).mockResolvedValue(true);
    vi.mocked(tutorCaller).mockResolvedValue({ ...tutor, readOnly: true });
    expect((await actionDismissDishonesty({ clerkId: "s1", through: 5 })).ok).toBe(false);
    expect(writes.insert).not.toHaveBeenCalled();
    vi.mocked(tutorCaller).mockResolvedValue(tutor);
    expect((await actionDismissDishonesty({ clerkId: "s1", through: -1 })).ok).toBe(false);
    expect(await actionDismissDishonesty({ clerkId: "s1", through: 5 })).toEqual({
      ok: true,
      value: undefined,
    });
    // a new row, made by this tutor, never an overwrite of another's
    expect(writes.insert).toHaveBeenCalledWith({
      student_id: "s1",
      through: new Date(5).toISOString(),
      dismissed_by: tutor.userId,
    });
  });

  it("is never shown to an outside tutor on the affiliate plan, nor dismissed by one", async () => {
    vi.mocked(mayTeach).mockResolvedValue(true);
    vi.mocked(loadDishonesty).mockResolvedValue(card);
    vi.mocked(tutorCaller).mockResolvedValue({
      ...tutor,
      role: "affiliate_tutor",
      kind: "affiliate",
    });
    expect(await actionDishonesty({ clerkId: "s1", cohortId: null })).toEqual({
      ok: true,
      value: null,
    });
    expect(await actionDishonestyRoster({ clerkIds: ["s1"] })).toEqual({ ok: true, value: [] });
    expect((await actionDismissDishonesty({ clerkId: "s1", through: 5 })).ok).toBe(false);
    expect(loadDishonesty).not.toHaveBeenCalled();
    expect(rosterFlags).not.toHaveBeenCalled();
    expect(writes.insert).not.toHaveBeenCalled();
  });

  it("tells the loader an admin is looking, so the admin sees who dismissed it", async () => {
    vi.mocked(tutorCaller).mockResolvedValue({ ...tutor, role: "admin" });
    vi.mocked(mayTeach).mockResolvedValue(true);
    await actionDishonesty({ clerkId: "s1", cohortId: null });
    expect(loadDishonesty).toHaveBeenLastCalledWith("s1", {
      classmates: null,
      viewer: { userId: tutor.userId, admin: true },
      readOnly: false,
    });
  });
});
