// The founder's page of the live places: what is being made at this moment, every finished one playing, and what is left.
//   node scripts/dev/places-board.mjs serve <folder for its small files> [port]     the live page, http://localhost:4821
//   node scripts/dev/places-board.mjs <out folder>                                  the same as a folder, to publish
// How each finished place scored stands in prototypes/places-board.json: change it when a place is joined. What is being
// made is read from $PLACES_WORK/<place>/ (status.json, day.jpg, night.jpg, moving.mp4), which the sessions that make
// places keep up to date; the live page looks there every few seconds.
import {
  cpSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { build } from "esbuild";
import sharp from "sharp";

const live = process.argv[2] === "serve";
const [out, port = 4821] = process.argv.slice(live ? 3 : 2);
if (!out) throw new Error("usage: places-board.mjs [serve] <out folder> [port]");
const WORK = process.env.PLACES_WORK ?? "/Users/zakariabennis/Karman-Prep-ops/places/work";
const QUEUE = "/Users/zakariabennis/Karman-Prep-ops/mac/state.json"; // which heavy jobs run on this Mac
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
for (const name of done) if (!PLACE_NAMES.includes(name)) throw new Error(`no such place: ${name}`);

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
    if (!live) cpSync(`${folder}/noise.webp`, `${out}/places/${name}-noise.webp`);
    ownNoise.push(name);
  }
  if (live) continue; // the live page reads them where they are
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
});
const data = {
  at: new Date().toISOString(),
  plates,
  ownNoise,
  scenes: done.slice(),
  live,
  all: PLACE_NAMES.length,
  done: done.sort((a, b) => near(board.rebuilt[a]) - near(board.rebuilt[b])).map(entry),
  goal: board.goal,
  begun: plan.filter((p) => p.begun).map((p) => p.what),
  ahead: plan.filter((p) => !p.begun).map((p) => p.what),
};
const json = JSON.stringify(data).replaceAll("<", "\\u003c");
writeFileSync(
  `${out}/index.html`,
  read("./places-board.html").replace("BOARD_DATA", () => json)
);

/** What is being made now, the furthest first, and whether the Mac is drawing. */
function work() {
  const places = [];
  for (const id of existsSync(WORK) ? readdirSync(WORK) : []) {
    try {
      const status = JSON.parse(readFileSync(`${WORK}/${id}/status.json`, "utf8"));
      const files = Object.fromEntries(
        ["day.jpg", "night.jpg", "moving.mp4"]
          .filter((file) => existsSync(`${WORK}/${id}/${file}`))
          .map((file) => [
            file.split(".")[0],
            Math.round(statSync(`${WORK}/${id}/${file}`).mtimeMs),
          ])
      );
      places.push({ id, ...status, files });
    } catch {} // half written: the next look has it
  }
  let drawing = null;
  try {
    const job = JSON.parse(readFileSync(QUEUE, "utf8")).running.find(
      (j) => j.kind === "render" && j.who.startsWith("backgrounds") && j.start
    );
    if (job) drawing = Math.round((Date.now() / 1000 - job.start) / 60);
  } catch {}
  return { places: places.sort((a, b) => b.step - a.step), drawing, made: data.at };
}

if (live) {
  const kinds = {
    html: "text/html",
    js: "text/javascript",
    json: "application/json",
    webp: "image/webp",
    jpg: "image/jpeg",
    mp4: "video/mp4",
    woff2: "font/woff2",
  };
  const where = (path) => {
    if (path === "/") return `${out}/index.html`;
    const [, folder, file] = path.match(/^\/(?:(work|places)\/)?([\w./-]+)$/) ?? [];
    if (!file || file.includes("..")) return null;
    if (folder === "work") return `${WORK}/${file}`;
    if (folder !== "places") return `${out}/${file}`;
    if (file === "noise.webp") return "public/places/savanna/noise.webp";
    const name = done
      .filter((n) => file.startsWith(`${n}-`))
      .sort((a, b) => b.length - a.length)[0];
    return name ? `public/places/${name}/${file.slice(name.length + 1)}` : null;
  };
  createServer((ask, give) => {
    const path = decodeURIComponent(ask.url.split("?")[0]);
    if (path === "/now") {
      give.writeHead(200, { "content-type": kinds.json, "cache-control": "no-store" });
      return give.end(JSON.stringify(work()));
    }
    const file = where(path);
    if (!file || !existsSync(file) || !statSync(file).isFile()) return give.writeHead(404).end();
    const { size } = statSync(file);
    const head = {
      "content-type": kinds[file.split(".").pop()] ?? "text/plain",
      "cache-control": "no-cache",
      "accept-ranges": "bytes",
    };
    const [, from, to] = ask.headers.range?.match(/bytes=(\d+)-(\d*)/) ?? []; // Safari plays a film only in parts
    if (!from)
      return createReadStream(file).pipe(give.writeHead(200, { ...head, "content-length": size }));
    const end = to ? Math.min(+to, size - 1) : size - 1;
    give.writeHead(206, {
      ...head,
      "content-length": end - from + 1,
      "content-range": `bytes ${from}-${end}/${size}`,
    });
    createReadStream(file, { start: +from, end }).pipe(give);
  }).listen(+port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
} else console.log(`${out}/index.html: ${data.done.length} finished`);
