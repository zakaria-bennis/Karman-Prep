// Takes the pictures of the class question (launch item 9, step 2). The mockups are drawn INSIDE the real sign-up page:
// the page, its fox, glass and valley are the site's own; only the card's content is new.
// node prototypes/launch/levels/shots.mjs <phone|laptop> <day|night>   (dev server on 127.0.0.1:3400)
import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/")("@playwright/test");
const [device, mode] = process.argv.slice(2);
const phone = device === "phone";
const OUT = new URL("./pictures/", import.meta.url).pathname;
const MATH = {
  say: "This tells me what to teach you first.",
  title: "Which math class are you in now?",
  other: "Another class, or none right now",
  grid: ["Algebra 1", "Precalculus", "Geometry", "AP Precalculus", "Algebra 2", "Calculus", "Integrated Math", "AP Calculus AB", "AP Statistics", "AP Calculus BC"],
  rows: [["Algebra 1"], ["Geometry"], ["Algebra 2"], ["Precalculus", ["Precalculus", "AP Precalculus"]], ["Calculus", ["Calculus", "AP Calculus AB", "AP Calculus BC"]]],
  open: 4,
  wheel: ["Algebra 1", "Geometry", "Algebra 2", "Precalculus", "AP Precalculus", "Calculus", "AP Calculus AB", "AP Calculus BC", "AP Statistics", "Integrated Math"],
  at: 2,
  more: "Another class, like AP Statistics",
};
const ENGLISH = {
  say: "This sets how hard your first reading questions are.",
  title: "Which English class are you in now?",
  other: "Another class, or none right now",
  grid: ["Regular English", "Honors English", "AP English Language", "AP English Literature", "IB or college English", "ESL or ELL"],
  rows: [["Regular English"], ["Honors English"], ["AP, IB or college English", ["AP English Language", "AP English Literature", "IB or college"]], ["ESL or ELL"]],
  open: 2,
  wheel: ["ESL or ELL", "Regular English", "Honors English", "AP English Language", "AP English Literature", "IB or college English"],
  at: 1,
  more: "Another class, or none right now",
};
const CSS = `
.lv-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ks .ob-opts.lv-grid button{padding:7px 14px;font-size:16px;min-height:52px;text-wrap:balance}
.ks .lv-more{justify-self:center;min-height:44px;padding:0 12px;background:none;box-shadow:none;border:0;color:inherit;font:inherit;font-size:15.5px;font-weight:600;text-decoration:underline;text-underline-offset:4px;opacity:.85}
.ks .ob-opts button.lv-row{display:flex;align-items:center;justify-content:space-between;width:100%}
.lv-row svg{width:18px;height:18px;opacity:.7;transition:rotate .2s}
.lv-open{border-radius:18px;padding:0 10px 10px;background:rgb(var(--k-surface)/.7);box-shadow:inset 0 0 0 1.5px rgb(var(--k-ivory)/.2)}
.ks .ob-opts .lv-open button.lv-row{background:none;box-shadow:none;padding-inline:10px;min-height:50px}
.lv-open .lv-row svg{rotate:180deg}
.lv-kinds{display:grid;gap:6px}
.ks .ob-opts .lv-kinds button{min-height:46px;border-radius:14px;padding:6px 14px;font-size:16px;background:rgb(var(--k-ivory)/.09);box-shadow:none}
.ks .lv-wheel{--ob-row:54px}
.ks .lv-wheel>div{height:calc(5*var(--ob-row));padding-block:calc(2*var(--ob-row))}
.ks .lv-wheel::before{inset:calc(2*var(--ob-row)) 0}
.ks .lv-wheel>div>button{font-size:28px;letter-spacing:-.01em;border:0}
.ks .lv-wheel>div>button{opacity:.45;scale:.6}.ks .lv-wheel>div>button[data-near="1"]{opacity:.75}
.ks .ob-say{text-wrap:balance}
.ks .lv-wheel>div{-webkit-mask-image:linear-gradient(rgb(0 0 0/.55),#000 30%,#000 70%,rgb(0 0 0/.55));mask-image:linear-gradient(rgb(0 0 0/.55),#000 30%,#000 70%,rgb(0 0 0/.55))}
nextjs-portal{display:none}`;
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 2 : 1.5, isMobile: phone, hasTouch: phone, reducedMotion: "reduce" });
await ctx.addInitScript((m) => {
  localStorage.setItem("karman-site-theme", m);
  sessionStorage.setItem("karman:finder", JSON.stringify({ step: 6, role: "student", satDate: "not_sure", score: "", noScore: true, goal: "1250", hours: null, study: null, miss: null, prior: null, told: [] }));
}, mode === "night" ? "dark" : "light");
const page = await ctx.newPage();
await page.goto("http://127.0.0.1:3400/onboarding", { timeout: 60000, waitUntil: "domcontentloaded" });
await page.getByText("How much time can you give").waitFor({ timeout: 40000 });
const no = page.getByRole("button", { name: "Decline" });
if (await no.isVisible().catch(() => false)) await no.click();
await page.addStyleTag({ content: CSS });
await page.waitForTimeout(3500);
const draw = (q, kind) =>
  page.evaluate(([q, kind]) => {
    const card = document.querySelector(".ob-card");
    const say = document.querySelector(".ob-say");
    (say.querySelector("p,span") ?? say).textContent = q.say;
    const seg = document.querySelector(".ob-seg i").parentElement;
    while (seg.children.length && seg.querySelectorAll("i").length < 10) seg.append(seg.querySelector("i:last-child").cloneNode());
    const btn = (t, c = "") => `<button type="button" role="radio" class="${c}">${t}</button>`;
    const down = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;
    const more = (t) => `<button type="button" class="lv-more">${t}</button>`;
    let body;
    if (kind === "a") body = `<div class="ob-opts lv-grid">${q.grid.map((t) => btn(t)).join("")}</div>${more(q.other)}`;
    if (kind === "b" || kind === "b-open")
      body = `<div class="ob-opts">${q.rows.map(([t, k], i) => {
        const row = `<button type="button" class="lv-row"><span>${t}</span>${k ? down : ""}</button>`;
        return k && kind === "b-open" && i === q.open ? `<div class="lv-open">${row}<div class="lv-kinds">${k.map((x) => btn(x === t ? `${x}, not AP` : x)).join("")}</div></div>` : row;
      }).join("")}</div>${more(q.more)}`;
    if (kind === "c")
      body = `<div class="ob-wheel lv-wheel"><div tabindex="0">${q.wheel.map((t, i) => `<button type="button" data-near="${Math.min(2, Math.abs(i - q.at))}">${t}</button>`).join("")}</div></div>${more(q.other)}<div class="ob-go"><button type="button" class="btn"><span class="lb">Continue</span></button></div>`;
    card.innerHTML = `<h1>${q.title}</h1>${body}`;
    const w = card.querySelector(".lv-wheel>div");
    if (w) w.scrollTop = q.at * w.firstElementChild.offsetHeight;
    const r = document.querySelector(".ob-card").getBoundingClientRect();
    const cut = [...card.querySelectorAll("button")].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent);
    return `card ${Math.round(r.top)} to ${Math.round(r.bottom)} of ${innerHeight}, sideways ${document.documentElement.scrollWidth - innerWidth}, cut off: ${cut.join("; ") || "none"}`;
  }, [q, kind]);
for (const [name, q] of [["math", MATH], ["english", ENGLISH]])
  for (const kind of ["a", "b", "b-open", "c"]) {
    const said = await draw(q, kind);
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${OUT}${name}-${kind}-${device}-${mode}.jpg`, type: "jpeg", quality: 84 });
    console.log(name, kind, device, mode, said);
  }
await b.close();
