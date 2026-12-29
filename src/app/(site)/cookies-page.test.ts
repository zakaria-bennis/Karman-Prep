// The Cookie Policy (cookies/page.tsx) must name every cookie karmanprep.com sets. This lists each cookie
// the code sets, with the file that sets it, and fails when a file sets a cookie not listed here, so a new
// cookie cannot ship without a line on the policy page (launch checklist, 2026-12-10).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const policy = readFileSync(join(ROOT, "src/app/(site)/cookies/page.tsx"), "utf8");

/** Each cookie Karman's own code sets, and where. Clerk's sign-in cookies are set by Clerk itself. */
const SET: Record<string, string> = {
  karman_replay_consent: "src/app/api/consent/route.ts",
  "kp-student-invite": "src/app/join/student/[token]/start/route.ts",
  cal_oauth_state: "src/app/api/cal/oauth/start/route.ts",
  "kp-link-state": "src/app/api/tutor/link/[service]/start/route.ts",
  karman_impersonate_role: "src/app/admin/impersonation-actions.ts",
  karman_impersonate_user_id: "src/app/admin/impersonation-actions.ts",
  kp_site_lock: "src/lib/site-lock/lock.ts",
  "kp-exam-test": "src/app/learn/exam-actions.ts",
};

/** Set only on a developer's computer: the route answers 404 in production. */
const DEV_ONLY = new Set(["src/app/dev/as/route.ts"]);

/** Files that set a cookie: a cookies().set / response.cookies.set call, or a raw set-cookie header. */
function settingFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) settingFiles(path, out);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) {
      const text = readFileSync(path, "utf8");
      const sets =
        /\.cookies\.set\(/.test(text) ||
        /"set-cookie":/i.test(text) ||
        (/await cookies\(\)/.test(text) && /\b(store|c|jar)\.set\(/.test(text));
      if (sets) out.push(relative(ROOT, path));
    }
  }
  return out;
}

describe("the Cookie Policy", () => {
  it("names every cookie the site sets, and Clerk's sign-in cookies", () => {
    // the consent cookie's row reads its name from the same constant the server uses
    expect(policy).toContain("[\n    CONSENT_COOKIE,");
    for (const name of Object.keys(SET).filter((n) => n !== "karman_replay_consent"))
      expect(policy).toContain(name);
    expect(policy).toContain("__session");
  });

  it("each listed cookie is still set by its file", () => {
    for (const [name, file] of Object.entries(SET)) {
      // the file names the cookie itself, or uses the constant that holds its name
      const text = readFileSync(join(ROOT, file), "utf8");
      const holder = /(\w+_COOKIE)\b/.exec(text)?.[1];
      expect(text.includes(`"${name}"`) || !!holder, `${name} in ${file}`).toBe(true);
    }
  });

  it("no other file sets a cookie the policy does not know about", () => {
    const known = new Set([...Object.values(SET), ...DEV_ONLY]);
    // the Cal callback only clears its own state cookie
    known.add("src/app/api/cal/oauth/callback/route.ts");
    const unknown = settingFiles(join(ROOT, "src")).filter((f) => !known.has(f));
    expect(unknown).toEqual([]);
  });
});
