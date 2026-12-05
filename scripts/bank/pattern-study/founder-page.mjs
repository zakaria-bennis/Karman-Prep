// Pattern study (2026-11-29): a page for the founder to judge a blind-test mix himself (tick the 5 he
// thinks are written). Reads <round-dir>/items.json (scratch; holds question text) and writes the page
// to a scratch path. The page holds question text, so never write it into the repository.
// Usage: node founder-page.mjs <round-dir> <out.html> "<title>"
import { readFileSync, writeFileSync } from "node:fs";
const [dir, out, title = "Spot our 5"] = process.argv.slice(2);
const items = JSON.parse(readFileSync(`${dir}/items.json`, "utf8"));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const plain = (m) =>
  m
    .replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1/$2")
    .replace(/\\left|\\right/g, "")
    .replace(/\\cdot/g, "·")
    .replace(/\\times/g, "×")
    .replace(/\\leq?/g, "≤")
    .replace(/\\geq?/g, "≥")
    .replace(/\\%/g, "%")
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\,|\\ /g, " ")
    .replace(/[{}]/g, "");
const math = (t) =>
  t
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, m) => plain(m))
    .replace(/\$([^$]*\\[^$]*)\$/g, (_, m) => plain(m))
    .replace(/\$(\d+)\$/g, "$1");
const blank = (s) => s.replace(/_{6}/g, "<span class=blank></span>");
const u = (s) => s.replace(/\[\[u\]\]/g, "<u>").replace(/\[\[\/u\]\]/g, "</u>");
const fmt = (t) => {
  let h = "";
  let tb = [];
  const flush = () => {
    if (!tb.length) return;
    h += `<table>${tb
      .map(
        (r, i) =>
          `<tr>${r
            .split("|")
            .slice(1, -1)
            .map((c) => (i ? `<td>${esc(c.trim())}</td>` : `<th>${esc(c.trim())}</th>`))
            .join("")}</tr>`
      )
      .join("")}</table>`;
    tb = [];
  };
  for (const l of math(t).split("\n")) {
    if (l.trim().startsWith("|")) tb.push(l.trim());
    else {
      flush();
      if (l.trim()) h += `<p>${u(blank(esc(l)))}</p>`;
    }
  }
  flush();
  return h;
};
const cards = items
  .map(
    (it) =>
      `<section class="q"><label class="pick"><input type="checkbox" value="${it.label}"> <b>${it.label}</b> I think this one is ours</label>${fmt(it.question)}${it.choices.length ? `<ul>${it.choices.map((c) => `<li>${u(esc(math(c)))}</li>`).join("")}</ul>` : "<p class=spr>(typed answer)</p>"}</section>`
  )
  .join("\n");
writeFileSync(
  out,
  `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>
:root{--bg:#faf8f3;--ink:#1d1d1f;--card:#fff;--line:#e3ded3;--acc:#9a6b12}
@media (prefers-color-scheme:dark){:root{--bg:#141414;--ink:#eee;--card:#1f1f1f;--line:#333;--acc:#e0b04a}}
body{background:var(--bg);color:var(--ink);font:17px/1.5 Georgia,serif;padding:16px;max-width:760px;margin:auto}
h1{font-size:24px}.q{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px;margin:16px 0}
.pick{display:block;font:15px system-ui;color:var(--acc);margin-bottom:8px;cursor:pointer}input{transform:scale(1.3);margin-right:6px}
.blank{display:inline-block;width:5em;border-bottom:1.5px solid var(--ink)}
table{border-collapse:collapse;margin:8px 0;font:15px system-ui;max-width:100%;display:block;overflow-x:auto}td,th{border:1px solid var(--line);padding:4px 10px}
ul{list-style:none;padding-left:0}li{margin:4px 0}#bar{position:sticky;bottom:0;background:var(--bg);padding:12px 0;font:16px system-ui;border-top:1px solid var(--line)}
button{font:16px system-ui;padding:8px 16px;border-radius:8px;border:1px solid var(--acc);background:var(--acc);color:#fff}</style></head><body>
<h1>${esc(title)}</h1><p style="font-family:system-ui">20 questions. 15 are real SAT questions. 5 were written by us. Tick the 5 you think are ours, press Show my picks, and send me the list. Guessing would get about 1 right.</p>
${cards}
<div id="bar"><span id="n">0 picked</span> &nbsp; <button onclick="document.getElementById('out').textContent='My picks: '+[...document.querySelectorAll('input:checked')].map(i=>i.value).join(', ')">Show my picks</button> <span id="out"></span></div>
<script>document.addEventListener('change',()=>{document.getElementById('n').textContent=document.querySelectorAll('input:checked').length+' picked'})</script></body></html>`
);
console.log(`page ${items.length} items -> ${out}`);
