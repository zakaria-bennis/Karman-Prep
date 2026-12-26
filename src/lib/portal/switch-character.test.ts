import { beforeEach, describe, expect, it, vi } from "vitest";

// Switching to another character: only an unlocked one is saved, and only the face is written.
const kept = vi.hoisted(() => ({
  face: "fox",
  role: "student",
  owned: ["scarf"],
  unlocked: [] as string[],
  writes: [] as Record<string, unknown>[],
}));
const portal = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "u1" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  fetchUserRole: async () => kept.role,
  resolveEffectiveClerkId: async () => ({ clerkId: "u1", isImpersonating: false }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      upsert: async (row: Record<string, unknown>) => {
        kept.writes.push(row);
        return { error: null };
      },
    }),
    rpc: async (_: string, args: { p_faces: string[] }) => {
      kept.unlocked.push(...args.p_faces);
      return { error: null };
    },
  }),
}));
vi.mock("./rewards", () => ({
  loadRewardRow: async () => ({
    spent: 0,
    owned: kept.owned,
    passes: {},
    face: kept.face,
    unlocked: kept.unlocked,
    outfit: {},
  }),
}));
vi.mock("@/lib/student/context", () => ({ studentContextFor: async () => ({ clerkId: "u1" }) }));
vi.mock("./load", () => ({
  loadPortalData: async () => portal.data,
  startPortalReads: () => ({}),
}));

import { NO_COUNTS } from "./challenge-counts";
import { actionSwitchCharacter, actionWear } from "./reward-actions";

const data = (over: object = {}) => ({
  skills: {},
  student: { exams: [] },
  bestStreak: 0,
  rewards: { lifetime: 0, unlocked: kept.unlocked },
  challenges: NO_COUNTS,
  ...over,
});

beforeEach(() => {
  Object.assign(kept, { face: "fox", role: "student", unlocked: [], writes: [] });
  portal.data = data();
});

describe("switching to another character", () => {
  it("saves one that is unlocked, and nothing but its face", async () => {
    portal.data = data({ bestStreak: 14 });
    expect(await actionSwitchCharacter({ face: "bear" })).toEqual({ ok: true });
    expect(kept.writes).toHaveLength(1);
    expect(kept.writes[0]).toMatchObject({ student_id: "u1", face: "bear" });
    expect(kept.writes[0]).not.toHaveProperty("outfit");
  });

  it("goes back to one unlocked before, though its streak has ended since", async () => {
    portal.data = data({ bestStreak: 14 });
    await actionSwitchCharacter({ face: "bear" });
    expect(kept.unlocked).toEqual(["bear"]);
    portal.data = data();
    expect(await actionSwitchCharacter({ face: "bear" })).toEqual({ ok: true });
    expect(await actionSwitchCharacter({ face: "owl" })).toEqual({ ok: false });
    expect(kept.unlocked).toEqual(["bear"]);
  });

  it("refuses one still locked, one that does not exist, and anyone but a student", async () => {
    portal.data = data({ bestStreak: 13 });
    expect(await actionSwitchCharacter({ face: "bear" })).toEqual({ ok: false });
    expect(await actionSwitchCharacter({ face: "dragon" })).toEqual({ ok: false });
    expect(await actionSwitchCharacter({ face: "<b>" })).toEqual({ ok: false });
    kept.role = "tutor";
    expect(await actionSwitchCharacter({ face: "fox" })).toEqual({ ok: false });
    expect(kept.writes).toHaveLength(0);
  });

  it("always goes back to Karman, and the current one stays though its challenge has slipped", async () => {
    kept.face = "owl";
    expect(await actionSwitchCharacter({ face: "owl" })).toEqual({ ok: true });
    expect(kept.writes).toHaveLength(0);
    expect(await actionSwitchCharacter({ face: "fox" })).toEqual({ ok: true });
    expect(kept.writes[0]).toMatchObject({ face: "fox" });
  });

  it("keeps the character out of what is written when its clothes change", async () => {
    expect(await actionWear({ outfit: { neck: "scarf", head: "not-won" } })).toEqual({ ok: true });
    expect(kept.writes[0]).toMatchObject({ outfit: { neck: "scarf" } });
    expect(kept.writes[0]).not.toHaveProperty("face");
  });
});
