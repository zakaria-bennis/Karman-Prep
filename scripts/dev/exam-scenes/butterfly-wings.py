"""Draws the wings of the two butterflies of the exam scene "butterfly", upper and under side: a monarch for the day
and a blue morpho for the night. Outlines and veins follow the real ones; every patch is grown between its veins and
then broken up into rows of scales. Needs numpy and pillow. From the repository:
  python scripts/dev/exam-scenes/butterfly-wings.py
Writes wings-day.webp and wings-night.webp: fore wing over hind wing, upper side left, under side right.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path("public/exam-scenes/butterfly")
S = 768  # one wing's picture; drawn at twice that
D = S * 2
# what part of the wing plane each picture holds: left, foot, width (it is square)
BOX = {"fore": (-0.02, -0.22, 1.06), "hind": (-0.02, -0.80, 0.90)}
rng = np.random.default_rng(5)


def curve(points, closed=False, n=24):
    """A smooth line through the points (Catmull-Rom)."""
    p = np.array(points, float)
    q = np.vstack([p[-1], p, p[0], p[1]]) if closed else np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1 : i + 3]
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    if not closed:
        out.append(p[-1:])
    return np.vstack(out)


def to_px(line, wing):
    x, y, w = BOX[wing]
    return [((px - x) / w * D, (1 - (py - y) / w) * D) for px, py in line]


def flat(im):
    return np.asarray(im, np.float32) / 255


def blur(a, r):
    lo, hi = float(a.min()), float(a.max()) + 1e-6
    im = Image.fromarray(((a - lo) / (hi - lo) * 65535).astype(np.uint16).astype(np.int32), "I").convert("F")
    small = im.resize((D // 2, D // 2), Image.Resampling.BOX) if r > 6 else im
    k = r / (2 if r > 6 else 1)
    reach = np.arange(-int(3 * k) - 1, int(3 * k) + 2)
    w = np.exp(-0.5 * (reach / max(k, 0.3)) ** 2)
    w /= w.sum()
    b = np.asarray(small, np.float32) / 65535
    for axis in (0, 1):
        b = np.apply_along_axis(np.convolve, axis, b, w, mode="same")
    if r > 6:
        b = np.asarray(Image.fromarray(b.astype(np.float32), "F").resize((D, D), Image.Resampling.BICUBIC))
    return b * (hi - lo) + lo


def inside(outline, wing):
    im = Image.new("L", (D, D))
    ImageDraw.Draw(im).polygon(to_px(outline, wing), fill=255)
    return flat(im)


def lines(items, wing):
    """Lines that thin out: each is (points, width at the start, width at the end)."""
    im = Image.new("L", (D, D))
    draw = ImageDraw.Draw(im)
    for points, a, b in items:
        c = to_px(curve(points, n=60), wing)
        for i, (x, y) in enumerate(c):
            r = (a + (b - a) * i / len(c)) / BOX[wing][2] * D / 2
            draw.ellipse((x - r, y - r, x + r, y + r), fill=255)
    return flat(im)


def dots(items, wing, soft=1.5, rough=1.0):
    im = Image.new("L", (D, D))
    draw = ImageDraw.Draw(im)
    for x, y, rx, ry, turn in items:
        t = np.linspace(0, 2 * np.pi, 28)
        wob = 1 + rough * (0.10 * np.sin(3 * t + rng.random() * 6) + 0.06 * np.sin(5 * t + rng.random() * 6))
        ex, ey = rx * np.cos(t) * wob, ry * np.sin(t) * wob
        c, s = np.cos(turn), np.sin(turn)
        draw.polygon(to_px(np.column_stack([x + ex * c - ey * s, y + ex * s + ey * c]), wing), fill=255)
    return flat(im.filter(ImageFilter.GaussianBlur(soft)))


def noise(cells, turn=0.0, squash=1.0):
    n = int(cells) + 3
    g = Image.fromarray(rng.random((max(3, int(n * squash)), n)).astype(np.float32), "F").resize((D, D), Image.Resampling.BICUBIC)
    return np.asarray(g.rotate(turn, Image.Resampling.BILINEAR)) if turn else np.asarray(g)


def scales(wing):
    """Rows of tiny overlapping tiles running out from the root of the wing."""
    x, y, w = BOX[wing]
    gx, gy = np.meshgrid((np.arange(D) + 0.5) / D * w + x, (1 - (np.arange(D) + 0.5) / D) * w + y)
    r = np.hypot(gx, gy) + 0.004 * noise(14)
    a = np.arctan2(gy, gx)
    row = r * 165
    k = np.floor(row)
    col = a * r * 210 + (k % 2) * 0.5
    c = np.floor(col)
    h = np.modf(np.abs(np.sin(k * 127.1 + c * 311.7) * 43758.5))[0]
    edge = np.modf(row)[0]
    return h, edge


def band(inner, wing, width, wobble=0.35):
    """How near the rim: 1 at it, 0 `width` further in."""
    px = width / BOX[wing][2] * D
    soft = blur(inner, px * 0.55)
    k = np.clip((soft - 0.5) * 2, 0, 1)
    return np.clip(1 - k + (noise(26) - 0.5) * wobble, 0, 1)


def step(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def lay(base, color, mask):
    return base * (1 - mask[..., None]) + np.asarray(color, np.float32) * mask[..., None]


def outer(outline, wing, width, start, stop):
    """The dark border along the outer rim; it runs a little way in along every vein."""
    c = curve(outline, closed=True, n=40)
    part = c[int(len(c) * start) : int(len(c) * stop)][::12]
    end = max(3, len(part) // 5)
    ends = [(part[:end], width * 0.3, width), (part[-end:], width, width * 0.3)]
    k = lines([*ends, (part[end - 1 : 1 - end], width, width)], wing)
    return step(0.42, 0.58, blur(k, 9) + (noise(30) - 0.5) * 0.22)


MONARCH = {
    "fore": [(0.03, 0.06), (0.2, 0.22), (0.42, 0.4), (0.65, 0.55), (0.84, 0.64), (0.94, 0.645), (0.985, 0.585), (0.965, 0.47), (0.905, 0.33), (0.855, 0.2), (0.82, 0.08), (0.775, -0.02), (0.70, -0.06), (0.55, -0.05), (0.35, -0.035), (0.15, -0.03), (0.03, -0.02)],
    "hind": [(0.03, 0.0), (0.2, 0.04), (0.45, 0.03), (0.63, -0.03), (0.735, -0.13), (0.76, -0.26), (0.725, -0.40), (0.64, -0.525), (0.52, -0.615), (0.40, -0.65), (0.29, -0.62), (0.20, -0.52), (0.12, -0.36), (0.06, -0.18), (0.03, -0.06)],
}
VEINS = {
    "fore": [[(0.03, 0.05), (0.3, 0.25), (0.52, 0.375), (0.72, 0.51), (0.9, 0.635)], [(0.52, 0.375), (0.75, 0.47), (0.975, 0.54)], [(0.53, 0.33), (0.74, 0.395), (0.955, 0.43)], [(0.56, 0.25), (0.74, 0.285), (0.9, 0.31)], [(0.535, 0.17), (0.7, 0.19), (0.855, 0.195)], [(0.44, 0.115), (0.62, 0.105), (0.815, 0.07)], [(0.3, 0.075), (0.55, 0.03), (0.77, -0.03)], [(0.03, 0.01), (0.3, 0.075), (0.44, 0.115), (0.535, 0.17), (0.56, 0.25), (0.53, 0.33), (0.52, 0.375)], [(0.03, -0.005), (0.35, -0.005), (0.7, -0.05)]],
    "hind": [[(0.03, -0.02), (0.22, -0.035), (0.45, -0.045), (0.72, -0.13)], [(0.36, -0.12), (0.55, -0.165), (0.755, -0.245)], [(0.39, -0.185), (0.55, -0.26), (0.735, -0.375)], [(0.36, -0.25), (0.5, -0.36), (0.65, -0.51)], [(0.28, -0.24), (0.41, -0.41), (0.535, -0.605)], [(0.19, -0.18), (0.3, -0.4), (0.405, -0.645)], [(0.03, -0.03), (0.22, -0.045), (0.36, -0.12), (0.39, -0.185), (0.36, -0.25), (0.28, -0.24), (0.19, -0.18), (0.03, -0.04)], [(0.04, -0.06), (0.16, -0.3), (0.285, -0.61)], [(0.04, -0.07), (0.1, -0.25), (0.17, -0.46)]],
}


def rim_points(outline, wing, inward, every, start, stop):
    """Places along the outer rim, a little inside it."""
    c = curve(outline, closed=True, n=40)
    a, b = (int(len(c) * k) for k in (start, stop))
    c = c[a:b]
    along = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(c, axis=0).T))])
    out = []
    for s in np.arange(every / 2, along[-1], every):
        i = min(len(c) - 2, int(np.searchsorted(along, s)))
        t = c[min(len(c) - 1, i + 3)] - c[max(0, i - 3)]
        t = t / (np.hypot(*t) + 1e-9)
        p = c[i] + inward * np.array([t[1], -t[0]])
        out.append((p[0], p[1], np.arctan2(t[1], t[0])))
    return out


def monarch(wing, under):
    outline = curve(MONARCH[wing], closed=True)
    shape = inside(outline, wing)
    ink = lines([(v, 0.018 if wing == "fore" else 0.010, 0.012) for v in VEINS[wing]], wing)
    x, y, w = BOX[wing]
    gx, gy = np.meshgrid((np.arange(D) + 0.5) / D * w + x, (1 - (np.arange(D) + 0.5) / D) * w + y)
    far = np.hypot(gx, gy)
    warm = np.array([0.93, 0.42, 0.06]) if not under else np.array([0.95, 0.62, 0.26])
    if under and wing == "hind":
        warm = np.array([0.95, 0.72, 0.42])
    base = np.ones((D, D, 3), np.float32) * warm
    base = lay(base, warm * [1.03, 1.28, 1.7], np.clip(noise(7) * 0.7 - 0.05, 0, 1) * 0.55)
    base = lay(base, warm * [0.80, 0.62, 0.5], np.clip(1 - far * 2.2, 0, 1) * 0.65)
    # near a vein the orange deepens
    base = lay(base, warm * [0.80, 0.60, 0.4], np.clip(blur(ink, 16) * 1.5, 0, 1) * 0.6)
    black = np.array([0.045, 0.032, 0.030]) if not under else np.array([0.085, 0.060, 0.050])
    dark = np.maximum(outer(MONARCH[wing], wing, 0.098, *((0.36, 0.73) if wing == "fore" else (0.20, 0.72))), step(0.2, 0.5, band(shape, wing, 0.028 if wing == "fore" else 0.012)))
    if wing == "fore":
        # the black corner, and a dark front edge
        corner = step(-0.012, 0.012, (gx - 0.60) * 0.52 + (gy - 0.50) * 0.86 + 0.02 * (noise(9) - 0.5) + 0.03 * np.sin(gx * 26))
        corner *= step(0.24, 0.30, gy)
        dark = np.maximum(dark, corner)
    dark = np.maximum(dark, step(0.35, 0.75, blur(ink, 1.6)))
    base = lay(base, black, dark)
    if wing == "fore":
        spots = [(0.69, 0.462, 0.045, 0.017, 0.55), (0.755, 0.497, 0.032, 0.013, 0.5), (0.755, 0.435, 0.040, 0.016, 0.3), (0.80, 0.365, 0.032, 0.017, 0.15), (0.64, 0.475, 0.022, 0.009, 0.7), (0.83, 0.545, 0.022, 0.010, 0.4)]
        base = lay(base, [0.96, 0.70, 0.36] if not under else [0.97, 0.86, 0.62], dots(spots, wing, 2.5))
    pale = []
    where = (0.36, 0.72) if wing == "fore" else (0.22, 0.70)
    for inward, every, size in ((0.018, 0.031, 0.0062), (0.052, 0.040, 0.0084)):
        for px, py, turn in rim_points(MONARCH[wing], wing, inward, every, *where):
            k = size * (0.75 + 0.5 * rng.random()) * (1.0 if not under else 1.15)
            pale.append((px, py, k * 1.25, k, turn))
    base = lay(base, [0.96, 0.94, 0.89], dots(pale, wing, 1.6))
    return finish(base, shape, wing, 0.17)


MORPHO = {
    "fore": [(0.03, 0.07), (0.17, 0.25), (0.36, 0.42), (0.58, 0.55), (0.80, 0.625), (0.93, 0.615), (0.965, 0.54), (0.93, 0.42), (0.875, 0.30), (0.84, 0.18), (0.82, 0.06), (0.775, -0.04), (0.67, -0.09), (0.50, -0.09), (0.32, -0.07), (0.15, -0.045), (0.03, -0.02)],
    "hind": [(0.03, 0.0), (0.2, 0.05), (0.45, 0.04), (0.65, -0.02), (0.775, -0.12), (0.815, -0.25), (0.79, -0.38), (0.72, -0.50), (0.62, -0.60), (0.50, -0.68), (0.39, -0.735), (0.31, -0.70), (0.21, -0.57), (0.12, -0.39), (0.06, -0.2), (0.03, -0.06)],
}


def morpho(wing, under):
    outline = curve(MORPHO[wing], closed=True)
    shape = inside(outline, wing)
    veins = [[(px * (1.0 if wing == "fore" else 1.055), py * (0.97 if wing == "fore" else 1.07)) for px, py in v] for v in VEINS[wing]]
    ink = lines([(v, 0.008, 0.0045) for v in veins], wing)
    x, y, w = BOX[wing]
    gx, gy = np.meshgrid((np.arange(D) + 0.5) / D * w + x, (1 - (np.arange(D) + 0.5) / D) * w + y)
    far = np.hypot(gx, gy)
    if under:
        base = np.ones((D, D, 3), np.float32) * [0.30, 0.215, 0.15]
        base = lay(base, [0.44, 0.35, 0.25], np.clip(noise(16) * 1.5 - 0.5, 0, 1) * 0.6)
        base = lay(base, [0.16, 0.11, 0.08], np.clip(noise(8) * 1.6 - 0.8, 0, 1) * 0.7)
        base = lay(base, [0.62, 0.54, 0.42], step(0.35, 0.8, blur(ink, 2.0)) * 0.55)
        rim = band(shape, wing, 0.075, 0.1)
        base = lay(base, [0.66, 0.56, 0.42], step(0.30, 0.36, rim) * step(0.52, 0.44, rim) * 0.7)
        base = lay(base, [0.13, 0.09, 0.07], step(0.62, 0.72, rim) * 0.8)
        eyes = [(0.70, 0.40, 0.034), (0.735, 0.235, 0.046), (0.70, 0.09, 0.046)] if wing == "fore" else [(0.63, -0.13, 0.055), (0.625, -0.33, 0.045), (0.52, -0.475, 0.048), (0.395, -0.57, 0.04)]
        for size, color in ((1.0, [0.66, 0.54, 0.36]), (0.80, [0.05, 0.035, 0.03]), (0.52, [0.44, 0.20, 0.08]), (0.36, [0.04, 0.03, 0.035]), (0.13, [0.92, 0.93, 0.95])):
            base = lay(base, color, dots([(ex, ey, r * size, r * size * 1.12, 0.2) for ex, ey, r in eyes], wing, 2.0, 0.15))
        return finish(base, shape, wing, 0.22)
    blue = np.array([0.05, 0.36, 0.92])
    base = np.ones((D, D, 3), np.float32) * blue
    base = lay(base, [0.12, 0.58, 1.0], np.clip(noise(6) * 1.3 - 0.35, 0, 1) * 0.6)
    base = lay(base, [0.02, 0.16, 0.62], np.clip(blur(ink, 14) * 1.7, 0, 1) * 0.55)
    base = lay(base, [0.10, 0.10, 0.16], np.clip(1 - far * 4.0, 0, 1))
    base = lay(base, [0.02, 0.10, 0.40], step(0.3, 0.9, blur(ink, 1.2)) * 0.75)
    dark = np.maximum(outer(MORPHO[wing], wing, 0.16 if wing == "fore" else 0.12, *((0.34, 0.72) if wing == "fore" else (0.22, 0.74))), step(0.2, 0.6, band(shape, wing, 0.045 if wing == "fore" else 0.02)))
    if wing == "fore":
        dark = np.maximum(dark, step(-0.05, 0.05, (gx - 0.74) * 0.62 + (gy - 0.44) * 0.78 + 0.05 * (noise(11) - 0.5)))
    # near the inner edge of the hind wing the blue ends in pale brown fur
    if wing == "hind":
        dark = np.maximum(dark, 0.8 * step(0.055, -0.02, gx - (-gy) * 0.40 + 0.03 * (noise(9) - 0.5)))
    base = lay(base, [0.022, 0.018, 0.030], dark)
    pale = [(px, py, 0.0085, 0.006, turn) for px, py, turn in rim_points(MORPHO[wing], wing, 0.030, 0.062, *((0.38, 0.70) if wing == "fore" else (0.24, 0.72)))]
    base = lay(base, [0.80, 0.88, 0.97], dots(pale, wing, 1.8) * 0.85)
    if wing == "fore":
        base = lay(base, [0.86, 0.92, 0.98], dots([(0.74, 0.545, 0.028, 0.009, 0.35), (0.80, 0.47, 0.012, 0.010, 0.2)], wing, 2.0) * 0.9)
    return finish(base, shape, wing, 0.20)


def finish(base, shape, wing, rough):
    h, edge = scales(wing)
    base = base * (1 + rough * (h - 0.5) * 2 * (0.6 + 0.4 * noise(40)) + 0.10 * (edge - 0.5))[..., None]
    base = base * (0.93 + 0.14 * noise(120, squash=0.3))[..., None]
    # a rim that has met a few twigs
    a = np.clip(shape - step(0.80, 0.86, noise(70)) * step(0.55, 0.45, blur(shape, 5)), 0, 1)
    color = np.clip(base, 0, 1)
    solid = blur(shape, 6)
    grown = np.stack([blur(color[..., c] * shape, 6) / np.maximum(solid, 0.02) for c in range(3)], -1)
    color = np.where(shape[..., None] > 0.5, color, np.clip(grown, 0, 1))
    rgba = np.concatenate([color, a[..., None]], -1)
    im = Image.fromarray((np.clip(rgba, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")
    return im.resize((S, S), Image.Resampling.LANCZOS)


OUT.mkdir(parents=True, exist_ok=True)
for light, paint in (("day", monarch), ("night", morpho)):
    sheet = Image.new("RGBA", (2 * S, 2 * S))
    for i, wing in enumerate(("fore", "hind")):
        for j, under in enumerate((False, True)):
            sheet.paste(paint(wing, under), (j * S, i * S))
    sheet.save(OUT / f"wings-{light}.webp", quality=72, method=6, alpha_quality=80, exact=True)
    sheet.resize((S, S), Image.Resampling.LANCZOS).save(OUT / f"wings-{light}-small.webp", quality=80, method=6, alpha_quality=80, exact=True)
for f in sorted(OUT.glob("*.webp")):
    print(f.name, f.stat().st_size // 1024, "KB")
