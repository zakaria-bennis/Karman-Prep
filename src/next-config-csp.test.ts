// @vitest-environment node
// The Content-Security-Policy trial (next.config.mjs): still report-only, now with somewhere to send
// the reports (Sentry), and with the uploaded audio and video hosts it would otherwise have blocked.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

const load = (file: string) => import(pathToFileURL(path.join(process.cwd(), file)).href);

describe("cspReportUri", () => {
  it("turns a Sentry DSN into the project's security report address", async () => {
    const { cspReportUri } = await load("scripts/build/csp-report.mjs");
    expect(cspReportUri("https://abc123def@o4501.ingest.us.sentry.io/4507")).toBe(
      "https://o4501.ingest.us.sentry.io/api/4507/security/?sentry_key=abc123def"
    );
  });

  it.each([
    undefined,
    "",
    "not a url",
    "http://abc123@o1.ingest.sentry.io/2",
    "https://o1.ingest.sentry.io/2",
    "https://abc123@o1.ingest.sentry.io/x/y",
  ])("gives nothing for %s", async (dsn) => {
    const { cspReportUri } = await load("scripts/build/csp-report.mjs");
    expect(cspReportUri(dsn)).toBe("");
  });
});

describe("the security headers", () => {
  it("send the policy report-only, with uploaded audio and video allowed", async () => {
    const config = await load("next.config.mjs");
    const [rule] = await config.default.headers();
    const keys = rule.headers.map((h: { key: string }) => h.key);
    expect(keys).toContain("Content-Security-Policy-Report-Only");
    expect(keys).not.toContain("Content-Security-Policy");
    const csp = rule.headers.find(
      (h: { key: string }) => h.key === "Content-Security-Policy-Report-Only"
    ).value as string;
    expect(csp).toContain("media-src 'self' blob: https://*.r2.dev https://images.karmanprep.com");
    expect(csp).toContain("object-src 'none'");
  });

  it("sends no report from pages whose address can carry a private link", async () => {
    const config = await load("next.config.mjs");
    const [, ...quiet] = await config.default.headers();
    expect(quiet.map((r: { source: string }) => r.source)).toEqual([
      "/reserve/:path*",
      "/join/:path*",
      // the founder's payment link, and a booked call's own link
      "/family/:path*",
      "/call",
      "/auth/:path*",
      // a Page Studio invite carries its secret in the address
      "/studio/join/:path*",
    ]);
    for (const rule of quiet) {
      expect(rule.headers).toHaveLength(1);
      expect(rule.headers[0].key).toBe("Content-Security-Policy-Report-Only");
      expect(rule.headers[0].value).not.toContain("report-uri");
      expect(rule.headers[0].value).toContain("object-src 'none'");
    }
  });
});
