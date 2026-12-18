// The offline page (public/offline.html) is kept on the device by the service worker (public/sw.js)
// under a name that carries the page's hash. A changed page with an unchanged name would never reach
// a device that already has the old one.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (name: string) => readFileSync(join(process.cwd(), "public", name), "utf8");

describe("the offline page and its service worker", () => {
  it("names the kept copy after the page's hash", () => {
    const hash = createHash("sha256").update(read("offline.html")).digest("hex").slice(0, 8);
    expect(read("sw.js")).toContain(`const CACHE = "kp-offline-${hash}";`);
  });

  it("loads nothing from the network: its two fonts are inlined, and the logo's mask is in the page", () => {
    const page = read("offline.html");
    expect(page).not.toMatch(
      /<link\b|<img\b|src=|@import|url\((?!data:font\/woff2;base64,|#kl-offline\))/
    );
    expect(page.match(/url\(data:font\/woff2;base64,/g)).toHaveLength(2);
  });

  it("keeps the page under its served address, not the .html one Cloudflare redirects", () => {
    expect(read("sw.js")).toContain('const OFFLINE_URL = "/offline";');
  });

  it("only ever answers page loads", () => {
    expect(read("sw.js")).toContain('if (event.request.mode !== "navigate") return;');
  });
});
