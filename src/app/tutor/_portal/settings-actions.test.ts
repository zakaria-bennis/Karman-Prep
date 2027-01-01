// A tutor's saved links that could not be read are said to be so, never shown as none saved.
import { expect, it, vi } from "vitest";

const read = vi.hoisted(() => ({ answer: {} as { data: unknown; error: unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: async () => ({ userId: "t1" }),
  tutorWriter: vi.fn(),
}));
vi.mock("@/lib/tutor-portal/links", () => ({ linkReady: () => false, ZOOM_UNCHECKED: {} }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => read.answer }) }),
    }),
  }),
}));

import { actionTutorLinks } from "./settings-actions";

it("a failed read is not an empty one", async () => {
  read.answer = { data: null, error: { message: "down" } };
  expect((await actionTutorLinks()).ok).toBe(false);
  read.answer = { data: null, error: null };
  expect(await actionTutorLinks()).toMatchObject({ ok: true, value: { zoomLink: null } });
});
