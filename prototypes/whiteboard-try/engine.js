/* The test board's hand: steadies a stroke, squares up a shape, reads a letter and sets a line of writing
 * straight. Plain functions over points, no page. A prototype (founder, 2026-12-24): nothing here is used
 * by the site. */
const Ink = (() => {
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const pathLen = (p) => p.slice(1).reduce((n, q, i) => n + dist(p[i], q), 0);
  const box = (strokes) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const s of strokes) for (const p of s) {
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
    }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };
  function resample(p, n) {
    const total = pathLen(p);
    if (p.length < 2 || total < 1e-6) return Array.from({ length: n }, () => ({ ...p[0] }));
    const out = [{ ...p[0] }];
    const step = total / (n - 1);
    let left = step, i = 1, at = p[0];
    while (out.length < n - 1 && i < p.length) {
      const d = dist(at, p[i]);
      if (d >= left) {
        at = { x: at.x + ((p[i].x - at.x) * left) / d, y: at.y + ((p[i].y - at.y) * left) / d };
        out.push(at); left = step;
      } else { left -= d; at = p[i]; i++; }
    }
    while (out.length < n) out.push({ ...p[p.length - 1] });
    return out;
  }
  const evenly = (p, gap) => resample(p, Math.max(2, Math.min(400, Math.round(pathLen(p) / gap) + 1)));

  /** A shaky stroke made calm: a soft average along it that lets go at real corners and at both ends. */
  function smooth(p, strength = 1) {
    if (p.length < 3) return p.map((q) => ({ ...q }));
    let q = evenly(p, 2.5);
    const n = q.length, k = 4;
    const bend = q.map((_, i) => {
      if (i < k || i >= n - k) return 0;
      const a = Math.atan2(q[i].y - q[i - k].y, q[i].x - q[i - k].x);
      const b = Math.atan2(q[i + k].y - q[i].y, q[i + k].x - q[i].x);
      return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
    });
    const corner = bend.map((b, i) => b > 1.25 && b >= Math.max(...bend.slice(Math.max(0, i - k), i + k + 1)));
    const near = q.map((_, i) => {
      let d = Math.min(i, n - 1 - i);
      for (let j = Math.max(0, i - 9); j <= Math.min(n - 1, i + 9); j++) if (corner[j]) d = Math.min(d, Math.abs(i - j));
      return d;
    });
    for (let pass = 0; pass < 2; pass++)
      q = q.map((pt, i) => {
        const r = Math.min(near[i], Math.round(6 * strength));
        if (r < 1) return pt;
        let x = 0, y = 0, w = 0;
        for (let j = -r; j <= r; j++) { const g = Math.exp(-(j * j) / (r * r * 0.5)); x += q[i + j].x * g; y += q[i + j].y * g; w += g; }
        return { x: x / w, y: y / w };
      });
    return q;
  }

  /** A curve through a few points; a point given twice is a sharp corner. */
  function curve(ctrl) {
    const runs = [[]];
    ctrl.forEach((c, i) => {
      const p = { x: c[0], y: c[1] };
      runs.at(-1).push(p);
      if (i + 1 < ctrl.length && ctrl[i + 1][0] === c[0] && ctrl[i + 1][1] === c[1]) runs.push([]);
    });
    const out = [];
    for (const r of runs) {
      if (r.length < 2) { out.push(...r); continue; }
      // a loop (0, 8) meets itself smoothly
      const loop = r.length > 4 && r[0].x === r.at(-1).x && r[0].y === r.at(-1).y;
      for (let i = 0; i < r.length - 1; i++) {
        const a = r[i - 1] ?? (loop ? r.at(-2) : r[i]), b = r[i], c = r[i + 1], d = r[i + 2] ?? (loop ? r[1] : c);
        for (let t = 0; t < 1; t += 0.1) {
          const f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
          out.push({ x: f("x"), y: f("y") });
        }
      }
      out.push(r.at(-1));
    }
    return out;
  }

  /* The neat hand: top of a tall letter 0, the line it stands on 1. */
  const D = (p) => [p, p];
  const HAND = {
    0: [[[.31,0],[.09,.15],[0,.5],[.09,.85],[.31,1],[.53,.85],[.62,.5],[.53,.15],[.31,0]]],
    1: [[[0,.2],...D([.22,0]),[.22,1]]],
    2: [[[.03,.24],[.13,.06],[.31,0],[.51,.1],[.55,.3],[.42,.56],[.2,.8],...D([0,1]),[.6,1]]],
    3: [[[.04,.12],[.25,0],[.49,.09],[.49,.33],...D([.22,.46]),[.5,.55],[.57,.77],[.4,.97],[.18,1],[0,.87]]],
    4: [[[.42,0],...D([0,.66]),[.64,.66]],[[.46,.36],[.46,1]]],
    5: [[[.54,0],...D([.1,0]),...D([.06,.44]),[.28,.36],[.53,.49],[.56,.76],[.37,.97],[.15,1],[0,.9]]],
    6: [[[.48,0],[.2,.24],[.03,.58],[.08,.88],[.3,1],[.52,.88],[.54,.65],[.34,.51],[.12,.6],[.04,.74]]],
    7: [[[0,0],...D([.56,0]),[.33,.5],[.2,1]]],
    8: [[[.29,0],[.09,.09],[.08,.3],[.29,.46],[.52,.62],[.53,.88],[.29,1],[.05,.88],[.06,.62],[.29,.46],[.5,.3],[.49,.09],[.29,0]]],
    9: [[[.52,.22],[.3,.02],[.07,.13],[.04,.38],[.25,.53],[.47,.4],...D([.52,.14]),[.5,.6],[.43,1]]],
    x: [[[0,.42],[.2,.66],[.5,1]],[[.49,.42],[.28,.69],[0,1]]],
    y: [[[0,.42],[.1,.7],[.25,.93]],[[.5,.42],[.3,.86],[.16,1.16],[0,1.34]]],
    a: [[[.45,.52],[.27,.4],[.05,.54],[.03,.84],[.2,1],[.4,.87],...D([.47,.46]),[.47,.86],[.6,1]]],
    b: [[[.02,0],...D([.02,.97]),[.05,.64],[.26,.44],[.49,.58],[.5,.86],[.28,1],[.04,.9]]],
    c: [[[.46,.52],[.27,.4],[.04,.58],[.04,.85],[.24,1],[.48,.9]]],
    n: [[[.02,.42],...D([.02,1]),[.05,.64],[.26,.42],[.44,.56],[.46,1]]],
    h: [[[.02,0],...D([.02,1]),[.05,.66],[.26,.46],[.44,.6],[.46,1]]],
    "+": [[[.28,.3],[.28,.86]],[[0,.58],[.56,.58]]],
    "-": [[[0,.58],[.5,.58]]],
    "=": [[[0,.46],[.54,.46]],[[0,.71],[.54,.71]]],
    "(": [[[.22,-.08],[.03,.24],[.03,.77],[.22,1.1]]],
    ")": [[[0,-.08],[.19,.24],[.19,.77],[0,1.1]]],
    "/": [[[.42,-.04],[0,1.04]]],
    "<": [[[.5,.32],...D([0,.58]),[.5,.84]]],
    ">": [[[0,.32],...D([.5,.58]),[0,.84]]],
    ".": [[[0,.97],[.03,1],[0,1]]],
    "π": [[[0,.5],[.12,.44],[.62,.43]],[[.19,.45],[.17,.8],[.1,1]],[[.44,.44],[.43,.86],[.56,1]]],
    A: [[[0,1],...D([.3,0]),[.6,1]],[[.11,.64],[.49,.64]]],
    B: [[[.02,0],[.02,1]],[[.02,.01],[.34,.03],[.44,.22],[.33,.43],...D([.04,.48]),[.42,.53],[.53,.74],[.38,.97],[.02,1]]],
    C: [[[.54,.17],[.31,0],[.05,.26],[.04,.74],[.29,1],[.56,.85]]],
  };
  /** Other ways people make them, only for reading. */
  const ALSO = {
    1: [[[[0,.24],...D([.24,0]),[.24,1]],[[0,1],[.48,1]]]],
    2: [[[[.02,.2],[.2,0],[.48,.08],[.46,.4],[.2,.76],[.02,.96],[.14,.84],[.3,.92],[.6,.98]]], [[[0,.08],[.34,0],[.52,.22],[.34,.6],...D([0,1]),[.62,.96]]]],
    3: [[[[0,0],...D([.5,0]),...D([.22,.4]),[.5,.52],[.56,.78],[.34,1],[0,.9]]], [[[.02,.06],[.4,0],[.46,.3],[.16,.48],[.5,.6],[.44,.94],[0,.96]]]],
    4: [[[[.1,0],...D([.04,.56]),[.6,.56]],[[.46,.05],[.46,1]]], [[[.46,1],...D([.46,0]),...D([0,.68]),[.64,.68]]], [[[0,0],[.02,.5],[.5,.5]],[[.5,0],[.48,1]]]],
    5: [[[[.1,.04],...D([.06,.44]),[.3,.36],[.54,.54],[.5,.86],[.24,1],[0,.92]],[[.1,.02],[.56,0]]], [[[.56,.04],[.1,.06],[.08,.4],[.44,.46],[.52,.78],[.26,1],[0,.94]]]],
    6: [[[[.34,0],[.08,.36],[.02,.74],[.2,1],[.46,.9],[.46,.66],[.24,.56],[.04,.74]]]],
    7: [[[[0,.02],...D([.56,0]),[.24,1]],[[.12,.52],[.5,.5]]], [[[.02,.16],...D([.02,0]),...D([.56,.02]),[.22,1]]]],
    8: [[[[.3,.46],[.08,.24],[.28,0],[.5,.2],[.3,.46],[.04,.74],[.28,1],[.54,.76],[.3,.46]]]],
    9: [[[[.5,.3],[.26,.02],[.02,.24],[.2,.5],[.48,.32],[.5,.1],[.52,.6],[.5,1]]], [[[.5,.24],[.28,0],[.04,.2],[.18,.46],[.46,.36],[.5,.2],[.46,.78],[.24,1],[.04,.92]]]],
    x: [[[[0,.44],[.2,.5],[.26,.72],[.34,.94],[.54,.96]],[[.52,.44],[.3,.66],[.02,1]]], [[[0,.42],[.22,.6],[.2,.9],[0,1]],[[.5,.42],[.28,.6],[.3,.9],[.5,1]]]],
    y: [[[[0,.42],[.06,.76],[.26,.84],...D([.46,.46]),[.46,1.1],[.26,1.34],[.04,1.22]]], [[[0,.42],[.04,.74],[.24,.86],[.44,.7]],[[.46,.42],[.44,1.1],[.22,1.34],[.02,1.22]]]],
    a: [[[[.44,.5],[.2,.4],[0,.7],[.2,1],[.44,.84],[.44,.5]],[[.46,.42],[.48,1]]]],
    b: [[[[0,0],[.02,.6],[.04,.98],[.3,1],[.48,.8],[.34,.56],[.04,.66]]]],
    "+": [[[[0,.58],[.56,.58]],[[.28,.24],[.28,.92]]]],
    "π": [[[[0,.44],[.6,.44]],[[.16,.44],[.14,1]],[[.46,.44],[.46,1]]]],
    A: [[[[.3,0],[0,1]],[[.3,0],[.6,1]],[[.1,.62],[.5,.62]]]],
    B: [[[[.02,0],...D([.02,1]),...D([.02,0]),[.42,.1],[.36,.42],...D([.04,.48]),[.5,.62],[.44,.94],[.02,1]]]],
  };

  // ---- reading one letter: the points as a cloud, whatever the order or direction of the strokes ----
  const N = 36;
  function cloud(strokes) {
    const total = strokes.reduce((n, s) => n + Math.max(1e-3, pathLen(s)), 0);
    const pts = [];
    strokes.forEach((s) => pts.push(...resample(s, Math.max(3, Math.round((N * Math.max(1e-3, pathLen(s))) / total)))));
    while (pts.length > N) pts.splice(Math.floor(pts.length / 2), 1);
    while (pts.length < N) pts.push({ ...pts.at(-1) });
    const b = box([pts]);
    const size = Math.max(b.w, b.h, 1e-6);
    return pts.map((p) => ({ x: (p.x - b.cx) / size, y: (p.y - b.cy) / size }));
  }
  function cloudGap(a, b) {
    let sum = 0;
    const used = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      let best = 1e9, k = 0;
      for (let j = 0; j < N; j++) if (!used[j]) { const d = (a[i].x - b[j].x) ** 2 + (a[i].y - b[j].y) ** 2; if (d < best) { best = d; k = j; } }
      used[k] = 1;
      sum += Math.sqrt(best) * (1 - (0.6 * i) / N);
    }
    return sum / N;
  }
  const near = (a, b) => {
    let s = 0;
    for (const p of a) { let m = 1e9; for (const q of b) m = Math.min(m, (p.x - q.x) ** 2 + (p.y - q.y) ** 2); s += Math.sqrt(m); }
    return s / N;
  };
  const turn = (p, a, sx) => ({ x: p.x * sx * Math.cos(a) - p.y * Math.sin(a), y: p.x * sx * Math.sin(a) + p.y * Math.cos(a) });
  const KNOWN = [];
  for (const [label, first] of Object.entries(HAND)) {
    if ("-=./".includes(label)) continue;
    for (const way of [first, ...(ALSO[label] ?? [])])
      for (const [a, sx] of [[0, 1], [0.16, 1], [-0.16, 1], [0, 1.35], [0, 0.75]])
        KNOWN.push({ label, strokes: way.length, c: cloud(way.map((s) => curve(s).map((p) => turn(p, a, sx)))) });
  }
  const straight = (s) => { const L = pathLen(s); return L < 1e-3 ? 1 : dist(s[0], s.at(-1)) / L; };
  /** How far a stroke strays from the straight line between its ends, for its length. */
  const stray = (s) => {
    const a = s[0], b = s.at(-1), L = dist(a, b);
    if (L < 1e-3) return 1;
    return Math.max(...s.map((p) => Math.abs((b.y - a.y) * p.x - (b.x - a.x) * p.y + b.x * a.y - b.y * a.x) / L)) / L;
  };
  const isBar = (s) => { const b = box([s]); return Math.min(lean(s), 180 - lean(s)) < 30 && (stray(smooth(s)) < 0.24 || straight(s) > 0.84 || b.h < 0.42 * b.w); };
  /** How a tall stroke bows: right of its own line above 0, left of it below, about 0 when it is straight. */
  const bow = (s) => {
    const p = resample(smooth(s), 24), [a, b] = p[0].y < p.at(-1).y ? [p[0], p.at(-1)] : [p.at(-1), p[0]], L = dist(a, b) || 1;
    return p.reduce((n, q) => n + ((b.y - a.y) * q.x - (b.x - a.x) * q.y + b.x * a.y - b.y * a.x) / L, 0) / 24 / L;
  };
  const lean = (s) => Math.abs(Math.atan2(s.at(-1).y - s[0].y, s.at(-1).x - s[0].x)) * (180 / Math.PI);

  /** What a letter is, and how sure that is: 0 a coin toss, 1 plain. `em`: how tall writing is here. */
  function read(strokes, em = 44) {
    const b = box(strokes);
    if (Math.max(b.w, b.h) < em * 0.2) return { label: ".", sure: strokes.length === 1 ? 0.9 : 0.4 };
    const flat = strokes.map((s) => { const a = lean(s); if (isBar(s)) return "h"; return straight(s) > 0.86 ? (Math.min(a, 180 - a) < 24 ? "h" : Math.abs(a - 90) < 20 ? "v" : "d") : "c"; });
    if (strokes.length === 1 && flat[0] === "h") return { label: "-", sure: 1 };
    if (strokes.length === 1 && flat[0] === "v" && straight(strokes[0]) > 0.9) {
      const w = bow(strokes[0]);
      if (Math.abs(w) > 0.055) return { label: w > 0 ? ")" : "(", sure: 0.8 };
      if (straight(strokes[0]) > 0.93) return { label: "1", sure: 0.9 };
    }
    if (strokes.length === 1 && flat[0] === "d" && straight(strokes[0]) > 0.94) return { label: "/", sure: 0.7 };
    if (strokes.length === 2 && flat.every((f) => f === "h")) return { label: "=", sure: 1 };
    const c = cloud(strokes);
    const best = new Map();
    for (const k of KNOWN) {
      const g = near(c, k.c) + near(k.c, c) + 0.6 * Math.min(cloudGap(c, k.c), cloudGap(k.c, c)) + 0.012 * Math.abs(k.strokes - strokes.length);
      if (g < (best.get(k.label) ?? 1e9)) best.set(k.label, g);
    }
    if (strokes.length === 2 && flat.includes("v") && flat.includes("h")) for (const l of ["+"]) best.set(l, (best.get(l) ?? 1) * 0.7);
    const order = [...best].sort((p, q) => p[1] - q[1]);
    const [[label, g], [, g2]] = order;
    const sure = Math.max(0, Math.min(1, (g2 / g - 1) * 3.2)) * (g < 0.24 ? 1 : g < 0.32 ? 0.6 : 0.2);
    // the same shape at two sizes
    if (label === "c" && b.h > em * 0.85) return { label: "C", sure };
    if (label === "C" && b.h < em * 0.72) return { label: "c", sure };
    // what it would be if it cannot be a bracket
    const other = "()".includes(label) ? order.find(([l, d]) => !"()".includes(l) && d < 0.3) : null;
    return { label, sure, other: other?.[0] };
  }

  const METRIC = Object.fromEntries(Object.entries(HAND).map(([l, s]) => { const b = box(s.map(curve)); return [l, { top: b.y0, bottom: b.y1, w: b.w, x0: b.x0 }]; }));
  const FLAT = new Set(["-", "=", "."]);
  /** The neat letter, its line at `base`, `em` tall, starting at x. */
  const letter = (label, x, base, em) => HAND[label].map((s) => curve(s).map((p) => ({ x: x + (p.x - METRIC[label].x0) * em, y: base + (p.y - 1) * em })));

  // ---- shapes ----
  function corners(p, tol) {
    const keep = [0, p.length - 1], stack = [[0, p.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop();
      let worst = tol, at = -1;
      const L = dist(p[a], p[b]);
      for (let i = a + 1; i < b; i++) {
        const d = L < 1e-6 ? dist(p[i], p[a]) : Math.abs((p[b].y - p[a].y) * p[i].x - (p[b].x - p[a].x) * p[i].y + p[b].x * p[a].y - p[b].y * p[a].x) / L;
        if (d > worst) { worst = d; at = i; }
      }
      if (at > 0) { keep.push(at); stack.push([a, at], [at, b]); }
    }
    return keep.sort((a, b) => a - b).map((i) => p[i]);
  }
  const angleAt = (a, v, b) => { const d = Math.atan2(a.y - v.y, a.x - v.x) - Math.atan2(b.y - v.y, b.x - v.x); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * (180 / Math.PI); };
  const segs = (sh) => sh.type === "line" ? [[sh.pts[0], sh.pts[1]]] : sh.type === "poly" ? sh.pts.slice(0, sh.closed ? undefined : -1).map((p, i) => [p, sh.pts[(i + 1) % sh.pts.length]]) : [];
  const onSeg = (p, [a, b]) => { const L2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1; const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / L2)); return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; };

  /** The nearest thing worth meeting: a corner, a center, then a side. */
  function snap(p, shapes, r = 16) {
    let best = null, d = r;
    for (const s of shapes) for (const v of s.type === "circle" ? [s.c] : s.pts ?? []) if (dist(p, v) < d) { d = dist(p, v); best = v; }
    if (best) return { ...best, held: true };
    d = r * 0.8;
    for (const s of shapes) {
      for (const sg of segs(s)) { const q = onSeg(p, sg); if (dist(p, q) < d) { d = dist(p, q); best = q; } }
      if (s.type === "circle") { const L = dist(p, s.c) || 1, q = { x: s.c.x + ((p.x - s.c.x) * s.r) / L, y: s.c.y + ((p.y - s.c.y) * s.r) / L }; if (dist(p, q) < d) { d = dist(p, q); best = q; } }
    }
    return best ? { ...best, held: true } : p;
  }
  /** A line turned to level, upright, or alongside or square to one already there, when it nearly is. */
  function settle(a, b, shapes) {
    const L = dist(a, b), at = Math.atan2(b.y - a.y, b.x - a.x);
    const ways = [0, Math.PI / 2, Math.PI, -Math.PI / 2].map((w) => [w, 0.12]);
    for (const s of shapes) for (const [p, q] of segs(s)) { const w = Math.atan2(q.y - p.y, q.x - p.x); for (let k = 0; k < 4; k++) ways.push([w + (k * Math.PI) / 2, 0.08]); }
    let best = at, off = 1;
    for (const [w, tol] of ways) { const d = Math.abs(Math.atan2(Math.sin(w - at), Math.cos(w - at))); if (d < tol && d / tol < off) { off = d / tol; best = w; } }
    return { x: a.x + Math.cos(best) * L, y: a.y + Math.sin(best) * L };
  }

  /** The shape a stroke was meant to be, or null when it is writing. `em`: how tall writing is here. */
  function shapeOf(raw, shapes, em = 44) {
    const p = evenly(raw, 3), b = box([p]), diag = Math.hypot(b.w, b.h), L = pathLen(p);
    const mark = angleMark(p, b, diag, shapes);
    if (mark) return mark;
    if (diag < Math.max(34, em * 0.9)) return null;
    const level = b.w > 1.45 * em && b.h < b.w * 0.22;
    if (straight(p) > 0.94 && (level || diag > Math.max(90, 2 * em) || (diag > 40 && touches(p, shapes)))) {
      let a = snap(p[0], shapes), z = snap(p.at(-1), shapes);
      if (!z.held) z = a.held || !z.held ? settle(a, z, shapes) : z;
      else if (!a.held) a = settle(z, a, shapes);
      const again = z.held ? z : snap(z, shapes, 9);
      return { type: "line", pts: [clean(a), clean(again)] };
    }
    const closed = dist(p[0], p.at(-1)) < Math.max(18, diag * 0.24);
    if (closed && diag > Math.max(96, 2.1 * em)) {
      const r = p.map((q) => Math.hypot((q.x - b.cx) / (b.w / 2), (q.y - b.cy) / (b.h / 2)));
      const m = r.reduce((n, x) => n + x, 0) / r.length;
      const sd = Math.sqrt(r.reduce((n, x) => n + (x - m) ** 2, 0) / r.length);
      let c = merge(corners([...p, p[0]], diag * 0.085).slice(0, -1), diag * 0.16, true);
      c = c.filter((v, i) => angleAt(c.at(i - 1), v, c[(i + 1) % c.length]) < 152);
      const round = sd < 0.105 && m > 0.86;
      if (round && !(c.length === 4 && sd > 0.085) && c.length !== 3) {
        const aspect = b.w / b.h;
        if (aspect > 0.74 && aspect < 1.35) { const at = snap({ x: b.cx, y: b.cy }, shapes, 14); return { type: "circle", c: clean(at), r: (b.w + b.h) / 4 }; }
        return { type: "oval", c: { x: b.cx, y: b.cy }, rx: b.w / 2, ry: b.h / 2 };
      }
      if (c.length === 3) return { type: "poly", closed: true, pts: triangle(c, shapes) };
      if (c.length === 4) return { type: "poly", closed: true, pts: four(c, shapes) };
      if (round) return { type: "circle", c: { x: b.cx, y: b.cy }, r: (b.w + b.h) / 4 };
      return null;
    }
    if (!closed && diag > Math.max(150, 3 * em)) {
      const c = merge(corners(p, diag * 0.06), diag * 0.14, false);
      const fit = c.length >= 3 && c.length <= 5 && L / c.slice(1).reduce((n, q, i) => n + dist(c[i], q), 0) < 1.09;
      if (fit) return { type: "poly", closed: false, pts: c.map((q) => clean(snap(q, shapes))) };
    }
    return null;
  }
  const clean = (p) => ({ x: p.x, y: p.y });
  const beside = (p, shapes) => { const m = p[Math.floor(p.length / 2)]; return shapes.some((s) => segs(s).some((sg) => dist(m, onSeg(m, sg)) < 16)); };
  const touches = (p, shapes) => shapes.length > 0 && !beside(p, shapes) && !!snap(p[0], shapes).held && !!snap(p.at(-1), shapes).held;
  function merge(c, r, loop) {
    const out = [];
    for (const v of c) if (!out.length || dist(out.at(-1), v) > r) out.push(v);
    if (loop && out.length > 1 && dist(out[0], out.at(-1)) < r) out.pop();
    return out;
  }
  function triangle(c, shapes) {
    let t = c.map((p) => snap(p, shapes));
    // the side nearest level becomes level, then a corner that is nearly square becomes square
    let side = -1, off = 0.16;
    for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3]; const e = Math.abs(Math.atan((b.y - a.y) / (b.x - a.x || 1e-6))); if (e < off) { off = e; side = i; } }
    if (side >= 0) { const a = t[side], b = t[(side + 1) % 3]; const y = a.held ? a.y : b.held ? b.y : (a.y + b.y) / 2; t[side] = { ...a, y: a.held ? a.y : y }; t[(side + 1) % 3] = { ...b, y: b.held ? b.y : y }; }
    for (let i = 0; i < 3; i++) {
      const v = t[i], a = t[(i + 1) % 3], b = t[(i + 2) % 3];
      if (Math.abs(angleAt(a, v, b) - 90) > 11) continue;
      const [fix, move, mi] = Math.abs(a.y - v.y) < Math.abs(b.y - v.y) ? [a, b, (i + 2) % 3] : [b, a, (i + 1) % 3];
      const w = Math.atan2(fix.y - v.y, fix.x - v.x), L = dist(v, move);
      const s = Math.sign(Math.sin(Math.atan2(move.y - v.y, move.x - v.x) - w)) || 1;
      t[mi] = { x: v.x + Math.cos(w + (s * Math.PI) / 2) * L, y: v.y + Math.sin(w + (s * Math.PI) / 2) * L };
      break;
    }
    return t.map(clean);
  }
  function four(c, shapes) {
    const square = c.every((v, i) => Math.abs(angleAt(c.at(i - 1), v, c[(i + 1) % 4]) - 90) < 17);
    if (!square) return c.map((p) => clean(snap(p, shapes)));
    const tilt = Math.atan2(c[1].y - c[0].y, c[1].x - c[0].x), q = Math.round(tilt / (Math.PI / 2)) * (Math.PI / 2);
    if (Math.abs(tilt - q) < 0.21) {
      const xs = c.map((p) => p.x).sort((a, b) => a - b), ys = c.map((p) => p.y).sort((a, b) => a - b);
      const x0 = (xs[0] + xs[1]) / 2, x1 = (xs[2] + xs[3]) / 2, y0 = (ys[0] + ys[1]) / 2; let y1 = (ys[2] + ys[3]) / 2;
      if (Math.abs((x1 - x0) / (y1 - y0) - 1) < 0.1) y1 = y0 + (x1 - x0);
      return [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
    }
    return c.map((p) => clean(snap(p, shapes)));
  }
  /** A little arc or corner drawn across an angle becomes the angle's mark. */
  function angleMark(p, b, diag, shapes) {
    if (diag > 80 || diag < 9) return null;
    for (const s of shapes) {
      const sides = shapes.flatMap(segs);
      for (const v of s.pts ?? []) {
        if (dist(v, { x: b.cx, y: b.cy }) > 62) continue;
        const arms = sides.flatMap(([a, z]) => dist(a, v) < 3 ? [z] : dist(z, v) < 3 ? [a] : []);
        const on = (q) => arms.find((e) => dist(q, onSeg(q, [v, e])) < 13);
        const a = on(p[0]), z = on(p.at(-1));
        if (!a || !z || a === z) continue;
        const square = Math.abs(angleAt(a, v, z) - 90) < 2.5;
        return { type: "angle", v: clean(v), a: clean(a), b: clean(z), square, r: square ? 17 : Math.max(20, Math.min(46, (dist(p[0], v) + dist(p.at(-1), v)) / 2)) };
      }
    }
    return null;
  }
  /** A shape as the strokes that draw it. */
  function drawn(s) {
    const ring = (c, rx, ry) => Array.from({ length: 73 }, (_, i) => ({ x: c.x + rx * Math.cos((i * Math.PI) / 36 - Math.PI / 2), y: c.y + ry * Math.sin((i * Math.PI) / 36 - Math.PI / 2) }));
    if (s.type === "circle") return [ring(s.c, s.r, s.r)];
    if (s.type === "oval") return [ring(s.c, s.rx, s.ry)];
    if (s.type === "angle") {
      const u = (e) => { const L = dist(e, s.v) || 1; return { x: (e.x - s.v.x) / L, y: (e.y - s.v.y) / L }; };
      const a = u(s.a), z = u(s.b);
      if (s.square) return [[[a.x, a.y], [a.x + z.x, a.y + z.y], [z.x, z.y]].map(([x, y]) => ({ x: s.v.x + x * s.r, y: s.v.y + y * s.r }))];
      const w0 = Math.atan2(a.y, a.x); const d = Math.atan2(Math.sin(Math.atan2(z.y, z.x) - w0), Math.cos(Math.atan2(z.y, z.x) - w0));
      return [Array.from({ length: 21 }, (_, i) => ({ x: s.v.x + s.r * Math.cos(w0 + (d * i) / 20), y: s.v.y + s.r * Math.sin(w0 + (d * i) / 20) }))];
    }
    return [s.closed ? [...s.pts, s.pts[0]] : s.pts];
  }

  /** Scratching back and forth over something means: take it away. */
  function scratch(p) {
    const q = evenly(p, 6), b = box([q]);
    if (q.length < 14 || pathLen(q) < 3.4 * Math.hypot(b.w, b.h)) return false;
    let turns = 0, way = 0, far = q[0].x;
    for (const { x } of q) { if (way >= 0 && x > far) { far = x; way = 1; } else if (way <= 0 && x < far) { far = x; way = -1; } else if (Math.abs(x - far) > Math.max(9, b.w * 0.3)) { turns++; way = -way; far = x; } }
    return turns >= 4 && b.w > 16;
  }

  // ---- a line of writing ----
  const mid = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
  const overlap = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  /** Strokes that are one letter: they cross, sit on each other, or are the two bars of "=". */
  function joins(a, b, em) {
    const A = box(a), B = box(b), o = overlap(A, B), least = Math.max(4, Math.min(A.w, B.w));
    const gapY = Math.max(A.y0, B.y0) - Math.min(A.y1, B.y1);
    if (Math.max(A.w, B.w) > 1.9 * em || Math.max(box([...a, ...b]).h) > 2.1 * em) return false;
    const bars = [a, b].every((s) => s.length === 1 && isBar(s[0]));
    if (bars) return o > 0.5 * least && gapY < 0.62 * em;
    return gapY < 0.1 * em && (o > 0.42 * least || (o > -2 && crosses(a, b)));
  }
  const crosses = (a, b) => a.some((s) => evenly(s, 4).some((p) => b.some((t) => evenly(t, 4).some((q) => dist(p, q) < 5))));

  // ---- the whole board: letters, rows, and where each letter should sit ----
  const inked = new Map();
  /** Ink strokes [{id, raw}] as letters, each with its reading. */
  function letters(items, em) {
    const at = items.map((_, i) => i), root = (i) => (at[i] === i ? i : (at[i] = root(at[i])));
    const bx = items.map((s) => box([s.raw]));
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      if (j - i > 6 || bx[i].x0 - bx[j].x1 > 4 || bx[j].x0 - bx[i].x1 > 4 || bx[i].y0 - bx[j].y1 > em || bx[j].y0 - bx[i].y1 > em) continue;
      if (joins([items[i].raw], [items[j].raw], em)) at[root(j)] = root(i);
    }
    const sets = new Map();
    items.forEach((s, i) => sets.set(root(i), [...(sets.get(root(i)) ?? []), s]));
    return [...sets.values()].map((set) => {
      const key = set.map((s) => s.id).join() + "@" + Math.round(em / 6);
      let got = inked.get(key);
      if (!got) { const st = set.map((s) => smooth(s.raw)); got = { set, st, b: box(st), ...read(st, em) }; inked.set(key, got); }
      return { ...got };
    });
  }
  function rows(all, em) {
    const ls = [...all].sort((a, b) => a.b.x0 - b.b.x0), out = [];
    for (const l of ls) {
      let best = null, gap = 1e9;
      for (const r of out) {
        const last = r.at(-1), dx = l.b.x0 - last.b.x1;
        const big = r.filter((q) => !FLAT.has(q.label)), ref = box((big.length ? big.slice(-3) : r.slice(-3)).flatMap((q) => q.st));
        const oy = Math.min(ref.y1, l.b.y1) - Math.max(ref.y0, l.b.y0);
        const raisedOn = !"+(/<>".includes(last.label) && !FLAT.has(last.label);
        const level = oy > 0.4 * Math.min(ref.h || 1, l.b.h || 1) || (FLAT.has(l.label) && l.b.cy > ref.y0 - 4 && l.b.cy < ref.y1 + 0.2 * em) || (!big.length && Math.abs(ref.cy - l.b.cy) < 0.5 * em);
        const tall = Math.max(...(big.length ? big.slice(-3) : r).map((q) => (METRIC[q.label] && !FLAT.has(q.label) ? q.b.h / (METRIC[q.label].bottom - METRIC[q.label].top) : q.b.h)));
        const raised = raisedOn && !FLAT.has(l.label) && !"+(/<>".includes(l.label) && dx > -0.35 * em && dx < 0.75 * em && l.b.h < 0.82 * tall && l.b.y1 > last.b.y0 - 0.45 * tall && l.b.y1 < last.b.cy + 0.15 * tall;
        if ((level || raised) && dx > -0.6 * em && dx < 1.7 * em && dx < gap) { best = r; gap = dx; }
      }
      if (best) best.push(l); else out.push([l]);
    }
    return out;
  }
  const SURE = 0.3;
  /** What every stroke should look like. mode "own": the student's strokes, steadied, sized and set on a
   *  line; "neat": the letter itself where the reading is sure. Returns id -> strokes (the first stroke of a
   *  letter carries them all) and which letters were replaced. */
  function compose(items, mode, em0) {
    const out = new Map(), changed = new Set();
    if (mode === "off") { for (const s of items) out.set(s.id, [s.raw]); return { out, changed, letters: [] }; }
    const all = letters(items, em0), found = [];
    const ems = all.filter((l) => !FLAT.has(l.label) && l.sure >= SURE).map((l) => l.b.h / (METRIC[l.label].bottom - METRIC[l.label].top)).filter((e) => e > 14);
    const page = ems.length ? mid(ems) : em0;
    for (const row of rows(all, em0)) {
      row.forEach((l, i) => { if (l.label === ")" && !row.slice(0, i).some((q) => q.label === "(")) { if (l.sure === 0.8) l.label = "1"; else if (l.other) { l.label = l.other; l.sure = 0.4; } else l.sure = 0; } if (l.label === "(" && i === row.length - 1) l.sure = 0; });
      const known = row.filter((l) => !FLAT.has(l.label) && l.sure >= SURE).map((l) => { const m = METRIC[l.label]; const e = l.b.h / (m.bottom - m.top); return { l, e, base: l.b.y1 - (m.bottom - 1) * e }; });
      let em = known.length ? mid(known.map((k) => k.e)) : page;
      if (Math.abs(em / page - 1) < 0.35) em = page;
      const high = (k) => { const q = row[row.indexOf(k.l) - 1]; return q && !FLAT.has(q.label) && !"+(/<>".includes(q.label) && k.l.b.y1 < q.b.cy + 0.12 * em; };
      const low = known.filter((k) => k.e > 0.72 * em && !high(k));
      const base = low.length ? mid(low.map((k) => k.base)) : null;
      let right = -1e9;
      for (const l of row) {
        const keep = l.set.some((s) => s.keep), m = METRIC[l.label], k = known.find((q) => q.l === l);
        let size = em, line = base;
        const prev = row[row.indexOf(l) - 1], holds = prev && !prev.up && !FLAT.has(prev.label) && !"+(/<>".includes(prev.label);
        if (k && base !== null && holds && !"+(/<>".includes(l.label) && l.b.y1 < prev.b.cy + 0.12 * em && l.b.h < 0.82 * em) { size = 0.62 * em; line = base - 0.46 * em; l.up = true; }
        const fits = !keep && l.sure >= SURE && line !== null && (FLAT.has(l.label) || (k && Math.abs(k.base - line) < 0.75 * em && k.e > 0.4 * size && k.e < 2.4 * size));
        let st = l.st;
        if (keep) st = l.set.map((s) => s.raw);
        else if (fits && mode === "neat") {
          const wide = l.label === "-" || l.label === "=" ? Math.max(0.42, Math.min(0.7, l.b.w / size)) / m.w : 1;
          st = letter(l.label, 0, line, size).map((s) => s.map((p) => ({ x: p.x * wide, y: p.y })));
          const w = box(st).w; st = st.map((s) => s.map((p) => ({ x: p.x + l.b.cx - w / 2, y: p.y })));
          changed.add(l.set[0].id);
        } else if (fits) st = own(l, line, size, m);
        // not sure what it is: still the student's own shape, but set on the row with its neighbors
        else if (line !== null && !FLAT.has(l.label) && l.b.h > 0.66 * em && l.b.h < 1.5 * em && Math.abs(l.b.y1 - line) < 0.4 * em) st = l.st.map((s) => s.map((p) => ({ x: l.b.cx + (p.x - l.b.cx) * (em / l.b.h), y: line + ((p.y - l.b.y1) * em) / l.b.h })));
        const b = box(st), gap = 0.1 * em, push = right > -1e8 && b.x0 < right + gap && b.x0 > right - 0.5 * em ? right + gap - b.x0 : 0;
        if (push && !keep) st = st.map((s) => s.map((p) => ({ x: p.x + push, y: p.y })));
        right = Math.max(right, b.x1 + push);
        out.set(l.set[0].id, st);
        for (const s of l.set.slice(1)) out.set(s.id, []);
        found.push({ label: l.label, sure: l.sure, up: !!l.up });
      }
    }
    return { out, changed, letters: found, em: page };
  }
  /** The student's own letter: their strokes at the row's size, on its line, drawn partway to the neat one. */
  function own(l, line, size, m) {
    const b = l.b, top = line + (m.top - 1) * size, h = (m.bottom - m.top) * size;
    if (l.label === ".") { const c = { x: b.cx, y: line - 1 }; return [[c, { x: c.x + 0.5, y: c.y }]]; }
    const flat = FLAT.has(l.label), sy = flat ? 1 : h / (b.h || 1), sx = flat ? 1 : Math.max(0.6, Math.min(1.6, (sy + (m.w * size) / (b.w || 1)) / 2));
    const put = l.st.map((s) => s.map((p) => ({ x: b.cx + (p.x - b.cx) * sx, y: flat ? p.y : top + (p.y - b.y0) * sy })));
    const goal = letter(l.label, 0, line, size), gw = box(goal).w, neat = goal.map((s) => s.map((p) => ({ x: p.x + b.cx - gw / 2, y: p.y })));
    if (flat) return put.map((s, i) => { const y = (neat[i] ?? neat[0])[0].y; return [{ x: Math.min(s[0].x, s.at(-1).x), y }, { x: Math.max(s[0].x, s.at(-1).x), y }]; }).sort((p, q) => p[0].y - q[0].y);
    const near = pair(put, neat);
    return near && l.sure > 0.45 ? near.map(([a, z]) => { const A = resample(a, 60), Z = resample(z, 60); return A.map((p, i) => ({ x: p.x * 0.5 + Z[i].x * 0.5, y: p.y * 0.5 + Z[i].y * 0.5 })); }) : put;
  }
  /** Each stroke with the neat one it matches, turned the same way; null when they do not line up. */
  function pair(a, z) {
    if (a.length !== z.length || a.length > 2) return null;
    const size = Math.max(box(z).w, box(z).h), off = (s, t) => { const A = resample(s, 12), B = resample(t, 12); return A.reduce((n, p, i) => n + dist(p, B[i]), 0) / 12 / size; };
    const best = (s, t) => { const r = [...t].reverse(), f = off(s, t), g = off(s, r); return f <= g ? [f, t] : [g, r]; };
    let ways = [a.map((s, i) => best(s, z[i]))];
    if (a.length === 2) ways.push([best(a[0], z[1]), best(a[1], z[0])]);
    ways.sort((p, q) => Math.max(...p.map((w) => w[0])) - Math.max(...q.map((w) => w[0])));
    return Math.max(...ways[0].map((w) => w[0])) < 0.3 ? a.map((s, i) => [s, ways[0][i][1]]) : null;
  }

  return { compose, letters, FLAT_LABELS: FLAT, HAND, METRIC, FLAT, box, dist, pathLen, resample, evenly, smooth, curve, read, letter, shapeOf, drawn, scratch, joins, overlap, mid, straight, segs, onSeg };
})();
if (typeof module !== "undefined") module.exports = Ink;
