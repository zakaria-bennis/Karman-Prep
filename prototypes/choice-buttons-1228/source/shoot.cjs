// Takes every picture, by really pressing the page: A crossed out, B picked, the mouse (or a finger)
// on the cross-out button of C, D left alone. node shoot.cjs [out folder] [filter]; the server must be up.
const { chromium } = require("playwright");
const out = process.argv[2];
const only = process.argv[3] && new RegExp(process.argv[3]);
const LAPTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const jobs = [];
for (const idea of "ABC") {
  for (const mode of ["dark", "light"]) {
    for (const q of ["math", "read"])
      for (const dev of ["laptop", "phone"]) jobs.push({ idea, mode, q, dev });
  }
  for (const q of ["word", "table", "graph"]) jobs.push({ idea, mode: "dark", q, dev: "laptop" });
  jobs.push({ idea, mode: "dark", q: "graph", dev: "phone" });
}
const NAME = { math: "math", read: "reading", word: "one-word", table: "table", graph: "graph" };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const run = async (j) => {
    const name = `${j.idea}-${j.dev}-${NAME[j.q]}-${j.mode === "dark" ? "night" : "day"}`;
    if (only && !only.test(name)) return;
    const c = await b.newContext(j.dev === "phone" ? PHONE : LAPTOP);
    const p = await c.newPage();
    p.on("pageerror", (e) => console.log(name, e.message.slice(0, 300)));
    await p.goto(`http://127.0.0.1:4331/?idea=${j.idea}&q=${j.q}&mode=${j.mode}`);
    await p.waitForSelector("[data-idea]");
    await p.waitForTimeout(6000);
    const press = async (sel) => (j.dev === "phone" ? p.tap(sel) : p.click(sel));
    await press('[data-cross="A"]');
    await press('[data-ink-choice="B"] [role="radio"]');
    const target = '[data-cross="C"]';
    if (j.dev === "phone") {
      const d = await c.newCDPSession(p);
      await p.locator('[data-ink-choice="A"]').scrollIntoViewIfNeeded();
      const { root } = await d.send("DOM.getDocument");
      await d.send("CSS.enable");
      const { nodeId } = await d.send("DOM.querySelector", { nodeId: root.nodeId, selector: target });
      await d.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["active"] });
    } else await p.hover(target);
    await p.waitForTimeout(900);
    const facts = await p.evaluate(() => {
      const small = [...document.querySelectorAll("[data-cross],[data-calc]")]
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.width < 44 || r.height < 43.5).length;
      const spill = [...document.querySelectorAll("[data-cross],[data-calc]")].filter(
        (e) => e.scrollWidth > e.clientWidth + 1
      ).length;
      return { small, spill, sideways: document.documentElement.scrollWidth > innerWidth };
    });
    console.log(name, JSON.stringify(facts));
    await p.screenshot({ path: `${out}/${name}.jpg`, quality: 88 });
    await c.close();
  };
  const work = async () => {
    for (let j; (j = jobs.shift()); ) await run(j);
  };
  await Promise.all([work(), work()]);
  await b.close();
})();
