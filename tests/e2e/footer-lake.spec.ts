// The foot of the marketing pages (SitePage.tsx, foot.css, lib/valley/lake): Karman's name stands in a lake drawn
// live, the top bar steps aside so it never covers the links, and a device that cannot draw the lake (CI's has no
// graphics card) shows the drawn logo in its place, never an empty gap.
import { expect, test } from "@playwright/test";

// the cookie strip is asked where the law wants opt-in
test.use({ extraHTTPHeaders: { "cf-ipcountry": "DE" } });

for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const)
  test(`the footer shows the name, and no bar over its links, at ${width} wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/faq");
    const ks = page.locator("#ks");
    await expect(ks).toHaveAttribute("data-valley", "ready", { timeout: 40_000 });
    await page.evaluate(() =>
      scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })
    );
    await expect(ks).toHaveAttribute("data-lake", /^(up|no)$/, { timeout: 40_000 });
    const drawn = (await ks.getAttribute("data-lake")) === "up";
    await expect(page.locator(".ft-lake .k-logo")).toHaveCSS("opacity", drawn ? "0" : "1");

    const bar = page.locator(".hd");
    await expect(ks).toHaveAttribute("data-foot", "");
    await expect(bar).toHaveCSS("opacity", "0");
    /* the keyboard brings it back */
    await bar.locator("a").first().focus();
    await expect(bar).toHaveCSS("opacity", "1");
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());

    /* nothing lies over a link that is on the screen; the dev server's own badge, which no visitor has, sits over
       the social links */
    await page.addStyleTag({ content: "nextjs-portal { display: none !important }" });
    /* the cookie strip comes up over the foot of the page, which grows by as much: at its new end every link is free */
    await expect(page.locator(".kc")).toBeVisible();
    await expect
      .poll(() =>
        page.locator(".ft a").evaluateAll((links) => {
          scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
          return links
            .map((a) => {
              const r = a.getBoundingClientRect();
              const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
              return r.top < 0 || (top && (a === top || a.contains(top)))
                ? ""
                : a.getAttribute("href");
            })
            .filter(Boolean);
        })
      )
      .toEqual([]);

    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await expect(ks).not.toHaveAttribute("data-foot", "");
    await expect(bar).toHaveCSS("opacity", "1");
  });
