// Makes a card's heights, and its name's letters, away from the page, so nothing on it waits.
const HALF = new Float32Array(1),
  BITS = new Int32Array(HALF.buffer);
function half(v) {
  HALF[0] = v;
  const x = BITS[0],
    s = (x >> 16) & 0x8000,
    m = (x >> 12) & 0x07ff,
    e = (x >> 23) & 0xff;
  if (e < 103) return s;
  if (e > 142) return s | 0x7bff;
  if (e < 113) {
    const q = m | 0x0800;
    return s | ((q >> (114 - e)) + ((q >> (113 - e)) & 1));
  }
  return (s | ((e - 112) << 10) | (m >> 1)) + (m & 1);
}
const pack = (d) => {
  const o = new Uint16Array(d.length);
  for (let i = 0; i < d.length; i++) o[i] = half(d[i]);
  return o;
};
function smaller(d) {
  const w = W >> 1,
    h = H >> 1,
    o = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 4; c++) {
        const i = (y * 2 * W + x * 2) * 4 + c;
        o[(y * w + x) * 4 + c] = (d[i] + d[i + 4] + d[i + W * 4] + d[i + W * 4 + 4]) / 4;
      }
  return o;
}
function faceFor({ key, metal, full }) {
  let { a, b } = rawFace(key, "A" + metal),
    w = W,
    h = H;
  if (key !== "back") {
    const D = order(key, a),
      u = W >> 1;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        b[(y * W + x) * 4 + 3] = D[Math.min((H >> 1) - 1, y >> 1) * u + Math.min(u - 1, x >> 1)];
  }
  if (!full) {
    a = smaller(a);
    b = smaller(b);
    w >>= 1;
    h >>= 1;
  }
  return { w, h, a: pack(a), b: pack(b) };
}
let fonts;
self.onmessage = async ({ data }) => {
  if (data.fonts) {
    fonts = Promise.all(
      data.fonts.map(async ([name, url, weight]) => {
        const f = new FontFace(
          name,
          await (await fetch(url)).arrayBuffer(),
          weight ? { weight } : {}
        );
        await f.load();
        self.fonts.add(f);
      })
    );
    fonts.catch(() => {});
    return;
  }
  try {
    await fonts;
    const made = data.name ? nameFor(SKILLS[data.name].name) : faceFor(data);
    self.postMessage(
      { id: data.id, ...made },
      Object.values(made)
        .map((v) => v.buffer)
        .filter(Boolean)
    );
  } catch (e) {
    self.postMessage({ id: data.id, failed: String(e) });
  }
};
