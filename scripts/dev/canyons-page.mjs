// Builds one stand-alone page with every canyon place on it, moving, behind sample portal cards, for the founder to
// try on his own phone and laptop. It is place-page.html with a row of names. Publish the folder it writes as a
// private artifact (index.html is the page).
//   node scripts/dev/canyons-page.mjs <out folder>
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const [out] = process.argv.slice(2);
if (!out) throw new Error("usage: canyons-page.mjs <out folder>");
const PLACES = {
  river: "River",
  "great-canyon": "Great canyon",
  "river-bend": "River bend",
  "zion-valley": "Zion valley",
  "canyon-pool": "Canyon pool",
  "slot-canyon": "Slot canyon",
};
const names = Object.keys(PLACES);
mkdirSync(`${out}/places`, { recursive: true });
for (const name of names)
  cpSync(`public/places/${name}`, `${out}/places/${name}`, { recursive: true });
for (const font of ["young-serif-latin-400-normal", "hanken-grotesk-latin-wght-normal"])
  cpSync(`src/app/fonts/web/${font}.woff2`, `${out}/${font}.woff2`);
await build({
  entryPoints: Object.fromEntries(names.map((n) => [n, `src/lib/places/${n}/scene.ts`])),
  bundle: true,
  splitting: true,
  format: "esm",
  outdir: `${out}/scenes`,
  logLevel: "error",
});

const swap = (html, from, to) => {
  if (!html.includes(from)) throw new Error(`place-page.html changed: ${from.slice(0, 60)}`);
  return html.replace(from, () => to);
};
let page = readFileSync(new URL("./place-page.html", import.meta.url), "utf8")
  .replaceAll("PLACE_NAME", names[0])
  .replaceAll("PLACE_TITLE", "Karman Prep: the canyons");
page = swap(
  page,
  "a live, moving landscape",
  "six live, moving canyon landscapes, picked by name,"
);
page = swap(page, "a draft background for", "draft backgrounds for");
page = swap(
  page,
  "</style>",
  `  #names { display: flex; flex-wrap: wrap; gap: 8px; }
      #names button { min-height: 44px; padding: 0 16px; }
      #names button[aria-pressed="true"] { background: var(--ink); color: #1c2233; }
      .day #names button[aria-pressed="true"] { color: #fff; }
      .bare main { opacity: 1; pointer-events: auto; }
      .bare .card { visibility: hidden; }
    </style>`
);
page = swap(
  page,
  "<main>",
  `<main>
      <div id="names" role="group" aria-label="Places">${names
        .map((n) => `<button data-place="${n}" aria-pressed="false">${PLACES[n]}</button>`)
        .join("")}</div>`
);
const [before] = page.split('<script type="module">');
writeFileSync(
  `${out}/index.html`,
  `${before}<script type="module">
      globalThis.__placeBase = "places/";
      const root = document.documentElement;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const small = Math.min(innerWidth, innerHeight) < 600;
      const soft = new URLSearchParams(location.search).has("soft");
      const light = document.getElementById("light");
      const bare = document.getElementById("bare");
      const buttons = [...document.querySelectorAll("[data-place]")];
      const lean = [0, 0];
      let canvas = document.getElementById("sky");
      let place = null, name = "", asked = 0, born = 0;
      let budget = small ? 420000 : 1300000;
      let day = 0, goal = 0, last = 0, slow = 0, n = 0, px = 0, py = 0;
      const photo = () => {
        canvas.style.backgroundImage = \`url(places/\${name}/still-\${goal ? "day" : "night"}\${innerWidth < innerHeight ? "-phone" : ""}.webp)\`;
      };
      const size = () => {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        const k = Math.min(Math.sqrt(budget / (w * h)), Math.min(devicePixelRatio, 2));
        place.size(Math.round(w * k), Math.round(h * k));
      };
      async function go(to) {
        const mine = ++asked;
        name = to;
        buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.place === to)));
        const fresh = canvas.cloneNode();
        const old = place;
        place = null;
        canvas.replaceWith(fresh);
        canvas = fresh;
        old?.dispose();
        photo();
        const { load } = await import(\`./scenes/\${to}.js\`);
        if (mine !== asked) return;
        const made = await load(fresh, small, soft).catch((e) => console.warn(String(e)));
        if (mine !== asked) return made?.dispose();
        if (!made) return;
        place = made;
        born = performance.now();
        document.title = "Karman Prep: the canyons";
        size();
        if (still) place.draw({ time: 0, day: (day = goal), lean });
      }
      buttons.forEach((b) => (b.onclick = () => go(b.dataset.place)));
      light.onclick = () => {
        goal = goal ? 0 : 1;
        root.classList.toggle("day", !!goal);
        light.textContent = goal ? "Night" : "Day";
        photo();
        if (place && still) place.draw({ time: 0, day: (day = goal), lean });
      };
      bare.onclick = () => {
        const on = document.body.classList.toggle("bare");
        bare.setAttribute("aria-pressed", String(on));
        bare.textContent = on ? "Show the cards" : "Hide the cards";
      };
      addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        px = (e.clientX / innerWidth) * 2 - 1;
        py = (e.clientY / innerHeight) * 2 - 1;
      });
      addEventListener("resize", () => {
        photo();
        if (!place) return;
        size();
        if (still) place.draw({ time: 0, day, lean });
      });
      await go(${JSON.stringify(names[0])});
      if (!still)
        requestAnimationFrame(function frame(now) {
          requestAnimationFrame(frame);
          // 30 pictures a second, as behind the portal: a long exam must not warm the phone
          if (!place || now - last < 31) return;
          const ms = now - last, dt = Math.min(0.05, ms / 1000);
          last = now;
          day += (goal - day) * (1 - Math.exp(-dt * 2.4));
          lean[0] += (px - lean[0]) * (1 - Math.exp(-dt * 2.2));
          lean[1] += (py - lean[1]) * (1 - Math.exp(-dt * 2.2));
          place.draw({ time: (now - born) / 1000, day, lean });
          if (ms < 200) slow += ms;
          if (++n === 40) {
            if (slow / n > 42 && budget > 150000) {
              budget *= 0.7;
              size();
            }
            n = slow = 0;
          }
        });
    </script>
  </body>
</html>
`
);
console.log(`${out}/index.html`);
