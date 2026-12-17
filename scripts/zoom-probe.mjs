import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const pw = require("@playwright/test");
const html = `<!doctype html><body style="margin:0"><div style="zoom:1.25;--k:1.25"><div id=f style="position:fixed;inset:0;container-type:size">
<div id=vh style="position:absolute;width:9px;height:100dvh"></div><div id=dv style="position:absolute;width:9px;height:calc(100dvh / var(--k))"></div>
<div id=cq style="position:absolute;width:9px;height:100cqh"></div><div id=pc style="position:absolute;width:9px;height:100%"></div></div></div>`;
for (const [n, o] of [
  ["chromium", {}],
  ["webkit", {}],
]) {
  try {
    const b = await pw[n === "webkit" ? "webkit" : "chromium"].launch(o);
    const p = await b.newPage({ viewport: { width: 1000, height: 600 } });
    await p.setContent(html);
    console.log(
      n,
      b.version(),
      await p.evaluate(() =>
        Object.fromEntries(
          ["f", "vh", "dv", "cq", "pc"].map((i) => [
            i,
            document.getElementById(i).getBoundingClientRect().height,
          ])
        )
      )
    );
    await b.close();
  } catch (e) {
    console.log(n, "unavailable:", String(e).split("\n")[0].slice(0, 120));
  }
}
