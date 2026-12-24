// The founder's page of the live places: every rebuilt one, playing, with how many are done and how many are left.
//   node scripts/dev/places-board.mjs <out folder>
// Publish the folder as a private artifact. How far each place is stands in prototypes/places-board.json: change it
// when a place is joined, make the folder again and publish only what is new.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import sharp from "sharp";

const [out] = process.argv.slice(2);
if (!out) throw new Error("usage: places-board.mjs <out folder>");
const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const module = async (file) => {
  const made = await build({ entryPoints: [file], bundle: true, format: "esm", write: false });
  return import(
    `data:text/javascript;base64,${Buffer.from(made.outputFiles[0].text).toString("base64")}`
  );
};
const { PLACE_CREDITS } = await module("src/lib/places/credits.ts");
const { PLACE_NAMES } = await module("src/lib/places/today.ts");
const board = JSON.parse(read("../../prototypes/places-board.json"));
const done = Object.keys(board.rebuilt);
for (const name of [...done, ...board.now, ...board.passed])
  if (!PLACE_NAMES.includes(name)) throw new Error(`no such place: ${name}`);
if (board.now.some((name) => done.includes(name)))
  throw new Error("a place is both rebuilt and being rebuilt");

// what a place needs to play. Nearly all read the same noise picture, and a phone gets the large pictures too: fewer
// files to publish
mkdirSync(`${out}/places`, { recursive: true });
const plates = {};
const common = readFileSync("public/places/savanna/noise.webp");
const ownNoise = [];
for (const name of done) {
  const folder = `public/places/${name}`;
  plates[name] = JSON.parse(readFileSync(`${folder}/plate.json`, "utf8"));
  if (existsSync(`${folder}/noise.webp`) && !readFileSync(`${folder}/noise.webp`).equals(common)) {
    cpSync(`${folder}/noise.webp`, `${out}/places/${name}-noise.webp`);
    ownNoise.push(name);
  }
  for (const file of readdirSync(folder))
    if (!/^(still-|noise|plate|CREDITS)|-small/.test(file))
      cpSync(`${folder}/${file}`, `${out}/places/${name}-${file}`);
}
cpSync("public/places/savanna/noise.webp", `${out}/places/noise.webp`);
const swaps = [
  [/kit\.ts$/, /`\$\{\(globalThis[\s\S]*?\$\{file\}`/, "globalThis.__file(name, file)"],
  [
    /plate\.ts$/,
    /await fetch\(placeFile\(name, "plate\.json"\)\)\.then\(\(r\) => r\.json\(\)\)/,
    "globalThis.__plates[name]",
  ],
  [
    /clouds\/scene\.ts$/,
    /fetch\(file\("plate\.json"\)\)\.then\([^\n]*?\),\n/,
    "globalThis.__plates.clouds,\n",
  ],
];
await build({
  stdin: {
    contents: done
      .map((n, i) => `export { load as p${i} } from "@/lib/places/${n}/scene";`)
      .join("\n"),
    resolveDir: process.cwd(),
  },
  outfile: `${out}/scenes.js`,
  bundle: true,
  minify: true,
  format: "esm",
  logLevel: "error",
  plugins: [
    {
      name: "one-folder",
      setup: (made) =>
        made.onLoad({ filter: /places\/(kit|plate|clouds\/scene)\.ts$/ }, ({ path }) => {
          const [, from, to] = swaps.find(([file]) => file.test(path));
          const code = readFileSync(path, "utf8");
          if (!from.test(code)) throw new Error(`${path} no longer reads as it did`);
          return { contents: code.replace(from, () => to), loader: "ts" };
        }),
    },
  ],
});

// the tiles: seven to a row, one sheet for each hour
const [W, H, ROW] = [480, 300, 7];
for (const hour of ["day", "night"])
  await sharp({
    create: {
      width: W * ROW,
      height: H * Math.ceil(PLACE_NAMES.length / ROW),
      channels: 3,
      background: "#151326",
    },
  })
    .composite(
      await Promise.all(
        PLACE_NAMES.map(async (name, i) => ({
          input: await sharp(`public/places/${name}/still-${hour}.webp`).resize(W, H).toBuffer(),
          left: (i % ROW) * W,
          top: Math.floor(i / ROW) * H,
        }))
      )
    )
    .webp({ quality: 80 })
    .toFile(`${out}/tiles-${hour}.webp`);
for (const font of ["young-serif-latin-400-normal", "hanken-grotesk-latin-wght-normal"])
  cpSync(`src/app/fonts/web/${font}.woff2`, `${out}/${font}.woff2`);

// what is still to come stands in the plan: | place | where | colours | what moves |, bold once it is begun
const plan = [
  ...read("../../prototypes/PLACES-NEXT-2026-12-24.md").matchAll(
    /^\| (\**)([a-z-]+)\** +\| ([^|]*[a-z][^|]*?) +\| [^|]+\| [^|]+\|$/gm
  ),
]
  .filter(([, , name]) => !PLACE_NAMES.includes(name))
  .map(([, bold, , what]) => ({ begun: bold !== "", what: what[0].toUpperCase() + what.slice(1) }));

const near = ([day, night]) => day + night;
const entry = (name) => ({
  id: name,
  cell: PLACE_NAMES.indexOf(name),
  name: PLACE_CREDITS[name].name,
  where: PLACE_CREDITS[name].where,
  score: board.rebuilt[name],
  passed: board.passed.includes(name),
});
const data = {
  at: new Date().toISOString(),
  plates,
  ownNoise,
  scenes: done.slice(),
  all: PLACE_NAMES.length,
  done: done.sort((a, b) => near(board.rebuilt[a]) - near(board.rebuilt[b])).map(entry),
  now: board.now.map(entry),
  next: PLACE_NAMES.filter((n) => !done.includes(n) && !board.now.includes(n)).map(entry),
  goal: board.goal,
  begun: plan.filter((p) => p.begun).map((p) => p.what),
  ahead: plan.filter((p) => !p.begun).map((p) => p.what),
};
const json = JSON.stringify(data).replaceAll("<", "\\u003c");
writeFileSync(
  `${out}/index.html`,
  read("./places-board.html").replace("BOARD_DATA", () => json)
);
console.log(
  `${out}/index.html: ${data.done.length} rebuilt, ${data.now.length} now, ${data.next.length} next`
);
