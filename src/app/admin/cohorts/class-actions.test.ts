import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Making a class tied to an SAT, on and around that SAT's day (Central).
const inserted = vi.hoisted(() => [] as Record<string, unknown>[]);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/classes/tell", () => ({ tellPlaced: vi.fn(), tellClassDay: vi.fn() }));
vi.mock("@/lib/classes/tell-tutor", () => ({
  tellTutorChanged: vi.fn(),
  tellTutorClosed: vi.fn(),
  tellTutorGiven: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => {},
}));
vi.mock("../people/actions", () => ({ placeInClass: vi.fn() }));
vi.mock("@/lib/db/exact-email", () => ({ exactly: (s: string) => s }));
vi.mock("@/lib/admin/portal/db", () => ({
  adb: () => ({
    from: (name: string) => ({
      select: () => ({
        eq: (_c: string, v: string) => ({
          maybeSingle: async () => ({
            data: name === "sat_dates" && v === "2027-03-06" ? { test_date: v } : null,
          }),
        }),
      }),
      insert: (row: Record<string, unknown>) => ({
        select: () => ({
          single: async () => (inserted.push(row), { data: { id: "c-1" }, error: null }),
        }),
      }),
    }),
  }),
}));

import { createClass } from "./class-actions";

const form = {
  name: "March 1200s",
  tutorId: "7b0f8a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5b",
  satDate: "2027-03-06",
  seats: 6,
};

describe("a new class on the SAT day", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    inserted.length = 0;
  });
  afterEach(() => vi.useRealTimers());

  it("is made the day before, at 23:30 Central", async () => {
    vi.setSystemTime(new Date("2027-03-06T05:30:00Z"));
    expect(await createClass(form)).toMatchObject({ ok: true });
    expect(inserted).toHaveLength(1);
  });

  it("is refused on the day itself, from 00:30 Central", async () => {
    vi.setSystemTime(new Date("2027-03-06T06:30:00Z"));
    expect(await createClass(form)).toEqual({ ok: false, error: "That SAT date has passed." });
    expect(inserted).toHaveLength(0);
  });
});
