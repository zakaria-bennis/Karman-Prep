// What the app calls: createCards(canvas, options) in the built engine.js. It keeps each card's heights (made by the
// workers), shows the card's own picture until they are ready, and draws whatever the page asks for.
const LEVELS_LOOK = [
  // one not started yet is the same picture in raw dark metal
  (dim) => ({ kind: "A2", shade: 0.3 * dim, tint: [0.72, 0.84, 1.18], ink: 0, sweep: 0 }),
  ...[1, 2, 3, 4].map((level) => (dim) => ({ kind: kindOf(level), shade: dim })),
];
const metalOfLevel = (level) => level || 2;
const jobs = new Map(),
  held = new Map(),
  pictures = new Map(),
  pool = [];
let queue = [],
  used = 0,
  gone = false;
const LIMIT = options.keep ?? 34;

function texture(d, w, h) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, d);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function trim() {
  if (held.size <= LIMIT) return;
  const old = [...held].sort((a, b) => a[1].used - b[1].used).slice(0, held.size - LIMIT);
  for (const [id, f] of old) {
    f.forEach((t) => gl.deleteTexture(t));
    held.delete(id);
  }
}
function feed() {
  for (const w of pool)
    if (!w.busy && queue.length) {
      w.busy = true;
      w.on = queue[0].id;
      w.postMessage(queue.shift());
    }
}
/** A worker that never started (an old browser, a lost connection): what it was asked for has failed, and with the last
 *  one gone so has everything. The cards' own pictures go on standing in. */
function broke(w) {
  if (gone) return;
  pool.splice(pool.indexOf(w), 1);
  jobs.get(w.on)?.done(false);
  if (!pool.length) for (const job of jobs.values()) job.done(false);
  else feed();
}
function ask(id, message, front) {
  if (!pool.length) return Promise.resolve(false);
  let job = jobs.get(id);
  if (!job) {
    let done;
    job = { promise: new Promise((r) => (done = r)), done };
    jobs.set(id, job);
    queue[front ? "unshift" : "push"]({ id, ...message });
    feed();
  } else if (front) {
    const i = queue.findIndex((m) => m.id === id);
    if (i > 0) queue.unshift(...queue.splice(i, 1));
  }
  return job.promise;
}
function heard(w, m) {
  if (gone) return;
  w.busy = false;
  const job = jobs.get(m.id);
  if (!m.failed) {
    jobs.delete(m.id);
    held.set(
      m.id,
      m.b
        ? Object.assign([texture(m.a, m.w, m.h), texture(m.b, m.w, m.h)], { tw: m.w, used: ++used })
        : Object.assign([tex(m.a, m.w, m.h)], { ...m, a: null, used: ++used })
    );
    trim();
  }
  // a failed one stays asked for, so it is not asked for again: its picture goes on standing in
  feed();
  job?.done(!m.failed);
  options.onReady?.();
}
for (let i = Math.min(4, Math.max(2, (navigator.hardwareConcurrency || 4) >> 1)); i > 0; i--) {
  const w = new Worker(base + "worker.js");
  w.onmessage = (e) => heard(w, e.data);
  w.onerror = () => broke(w);
  w.postMessage({
    fonts: [
      ["Hanken", base + "hanken.woff2", "100 900"],
      ["Stix", base + "stix-i.woff2"],
      ["Young", base + "young-serif.woff2"],
    ],
  });
  pool.push(w);
}

const faceId = (key, metal, full) => `${key}|${metal}|${full ? 1 : 0}`;
const wantFace = (key, metal, full, front) => {
  const id = faceId(key, metal, full);
  return held.has(id) ? Promise.resolve(true) : ask(id, { key, metal, full }, front);
};
const nameId = (key) => `name|${key}`;
const wantName = (key) => {
  const id = nameId(key);
  return held.has(id) ? Promise.resolve(true) : ask(id, { name: key }, true);
};
/** The heights drawCard reads; what is not there yet is asked for. */
function reliefOf(key, kind) {
  const metal = +kind[1],
    f = held.get(faceId(key, metal, true)) || held.get(faceId(key, metal, false));
  if (f) f.used = ++used;
  else wantFace(key, metal, false);
  return f || null;
}

/* the card's own picture, laid on a flat card, until its heights are ready */
const flat = prog(
  `#version 300 es
precision highp float; uniform sampler2D uT; uniform float uD; in vec2 v; out vec4 o; void main(){ vec4 c = texture(uT, vec2(v.x, 1. - v.y)); o = vec4(c.rgb * uD, c.a); }`,
  `#version 300 es
uniform vec2 uRes, uAt; uniform float uS, uY, uP; out vec2 v; void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); v = c; vec3 q = vec3((c.x - .5) * 310. / 300., (c.y - .5) * 1.4 * 434. / 420., 0.); q = vec3(q.x * cos(uY), q.y, -q.x * sin(uY)); q = vec3(q.x, q.y * cos(uP) - q.z * sin(uP), q.y * sin(uP) + q.z * cos(uP)); float w = (5.4 - q.z) / 5.4; vec2 f = uAt + q.xy / w / 1.4 * uS; gl_Position = vec4((f / uRes * 2. - 1.) * w, 0., w); }`,
  []
);
function picture(id, level) {
  const src = `${base}${id}-${level}.webp`;
  if (pictures.has(src)) return pictures.get(src);
  pictures.set(src, null);
  const img = new Image();
  img.onload = () => {
    if (gone) return;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    pictures.set(src, t);
    options.onReady?.();
  };
  img.src = src;
  return null;
}
function drawPicture(id, level, o) {
  const t = picture(id, level);
  if (!t || Math.cos(o.yaw) < 0) return;
  gl.useProgram(flat.p);
  gl.bindVertexArray(triV);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.uniform1i(flat.u("uT"), 0);
  gl.uniform2f(flat.u("uRes"), canvas.width, canvas.height);
  gl.uniform2f(flat.u("uAt"), o.x, canvas.height - o.y);
  for (const [n, v] of [
    ["uS", o.h],
    ["uY", o.yaw],
    ["uP", o.pitch],
    ["uD", o.dim ?? 1],
  ])
    gl.uniform1f(flat.u(n), v);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

return {
  /** The skills that have a card. */
  skills: Object.keys(KEYS),
  /** When a change has landed and when it is over, in seconds: going up, going down, put at risk, and saved. */
  beats: BEAT,
  /** Clears the canvas, at this many pixels. */
  begin,
  /** Has a card's heights made: `full` for a card seen close, `front` before whatever else is waiting. */
  want(id, level, full = false, front = false) {
    wantFace("back", metalOfLevel(level), false);
    return wantFace(KEYS[id], metalOfLevel(level), full, front);
  },
  /** Drops what was asked for and has not been begun (the student moved on to other cards). */
  forget() {
    for (const m of queue) jobs.delete(m.id);
    queue = [];
  },
  /** One card: x and y of its middle from the top left, h its height, all in the canvas's pixels; yaw and pitch in radians. */
  card(id, level, o, time) {
    const key = KEYS[id],
      metal = metalOfLevel(level);
    if (
      Math.cos(o.yaw) >= 0 &&
      !held.has(faceId(key, metal, true)) &&
      !held.has(faceId(key, metal, false))
    ) {
      wantFace(key, metal, false);
      drawPicture(id, level, o);
    } else drawCard({ skill: key, ...LEVELS_LOOK[level](o.dim ?? 1), ...o }, time);
  },
  /** Everything a card's change needs: its two faces (`full` at their finest), its back and the skill's name. True once it may play. */
  async prepareChange(id, from, to, full = true) {
    const made = [from, to].flatMap((level) => [
      wantFace(KEYS[id], metalOfLevel(level), full, true),
      wantFace("back", metalOfLevel(level), false, true),
    ]);
    return (await Promise.all([...made, wantName(KEYS[id])])).every(Boolean);
  },
  /** How far from the top a skill's name ends under its card, with `under` pixels kept free below it. */
  nameFoot: (id, w, h, under) => nameOn(KEYS[id], w, h, under).foot,
  /** One card's change, `t` seconds in, over the whole canvas; `before` is the change it follows, and `under` the room its
      sentence needs below the name. True once it is over. */
  change: ({ id, from, to, risk, before }, t, w, h, under) =>
    change({
      skill: KEYS[id],
      from,
      to,
      risk,
      t,
      w,
      h,
      under,
      before: before && { ...before, skill: KEYS[before.id] },
    }),
  dispose() {
    gone = true;
    pool.forEach((w) => w.terminate());
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  },
};
