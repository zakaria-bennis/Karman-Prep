// Writes the lotus (exam-scenes/bloom/shape.ts) at some moments between bud and flower as plain numbers, for
// bloom.py: node scripts/dev/exam-scenes/bloom-shape.mjs <folder> <how many moments>
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const { buildSync } = createRequire(join(process.cwd(), "package.json"))("esbuild");
const [folder, count] = process.argv.slice(2);
const { text } = buildSync({
  entryPoints: ["src/app/dashboard/student/_portal/exam-scenes/bloom/shape.ts"],
  bundle: true,
  write: false,
  format: "esm",
}).outputFiles[0];
const shape = await import(`data:text/javascript;base64,${Buffer.from(text).toString("base64")}`);
mkdirSync(folder, { recursive: true });
const { local, atlas, faces } = shape.stillParts();
writeFileSync(join(folder, "local.bin"), local);
writeFileSync(join(folder, "atlas.bin"), atlas);
writeFileSync(join(folder, "faces.bin"), faces);
writeFileSync(join(folder, "layers.json"), JSON.stringify(shape.PETALS.map((p) => p.layer)));
for (let i = 0; i < Number(count); i++) {
  const points = new Float32Array(shape.POINTS * 3);
  shape.flower(points, i / (Number(count) - 1), 0);
  writeFileSync(join(folder, `points-${i}.bin`), points);
}
console.log(shape.POINTS, faces.length / 3);
