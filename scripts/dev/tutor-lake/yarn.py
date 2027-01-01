"""The words the yarn on the first page writes, as one thread: the strokes of the Hershey Script Simplex letters (public
domain, credited in public/tutor-lake/CREDITS.md), run together from letter to letter and smoothed. The cross of a t and
the dots are bits of their own.   pip install Hershey-Fonts
  python scripts/dev/tutor-lake/yarn.py src/app/dev/tutor-application/yarn-words.ts"""
import json
import sys

import numpy as np
from HersheyFonts import HersheyFonts

SAID = [["Oh,", "I get it!"], ["Wait,", "that's it?"], ["One", "more!"]]
LEAD, TALL = 1.62, 1.0
font = HersheyFonts()
font.load_default_font("scripts")
font.normalize_rendering(TALL)


def length(s):
    return float(np.linalg.norm(np.diff(s, axis=0), axis=1).sum())


def smooth(p, step=0.022):
    """Corners rounded (Chaikin, twice), then points at even steps."""
    for _ in range(2):
        q = np.repeat(p, 2, 0)[1:-1].copy()
        q[::2], q[1::2] = p[:-1] * 0.75 + p[1:] * 0.25, p[:-1] * 0.25 + p[1:] * 0.75
        p = np.vstack([p[:1], q, p[-1:]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    at = np.linspace(0, s[-1], max(2, round(s[-1] / step)))
    return np.stack([np.interp(at, s, p[:, i]) for i in (0, 1)], -1)


def line(words, top):
    main, bits, x, after = [], [], 0.0, []  # `after`: the strokes that follow a space
    for c in words:
        strokes = [np.array(s, float) for s in font.strokes_for_text(c)]
        if c == "!":
            a = np.linspace(0, 2 * np.pi, 9)
            strokes = [np.array([[0.40, 1.0], [0.26, 0.54]]), np.stack([0.20 + 0.024 * np.cos(a), 0.37 + 0.024 * np.sin(a)], -1)]
        if c == " ":
            x += 0.56
            after.append(len(main))
            continue
        allx = np.concatenate(strokes)[:, 0]
        for i, s in enumerate(strokes):
            s = np.stack([s[:, 0] + x, top + TALL - s[:, 1]], -1)
            (bits if c in ",.!?'" or length(s) < 0.3 or (c == "t" and i > 0) else main).append(s)
        ends = max(s[-1, 0] for s in strokes) if c.isalpha() else allx.max() + 0.10
        x += ends if c.islower() else max(ends, allx.max())
        x += 0.0 if c.islower() else 0.04
    return main, bits, after


out = []
for said in SAID:
    main, bits, wide, slack = [], [], [], []
    for n, words in enumerate(said):
        m, b, after = line(words, n * LEAD)
        slack += [sum(map(len, main)) + k for k in after]
        wide.append(max(s[:, 0].max() for s in m + b))
        main.append(m), bits.append(b)
    for n in range(len(said)):  # each line a little further in than the one above
        for s in main[n] + bits[n]:
            s[:, 0] += n * 0.35
    thread = [main[0][0][0] + [-0.55, 0.45], main[0][0][0] + [-0.30, 0.38]]
    flat = [s for m in main for s in m]
    for n, (a, b) in enumerate(zip([None] + flat[:-1], flat)):
        if a is not None:
            d, e = a[-1], b[0]
            if e[1] > d[1] + 0.25 and e[0] < d[0]:  # round and down to the next line
                low = d[1] + 0.40
                left = e[0] - 0.42
                thread += [d + [0.24, -0.06], d + [0.44, 0.06], [d[0] + 0.44, low - 0.06], [d[0] + 0.20, low + 0.04]]
                thread += [[d[0] * (1 - k) + left * k, low + 0.05 * np.sin(k * 7)] for k in (0.2, 0.4, 0.6, 0.8)]
                thread += [[left, low + 0.06], [left - 0.20, low + 0.22], [left - 0.12, e[1] * 0.6 + low * 0.4], [left + 0.16, e[1] + 0.02]]
            elif n in slack:  # between two words it hangs slack, under the line they stand on
                low = max(d[1], e[1]) + 0.26
                thread += [[d[0] + (e[0] - d[0]) * k, low + y] for k, y in ((0.14, -0.14), (0.38, 0.0), (0.62, 0.0), (0.86, -0.14))]
        thread += list(b)
    thread += [flat[-1][-1] + [0.05, -0.05], flat[-1][-1] + [0.08, -0.12]]
    p = smooth(np.array(thread))
    small = [smooth(s) for b in bits for s in b]
    every = np.vstack([p, *small])
    lo, hi = every.min(0), every.max(0)
    r = lambda a: np.round((a - lo) * 1000).astype(int).ravel().tolist()
    out.append(dict(w=round(float(hi[0] - lo[0]), 3), h=round(float(hi[1] - lo[1]), 3), thread=r(p), bits=[r(s) for s in small]))

body = ",\n".join("  " + json.dumps(dict(said=" ".join(s), **o)) for s, o in zip(SAID, out))
open(sys.argv[1], "w").write(f"// Made by scripts/dev/tutor-lake/yarn.py: what a student says when it clicks, each as one thread. Points are x, y, x, y\n// in thousandths of the height of a tall letter.\nexport interface Said {{\n  said: string;\n  w: number;\n  h: number;\n  thread: readonly number[];\n  bits: readonly (readonly number[])[];\n}}\nexport const SAID: readonly Said[] = [\n{body},\n];\n")
if len(sys.argv) > 2:
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (1800, 620), "#1a2238")
    d = ImageDraw.Draw(im)
    for i, o in enumerate(out):
        f = lambda a: [(40 + i * 590 + x * 0.15, 60 + y * 0.15) for x, y in np.array(a).reshape(-1, 2)]
        for a in [o["thread"], *o["bits"]]:
            d.line(f(a), fill="#f6a07a", width=7, joint="curve")
    im.save(sys.argv[2])
