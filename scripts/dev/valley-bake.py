# Works out the marketing site's valley once, so a browser only has to draw it (src/lib/valley/).
# Worn-down mountains from layered noise, then, for every place on them: the slope, whether the low sun
# reaches it, and how open it is to the sky. The numbers, sizes and formats here match scene.ts.
# Writes public/valley/: height.bin (heights, each as its step from its neighbours, zlib), land.webp (slope
# in red and green, sun in blue), open.webp and noise.webp.
# Usage: python scripts/dev/valley-bake.py   (needs numpy and pillow; about half a minute)
# The two still pictures beside them (dusk and day) are photographs of the scene: scripts/dev/valley-stills.mjs
import os
import sys
import zlib

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "village"))
import floor

OUT = os.path.join(os.path.dirname(__file__), "../../public/valley")
os.makedirs(OUT, exist_ok=True)
X0, X1, Y0, Y1 = -17, 17, -4, 64
W, H = 1536, 3072
LOW, STEP = -1.5, 0.0025  # a height is LOW + STEP * n
TABLE = np.random.default_rng(11).random((256, 256))


def noise(x, y):
    """Smooth noise and its slope in x and y."""
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    u, v = fx**3 * (fx * (fx * 6 - 15) + 10), fy**3 * (fy * (fy * 6 - 15) + 10)
    du, dv = 30 * fx * fx * (fx * (fx - 2) + 1), 30 * fy * fy * (fy * (fy - 2) + 1)
    at = lambda i, j: TABLE[(xi + i) & 255, (yi + j) & 255]
    a, b, c, d = at(0, 0), at(1, 0), at(0, 1), at(1, 1)
    k1, k2, k4 = b - a, c - a, a - b - c + d
    return a + k1 * u + k2 * v + k4 * u * v, du * (k1 + k4 * v), dv * (k2 + k4 * u)


def eroded(x, y, layers):
    """Noise that thins out on steep ground, as weather wears a mountain."""
    total, size, dx, dy = np.zeros_like(x), 1.0, np.zeros_like(x), np.zeros_like(x)
    for _ in range(layers):
        n, gx, gy = noise(x, y)
        dx, dy = dx + gx, dy + gy
        total += size * n / (1 + dx * dx + dy * dy)
        size *= 0.5
        x, y = (1.6 * x - 1.2 * y) + 3.1, (1.2 * x + 1.6 * y) + 1.7
    return total


xs, ys = np.linspace(X0, X1, W), np.linspace(Y0, Y1, H)
X, Y = np.meshgrid(xs, ys)
wx = X + 1.8 * (noise(X * 0.23 + 7, Y * 0.23)[0] - 0.5)
wy = Y + 1.8 * (noise(X * 0.23, Y * 0.23 + 9)[0] - 0.5)
rough = eroded(wx * 0.30 + 20.3, wy * 0.30 + 4.2, 11)
off = np.abs(X - 0.9 * np.sin(Y * 0.16 + 0.4))  # how far from the valley's middle
wall = np.clip((off - 0.5) / 4.6, 0, 1)
wall = wall * wall * (3 - 2 * wall)
big = noise(X * 0.13 + 31, Y * 0.13 + 3)[0]
Z = -1.5 + wall * (1.0 + 3.1 * rough * (0.55 + 0.9 * big)) + 0.55 * rough * (1 - wall)
Z += 0.25 * np.clip(off - 7, 0, 30) ** 0.7 + 0.10 * wall * (eroded(wx * 1.9, wy * 1.9, 7) - 0.6)
# the flat floor the village stands on (scripts/dev/village/, which is run after this)
village = floor.level(X, Y)
Z = Z * (1 - village) + floor.height(X, Y) * village

dx, dy = xs[1] - xs[0], ys[1] - ys[0]
gy, gx = np.gradient(Z, dy, dx)
n = 1 / np.sqrt(1 + gx * gx + gy * gy)


def blur(a, r):
    for ax, s in ((0, r / dy), (1, r / dx)):
        k = max(1, int(s))
        for _ in range(2):
            pad = [(k + 1, k) if i == ax else (0, 0) for i in (0, 1)]
            c, m = np.cumsum(np.pad(a, pad, mode="edge"), ax), a.shape[ax]
            a = (np.take(c, range(2 * k + 1, 2 * k + 1 + m), ax) - np.take(c, range(0, m), ax)) / (2 * k + 1)
    return a


is_open = np.ones_like(Z)
for r, much in ((0.12, 0.9), (0.4, 0.55), (1.3, 0.28)):
    is_open *= np.clip(1 - much * np.maximum(0, blur(Z, r) - Z) / r * 1.3, 0.25, 1)

# the sun's reach: from every place, step toward the sun and see whether the land is in the way
S = np.array([-0.86, 0.50, 0.26])
S /= np.linalg.norm(S)
flat, half = np.hypot(S[0], S[1]), Z[::2, ::2]
sun = np.ones_like(half)
for i in range(1, 130):
    t = 0.05 * i**1.25
    ox, oy = int(round(S[0] / flat * t / (2 * dx))), int(round(S[1] / flat * t / (2 * dy)))
    j = np.clip(np.arange(half.shape[0]) + oy, 0, half.shape[0] - 1)
    k = np.clip(np.arange(half.shape[1]) + ox, 0, half.shape[1] - 1)
    sun = np.minimum(sun, np.clip(0.5 + (half + S[2] / flat * t - half[np.ix_(j, k)]) / (t * 0.09), 0, 1))


def picture(name, bands, size, quality):
    img = Image.fromarray((np.stack(bands, -1).squeeze() * 255).clip(0, 255).astype(np.uint8))
    if size:
        img = img.resize(size, Image.LANCZOS)
    img.save(os.path.join(OUT, name), quality=quality, method=6)


sun = np.array(Image.fromarray(sun.astype(np.float32)).resize((W, H), Image.BICUBIC))
picture("land.webp", [gx * n * 0.5 + 0.5, gy * n * 0.5 + 0.5, sun], (W * 2 // 3, H * 2 // 3), 72)
picture("open.webp", [is_open], (W // 4, H // 4), 66)

GW, GH = 512, 1024
grid = np.array(Image.fromarray(Z.astype(np.float32)).resize((GW, GH), Image.BICUBIC))
q = np.round((grid - LOW) / STEP).astype(np.int32)
p = np.pad(q, ((1, 0), (1, 0)))
step = (q - p[:-1, 1:] - p[1:, :-1] + p[:-1, :-1]).astype("<i2")  # from the three neighbours before it
halves = step.view(np.uint8).reshape(-1, 2)
with open(os.path.join(OUT, "height.bin"), "wb") as f:
    f.write(zlib.compress(np.concatenate([halves[:, 0], halves[:, 1]]).tobytes(), 9))


def tile(cells, seed):
    """One square of soft noise that repeats without a seam."""
    r, g = np.random.default_rng(seed).random((cells, cells)), np.arange(1024) / 1024 * cells
    i = g.astype(int)
    f = g - i
    f, j = f * f * f * (f * (f * 6 - 15) + 10), (i + 1) % cells
    top = r[np.ix_(i, i)] * (1 - f) + r[np.ix_(i, j)] * f
    return top * (1 - f[:, None]) + (r[np.ix_(j, i)] * (1 - f) + r[np.ix_(j, j)] * f) * f[:, None]


def layered(cells, seed, layers):
    s = sum(tile(cells * 2**k, seed + k) * 0.5**k for k in range(layers))
    return (s - s.min()) / (s.max() - s.min())


picture("noise.webp", [layered(4, 1, 7), layered(8, 20, 7), layered(32, 40, 5)], None, 82)
for name in sorted(os.listdir(OUT)):
    print(name, os.path.getsize(os.path.join(OUT, name)) // 1024, "KB")
