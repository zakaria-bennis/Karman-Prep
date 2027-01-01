// Only a school's own admin changes its name and contact, and only its own school. Invented names.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  ctx: { role: "admin", readOnly: false, school: { id: "s1" } },
  saved: [] as { patch: Record<string, unknown>; id: unknown }[],
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/school/access", () => ({
  VIEWING_AS: "Viewing only.",
  requireSchoolContext: async () => t.ctx,
}));
vi.mock("@/lib/school/billing", () => ({}));
vi.mock("@/lib/school/member-news", () => ({}));
vi.mock("@/lib/school/email", () => ({}));
vi.mock("@/lib/school/teachers", () => ({}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => ({
      update: (patch: Record<string, unknown>) => ({
        eq: (_: string, id: unknown) => ({
          select: async () => (t.saved.push({ patch, id }), { data: [{ id }], error: null }),
        }),
      }),
    }),
  }),
}));

import { saveSchool } from "./admin-actions";

const about = { name: " Riverton High ", contactName: "", contactEmail: "joan@example.com" };
beforeEach(() => {
  t.ctx = { role: "admin", readOnly: false, school: { id: "s1" } };
  t.saved = [];
});

it("saves the admin's own school", async () => {
  expect((await saveSchool(about)).ok).toBe(true);
  expect(t.saved[0].id).toBe("s1");
  expect(t.saved[0].patch).toMatchObject({
    name: "Riverton High",
    contact_name: null,
    contact_email: "joan@example.com",
  });
});

it("refuses a teacher, an admin only viewing, an empty name, a bad email and any other field", async () => {
  expect((await saveSchool({ ...about, name: " " })).ok).toBe(false);
  expect((await saveSchool({ ...about, contactEmail: "joan" })).ok).toBe(false);
  expect((await saveSchool({ ...about, id: "s2" } as never)).ok).toBe(false);
  t.ctx.readOnly = true;
  expect((await saveSchool(about)).ok).toBe(false);
  t.ctx = { ...t.ctx, role: "teacher", readOnly: false };
  expect((await saveSchool(about)).ok).toBe(false);
  expect(t.saved).toEqual([]);
});
