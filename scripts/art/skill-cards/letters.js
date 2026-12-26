// The skill's name in letters, for under its card (name.js): how it breaks into lines, and its letters with a rounded edge.
const EM = 120; // the letters' size in the picture; name.js sets it on the screen
/** The fewest lines that keep the letters large, three at most: one more only where it makes them a good deal larger. What comes before a colon stands on its own line. */
function linesOf(name, wide) {
  const words = name.toUpperCase().split(" "),
    colon = words.findIndex((q) => q.endsWith(":")) + 1;
  let best;
  for (let n = 1; n <= 3; n++) {
    // every way of cutting the words into n lines
    const cut = (from, left) =>
      left === 1
        ? [[words.slice(from).join(" ")]]
        : words
            .slice(from + 1)
            .flatMap((_, i) =>
              cut(from + i + 1, left - 1).map((rest) => [
                words.slice(from, from + i + 1).join(" "),
                ...rest,
              ])
            );
    const head = words.slice(0, colon).join(" ");
    const ways = cut(0, n)
      .filter((L) => !colon || L[0] === head)
      .map((L) => ({ L, w: Math.max(...L.map(wide)) }))
      .sort((a, b) => a.w - b.w);
    if (ways[0] && (!best || ways[0].w < best.w * 0.85)) best = ways[0];
    if (best && best.w <= EM * 11.5) break;
  }
  return best.L;
}
function nameFor(name) {
  const c = document.createElement("canvas");
  let x = c.getContext("2d", { willReadFrequently: true });
  const set = () => {
    x.font = `${EM}px Young`;
    x.letterSpacing = `${EM * 0.067}px`;
  };
  set();
  const wide = (t) => x.measureText(t).width - EM * 0.067,
    L = linesOf(name, wide),
    across = Math.max(...L.map(wide)),
    w = Math.ceil(across + EM * 0.5),
    h = Math.ceil(EM * (1.26 * (L.length - 1) + 1.24));
  c.width = w;
  c.height = h;
  x = c.getContext("2d", { willReadFrequently: true });
  set();
  x.fillStyle = "#fff";
  L.forEach((t, i) => x.fillText(t, (w - wide(t)) / 2, EM * (0.96 + 1.26 * i)));
  const px = x.getImageData(0, 0, w, h).data,
    n = w * h,
    far = new Float32Array(n),
    a = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) far[i] = px[i * 4 + 3] > 127 ? 1e9 : 0;
  edt(far, w, h);
  for (let i = 0; i < n; i++) {
    const u = Math.min(1, Math.sqrt(far[i]) / (EM * 0.06));
    a[i * 4] = 255 * Math.sqrt(1 - (1 - u) ** 2);
    a[i * 4 + 1] = px[i * 4 + 3];
    a[i * 4 + 3] = 255;
  }
  return { w, h, a, em: EM, across };
}
