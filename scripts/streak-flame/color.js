/* global window */
// From how much soot glows along each line of sight to the picture: as a camera sees it, red fills first, then green, then blue. The coal is lit by its own heat
// and a little sky.
const g = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
window.color = (f, W, H, o) => {
  const s = (o.sharp ?? 2) / 2,
    n = W * H,
    px = new Uint8Array(n * 4),
    lin = [0, 1, 2].map(() => new Float32Array(n)),
    solid = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const top = Math.min(
        1,
        ((i / W) | 0) / (60 * s),
        (i % W) / (16 * s),
        (W - 1 - (i % W)) / (16 * s)
      ),
      L = f[i * 4] * o.light * top * top * (3 - 2 * top),
      B = f[i * 4 + 2] * o.light * 0.4,
      hot = f[i * 4] > 1e-4 ? Math.min(1, f[i * 4 + 1] / f[i * 4]) : 0,
      kg = 0.115 + 0.3 * hot,
      kb = 0.006 + 0.15 * hot * hot;
    let E = [L + B * 0.05, L * kg + B * 0.16, L * kb + B * 0.5];
    const c = (n + i) * 4;
    if (f[c + 3] > 0) {
      const cover = f[c + 3],
        T = f[c] / cover,
        ash = f[c + 1] / cover,
        light = f[c + 2] / cover,
        heat = 5.2 * T ** 2.6 * (1 - 0.72 * ash),
        base = 0.018 + 0.2 * ash;
      solid[i] = cover;
      const over = [
        heat,
        heat * (0.045 + 0.3 * Math.min(1.1, T) ** 3),
        heat * 0.1 * Math.max(0, T - 0.7),
      ];
      E = E.map((v, k) => v + cover * (over[k] + base * light * [1, 0.93, 0.88][k]));
    }
    for (let k = 0; k < 3; k++) lin[k][i] = 1 - Math.exp(-E[k]);
  }
  for (let i = 0; i < n; i++) {
    const R = g(lin[0][i]),
      G = g(lin[1][i]),
      Bl = g(lin[2][i]);
    const a = Math.max(R, G, Bl, solid[i]);
    if (a <= 0.004) continue;
    px[i * 4] = (R / a) * 255;
    px[i * 4 + 1] = (G / a) * 255;
    px[i * 4 + 2] = (Bl / a) * 255;
    px[i * 4 + 3] = a * 255;
  }
  return px;
};
window.toBase64 = (u) => {
  let s = "";
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
};
