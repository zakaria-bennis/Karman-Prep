// The sample person the studio shows its pages as never outlives the studio.
import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest, type NextFetchEvent } from "next/server";

const s = vi.hoisted(() => ({ jar: new Map<string, string>(), log: [] as string[] }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (s.jar.has(k) ? { value: s.jar.get(k) } : undefined),
    has: (k: string) => s.jar.has(k),
    set: (k: string, v: string) => s.jar.set(k, v),
    delete: (k: string) => s.jar.delete(k),
  }),
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "admin_clerk" }) }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: "u" } }) }) }),
      insert: async (row: { event: string }) => {
        s.log.push(row.event);
        return { error: null };
      },
    }),
  }),
}));
vi.mock("@clerk/nextjs/server", async (original) => ({
  ...(await original<typeof import("@clerk/nextjs/server")>()),
  clerkMiddleware: () => () => new Response(null, { headers: { "x-test-on": "1" } }),
}));

import { GET } from "@/app/api/view-as/end/route";
import middleware from "@/middleware";
import { setViewAs } from "./impersonation-cookies";
import { ownPath } from "./view-as-studio";

const ask = async (path: string, dest: string) =>
  (await middleware(
    new NextRequest(`https://karmanprep.com${path}`, {
      headers: {
        host: "karmanprep.com",
        "sec-fetch-dest": dest,
        cookie: [...s.jar].map(([k, v]) => `${k}=${v}`).join("; "),
      },
    }),
    {} as NextFetchEvent
  ))!;

beforeEach(() => {
  s.jar.clear();
  s.log.length = 0;
});

it("ends at the first page opened outside the studio, and goes on to that page", async () => {
  await setViewAs("student", "11111111-1111-4111-8111-111111111111", "studio");
  const sent = await ask("/admin/people?tab=all", "document");
  const to = sent.headers.get("location")!;
  expect(new URL(to).pathname).toBe("/api/view-as/end");
  const on = await GET(new NextRequest(to));
  expect(on.headers.get("location")).toBe("/admin/people?tab=all");
  expect([...s.jar]).toEqual([]);
  expect(s.log).toEqual(["stop"]);
  expect((await ask("/admin/people?tab=all", "document")).headers.get("location")).toBeNull();
});

it("leaves the studio, its frame and a page's own reads alone", async () => {
  await setViewAs("student", null, "studio");
  for (const [path, dest] of [
    ["/studio", "document"],
    ["/dashboard/student", "iframe"],
    ["/dashboard/student", "empty"],
  ])
    expect((await ask(path, dest)).headers.get("location")).toBeNull();
});

it("leaves the admin's own View as alone", async () => {
  await setViewAs("student", null, "studio");
  await setViewAs("tutor", null);
  expect((await ask("/admin", "document")).headers.get("location")).toBeNull();
  await GET(new NextRequest("https://karmanprep.com/api/view-as/end"));
  expect(s.jar.size).toBe(1);
  expect(s.log).toEqual([]);
});

it("never sends anyone to another site", async () => {
  for (const to of ["//evil.test", "/\\evil.test", "https://evil.test"]) {
    const res = await GET(
      new NextRequest(`https://karmanprep.com/api/view-as/end?to=${encodeURIComponent(to)}`)
    );
    expect(res.headers.get("location")).toBe("/");
  }
});

it("goes on to a page of this site only", () => {
  expect(ownPath("/admin/people?q=a#b")).toBe("/admin/people?q=a#b");
  for (const away of [
    "//x.example",
    "/\\x.example",
    "/\t/x.example",
    "https://x.example",
    "/..//x.example",
    "a",
  ])
    expect(ownPath(away)).toBe("/");
});
