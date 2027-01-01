// @vitest-environment node
// The old Learn landing page and its two skill maps open the Library in one trip: a redirect in
// next.config.mjs, which runs before the middleware, not a redirect inside a page (that one came after
// /learn's loading screen had streamed, so Next sent it as a one-second refresh plus a second redirect).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { describe, expect, it } from "vitest";
import { matchRoute } from "@/lib/page-studio/routes";

type Redirect = { source: string; destination: string; permanent: boolean };

async function redirects(): Promise<Redirect[]> {
  const config = await import(pathToFileURL(path.join(process.cwd(), "next.config.mjs")).href);
  return config.default.redirects();
}

const LIBRARY = "/dashboard/student?page=library";
const OLD = ["/learn", "/learn/math", "/learn/reading"];

describe("the old Learn addresses", () => {
  it("open the Library, for now not permanently", async () => {
    const table = await redirects();
    for (const source of OLD) {
      expect(
        table.filter((r) => r.source === source),
        source
      ).toEqual([{ source, destination: LIBRARY, permanent: false }]);
    }
  });

  it("open the Library from a single lesson too, and from nothing else under /learn", async () => {
    const lesson = (await redirects()).find((r) => r.source.includes(":nodeId"));
    expect(lesson).toEqual({
      source: "/learn/:subject(math|reading)/:nodeId",
      destination: LIBRARY,
      permanent: false,
    });
  });

  it("read as an old address in the page studio, not as a lesson to review", () => {
    expect(matchRoute("/learn/reading/some-lesson")?.page.redirects).toBe("Library");
  });

  it("have no page of their own left behind, while the rest of /learn stays", () => {
    const app = path.join(process.cwd(), "src/app/learn");
    expect(fs.existsSync(path.join(app, "page.tsx"))).toBe(false);
    expect(fs.existsSync(path.join(app, "math"))).toBe(false);
    expect(fs.existsSync(path.join(app, "reading"))).toBe(false);
    for (const kept of ["layout.tsx", "loading.tsx", "daily-ten/page.tsx", "tests/page.tsx"])
      expect(fs.existsSync(path.join(app, kept)), kept).toBe(true);
  });
});

describe("the three old student pages", () => {
  it("open the portal's own, for now not permanently, and have no page left behind", async () => {
    const table = await redirects();
    for (const [old, destination] of [
      ["daily", "/dashboard/student"],
      ["history", "/dashboard/student?page=mistakes"],
      ["time-trial", "/dashboard/student?page=library#practice"],
    ]) {
      const source = `/learn/${old}`;
      expect(
        table.filter((r) => r.source === source),
        source
      ).toEqual([{ source, destination, permanent: false }]);
      expect(fs.existsSync(path.join(process.cwd(), "src/app/learn", old)), old).toBe(false);
    }
  });
});

describe("the old country, guide and state pages", () => {
  /** Where an address goes, read the way Next.js reads the table: the first source that matches. */
  const goes = async (address: string) =>
    (await redirects()).find((r) => getPathMatch(r.source, { strict: true })(address));

  it("open the home page for good, in every language and at any depth", async () => {
    for (const old of [
      "/sat-prep",
      "/sat-prep/india",
      "/sat-prep/morocco/fr",
      "/sat-prep/kenya/us-universities",
      "/sat-prep/bangladesh/bn/us-universities",
      "/sat-scores",
      "/sat-scores/florida",
      "/sat-scores/west-virginia",
      "/sat-scores/texas/anything/deeper",
    ])
      expect(await goes(old), old).toMatchObject({ destination: "/", permanent: true });
  });

  it("leave the college scores page and the other pages alone", async () => {
    for (const kept of ["/sat-scores-for-colleges", "/free-practice-test", "/research", "/schools"])
      expect(await goes(kept), kept).toBeUndefined();
  });
});

describe("the addresses people type to sign in or up", () => {
  it.each(["sign-in", "sign-up"])("/%s opens its page under /auth, for good", async (name) => {
    const found = (await redirects()).filter((r) => getPathMatch(r.source)(`/${name}`));
    expect(found).toEqual([
      { source: `/${name}/:path*`, destination: `/auth/${name}/:path*`, permanent: true },
    ]);
  });
});
