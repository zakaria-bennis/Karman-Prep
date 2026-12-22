// Renders Karman's tab, home screen and manifest icons and the email logo from src/lib/brand/logo.ts
// (founder's pick, 2026-12-17; straight letters and a fox-only tab icon, the same day), and checks the inline logo against his files pixel by pixel.
//   npx tsx scripts/design/brand-icons.mts --check           only the comparison
//   npx tsx scripts/design/brand-icons.mts [sheet folder]    write the icons, and a sheet to look at
// The founder's files are in Karman-Prep-ops/finish-1217/logo-final (FINAL below).
import { chromium } from "playwright";
import sharp from "sharp";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import * as brand from "../../src/lib/brand/logo";

// a .ts file read from an .mts one arrives whole under `default` in some versions of tsx
const { foxSvg, iconSvg, logoSvg, LOGO_TONES } = ("default" in brand ? brand.default : brand) as typeof brand;

const REPO = new URL("../..", import.meta.url).pathname.replace(/\/$/, "");
const FINAL =
  process.env.LOGO_FINAL ?? `${process.env.HOME}/Karman-Prep-ops/finish-1217/logo-final`;
const OUT = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "/tmp";
const CHECK = process.argv.includes("--check");
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME });
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function shot(svg: string, w: number, h: number, bg = "transparent"): Promise<Buffer> {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(
    `<style>html,body{margin:0;background:${bg}}svg{display:block;width:${w}px;height:${h}px}</style>${svg}`
  );
  return page.screenshot({
    omitBackground: bg === "transparent",
    clip: { x: 0, y: 0, width: w, height: h },
  });
}
const vars = (t: keyof typeof LOGO_TONES) =>
  ` style="--kl-ink:${LOGO_TONES[t].ink};--kl-shade:${LOGO_TONES[t].shade};--kl-tip:${LOGO_TONES[t].tip}"`;

// 1. the inline logo against the files, where they are on this computer
const HERE = existsSync(FINAL);
if (!HERE) console.log(`No ${FINAL} here: the drawing was not compared with the founder's files.`);
for (const t of HERE ? (["light", "dark"] as const) : []) {
  const a = await shot(readFileSync(`${FINAL}/karman-logo-${t}.svg`, "utf8"), 1312, 398, "#808080");
  const b = await shot(logoSvg("x1", t, vars(t)), 1312, 398, "#808080");
  const ra = await sharp(a).raw().toBuffer();
  const rb = await sharp(b).raw().toBuffer();
  let diff = 0;
  for (let i = 0; i < ra.length; i++) if (Math.abs(ra[i] - rb[i]) > 2) diff++;
  console.log(`logo ${t}: ${diff} channel values differ out of ${ra.length}`);
}
if (HERE) {
  const a = await shot(readFileSync(`${FINAL}/icon-yellow.svg`, "utf8"), 400, 400, "#808080");
  const b = await shot(iconSvg(), 400, 400, "#808080");
  const ra = await sharp(a).raw().toBuffer();
  const rb = await sharp(b).raw().toBuffer();
  let diff = 0;
  for (let i = 0; i < ra.length; i++) if (Math.abs(ra[i] - rb[i]) > 2) diff++;
  console.log(`icon: ${diff} channel values differ out of ${ra.length}`);
}
if (CHECK) {
  await browser.close();
  process.exit(0);
}

// 2. the icons. The tab and the manifest's ordinary icons are the fox on a yellow circle (founder,
// 2026-12-22); Apple's home screen icon and the maskable icon keep the yellow square, because iOS and
// Android fill what is transparent with a color of their own.
const png = (svg: string, s: number) => shot(svg, s, s);
const p16 = await png(foxSvg(), 16);
const p32 = await png(foxSvg(), 32);
const p48 = await png(foxSvg(), 48);
if (HERE) writeFileSync(`${FINAL}/icon-fox.svg`, foxSvg());
writeFileSync(`${REPO}/src/app/apple-icon.png`, await png(iconSvg({ shape: "square" }), 180));
mkdirSync(`${REPO}/public/brand`, { recursive: true });
writeFileSync(`${REPO}/public/brand/icon-192.png`, await png(foxSvg(), 192));
writeFileSync(`${REPO}/public/brand/icon-512.png`, await png(foxSvg(), 512));
writeFileSync(
  `${REPO}/public/brand/icon-maskable-512.png`,
  await png(iconSvg({ shape: "square", zoom: 0.8 }), 512)
);
// the email logo: the light logo, twice the size it is shown at (160 by 49), on no background
writeFileSync(
  `${REPO}/public/brand/karman-logo-email.png`,
  await shot(logoSvg("e", "light", vars("light")), 320, 97)
);

// favicon.ico: PNG entries (16, 32, 48)
const imgs = [
  [16, p16],
  [32, p32],
  [48, p48],
] as const;
const head = Buffer.alloc(6 + 16 * imgs.length);
head.writeUInt16LE(0, 0);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(imgs.length, 4);
let off = head.length;
imgs.forEach(([s, b], i) => {
  const e = 6 + 16 * i;
  head.writeUInt8(s, e);
  head.writeUInt8(s, e + 1);
  head.writeUInt8(0, e + 2);
  head.writeUInt8(0, e + 3);
  head.writeUInt16LE(1, e + 4);
  head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(b.length, e + 8);
  head.writeUInt32LE(off, e + 12);
  off += b.length;
});
writeFileSync(`${REPO}/src/app/favicon.ico`, Buffer.concat([head, ...imgs.map(([, b]) => b)]));

// 3. a sheet of the icons at real size and enlarged, for checking by eye
const big = (b: Buffer, s: number) =>
  `<img src="data:image/png;base64,${b.toString("base64")}" width="${s}" height="${s}" style="image-rendering:pixelated">`;
const p180 = readFileSync(`${REPO}/src/app/apple-icon.png`);
const p192 = readFileSync(`${REPO}/public/brand/icon-192.png`);
const p512 = readFileSync(`${REPO}/public/brand/icon-512.png`);
const pm = readFileSync(`${REPO}/public/brand/icon-maskable-512.png`);
const row = (
  bg: string,
  fg: string
) => `<div style="background:${bg};color:${fg};padding:24px;display:flex;gap:28px;align-items:end;font:14px system-ui">
 <figure>${big(p16, 16)}<figcaption>16</figcaption></figure>
 <figure>${big(p32, 32)}<figcaption>32</figcaption></figure>
 <figure>${big(p180, 180)}<figcaption>180 Apple (square; iOS rounds it)</figcaption></figure>
 <figure>${big(p192, 192)}<figcaption>192</figcaption></figure>
 <figure>${big(p512, 256)}<figcaption>512 (shown at 256)</figcaption></figure>
 <figure><div style="width:256px;height:256px;border-radius:50%;overflow:hidden">${big(pm, 256)}</div><figcaption>512 maskable, in a circle</figcaption></figure></div>`;
const zoomRow = `<div style="background:#fff;padding:24px;display:flex;gap:28px;align-items:end;font:14px system-ui">
 <figure>${big(p16, 128)}<figcaption>16 px, enlarged 8x</figcaption></figure>
 <figure>${big(p32, 128)}<figcaption>32 px, enlarged 4x</figcaption></figure></div>`;
await page.setViewportSize({ width: 1240, height: 900 });
await page.setContent(
  `<body style="margin:0">${row("#f6f1e6", "#222")}${row("#141414", "#eee")}${zoomRow}</body>`
);
await page.screenshot({ path: `${OUT}/icons-sheet.png`, fullPage: true });
await browser.close();
console.log("done");
