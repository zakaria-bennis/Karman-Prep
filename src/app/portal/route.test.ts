// The two hops that keep a parent's invite through sign-up: ./join/student/[token]/start remembers
// it, and /portal returns a signed-in student to it once (src/lib/parent/invite-resume.ts).
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ userId: "user_1" as string | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => auth }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (id: string) => ({ clerkId: id }),
}));
/** The users row as /portal reads it; a test can make the read fail. */
const row = vi.hoisted(() => ({ answer: { data: { id: "u1", role: "student" } } as unknown }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    const q = {
      select: () => q,
      eq: () => q,
      maybeSingle: async () => row.answer,
      then: (ok: (v: unknown) => unknown) => Promise.resolve({ count: 0 }).then(ok),
    };
    return { from: () => q };
  },
}));

const invite = vi.hoisted(() => ({ state: "open" as string | null }));
vi.mock("@/lib/parent/student-invites", () => ({
  viewStudentInvite: async () => {
    if (!invite.state) throw new Error("down");
    return { state: invite.state };
  },
}));
import { newInviteToken } from "@/lib/parent/invite-core";
import { INVITE_COOKIE } from "@/lib/parent/invite-resume";
import { GET as start } from "../join/student/[token]/start/route";
import { GET as portal } from "./route";

const req = (path: string, cookie?: string) =>
  new NextRequest(`https://karmanprep.com${path}`, {
    headers: cookie ? { cookie: `${INVITE_COOKIE}=${cookie}` } : {},
  });
const params = (token: string) => ({ params: Promise.resolve({ token }) });

beforeEach(() => {
  auth.userId = "user_1";
  invite.state = "open";
  row.answer = { data: { id: "u1", role: "student" } };
});

describe("an account that cannot be read for a moment", () => {
  // a guard, not a fix: main already did this; route-unread.test.ts is the one that fails without PR 514
  it("keeps main's behavior: /portal's own failed read goes to the student portal", async () => {
    row.answer = { data: null, error: { message: "fetch failed" } };
    const res = await portal(req("/portal"));
    expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/dashboard/student");
  });
});

describe("a new account with no record", () => {
  it("is asked who it is for, and is not a student by opening the portal", async () => {
    row.answer = { data: null, error: null };
    const res = await portal(req("/portal"));
    expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/onboarding");
  });
});

describe("a signed-out student opens the invite", () => {
  it("remembers it for a day, then goes to sign-up with the way back", async () => {
    const token = newInviteToken();
    const res = await start(req(`/join/student/${token}/start`), params(token));
    const to = new URL(res.headers.get("location") ?? "");
    expect(to.pathname).toBe("/auth/sign-up");
    expect(to.searchParams.get("redirect_url")).toBe(`/join/student/${token}`);
    const set = res.headers.get("set-cookie") ?? "";
    expect(set).toContain(`${INVITE_COOKIE}=${token}`);
    expect(set).toMatch(/HttpOnly/i);
    expect(set).toMatch(/Secure/i);
    expect(set).toMatch(/Max-Age=86400/);
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("remembers nothing for a malformed link", async () => {
    const res = await start(req("/join/student/abc/start"), params("abc"));
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(new URL(res.headers.get("location") ?? "").searchParams.get("redirect_url")).toBe(
      "/learn/diagnostic"
    );
  });
});

describe("/portal after signing up or in", () => {
  it("returns to the remembered invite once and forgets it", async () => {
    const token = newInviteToken();
    const res = await portal(req("/portal", token));
    expect(new URL(res.headers.get("location") ?? "").pathname).toBe(`/join/student/${token}`);
    expect(res.headers.get("set-cookie")).toMatch(
      new RegExp(`^${INVITE_COOKIE}=;.*Expires=Thu, 01 Jan 1970`)
    );
  });

  it("forgets one that is over: every way on from its page led back to it", async () => {
    const at = async (state: string | null) => {
      invite.state = state;
      const res = await portal(req("/portal", newInviteToken()));
      expect(res.headers.get("set-cookie")).toMatch(/Expires=Thu, 01 Jan 1970/);
      return new URL(res.headers.get("location") ?? "").pathname;
    };
    for (const state of ["used", "expired", "missing"]) expect(await at(state)).toBe("/portal");
    // not read: the page itself tries again
    expect(await at(null)).toMatch(/^\/join\/student\//);
  });

  it("ignores and clears a tampered cookie", async () => {
    const res = await portal(req("/portal", "https%3A%2F%2Fevil.example"));
    expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/portal");
    expect(res.headers.get("set-cookie")).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it("goes to the portal as usual without one", async () => {
    const res = await portal(req("/portal"));
    expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/dashboard/student");
  });

  it("a signed-out visitor still signs in first, keeping the cookie", async () => {
    auth.userId = null;
    const res = await portal(req("/portal", newInviteToken()));
    expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/auth/sign-in");
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});
