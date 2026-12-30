// The name in Settings is the signed-in person's own: an admin looking at a portal reads it, never changes it.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  who: { role: "parent", previewing: false },
  seenAs: "parent",
  save: vi.fn(async (_: unknown, name: unknown) => name),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/portal/own-student", () => ({
  viewedStudent: async () => ({
    ok: true,
    previewing: t.who.previewing,
    student: {
      id: "u1",
      clerkId: "c1",
      role: t.who.role,
      firstName: "Ana",
      lastName: null,
      email: null,
    },
  }),
}));
vi.mock("@/lib/supabase/queries/admin", () => ({ resolveEffectiveRole: async () => t.seenAs }));
vi.mock("./you", async (real) => ({ ...(await real<typeof import("./you")>()), saveName: t.save }));
vi.mock("@clerk/nextjs/server", () => ({ clerkClient: vi.fn() }));

import { actionSaveYourName, actionYou } from "./you-actions";

const name = { first: "Anna", last: "Park" };
beforeEach(() => void t.save.mockClear());

it.each([
  ["a parent on their own account", "parent", false, "parent", true],
  ["an admin in Admin", "admin", false, "admin", true],
  ["an admin trying a portal", "admin", false, "tutor", false],
  ["an admin viewing someone's account", "parent", true, "parent", false],
])("%s", async (_, role, previewing, seenAs, may) => {
  t.who = { role, previewing };
  t.seenAs = seenAs;
  expect(await actionYou({})).toMatchObject({ ok: true, you: { first: "Ana", readOnly: !may } });
  expect((await actionSaveYourName(name)).ok).toBe(may);
  expect(t.save).toHaveBeenCalledTimes(may ? 1 : 0);
});
