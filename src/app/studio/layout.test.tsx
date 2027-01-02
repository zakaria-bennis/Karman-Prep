// The cookie question never lies under the studio, where nobody sees it and the keyboard goes to it first.
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "u" }) }));
import StudioLayout from "./layout";

it("takes the question off the page, by the class it has", async () => {
  const html = renderToStaticMarkup(await StudioLayout({ children: "studio" }));
  expect(html).toMatch(/,\.kc\{display:none!important\}/);
  expect(readFileSync("src/components/consent/ReplayConsentBanner.tsx", "utf8")).toContain(
    'className="kc"'
  );
});
