import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { KARMAN_AUTH_ROUTES } from "@/lib/auth/routes";

const captured = vi.hoisted(() => ({
  middlewareOptions: undefined as unknown,
  /** The paths that reached Clerk's middleware. */
  clerkPaths: [] as string[],
}));

// Keep Clerk's actual route matcher; replace only its external session wrapper, which records each
// path that reaches it (the tests call the rules themselves through karmanAuth).
vi.mock("@clerk/nextjs/server", async (original) => {
  const actual = await original<typeof import("@clerk/nextjs/server")>();
  return {
    ...actual,
    clerkMiddleware: (_handler: unknown, options: unknown) => {
      captured.middlewareOptions = options;
      return (request: NextRequest) => {
        captured.clerkPaths.push(request.nextUrl.pathname);
        return new Response(null, { headers: { "x-test-clerk": "1" } });
      };
    },
  };
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  captured.clerkPaths = [];
});

it("opens marketing pages while protecting parent, tutor, admin and student routes", async () => {
  vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", "true");
  vi.stubEnv("NODE_ENV", "production");
  // An accidentally configured development bypass must not remove protection.
  vi.stubEnv("DEV_IMPERSONATE_CLERK_ID", "dev_seed_admin");
  const { karmanAuth: middleware } = await import("./middleware");
  // In production only karmanprep.com may present a Clerk session.
  expect(captured.middlewareOptions).toEqual({
    ...KARMAN_AUTH_ROUTES,
    authorizedParties: ["https://karmanprep.com"],
  });
  const protect = vi.fn().mockResolvedValue(undefined);
  const auth = Object.assign(vi.fn().mockResolvedValue({ userId: null }), { protect });
  const run = middleware as unknown as (a: typeof auth, request: NextRequest) => Promise<Response>;
  for (const path of [
    "/",
    // the next home page, hidden for the founder to judge
    "/preview/home",
    "/about",
    "/research",
    "/free-diagnostic",
    "/plans",
    "/questions",
    "/faq",
    "/blog",
    "/privacy",
    "/terms",
    "/refunds",
    "/sitemap.xml",
    "/robots.txt",
    "/auth/sign-in",
    "/auth/sign-up",
    // a tutor's link: the page itself sends a signed-out student to sign up, then back
    "/join/TUTR-8KQ2",
    // a family's payment link, paid with no account, and the way on from it
    "/family/AbC-123",
    "/family/AbC-123/start",
  ]) {
    const result = await run(auth, new NextRequest("https://karmanprep.com" + path));
    expect(result.headers.get("x-middleware-rewrite")).toBeNull();
    expect(protect).not.toHaveBeenCalled();
  }
  for (const path of [
    "/dashboard/parent",
    "/dashboard/parent/student-id",
    "/tutor",
    "/tutor/student-id",
    "/tutor/payouts",
    "/admin/users",
    "/learn/math",
    "/learn/diagnostic",
    "/learn/daily-ten",
    "/learn/practice/rw-skill-inferences",
    "/questions/private",
  ]) {
    await run(auth, new NextRequest("https://karmanprep.com" + path));
  }
  expect(protect).toHaveBeenCalledTimes(11);
  expect(protect.mock.calls.every((args) => args.length === 0)).toBe(true);
});
it("retains an explicit maintenance rollback without hiding the sign-in flow", async () => {
  vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", "false");
  vi.stubEnv("NODE_ENV", "production");
  const { karmanAuth: middleware } = await import("./middleware");
  const protect = vi.fn();
  const auth = Object.assign(vi.fn().mockResolvedValue({ userId: null }), { protect });
  const run = middleware as unknown as (a: typeof auth, request: NextRequest) => Promise<Response>;
  const root = await run(auth, new NextRequest("https://karmanprep.com/"));
  expect(root.headers.get("x-middleware-rewrite")).toBe("https://karmanprep.com/coming-soon");
  const signIn = await run(auth, new NextRequest("https://karmanprep.com/auth/sign-in"));
  expect(signIn.headers.get("x-middleware-rewrite")).toBeNull();
});
it("keeps only the Cal OAuth routes open, not every path starting with /api/cal", async () => {
  vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", "true");
  vi.stubEnv("NODE_ENV", "production");
  const { karmanAuth: middleware } = await import("./middleware");
  const protect = vi.fn().mockResolvedValue(undefined);
  const auth = Object.assign(vi.fn().mockResolvedValue({ userId: null }), { protect });
  const run = middleware as unknown as (a: typeof auth, request: NextRequest) => Promise<Response>;
  // Each OAuth route checks the signed-in tutor itself (401 JSON or sign-in redirect).
  for (const path of [
    "/api/cal/oauth/start",
    "/api/cal/oauth/callback",
    "/api/cal/oauth/disconnect",
  ]) {
    await run(auth, new NextRequest("https://karmanprep.com" + path));
  }
  expect(protect).not.toHaveBeenCalled();
  for (const path of [
    "/api/calx",
    "/api/calls",
    "/api/cal",
    "/api/cal/other",
    "/api/cal/oauth/new",
  ]) {
    await run(auth, new NextRequest("https://karmanprep.com" + path));
  }
  expect(protect).toHaveBeenCalledTimes(5);
});
it("keeps /api/build and /api/up open by their exact addresses only", async () => {
  vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", "true");
  vi.stubEnv("NODE_ENV", "production");
  const { karmanAuth: middleware } = await import("./middleware");
  const protect = vi.fn().mockResolvedValue(undefined);
  const auth = Object.assign(vi.fn().mockResolvedValue({ userId: null }), { protect });
  const run = middleware as unknown as (a: typeof auth, request: NextRequest) => Promise<Response>;
  for (const path of ["/api/build", "/api/up"])
    await run(auth, new NextRequest("https://karmanprep.com" + path));
  expect(protect).not.toHaveBeenCalled();
  for (const path of [
    "/api/build-x",
    "/api/builds",
    "/api/build/other",
    "/api/up/other",
    "/api/upload",
  ])
    await run(auth, new NextRequest("https://karmanprep.com" + path));
  expect(protect).toHaveBeenCalledTimes(5);
});
it("keeps the maintenance gate on look-alike /api/cal paths", async () => {
  vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", "false");
  vi.stubEnv("NODE_ENV", "production");
  const { karmanAuth: middleware } = await import("./middleware");
  const auth = Object.assign(vi.fn().mockResolvedValue({ userId: null }), { protect: vi.fn() });
  const run = middleware as unknown as (a: typeof auth, request: NextRequest) => Promise<Response>;
  const callback = await run(
    auth,
    new NextRequest("https://karmanprep.com/api/cal/oauth/callback")
  );
  expect(callback.headers.get("x-middleware-rewrite")).toBeNull();
  const lookAlike = await run(auth, new NextRequest("https://karmanprep.com/api/calx"));
  expect(lookAlike.headers.get("x-middleware-rewrite")).toBe("https://karmanprep.com/coming-soon");
});
it("lets calendar apps fetch a feed link without signing in, in both launch modes", async () => {
  const feedPath = "/api/calendar/feed/" + "a".repeat(43) + ".ics";
  for (const launched of ["true", "false"]) {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", launched);
    vi.stubEnv("NODE_ENV", "production");
    const { karmanAuth: middleware } = await import("./middleware");
    const protect = vi.fn();
    const auth = Object.assign(vi.fn().mockResolvedValue({ userId: null }), { protect });
    const run = middleware as unknown as (
      a: typeof auth,
      request: NextRequest
    ) => Promise<Response>;
    const result = await run(auth, new NextRequest("https://karmanprep.com" + feedPath));
    expect(result.headers.get("x-middleware-rewrite")).toBeNull();
    expect(protect).not.toHaveBeenCalled();
  }
});

it("lets a player fetch a film with its pass alone, since the sign-in runs out while it plays", async () => {
  vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", "true");
  vi.stubEnv("NODE_ENV", "production");
  const { karmanAuth: middleware } = await import("./middleware");
  const protect = vi.fn();
  const auth = Object.assign(vi.fn().mockResolvedValue({ userId: null }), { protect });
  const run = middleware as unknown as (a: typeof auth, request: NextRequest) => Promise<Response>;
  const filmPath = "/api/lessons/film/k3v9x2ab.0a1b2c3d.mp4.1.pass";
  await run(auth, new NextRequest("https://karmanprep.com" + filmPath));
  expect(protect).not.toHaveBeenCalled();
});

it("after launch, serves marketing pages without Clerk, sends www home and retires /coming-soon", async () => {
  vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", "true");
  vi.stubEnv("NODE_ENV", "production");
  const { default: middleware } = await import("./middleware");
  const run = middleware as unknown as (request: NextRequest, event: unknown) => Promise<Response>;
  for (const path of ["/", "/preview/home", "/pricing", "/program", "/terms", "/sitemap.xml"]) {
    const res = await run(new NextRequest(`https://karmanprep.com${path}`), {});
    expect(res.headers.get("x-middleware-next"), path).toBe("1");
  }
  const www = await run(
    new NextRequest("https://www.karmanprep.com/pricing?x=1", {
      headers: { host: "www.karmanprep.com" },
    }),
    {}
  );
  expect(www.status).toBe(308);
  expect(www.headers.get("location")).toBe("https://karmanprep.com/pricing?x=1");
  const soon = await run(new NextRequest("https://karmanprep.com/coming-soon"), {});
  expect(soon.status).toBe(307);
  expect(soon.headers.get("location")).toBe("https://karmanprep.com/");
});

it("answers 404 for the shared cache's path, signed in or not, before the site lock", async () => {
  vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", "true");
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SITE_PASSWORD", "stand-in-lock");
  const { default: middleware } = await import("./middleware");
  for (const path of ["/__kp-cache", "/__kp-cache/build/daily-pick-math-2026-12-03"]) {
    const result = await middleware(
      new NextRequest("https://karmanprep.com" + path),
      {} as import("next/server").NextFetchEvent
    );
    expect(result?.status).toBe(404);
  }
});

it("after launch, sends Reserve a seat, its welcome page and Book a call through Clerk, all public", async () => {
  vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", "true");
  vi.stubEnv("NODE_ENV", "production");
  const { default: middleware, karmanAuth } = await import("./middleware");
  const run = middleware as unknown as (request: NextRequest, event: unknown) => Promise<Response>;
  // these pages read the signed-in account, so Clerk's middleware must run for them
  for (const path of ["/reserve", "/reserve/welcome", "/call"]) {
    const res = await run(new NextRequest(`https://karmanprep.com${path}`), {});
    expect(res.headers.get("x-test-clerk"), path).toBe("1");
  }
  // the other site pages still skip it
  for (const path of ["/pricing", "/program", "/private-tutoring/start"]) {
    const res = await run(new NextRequest(`https://karmanprep.com${path}`), {});
    expect(res.headers.get("x-middleware-next"), path).toBe("1");
  }
  expect(captured.clerkPaths).toEqual(["/reserve", "/reserve/welcome", "/call"]);
  // and Clerk's rules force no sign-in there: each page decides for itself
  const protect = vi.fn().mockResolvedValue(undefined);
  const auth = Object.assign(vi.fn().mockResolvedValue({ userId: null }), { protect });
  const rules = karmanAuth as unknown as (
    a: typeof auth,
    request: NextRequest
  ) => Promise<Response>;
  for (const path of ["/reserve", "/reserve/welcome", "/call"]) {
    const res = await rules(auth, new NextRequest(`https://karmanprep.com${path}`));
    expect(res.headers.get("x-middleware-next"), path).toBe("1");
  }
  expect(protect).not.toHaveBeenCalled();
});
