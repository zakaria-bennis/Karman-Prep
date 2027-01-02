// A signed-out visitor on an address the app does not have sees the not-found page, not sign-in. The
// middleware lets such an address past Clerk only after launch, only after the site lock and the www
// redirect, and only when src/lib/routes/known.ts is sure; every real address still goes through Clerk.
import fs from "node:fs";
import path from "node:path";
import { NextRequest, type NextFetchEvent } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { LOST_HEADER, TOP_SEGMENTS } from "@/lib/routes/known";

const captured = vi.hoisted(() => ({ clerkPaths: [] as string[] }));
vi.mock("@clerk/nextjs/server", async (original) => {
  const actual = await original<typeof import("@clerk/nextjs/server")>();
  return {
    ...actual,
    clerkMiddleware: () => (request: NextRequest) => {
      captured.clerkPaths.push(request.nextUrl.pathname);
      return new Response(null, { headers: { "x-test-clerk": "1" } });
    },
  };
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  captured.clerkPaths = [];
});

async function load(launched: boolean) {
  if (launched) vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", "true");
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SITE_PASSWORD", "");
  const mod = await import("./middleware");
  const run = async (url: string, headers: Record<string, string> = {}) =>
    (await mod.default(new NextRequest(url, { headers }), {} as NextFetchEvent)) as Response;
  return { ...mod, run };
}
const throughClerk = (r: Response) => r.headers.get("x-test-clerk") === "1";

it("after launch, lets a mistyped address past Clerk to the not-found page; real ones still go through", async () => {
  const { run } = await load(true);
  for (const p of ["/pricng", "/pricing/x", "/abuot", "/preview/nope", "/settings"]) {
    const r = await run("https://karmanprep.com" + p);
    expect(throughClerk(r), p).toBe(false);
    // the same address, drawn by the not-found page, with its 404
    expect(r.status, p).toBe(404);
    expect(r.headers.get("x-middleware-rewrite"), p).toBe("https://karmanprep.com" + p);
    expect(r.headers.get(`x-middleware-request-${LOST_HEADER}`), p).toBe("1");
  }
  for (const p of [
    "/dashboard/nope",
    "/dashboard/parent",
    "/billing",
    "/billing/x",
    "/call/x",
    "/reserve/x",
    "/auth/x/y",
    "/dev/nope",
    "/checkout/nope",
    "/join/nope/x/y",
    "/learn/math",
    "/api/nope",
    "/tutor/anything",
  ])
    expect(throughClerk(await run("https://karmanprep.com" + p)), p).toBe(true);
  // a marketing page still skips Clerk, as before
  expect(throughClerk(await run("https://karmanprep.com/pricing"))).toBe(false);
});

it("sends an odd address through Clerk, whatever it might decode to", async () => {
  const { run } = await load(true);
  for (const p of [
    "/%64ashboard",
    "/dashboard%2Fnope",
    "//dashboard/nope",
    "//call",
    "//reserve",
    "//pricng",
    "/pricing/../admin",
    "/pricng/",
    "/%2e%2e/admin",
    "/DASHBOARD/nope",
  ])
    expect(throughClerk(await run("https://karmanprep.com" + p)), p).toBe(true);
  // (//pricing and /pricing/ skip Clerk through the marketing rule, as they did before this check)
});

it("sends a page's address with a suffix through Clerk, with or without the RSC header or ?_rsc", async () => {
  // Next.js may strip .rsc and draw the page underneath (access review, 2026-12-07)
  const { run } = await load(true);
  const pages = ["admin", "billing", "tutor", "school", "onboarding", "portal", "reserve", "call"];
  for (const page of pages)
    for (const [query, headers] of [
      ["", {}],
      ["", { RSC: "1" }],
      ["?_rsc=abc12", {}],
      ["?_rsc=abc12", { RSC: "1", "Next-Router-Prefetch": "1" }],
    ] as const) {
      const url = `https://karmanprep.com/${page}.rsc${query}`;
      expect(
        throughClerk(await run(url, { ...headers })),
        `${url} ${JSON.stringify(headers)}`
      ).toBe(true);
    }
  // a mistyped address with the RSC header is still let through to the not-found page
  expect(throughClerk(await run("https://karmanprep.com/pricng?_rsc=abc12", { RSC: "1" }))).toBe(
    false
  );
});

it("changes nothing before launch: a mistyped address goes through Clerk's gate as it does today", async () => {
  const { run } = await load(false);
  expect(throughClerk(await run("https://karmanprep.com/pricng"))).toBe(true);
  expect(captured.clerkPaths).toEqual(["/pricng"]);
});

it("runs the site lock and the www redirect first", async () => {
  vi.stubEnv("SITE_PASSWORD", "stand-in-lock");
  vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", "true");
  vi.stubEnv("NODE_ENV", "production");
  const { default: middleware } = await import("./middleware");
  const locked = (await middleware(
    new NextRequest("https://karmanprep.com/pricng", { headers: { accept: "text/html" } }),
    {} as NextFetchEvent
  )) as Response;
  expect(locked.status).toBe(401);
  const www = (await middleware(
    new NextRequest("https://www.karmanprep.com/pricng", {
      headers: { host: "www.karmanprep.com" },
    }),
    {} as NextFetchEvent
  )) as Response;
  expect(www.status).toBe(308);
  expect(www.headers.get("location")).toBe("https://karmanprep.com/pricng");
});

it("keeps every folder of pages under the backstop except the marketing ones", async () => {
  const { BACKSTOP } = await load(true);
  // written out so a change shows in review
  expect([...BACKSTOP].sort()).toEqual([
    "admin",
    "api",
    "apple-icon.png",
    "auth",
    "billing",
    "call",
    "checkout",
    "coming-soon",
    "dashboard",
    "dev",
    "favicon.ico",
    "join",
    "learn",
    "manifest.webmanifest",
    "onboarding",
    "portal",
    "reserve",
    "school",
    "studio",
    "tutor",
    "tutors",
  ]);
});

/** The first segment of the address a file under src/app serves (groups and _private folders aside). */
function topOf(file: string): string {
  const parts = path.relative(path.join(process.cwd(), "src/app"), file).split(path.sep);
  const dirs = parts.slice(0, -1).filter((p) => !/^\(.+\)$/.test(p) && !p.startsWith("@"));
  return dirs[0]?.toLowerCase() ?? "";
}

it("covers every folder in which a file reads the signed-in account", async () => {
  const { BACKSTOP } = await load(true);
  const READS =
    /\b(safeAuth|reserveProfile|reserveBuyer|currentUser|requireAdmin|adminOrNull|isRealAdmin|viewAsFor|ensureUserRow)\b|\bauth\(\)|from "@clerk\/nextjs\/server"/;
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (/\.(tsx?|jsx?)$/.test(e.name) && !/\.test\./.test(e.name)) {
        if (!READS.test(fs.readFileSync(full, "utf8"))) continue;
        const top = topOf(full);
        // the root layout reads it only for an admin's "view as" cookies (middleware-skip.test.ts)
        if (top === "" && path.basename(full) === "layout.tsx") continue;
        // a folder with no page or route in it serves no address (appearance/actions.ts is a server
        // action, posted to the page that uses it)
        if (!TOP_SEGMENTS.includes(top)) continue;
        if (!BACKSTOP.includes(top)) offenders.push(path.relative(process.cwd(), full));
      }
    }
  };
  walk(path.join(process.cwd(), "src/app"));
  expect(offenders).toEqual([]);
});

it("Clerk's word of who was signed in is read once, so the next person is not signed out by it", async () => {
  const { run } = await load(true);
  const left = (r: Response) => r.headers.getSetCookie().filter((c) => c.includes("Max-Age=0"));
  const url = "https://karmanprep.com/auth/sign-in";
  const read = await run(url, { cookie: "__clerk_handshake=of-the-one-before; __session=x" });
  expect(throughClerk(read)).toBe(true);
  // kept for this address alone, or for the whole of karmanprep.com: gone either way
  expect(left(read)).toEqual([
    "__clerk_handshake=; Path=/; Max-Age=0",
    "__clerk_handshake=; Path=/; Max-Age=0; Domain=karmanprep.com",
  ]);
  expect(left(await run(url, { cookie: "__session=x" }))).toEqual([]);
});
