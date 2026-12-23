# Draws what the river gorge (src/lib/places/river/) uses again and again: close rock in fine layers, gravel,
# soft noise, and the pines and bushes on its ledges. All from numbers; no photograph is used.
# Writes public/places/river/: rock.webp, noise.webp, plants.webp.
# Usage: python scripts/dev/river-tiles.py   (needs numpy, scipy and pillow; under a minute)
import os

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/places/river")
os.makedirs(OUT, exist_ok=True)


def tile(size, cx, cy, seed):
    """Soft noise that repeats without a seam, cx cells across and cy down."""
    r = np.random.default_rng(seed).random((cy, cx))
    gx, gy = np.arange(size) / size * cx, np.arange(size) / size * cy
    i, j = gx.astype(int), gy.astype(int)
    f, g = gx - i, gy - j
    f, g = f**3 * (f * (f * 6 - 15) + 10), (g**3 * (g * (g * 6 - 15) + 10))[:, None]
    i1, j1 = (i + 1) % cx, (j + 1) % cy
    top = r[np.ix_(j, i)] * (1 - f) + r[np.ix_(j, i1)] * f
    return top * (1 - g) + (r[np.ix_(j1, i)] * (1 - f) + r[np.ix_(j1, i1)] * f) * g


def layered(size, cx, cy, seed, layers, keep=0.5):
    s = sum(tile(size, cx * 2**k, cy * 2**k, seed + k) * keep**k for k in range(layers))
    return (s - s.min()) / (s.max() - s.min())


def rock(size=1024):
    """A rock face three units wide: thin beds, each cracked into blocks, chipped and pitted."""
    r = np.random.default_rng(9)
    x = np.arange(size) / size
    X, Y = np.meshgrid(x, x)
    wob = (layered(size, 3, 3, 50, 4) - 0.5) * 0.035
    Yw = (Y + wob) % 1
    Xw = X + (layered(size, 5, 9, 60, 4) - 0.5) * 0.05
    edges = [0.0]
    while edges[-1] < 1:
        edges.append(edges[-1] + (r.uniform(0.045, 0.12) if r.random() < 0.45 else r.uniform(0.010, 0.032)))
    edges = np.array(edges) / edges[-1]
    h, faint = np.zeros((size, size)), np.clip(layered(size, 6, 12, 65, 4) * 2.4 - 0.7, 0, 1)
    for k in range(len(edges) - 1):
        a, b = edges[k], edges[k + 1]
        inside = (Yw >= a) & (Yw < b)
        t = (Yw[inside] - a) / (b - a)
        thick = b - a
        count = max(3, int(r.uniform(0.12, 0.55) / (thick + 0.02)))
        cuts = np.sort(r.random(count))
        xs = (Xw[inside] + r.uniform(-0.8, 0.8) * thick * t) % 1
        i = np.searchsorted(cuts, xs)
        left, right = cuts[i - 1], cuts[i % count]
        edge = np.minimum((xs - left) % 1, (right - xs) % 1)
        out = r.normal(0, 0.09, count)[i % count] + r.normal(0, 0.13)
        tip = r.normal(0, 0.16, count)[i % count] * (t - 0.5)
        turn = r.normal(0, 1.6, count)[i % count] * np.minimum(0.12, (xs - left) % 1)
        deep = np.clip(r.normal(0.1, 0.5, count), 0, 1)[i % count]
        crack = np.exp(-((edge / 0.0024) ** 2)) * 0.5 * deep
        seam = np.exp(-((t * thick / 0.0022) ** 2)) * r.uniform(-0.2, 0.4) * faint[inside]
        h[inside] = out + tip + turn - crack - np.maximum(seam, 0)
    h = gaussian_filter(h, 0.7, mode="wrap")
    ragged = layered(size, 6, 9, 70, 7, 0.62)
    h += 1.15 * (ragged - 0.5) + 0.30 * np.abs(layered(size, 9, 14, 75, 6, 0.55) - 0.5)
    fine = tile(size, 3, 190, 85) * 0.6 + tile(size, 7, 330, 86) * 0.4
    h += 0.16 * (fine - 0.5) * layered(size, 5, 7, 87, 3)
    # breaks that cross the beds at a slant
    for k, (across, down) in enumerate(((2, 3), (-3, 2), (4, 3))):
        u = (X * across + Y * down + 0.22 * layered(size, 4, 4, 110 + k, 5)) % 1
        gap = np.clip(layered(size, 5, 5, 120 + k, 3) - 0.5, 0, 1) * 3
        h -= np.exp(-(((u - 0.5) / 0.006) ** 2)) * gap * 0.6
    h -= 0.8 * np.clip(layered(size, 60, 60, 90, 3) - 0.74, 0, 1)
    lo, hi = np.percentile(h, [0.3, 99.7])
    return np.clip((h - lo) / (hi - lo), 0, 1)


def gravel(size=512):
    """River stones of all sizes, seen from above, packed and overlapping."""
    r = np.random.default_rng(4)
    h, tone = np.zeros((size, size)), np.zeros((size, size)) + 0.35
    for radius, count in ((4, 6000), (7, 2200), (12, 620), (20, 90), (32, 14)):
        for _ in range(count):
            cx, cy, R = r.uniform(0, size), r.uniform(0, size), radius * r.uniform(0.7, 1.4)
            a, e, c = r.uniform(0, np.pi), r.uniform(0.6, 0.95), r.uniform(2.2, 3.4)
            w = int(R / e) + 2
            jj, ii = np.arange(int(cy) - w, int(cy) + w), np.arange(int(cx) - w, int(cx) + w)
            dx, dy = ii[None] - cx, jj[:, None] - cy
            u, v = np.cos(a) * dx + np.sin(a) * dy, (-np.sin(a) * dx + np.cos(a) * dy) / e
            q = (np.abs(u) ** c + np.abs(v) ** c) / R**c
            top = np.sqrt(np.clip(1 - q, 0, 1)) * R * 0.75 + R * 0.25 + r.uniform(0, 3)
            at = np.ix_(jj % size, ii % size)
            over = (q < 1) & (top > h[at])
            h[at] = np.where(over, top, h[at])
            tone[at] = np.where(over, np.clip(r.normal(0.52, 0.17), 0.1, 1), tone[at])
    h = h / 30
    return np.clip(h, 0, 1), np.clip(tone + 0.12 * (layered(size, 24, 24, 5, 4) - 0.5), 0, 1)


def plant(kind, seed, w=128, h=256, big=4):
    """One pine (or bush) as three pictures: how bright, which way it faces, and where it is."""
    r = np.random.default_rng(seed)
    pts = []  # x, y (up), z (toward the eye), brightness, size
    if kind == "pine":
        lean, thin = r.normal(0, 0.02), r.uniform(0.75, 1.05)
        for t in np.linspace(0, 0.97, 500):
            pts.append([lean * t, t, 0, 0.16, 2.2 * (1 - t) + 0.8])
        t = r.uniform(0.07, 0.16)
        while t < 0.99:
            reach = 0.215 * thin * (1 - t) ** 0.75 * (1 - 0.45 * np.exp(-((t - 0.1) / 0.1) ** 2)) + 0.008
            for _ in range(r.integers(5, 9)):
                a, l = r.uniform(0, 2 * np.pi), reach * r.uniform(0.45, 1.15)
                droop = r.uniform(0.15, 0.55)
                n = int(90 + 2600 * l)
                q = r.random(n) ** 0.7
                wide = 0.16 * l * (1 - q) + 0.007
                px = q * l * np.cos(a) + r.normal(0, 1, n) * wide
                pz = q * l * np.sin(a) + r.normal(0, 1, n) * wide
                py = t - droop * q * l + 0.25 * l * q * q + r.normal(0, 0.004, n) - np.abs(r.normal(0, 0.006, n))
                b = 0.28 + 0.62 * q + r.normal(0, 0.08, n) + 0.12 * t
                pts += np.stack([lean * t + px, py, pz, b, np.full(n, 1.0)], -1).tolist()
            t += r.uniform(0.014, 0.034) * (1.25 - 0.5 * t)
    else:
        for _ in range(r.integers(34, 52)):
            a, q = r.uniform(0, 2 * np.pi), r.random() ** 0.6
            c = np.array([0.135 * q * np.cos(a), 0.05 + 0.30 * r.random() * (1.05 - q * q), 0.1 * q * np.sin(a)])
            R = r.uniform(0.022, 0.050)
            p = r.normal(0, 1, (1500, 3)) * R * 0.62
            b = 0.34 + 0.9 * c[1] + 4.5 * p[:, 1] + r.normal(0, 0.12, 1500)
            pts += np.concatenate([c + p, b[:, None], np.full((1500, 1), 1.0)], 1).tolist()
    p = np.array(pts)
    p = p[np.argsort(p[:, 2])]
    W, H = w * big, h * big
    img = np.zeros((H, W, 3))
    img[..., 1] = 0.5
    px, py = (p[:, 0] * H + W / 2).astype(int), (H - 3 - p[:, 1] * (H - 12)).astype(int)
    ok = (px > 6) & (px < W - 7) & (py > 4) & (py < H - 5)
    face = np.clip(0.5 + p[:, 0] / 0.24, 0, 1)
    for x, y, b, f, s in zip(px[ok], py[ok], p[ok, 3], face[ok], p[ok, 4]):
        k = int(s * 1.9)
        img[y - k : y + k + 1, x - k : x + k + 1] = (b, f, 1)
    a = img[..., 2].reshape(h, big, w, big).mean((1, 3))
    c = [(img[..., i] * img[..., 2]).reshape(h, big, w, big).mean((1, 3)) / np.maximum(a, 1e-3) for i in (0, 1)]
    # colour carries on past the edge, so far-off plants do not turn dark round the rim
    soft = gaussian_filter(a, 3) + 1e-4
    c = [np.where(a > 0.05, v, gaussian_filter(v * a, 3) / soft) for v in c]
    return c[0], c[1], a


def save(name, img, quality):
    path = os.path.join(OUT, name)
    Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path, quality=quality, method=6)
    print(name, img.shape, os.path.getsize(path) // 1024, "KB")


stone, tone = gravel()
face = rock()
save("rock.webp", np.concatenate([face, np.concatenate([stone, tone], 0)], 1), 58)
save("noise.webp", np.stack([layered(512, 4, 4, 1, 7), layered(512, 8, 8, 20, 6), layered(512, 32, 32, 40, 4)], -1), 80)
kinds = [plant("pine", 30 + i) for i in range(4)] + [plant("bush", 40 + i) for i in range(4)]
save("plants.webp", np.concatenate([np.concatenate([k[i] for k in kinds], 1) for i in range(3)], 0), 62)
