const $ = (id) => document.getElementById(id);
const cv = $("board"), ctx = cv.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)");
const ASK = {
  algebra: { text: "If 3x + 7 = 31, what is the value of 5x?", choices: ["8", "24", "40", "45"] },
  geometry: { text: "A 10-foot ladder leans against a wall. Its foot is 6 feet from the wall. How many feet up the wall does it reach?", choices: ["4", "8", "12", "16"] },
};
let mode = "own", kind = "algebra", tool = "pen", pen = 1, em = 44, serial = 1;
const boards = { algebra: { items: [], past: [], next: [], pick: null }, geometry: { items: [], past: [], next: [], pick: null } };
const B = () => boards[kind];
let shown = new Map(), moving = 0, live = null, ring = null, timer = 0, waiting = null;

// ---- a sample to look at first: a shaky hand, the same every time ----
function sample() {
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), g = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const shake = (st, x0, y0, size, bad) => { const slant = g() * 0.25, sx = 1 + g() * 0.25; return st.map((s) => { const f = [rnd() * 6, rnd() * 6]; return Ink.resample(s, 34).map((p, i) => ({ x: x0 + size * ((p.x * sx + (0.5 - p.y) * slant) + bad * (Math.sin(i / 3 + f[0]) + 0.5 * Math.sin(i / 1.4 + f[1]))) + g(), y: y0 + size * (p.y + bad * (Math.cos(i / 2.7 + f[1]) + 0.5 * Math.sin(i / 1.6 + f[0]))) + g() })); }); };
  const W = cv.clientWidth, H = cv.clientHeight, low = document.querySelector("article").getBoundingClientRect().bottom - cv.getBoundingClientRect().top;
  if (kind === "algebra") {
    let x = Math.max(24, W / 2 - 190); const s = Math.min(46, W / 9.5), y = Math.min(low + 46, H - 150);
    for (const c of "3x+7=31") { const st = Ink.HAND[c].map(Ink.curve); for (const r of shake(st, x, y + g() * 11, s * (1 + g() * 0.28), 0.042)) add({ raw: r }); x += s * (0.86 + (c === "=" || c === "+" ? 0.12 : 0) - (c === "1" ? 0.2 : 0)); }
  } else {
    const x = W / 2 - 90, y = Math.min(low + 34, H - 260), h = Math.min(190, H - low - 90), w = h * 0.75;
    const tri = [[x, y + h], [x, y + h], [x + w, y + h - 5], [x + w, y + h - 5], [x + w + 4, y], [x + w + 4, y], [x + 3, y + h - 4]].map(([a, b]) => [(a - x) / h, (b - y) / h]);
    const raw = shake([Ink.curve(tri)], x, y, h, 0.012)[0]; add({ raw, shape: Ink.shapeOf(raw, [], em) });
  }
}

// ---- what is on the board ----
const shapes = () => B().items.filter((s) => s.shape && !s.keep).map((s) => s.shape);
const writing = () => B().items.filter((s) => !s.shape);
function add(item) { B().items = [...B().items, { id: serial++, pen, ...item }]; }
function step(change) { const b = B(); b.past.push(b.items); if (b.past.length > 200) b.past.shift(); b.next = []; change(); }

/** Where every stroke belongs now, and a short glide there. `hold`: strokes still being written, left alone. */
function settle(hold = new Set()) {
  const target = new Map(), items = B().items;
  const done = writing().filter((s) => !hold.has(s.id));
  const got = Ink.compose(done, mode, em);
  if (got.em) em = Math.max(22, Math.min(110, got.em));
  for (const s of items) target.set(s.id, s.shape ? (mode === "off" || s.keep ? [s.raw] : Ink.drawn(s.shape)) : got.out.get(s.id) ?? [s.raw]);
  waiting = { changed: got.changed, letters: got.letters };
  const now = performance.now(), was = shown;
  shown = new Map();
  for (const s of items) {
    const to = target.get(s.id), old = was.get(s.id), from = old ? at(old, now) : to;
    shown.set(s.id, same(from, to) ? { to, pen: s.pen } : { from: match(from, to), to: to.map((k) => (k.length < 2 ? k : Ink.resample(k, Math.max(k.length, 48)))), end: to, t0: now, pen: s.pen });
  }
  moving = now + 230; draw();
  $("undo").disabled = !B().past.length; $("redo").disabled = !B().next.length; $("clear").disabled = !items.length;
}
const same = (a, b) => a.length === b.length && a.every((s, i) => s === b[i] || (s.length === b[i].length && s.every((p, k) => Math.abs(p.x - b[i][k].x) + Math.abs(p.y - b[i][k].y) < 0.4)));
/** The old strokes laid against the new ones, point for point, so one turns into the other. */
function match(from, to) {
  if (from.length !== to.length) return null;
  return to.map((t, i) => { if (t.length < 2) return t; const n = Math.max(t.length, 48), a = Ink.resample(from[i], n), z = Ink.resample(t, n); return Ink.dist(a[0], z[0]) + Ink.dist(a.at(-1), z.at(-1)) <= Ink.dist(a[0], z.at(-1)) + Ink.dist(a.at(-1), z[0]) ? a : a.reverse(); });
}
const ease = (t) => 1 - Math.pow(1 - t, 4);
function at(s, now) {
  if (!s.t0 || calm.matches) return s.end ?? s.to;
  const t = Math.min(1, (now - s.t0) / 210);
  if (t >= 1 || !s.from) return s.end;
  const e = ease(t);
  return s.to.map((k, i) => k.map((p, j) => { const a = s.from[i][j] ?? p; return { x: a.x + (p.x - a.x) * e, y: a.y + (p.y - a.y) * e }; }));
}

// ---- drawing ----
const color = (n) => { const s = document.createElement("i"); s.style.color = `var(--p${n})`; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; };
let inks = [];
const recolor = () => { inks = [0, 1, 2, 3, 4, 5].map((n) => (n ? color(n) : "")); draw(); };
function trace(p, c, w = 3.1) {
  ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath();
  if (p.length < 2 || Ink.pathLen(p) < 1.5) { ctx.arc(p[0].x, p[0].y, w * 0.8, 0, 7); ctx.fill(); return; }
  ctx.moveTo(p[0].x, p[0].y);
  if (p.length < 7) for (const q of p.slice(1)) ctx.lineTo(q.x, q.y);
  else { for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2); ctx.lineTo(p.at(-1).x, p.at(-1).y); }
  ctx.stroke();
}
let queued = 0;
const draw = () => { queued ||= requestAnimationFrame(paint); };
function paint() {
  queued = 0;
  const d = Math.min(3, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight, now = performance.now();
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
  for (const [id, s] of shown) if (!live?.gone?.has(id)) for (const p of at(s, now)) if (p.length) trace(p, inks[s.pen]);
  if (live?.pts && live.tool === "pen") trace(live.pts, inks[pen]);
  if (tool === "eraser" && ring) { ctx.beginPath(); ctx.arc(ring.x, ring.y, 13, 0, 7); ctx.fillStyle = ctx.strokeStyle = inks[1]; ctx.globalAlpha = 0.12; ctx.fill(); ctx.globalAlpha = 0.6; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1; }
  if (now < moving) draw();
}

// ---- the hand ----
const spot = (e) => { const o = cv.getBoundingClientRect(); return { x: e.clientX - o.left, y: e.clientY - o.top }; };
const under = (p, r) => [...shown].filter(([id, s]) => !live.gone.has(id) && (s.end ?? s.to).some((k) => k.length && (k.length < 2 ? Ink.dist(p, k[0]) < r : k.some((q, i) => i && Ink.dist(p, Ink.onSeg(p, [k[i - 1], q])) < r)))).map(([id]) => id);
/** One letter goes whole, however many strokes it took. */
function letterOf(id) { const w = writing(); const l = Ink.letters(w, em).find((q) => q.set.some((s) => s.id === id)); return l ? l.set.map((s) => s.id) : [id]; }
cv.onpointerdown = (e) => {
  if (live || (e.button && e.pointerType === "mouse")) return;
  cv.setPointerCapture(e.pointerId); clearTimeout(timer);
  const p = spot(e); live = { id: e.pointerId, tool, pts: [p], raw: [p], hand: p, gone: new Set(), steady: e.pointerType === "pen" ? 1 : e.pointerType === "touch" ? 0.7 : 0.5 };
  say(""); if (tool === "eraser") rub(p); draw();
};
const rub = (p) => { ring = p; for (const id of under(p, 13)) for (const k of letterOf(id)) live.gone.add(k); };
cv.onpointermove = (e) => {
  if (!live || live.id !== e.pointerId) { if (tool === "eraser") { ring = spot(e); draw(); } return; }
  const got = e.getCoalescedEvents?.() ?? [];
  for (const q of got.length ? got : [e]) {
    const p = spot(q); live.raw.push(p);
    if (live.tool === "eraser") { rub(p); continue; }
    // the ink follows a little behind a mouse, so its jitter never reaches the board
    const h = live.hand, k = live.steady; live.hand = { x: h.x + (p.x - h.x) * k, y: h.y + (p.y - h.y) * k }; live.pts.push(live.hand);
  }
  draw();
};
cv.onpointerleave = () => { if (!live) { ring = null; draw(); } };
cv.onpointercancel = () => { live = null; settle(); };
cv.onpointerup = (e) => {
  if (!live || live.id !== e.pointerId) return;
  const s = live, end = spot(e); live = null;
  if (s.tool === "eraser") { if (s.gone.size) step(() => { B().items = B().items.filter((q) => !s.gone.has(q.id)); }); settle(); return; }
  const raw = [...s.pts, end];
  if (Ink.pathLen(s.raw) < 5) {
    const o = cv.getBoundingClientRect(); cv.style.pointerEvents = "none"; const b = document.elementFromPoint(end.x + o.left, end.y + o.top)?.closest(".choices button"); cv.style.pointerEvents = "";
    if (b) { b.click(); return; }
  }
  if (mode !== "off" && Ink.scratch(raw)) {
    const b = Ink.box([raw]), hit = new Set();
    for (const [id, q] of shown) { const k = (q.end ?? q.to).flat(); if (k.length && k.filter((p) => p.x > b.x0 - 6 && p.x < b.x1 + 6 && p.y > b.y0 - 6 && p.y < b.y1 + 6).length > 0.55 * k.length) letterOf(id).forEach((i) => hit.add(i)); }
    if (hit.size) { step(() => { B().items = B().items.filter((q) => !hit.has(q.id)); }); settle(); return; }
  }
  const shape = mode === "off" ? null : Ink.shapeOf(raw, shapes(), em);
  step(() => add({ raw })); const id = B().items.at(-1).id;
  shown.set(id, { to: [raw], pen });
  if (shape) { step(() => { B().items = B().items.map((q) => (q.id === id ? { ...q, shape } : q)); }); settle(); return; }
  // letters already finished settle now; the one in hand waits for the pen to rest
  settle(new Set(letterOf(id))); timer = setTimeout(() => settle(), 520);
};

// ---- the controls ----
const say = (t) => { $("say").textContent = t; };
function undo() {
  const b = B(); clearTimeout(timer); const last = b.items.at(-1);
  // a letter Karman swapped: the first Undo gives the student's own back, the next takes it away
  if (mode === "neat" && last && !last.shape && !last.keep && b.past.length && b.past.at(-1).length < b.items.length) {
    const set = letterOf(last.id); if (waiting?.changed.has(set[0])) { b.items = b.items.map((q) => (set.includes(q.id) ? { ...q, keep: true } : q)); settle(); say("That's what you wrote. Undo again to remove it."); return; }
  }
  if (b.past.length) { b.next.push(b.items); b.items = b.past.pop(); settle(); }
}
function redo() { const b = B(); if (b.next.length) { b.past.push(b.items); b.items = b.next.pop(); settle(); } }
$("undo").onclick = undo; $("redo").onclick = redo;
$("clear").onclick = () => { step(() => { B().items = []; }); settle(); say(""); };
const press = (box, key, v) => box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset[key] === String(v)));
function hold(t) { tool = t; $("pen").setAttribute("aria-pressed", t === "pen"); $("eraser").setAttribute("aria-pressed", t === "eraser"); cv.classList.toggle("erase", t === "eraser"); draw(); }
$("pen").onclick = () => hold("pen"); $("eraser").onclick = () => hold("eraser");
$("inks").innerHTML = ["Ink", "Gold", "Red", "Blue", "Green"].map((n, i) => `<button data-p="${i + 1}" aria-label="${n}"><i style="background:var(--p${i + 1})"></i></button>`).join("");
$("inks").onclick = (e) => { const b = e.target.closest("button"); if (b) { pen = +b.dataset.p; press($("inks"), "p", pen); hold("pen"); } };
$("modes").onclick = (e) => { const b = e.target.closest("button"); if (b) { mode = b.dataset.m; press($("modes"), "m", mode); settle(); } };
function open(k) {
  kind = k; press($("kinds"), "k", k); $("ask").textContent = ASK[k].text;
  $("choices").innerHTML = ASK[k].choices.map((c) => `<button role="radio" aria-checked="${B().pick === c}">${c}</button>`).join("");
  shown = new Map(); if (!B().seen) { B().seen = true; const p = pen; pen = 1; sample(); pen = p; say("This sample is messy mouse writing. Try all three looks, then clear it and write your own."); } else say("");
  settle();
}
$("choices").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; B().pick = b.textContent; $("choices").querySelectorAll("button").forEach((c) => c.setAttribute("aria-checked", c === b)); };
$("kinds").onclick = (e) => { const b = e.target.closest("button"); if (b) open(b.dataset.k); };
addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); } });
const fit = new ResizeObserver(draw); fit.observe(cv);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolor);
const theme = new MutationObserver(recolor); theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
press($("modes"), "m", mode); press($("inks"), "p", pen); inks = [0, 1, 2, 3, 4, 5].map((n) => (n ? color(n) : ""));
self.claude?.hot?.snapshot?.(() => ({ boards, kind, mode, serial }));
const start = (d) => { if (d?.boards) { Object.assign(boards, d.boards); mode = d.mode; serial = d.serial; press($("modes"), "m", mode); } open(d?.kind ?? "algebra"); };
self.claude?.hot?.ready ? self.claude.hot.ready(start) : start(null);
self.board = { get read() { return waiting?.letters.map((l) => (l.up ? "^" : "") + l.label + (l.sure < 0.3 ? "?" : "")).join(" "); }, get shapes() { return shapes(); }, get count() { return B().items.length; } };
