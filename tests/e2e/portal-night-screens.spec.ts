// Pictures of the seeded student's portal in its dark (night) and light (day) looks, at a phone's width
// and a laptop's, saved to portal-screens/ and uploaded by the E2E workflow as the `portal-screens`
// artifact, so the resting background can be seen as a real browser draws it without a dev server on a
// laptop (PR 469). The account is the invented seed student; these pages show no question text. The
// cookie note never shows on /admin or /dashboard (ReplayConsentBanner's app screens), so none is answered.
//
// Two pages: the Library (the home), and Progress, which has no sky of its own. On a phone the
// Library's first screen covers the whole screen with its own sky (a three.js scene, or with no WebGL,
// as here, its plain night ground: hero.module.css), so only Progress shows the portal's own picture
// there. Every picture is saved before anything is checked, and the checks are soft, so a failure
// never costs the other pictures.
//
// How the look is chosen (Shell.tsx): one `dark` state, from the account's saved theme or `?night=`
// (`?night=1` dark, `?night=0` light, for pictures: not saved). It sets the shell's `data-mode` and,
// through useMode, `<html data-kp-mode>`, which is what the background's picture follows
// (footage.module.css). The account menu's Light and Dark set the same state; the last test presses it
// as a student does and checks the picture follows at once, with every write blocked.
//
// The admin's "viewing as" pill and the dev server's issues badge are hidden in the pictures (asAStudent).
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

// a first-try failure must never pass unseen on a retry
test.describe.configure({ retries: 0 });

const SIZES: [string, number, number][] = [
  ["phone", 390, 844],
  ["desktop", 1440, 900],
];
const VIEWS = ["library", "progress"] as const;

/** The admin's "viewing as" pill and the dev server's issues badge: a student never sees either, and the
 *  pill sits over the phone's page title. Found by their words, hidden in place. */
async function asAStudent(page: Page) {
  await page.addStyleTag({ content: "nextjs-portal { visibility: hidden !important; }" });
  await page.evaluate(() => {
    for (const el of document.querySelectorAll<HTMLElement>("body *"))
      if (
        getComputedStyle(el).position === "fixed" &&
        /admin viewing as/i.test(el.textContent ?? "") &&
        (el.textContent?.length ?? 0) < 120
      )
        el.style.visibility = "hidden";
  });
}

const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (c: number[]) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

async function impersonate(page: Page, email: string) {
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto(`/admin/people?q=${encodeURIComponent(email)}`);
  const row = page.getByRole("link", { name: new RegExp(email.replace(/[.]/g, "\\.")) });
  await expect(row).toBeVisible();
  await row.click();
  await expect(page).toHaveURL(/\/admin\/people\/[0-9a-f-]{36}$/);
  await page.getByRole("button", { name: "See the app as them" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/admin"), { timeout: 75_000 });
}

/** A full-screen ask the portal shows once (the homework challenge prompt, the Streak saver): it is
 *  answered the way a student would, with its own Later or Not now, and the test waits for it to leave.
 *  Nothing is hidden: an ask still up afterwards fails the title check as covered. */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  for (let k = 0; k < 3; k++) {
    const ask = page.locator('[role="dialog"][aria-modal="true"]').filter({
      has: page.getByRole("button", { name: /^(Later|Not now)$/ }),
    });
    if ((await ask.count()) === 0) return;
    await ask
      .first()
      .getByRole("button", { name: /^(Later|Not now)$/ })
      .click();
    await expect(ask).toHaveCount(0, { timeout: 5000 });
    await page.waitForTimeout(500);
  }
}

const poster = (page: Page) =>
  page
    .locator("[data-backdrop] [class*=poster]")
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundImage);

/** The page title's ink against the darkest and lightest tenth of the pixels behind it, the words
 *  hidden; an error naming the covering element if something lies over the title. */
async function titleContrast(
  page: Page,
  width: number
): Promise<{ error?: string; text?: string; worst?: number }> {
  const t = await page.evaluate(() => {
    const el = [...document.querySelectorAll("h1")].find((h) => {
      const r = h.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(h).visibility !== "hidden";
    });
    if (!el) return null;
    const r = el.getBoundingClientRect();
    // what lies over the title's centre, down to the title: covered only by something that paints (a
    // see-through button over it, like the Library's two halves, is not a cover)
    const paints = (n: Element) => {
      const cs = getComputedStyle(n);
      if (cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
      if (/^(CANVAS|IMG|VIDEO|svg)$/.test(n.tagName)) return true;
      const bg = cs.backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [];
      return (
        (bg.length === 4 ? bg[3] > 0.05 : bg.length === 3) ||
        cs.backdropFilter !== "none" ||
        cs.backgroundImage !== "none"
      );
    };
    let top: Element | null = null;
    for (const n of document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)) {
      if (n === el || el.contains(n)) break;
      if (n.contains(el)) continue;
      if (paints(n)) {
        top = n;
        break;
      }
    }
    const cover = top
      ? `${top.tagName.toLowerCase()}${top.id ? `#${top.id}` : ""}${
          typeof top.className === "string" && top.className
            ? `.${top.className.split(" ").join(".")}`
            : ""
        }`
      : null;
    const color = getComputedStyle(el)
      .color.match(/[\d.]+/g)!
      .slice(0, 3)
      .map(Number);
    const text = el.textContent?.trim() ?? "";
    return { text, cover, color, x: r.left, y: r.top, w: r.width, h: r.height };
  });
  if (!t) return { error: "no visible h1" };
  if (t.cover) return { error: `"${t.text}" is covered by ${t.cover}`, text: t.text };
  const hide = await page.addStyleTag({
    content:
      "body *{transition:none!important;color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}",
  });
  await page.waitForTimeout(300);
  const { data, info } = await sharp(await page.screenshot())
    .raw()
    .toBuffer({ resolveWithObject: true });
  await hide.evaluate((n) => (n as HTMLElement).remove());
  const scale = info.width / width;
  const px: number[][] = [];
  for (
    let y = Math.floor((t.y + t.h * 0.2) * scale);
    y < Math.floor((t.y + t.h * 0.85) * scale);
    y += 2
  )
    for (let x = Math.floor(t.x * scale); x < Math.floor((t.x + t.w) * scale); x += 3) {
      const i = (y * info.width + x) * info.channels;
      px.push([data[i], data[i + 1], data[i + 2]]);
    }
  px.sort((a, b) => lum(a) - lum(b));
  const ink = lum(t.color);
  return {
    text: t.text,
    worst: Math.min(
      ratio(ink, lum(px[Math.floor(px.length * 0.1)])),
      ratio(ink, lum(px[Math.floor(px.length * 0.9)]))
    ),
  };
}

test("student portal at rest, night and day, phone and desktop", async ({ page }) => {
  test.setTimeout(300_000);
  await impersonate(page, "dev-seed-mid@karman.local");
  for (const look of ["dark", "light"] as const)
    for (const [size, w, h] of SIZES)
      for (const view of VIEWS) {
        const at = `${view}, ${look}, ${size}`;
        await page.setViewportSize({ width: w, height: h });
        await page.goto(`/dashboard/student?page=${view}&night=${look === "dark" ? 1 : 0}`);
        await expect(page.locator("[data-backdrop]").first()).toBeAttached({ timeout: 60_000 });
        await settle(page);
        await asAStudent(page);
        await page.screenshot({ path: `portal-screens/student-${view}-${look}-${size}.png` });
        await expect.soft(page.locator("html"), at).toHaveAttribute("data-kp-mode", look);
        expect.soft(await poster(page), at).toContain(look === "dark" ? "night-" : "light-");
        const title = await titleContrast(page, w);
        test
          .info()
          .annotations.push({ type: "title", description: `${at}: ${JSON.stringify(title)}` });
        expect.soft(title.error, at).toBeUndefined();
        expect
          .soft(title.worst ?? 0, `${at}: title "${title.text}" 4.5 to 1`)
          .toBeGreaterThanOrEqual(4.5);
      }
});

test("pressing Light in the account menu turns the picture to day at once", async ({ page }) => {
  test.setTimeout(180_000);
  await impersonate(page, "dev-seed-mid@karman.local");
  // from here on, reads only: the choice is not saved (settingsStore.ts only warns when a save fails)
  await page.route("**/*", (r) =>
    ["GET", "HEAD"].includes(r.request().method()) ? r.continue() : r.abort()
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/dashboard/student?page=progress&night=1");
  await expect(page.locator("html")).toHaveAttribute("data-kp-mode", "dark", { timeout: 60_000 });
  await settle(page);
  expect(await poster(page)).toContain("night-");
  // the rail keeps the avatar tucked until it is hovered, and the dev server's badge lies over it: the
  // same buttons are pressed with a real click event, which runs the same handlers a student's press does
  await asAStudent(page);
  await page.getByRole("button", { name: /, account$/ }).dispatchEvent("click");
  const light = page
    .getByRole("group", { name: "Appearance" })
    .getByRole("button", { name: "Light" });
  await expect(light).toBeAttached({ timeout: 5000 });
  await light.dispatchEvent("click");
  await expect(page.locator("html")).toHaveAttribute("data-kp-mode", "light", { timeout: 1000 });
  await expect(page.locator(".kp-shell").first()).toHaveAttribute("data-mode", "light", {
    timeout: 1000,
  });
  await expect.poll(() => poster(page), { timeout: 1000 }).toContain("light-");
  await page.keyboard.press("Escape");
  await asAStudent(page);
  await page.waitForTimeout(800);
  await page.screenshot({ path: "portal-screens/student-progress-switched-to-light-desktop.png" });
});
