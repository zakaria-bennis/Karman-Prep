// The home page's first Earth picture as a tiny blurred still inlined in the HTML, so the hero shows Earth
// at first paint even on a slow line, before the full poster arrives (founder's main first touch is an
// iPhone on mobile data). Writes src/lib/footage/placeholders.ts from the film's own frames.
//
//   node scripts/dev/footage-placeholders.mjs
//
// Run after scripts/dev/footage-build.sh. The frame is the home film's first one: homeFilmAt(mode, 0) in
// src/lib/footage/frames.ts (FIRST_SHOT.from); tests/unit/footage/frames.test.ts checks the two agree.
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const FROM = { dark: 0.19, light: 0 };
const WIDTH = { phone: 27, desktop: 48 };
const manifest = JSON.parse(readFileSync("public/footage/manifest.json", "utf8"));
const frame = {};
const data = {};
for (const mode of ["dark", "light"]) {
  frame[mode] = Math.round(FROM[mode] * (manifest[mode] - 1));
  data[mode] = {};
  for (const size of ["phone", "desktop"]) {
    const file = `public/footage/${manifest.cut}/${mode}-${size}/${String(frame[mode] + 1).padStart(4, "0")}.webp`;
    const tiny = await sharp(file)
      .resize({ width: WIDTH[size] })
      .webp({ quality: 80, smartSubsample: true })
      .toBuffer();
    data[mode][size] = `data:image/webp;base64,${tiny.toString("base64")}`;
  }
}
writeFileSync(
  "src/lib/footage/placeholders.ts",
  `// Written by scripts/dev/footage-placeholders.mjs: do not edit by hand.
// The home film's first frame, a few dozen pixels wide, inlined so Earth shows at first paint.
export const PLACEHOLDER_CUT = ${JSON.stringify(manifest.cut)};
export const PLACEHOLDER_FRAME = ${JSON.stringify(frame)} as const;
export const PLACEHOLDER = ${JSON.stringify(data, null, 2)} as const;
`
);
console.log(
  frame,
  Object.values(data)
    .flatMap((d) => Object.values(d))
    .map((u) => u.length)
);
