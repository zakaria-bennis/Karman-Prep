// Offline stills of the portal's resting background: the real frame files, the exact veils, one mock glass
// card and a line of text, at 390x844 and 1440x900. Prints the ink's contrast on the darkest and lightest
// tenth of the pixels behind the card and behind the bare line.
import sharp from "sharp";
const [out] = process.argv.slice(2);
const SIZES = { phone: [390, 844, "phone"], desktop: [1440, 900, "desktop"] };
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const L = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const DUSK = [[8, 10, 20], [0.62, 0.3, 0.4]];
const HAZE = [[244, 246, 250], [0.55, 0.3, 0.4]];
const OPTS = {
  now: { film: "dark", frame: 150, veil: DUSK },
  day: { film: "light", frame: 138, veil: HAZE, ink: [29, 26, 34], card: [255, 255, 255, 0.45] },
  A: { film: "dark", frame: 150, veil: [[4, 6, 18], [0.84, 0.66, 0.74]], sunOut: 0.7 },
  B: { film: "dark", frame: 12, veil: [[8, 10, 20], [0.3, 0.15, 0.25]] },
  C: { film: "dark", frame: 150, veil: [[6, 8, 20], [0.55, 0.3, 0.45]], night: true, sunOut: 0.45 },
};
const at = (stops, t) => (t < 0.45 ? stops[0] + (stops[1] - stops[0]) * (t / 0.45) : stops[1] + (stops[2] - stops[1]) * ((t - 0.45) / 0.55));
for (const [name, o] of Object.entries(OPTS))
  for (const [size, [W, H, shape]] of Object.entries(SIZES)) {
    const file = `public/footage/${o.film}-${shape}/${String(o.frame).padStart(4, "0")}.webp`;
    const { data } = await sharp(file).resize(W, H, { fit: "cover", position: "centre" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const px = new Float64Array(data);
    // the sun: the brightest spot in the upper part
    let sx = 0, sy = 0, sw = 0;
    for (let y = 0; y < H * 0.7; y += 2) for (let x = 0; x < W; x += 2) { const i = (y * W + x) * 3; const l = L(data[i], data[i + 1], data[i + 2]); if (l > 0.5) { const w = l ** 4; sx += x * w; sy += y * w; sw += w; } }
    const sun = sw ? [sx / sw, sy / sw] : [W / 2, H * 0.3];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      let [r, g, b] = [px[i], px[i + 1], px[i + 2]];
      if (o.night) { // day for night: little colour, darker, a moonlight blue
        const m = 0.3 * r + 0.59 * g + 0.11 * b;
        [r, g, b] = [r * 0.25 + m * 0.75, g * 0.25 + m * 0.75, b * 0.25 + m * 0.75];
        [r, g, b] = [r * 0.42, g * 0.5, b * 0.72];
      }
      if (o.sunOut) {
        const d = Math.hypot(x - sun[0], y - sun[1]) / (Math.max(W, H) * 0.55);
        const a = o.sunOut * Math.max(0, 1 - d) ** 1.5;
        [r, g, b] = [r * (1 - a) + 4 * a, g * (1 - a) + 6 * a, b * (1 - a) + 18 * a];
      }
      const a = at(o.veil[1], y / H);
      const c = o.veil[0];
      px[i] = r * (1 - a) + c[0] * a; px[i + 1] = g * (1 - a) + c[1] * a; px[i + 2] = b * (1 - a) + c[2] * a;
    }
    const bg = Buffer.from(Uint8ClampedArray.from(px));
    // a glass card: the background blurred under it, a faint fill
    const cw = Math.min(W - 40, 560), ch = 170, cx = Math.round((W - cw) / 2), cy = Math.round(H * 0.42);
    const fill = o.card ?? [255, 255, 255, 0.06];
    const glass = await sharp(await sharp(bg, { raw: { width: W, height: H, channels: 3 } }).blur(18).raw().toBuffer(), { raw: { width: W, height: H, channels: 3 } }).extract({ left: cx, top: cy, width: cw, height: ch }).raw().toBuffer();
    const g2 = Buffer.from(Uint8ClampedArray.from(glass, (v, k) => v * (1 - fill[3]) + fill[k % 3] * fill[3]));
    const ink = o.ink ?? [238, 240, 244];
    const inkL = L(...ink);
    const pct = (buf, w, rx, ry, rw, rh) => { const ls = []; for (let y = ry; y < ry + rh; y += 2) for (let x = rx; x < rx + rw; x += 3) { const i = (y * w + x) * 3; ls.push(L(buf[i], buf[i + 1], buf[i + 2])); } ls.sort((p, q) => p - q); return [ls[Math.floor(ls.length * 0.1)], ls[Math.floor(ls.length * 0.9)]]; };
    const onCard = pct(g2, cw, 24, 40, cw - 48, 90).map((l) => +ratio(inkL, l).toFixed(2));
    const ty = Math.round(H * 0.3);
    const onFilm = pct(bg, W, cx, ty - 26, Math.min(cw, 420), 34).map((l) => +ratio(inkL, l).toFixed(2));
    const hex = `rgb(${ink.join(",")})`;
    const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <text x="${cx}" y="${ty}" font-family="Georgia" font-size="${W < 700 ? 26 : 34}" fill="${hex}">Hello, Sam</text>
      <rect x="${cx + 0.5}" y="${cy + 0.5}" width="${cw - 1}" height="${ch - 1}" rx="22" fill="none" stroke="rgba(255,255,255,0.14)"/>
      <text x="${cx + 24}" y="${cy + 52}" font-family="Helvetica" font-weight="600" font-size="20" fill="${hex}">Daily 10</text>
      <text x="${cx + 24}" y="${cy + 86}" font-family="Helvetica" font-size="16" fill="${hex}">${W < 700 ? "Ten questions for today." : "Ten questions picked for today. About 12 minutes."}</text>
      <text x="${cx + 24}" y="${cy + 136}" font-family="Helvetica" font-size="15" fill="${hex}" opacity="0.72">Started 2 of 10</text>
    </svg>`;
    const mask = Buffer.from(`<svg width="${cw}" height="${ch}"><rect width="${cw}" height="${ch}" rx="22" fill="#fff"/></svg>`);
    const cardPng = await sharp(g2, { raw: { width: cw, height: ch, channels: 3 } }).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
    await sharp(bg, { raw: { width: W, height: H, channels: 3 } }).composite([{ input: cardPng, left: cx, top: cy }, { input: Buffer.from(svg) }]).png().toFile(`${out}/${name}-${size}.png`);
    console.log(JSON.stringify({ name, size, frame: o.frame, sun: sun.map(Math.round), card: { darkest: onCard[0], lightest: onCard[1] }, onFilm: { darkest: onFilm[0], lightest: onFilm[1] } }));
  }
