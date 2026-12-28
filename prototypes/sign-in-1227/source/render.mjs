// node render.mjs scale set,set modes(night,day) out
import { open } from "./shoot.mjs"; import { SETS } from "./sets.mjs"; import fs from "fs";
const [, , k, which, modes = "night", only = ""] = process.argv; const O = "/tmp/karman-mock/r/"; fs.mkdirSync(O, { recursive: true });
for (const [n, [site, v]] of Object.entries(SETS)) { if (!which.split(",").includes(n)) continue; const s = await open(site);
  for (const [page, vs] of Object.entries(v)) for (const [shape, o] of Object.entries(vs)) for (const m of modes.split(",")) { if (only && !`${page}-${shape}`.match(only)) continue;
    const [w, h] = shape === "wide" ? [1440 * k, 789 * k] : [780 * k, 1520 * k]; await s.draw({ time: 40, lift: 1, ...structuredClone(o), w: Math.round(w), h: Math.round(h), day: m === "day" ? 1 : 0 }, `${O}${n === "room" ? "two" : n}-${page}-${shape}-${m}.png`); }
  await s.close(); }
