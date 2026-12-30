// @vitest-environment jsdom
// The words and the switch are one: PostHog is named on the card and in both policies exactly when the site
// was built with its key, and by none of them without it.
import { cleanup, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ usePathname: () => "/pricing", useRouter: () => ({}) }));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("@/components/site/SitePage", () => ({
  default: (p: { children: unknown }) => p.children,
}));
vi.mock("@/components/site/home/fonts", () => ({ litFonts: "" }));

const build = async (key: string, site = "") => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", key);
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_SITE", site);
  const [Card, Privacy, Cookies, gate] = await Promise.all([
    import("@/components/consent/ReplayConsentBanner"),
    import("@/app/(site)/privacy/page"),
    import("@/app/(site)/cookies/page"),
    import("@/components/consent/ConsentGate"),
  ]);
  return {
    card: render(<Card.default show />).container.textContent ?? "",
    privacy: renderToStaticMarkup(<Privacy.default />),
    cookies: renderToStaticMarkup(<Cookies.default />),
    oldYes: gate.stateFromCookie("karman_replay_consent=yes"),
    newYes: gate.stateFromCookie("karman_replay_consent=yes; karman_posthog=yes"),
  };
};

describe("the words that name PostHog", () => {
  beforeEach(() => {
    Object.defineProperty(window, "scrollY", { value: 5000, configurable: true });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it.each([
    ["no key", "", ""],
    ["a key of another kind", "phx_private", ""],
    ["the public pages switched off", "phc_test", "off"],
  ])("are nowhere with %s", async (_name, key, site) => {
    const p = await build(key, site);
    for (const text of [p.card, p.privacy, p.cookies]) expect(text).not.toMatch(/posthog/i);
    expect(p.card).toContain("We never share, lend or sell your data.");
    expect(p.privacy).toContain("No outside analytics or advertising company receives it.");
    expect(p.oldYes).toBe("consent_yes");
  });

  it("are on the card and in both policies with the key, and an older yes is asked again", async () => {
    const p = await build("phc_test");
    for (const text of [p.card, p.privacy, p.cookies]) expect(text).toContain("PostHog");
    expect(p.card).not.toContain("never share");
    expect(p.privacy).not.toContain("No outside analytics");
    expect(p.cookies).not.toContain("nothing is shared");
    expect([p.oldYes, p.newYes]).toEqual(["banner_ask", "consent_yes"]);
  });
});
