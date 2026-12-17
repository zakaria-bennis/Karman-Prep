// The old session-note address sends only the session's own tutor on to it.
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("notFound");
  }),
}));
vi.mock("next/navigation", () => nav);
vi.mock("@/lib/supabase/server", () => {
  const chain: Record<string, unknown> = {};
  for (const k of ["select", "eq"]) chain[k] = () => chain;
  chain.maybeSingle = async () => ({ data: { clerk_id: "student_clerk" }, error: null });
  return { createAdminClient: () => ({ from: () => chain }) };
});
vi.mock("@/lib/tutor-portal/access", () => ({ tutorCaller: vi.fn(), ownsBooking: vi.fn() }));
vi.mock("@/lib/tutor-portal/old-links", () => ({
  oldLink: () => ({ kind: "note", bookingId: "b-1" }),
}));

import { ownsBooking, tutorCaller } from "@/lib/tutor-portal/access";
import OldTutorLink from "./page";

const go = () => OldTutorLink({ params: Promise.resolve({ old: ["sessions", "b-1"] }) });

beforeEach(() => vi.clearAllMocks());

describe("the old session-note link", () => {
  it("sends anyone but the session's tutor to their own portal", async () => {
    vi.mocked(tutorCaller).mockResolvedValue({ userId: "t2" } as never);
    vi.mocked(ownsBooking).mockResolvedValue(null);
    await expect(go()).rejects.toThrow("redirect:/tutor");
    vi.mocked(tutorCaller).mockResolvedValue(null);
    await expect(go()).rejects.toThrow("redirect:/tutor");
  });

  it("opens the note for the session's own tutor", async () => {
    vi.mocked(tutorCaller).mockResolvedValue({ userId: "t1" } as never);
    vi.mocked(ownsBooking).mockResolvedValue({ studentId: "s1" } as never);
    await expect(go()).rejects.toThrow("redirect:/tutor?student=student_clerk&session=b-1&note=1");
  });
});
