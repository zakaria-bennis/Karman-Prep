// The pictures for Karman's pages on Instagram, TikTok, Facebook and YouTube, drawn from the logo
// (src/lib/brand/logo.ts) over one of the portal's own places
// (above the clouds at night, public/places/clouds/CREDITS.md):
//   npx tsx scripts/design/social-pictures.mts [folder]      (default prototypes/socials)
// profile.png is the fox alone, because every one of them cuts it to a circle and shows it small.
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import * as brand from "../../src/lib/brand/logo";

// a .ts file read from an .mts one arrives whole under `default` in some versions of tsx
const { iconSvg, logoSvg, LOGO_TONES } = (
  "default" in brand ? brand.default : brand
) as typeof brand;

const REPO = new URL("../..", import.meta.url).pathname.replace(/\/$/, "");
const OUT = process.argv[2] ?? `${REPO}/prototypes/socials`;
mkdirSync(OUT, { recursive: true });
const land = `data:image/webp;base64,${readFileSync(`${REPO}/public/places/clouds/still-night.webp`).toString("base64")}`;
const vars = (t: keyof typeof LOGO_TONES) =>
  ` style="--kl-ink:${LOGO_TONES[t].ink};--kl-shade:${LOGO_TONES[t].shade};--kl-tip:${LOGO_TONES[t].tip}"`;

const browser = await chromium.launch({ executablePath: process.env.CHROME });
const page = await browser.newPage();
async function shot(name: string, w: number, h: number, html: string, clear = false) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<style>html,body{margin:0}svg{display:block}</style>${html}`);
  await page.waitForTimeout(150);
  const jpg = name.endsWith(".jpg");
  await page.screenshot({
    path: `${OUT}/${name}`,
    omitBackground: clear,
    ...(jpg ? { type: "jpeg" as const, quality: 92 } : {}),
  });
  console.log(name, `${w} x ${h}`);
}
/** The landscape with the logo in the middle, `share` of the width across, `rise` up from the middle. */
const cover = (w: number, h: number, logo: number, top: number) =>
  `<div style="width:${w}px;height:${h}px;background:url(${land}) 50% 45%/cover;position:relative">
     <div style="position:absolute;left:50%;top:${top}px;width:${logo}px;transform:translateX(-50%)">
       ${logoSvg("c", "dark", vars("dark")).replace("<svg ", '<svg width="100%" ')}</div></div>`;

await shot(
  "profile.png",
  1080,
  1080,
  `<div style="width:1080px">${iconSvg({ shape: "square", zoom: 0.84 })}</div>`
);
// Facebook shows 820 by 312 on a computer and the middle 640 on a phone; drawn at twice the size
await shot("facebook-cover.jpg", 1640, 624, cover(1640, 624, 720, 130));
// YouTube shows only the middle 1235 by 338 on a phone, so the logo stays inside it
await shot("youtube-banner.jpg", 2560, 1440, cover(2560, 1440, 900, 570));
for (const t of ["light", "dark"] as const)
  await shot(
    `logo-for-${t}-backgrounds.png`,
    2624,
    796,
    `<div style="width:2624px">${logoSvg("l", t, vars(t)).replace("<svg ", '<svg width="100%" ')}</div>`,
    true
  );
await browser.close();
