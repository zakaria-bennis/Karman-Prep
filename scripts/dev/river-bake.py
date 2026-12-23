# Works out the river gorge once, so a browser only has to draw it (src/lib/places/river/). The rock's shape is
# in river-land.py; here it is turned into a mesh, its slopes, and its light: where the sun reaches by day and
# at dusk, how much sky each place sees, and how much light the sunlit rock throws back into the shade.
# Writes public/places/river/: land.bin (the mesh), slope.webp, light.webp, glow.webp, bed.webp, trees.bin.
# river-tiles.py writes the rest (close rock, gravel, noise, trees).
# Usage: python scripts/dev/river-bake.py [rough]   (needs numpy, scipy, numba, pillow; a few minutes)
import importlib.util
import os
import sys
import zlib

import numpy as np
from numba import njit, prange
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../public/places/river")
os.makedirs(OUT, exist_ok=True)
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("river_land", os.path.join(HERE, "river-land.py"))
L = importlib.util.module_from_spec(spec)
sys.modules["river_land"] = L
spec.loader.exec_module(L)
P, solid, middle, slope, setbacks = L.P, L.solid, L.middle, L.slope, L.setbacks

ROUGH = len(sys.argv) > 1
MESH, ROWS = 256, 1024  # places across each side, and along the river
FINE = 2 if ROUGH else 4  # the slopes are measured this much finer
DAY = np.array([-0.60, 0.30, 0.86])  # toward the sun: across, along, up
DUSK = np.array([-0.80, 0.52, 0.235])
DAY, DUSK = DAY / np.linalg.norm(DAY), DUSK / np.linalg.norm(DUSK)


def line(fn, rows, *more):
    return np.array([fn((j + 0.5) / rows * P, *more) for j in range(rows)])


def places(side, n, rows):
    """Where the rock is: across from the middle, up, and the kept distance along each ray."""
    F, reach = L.rays(n)
    r = L.cast(F, reach, rows, side)
    c0, c1, H = line(L.foot, rows, side), line(L.lip, rows, side), line(L.rim, rows, side)
    U = np.outer(c0, F[:, 0]) + np.outer(c1, F[:, 1]) + F[:, 2] + r * F[:, 5]
    Z = np.outer(H, F[:, 3]) + F[:, 4] + r * F[:, 6]
    return F, U, Z, r


def world(U, side, rows):
    k = np.sqrt(1 + line(slope, rows) ** 2)[:, None]
    return line(middle, rows)[:, None] + (1 if side else -1) * U * k


def shrink(a, f, g=None):
    g = g or f
    h, w = a.shape[0] // f, a.shape[1] // g
    return a[: h * f, : w * g].reshape(h, f, w, g, *a.shape[2:]).mean((1, 3))


# The land from above, for light travelling far: the height at each place along and across.
HU, HW = 26.0, 520


@njit(parallel=True, cache=True)
def tops(rows, backs):
    out = np.zeros((rows, HW), np.float32)
    for j in prange(rows):
        s = (j + 0.5) / rows * P
        for i in range(HW):
            x = ((i + 0.5) / HW * 2 - 1) * HU
            side = 1 if x > 0 else 0
            z = 17.0
            while z > -1.5:
                v = solid(s, abs(x), z, side, backs[j])
                if v > 0:
                    break
                z -= max(0.04, min(0.6, -v * 0.4))
            out[j, i] = z
    return out


@njit(cache=True)
def blocked(T, backs, x, y, z, d, near):
    """How much of a thin beam toward d gets out of the gorge, 0 or 1, and where it was stopped."""
    rows = T.shape[0]
    t = 0.05
    while t < near:  # close by, the rock itself: cracks and undercuts count
        yy = y + d[1] * t
        s = yy % P
        u = (x + d[0] * t - middle(s)) / np.sqrt(1 + slope(s) ** 2)
        side = 1 if u > 0 else 0
        v = solid(s, abs(u), z + d[2] * t, side, backs[int(s / P * rows) % rows])
        if v > 0.012:
            return t
        t += max(0.05, min(0.5, -v * 0.6))
    while t < 70:
        zz = z + d[2] * t
        if zz > 17:
            return -1.0
        yy = (y + d[1] * t) % P
        u = (x + d[0] * t - middle(yy)) / np.sqrt(1 + slope(yy) ** 2)
        i = int((u / HU + 1) * 0.5 * HW)
        if i < 0 or i >= HW:
            return -1.0
        if T[int(yy / P * rows) % rows, i] > zz + 0.05:
            return t
        t += 0.12 + t * 0.025
    return -1.0


@njit(cache=True)
def chance(i, j, m):
    """A fixed random number, -0.5 to 0.5."""
    n = (i * 374761393 + j * 668265263 + m * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 16)) * 2246822519) & 0xFFFFFFFF
    return ((n ^ (n >> 13)) & 0xFFFFFF) / 16777216.0 - 0.5


@njit(parallel=True, cache=True)
def sunlit(T, backs, X, Z, N, d, many):
    """How much of the sun's disc each place sees."""
    rows, n = X.shape
    out = np.zeros((rows, n), np.float32)
    for j in prange(rows):
        y = (j + 0.5) / rows * P
        for i in range(n):
            a = N[j, i]
            if a[0] * d[0] + a[1] * d[1] + a[2] * d[2] < -0.25:
                continue
            for m in range(many):
                e = d + 0.022 * np.array([chance(i, j, m), chance(i, j, m + 9), chance(i, j, m + 18)])
                p = 0.05
                if blocked(T, backs, X[j, i] + a[0] * p, y + a[1] * p, Z[j, i] + a[2] * p, e, 2.0) < 0:
                    out[j, i] += 1.0 / many
    return out


@njit(parallel=True, cache=True)
def seen(T, backs, X, Z, N, many, day, dusk):
    """The sky each place sees, and the sunlit rock it sees by day and at dusk."""
    rows, n = X.shape
    out = np.zeros((rows, n, 3), np.float32)
    for j in prange(rows):
        y = (j + 0.5) / rows * P
        for i in range(n):
            a = N[j, i]
            p = np.array([X[j, i] + a[0] * 0.06, y + a[1] * 0.06, Z[j, i] + a[2] * 0.06])
            for m in range(many):
                h = 2 * (m + chance(i, j, 40) + 0.5) / many - 1
                f = m * 2.399963 + 6.2832 * chance(i, j, 41)
                q = np.sqrt(max(0.0, 1 - h * h))
                d = np.array([q * np.cos(f), q * np.sin(f), h]) + a  # more of them straight out
                d /= np.sqrt((d * d).sum()) + 1e-6
                t = blocked(T, backs, p[0], p[1], p[2], d, 1.4)
                if t < 0:
                    out[j, i, 0] += 1.0 / many if d[2] > -0.02 else 0.0
                elif t > 0.5:
                    g = p + d * (t - 0.15)
                    if blocked(T, backs, g[0], g[1], g[2], day, 0.0) < 0:
                        out[j, i, 1] += 1.0 / many
                    if blocked(T, backs, g[0], g[1], g[2], dusk, 0.0) < 0:
                        out[j, i, 2] += 1.0 / many
    return out


def save(name, bands, quality):
    """Pictures side by side in grey: colour would be kept at half the sharpness."""
    a = np.concatenate([np.clip(b, 0, 1) for b in bands], 1)
    path = os.path.join(OUT, name)
    Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(path, quality=quality, method=6)
    print(name, a.shape, os.path.getsize(path) // 1024, "KB", flush=True)


def packed(q):
    """Whole numbers, each as its step from the three before it, low bytes first."""
    p = np.pad(q, ((1, 0), (1, 0)))
    d = (q - p[:-1, 1:] - p[1:, :-1] + p[:-1, :-1]).astype("<i2").view(np.uint8).reshape(-1, 2)
    return np.concatenate([d[:, 0], d[:, 1]]).tobytes()


rows = ROWS * FINE
backs = np.array([setbacks((j + 0.5) / rows * P) for j in range(rows)])
T = tops(ROWS, backs[FINE // 2 :: FINE])
b2 = backs[:: FINE // 2]
grid, sl, li, gl, everything = [], [], [], [], []
for side in (0, 1):
    F, U, Z, r = places(side, MESH * FINE, rows)
    X = world(U, side, rows)
    p = np.stack([X, np.broadcast_to(((np.arange(rows) + 0.5) / rows * P)[:, None], X.shape), Z], -1)
    along = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    along[0, :, 1] += P
    along[-1, :, 1] += P
    n = np.cross(np.gradient(p, axis=1), along) * (1 if side else -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    # kept in the frame of each ray: along the river (T), across the ray (E), and back along it (always +)
    m = line(slope, rows)
    k = np.sqrt(1 + m * m)
    Tn = np.stack([m / k, 1 / k, 0 * m], -1)[:, None]
    out = np.stack([1 / k, -m / k, 0 * m], -1)[:, None] * (1 if side else -1)
    up = np.array([0, 0, 1.0])
    fx, fz = F[:, 5][None, :, None], F[:, 6][None, :, None]
    E, B = -fz * out + fx * up, -(fx * out + fz * up)
    if (n * B).sum(-1).mean() < 0:
        n = -n
    half = FINE // 2
    n2_ = shrink(n, half)
    parts = np.stack([(n * Tn).sum(-1), (n * E).sum(-1), np.maximum((n * B).sum(-1), 0.02)], -1)
    parts = shrink(parts, half)
    parts /= np.linalg.norm(parts, axis=-1, keepdims=True)
    n2_ /= np.linalg.norm(n2_, axis=-1, keepdims=True) + 1e-9
    X2, Z2 = shrink(X, half), shrink(Z, half)
    many = 2 if ROUGH else 5
    light = [sunlit(T, b2, X2, Z2, n2_, d, many) for d in (DAY, DUSK)]
    n4 = shrink(n2_, 2)
    n4 /= np.linalg.norm(n4, axis=-1, keepdims=True) + 1e-9
    see = seen(T, b2[::2], shrink(X2, 2), shrink(Z2, 2), n4, 24 if ROUGH else 72, DAY, DUSK)
    sl.append(parts[..., :2] * 0.5 + 0.5)
    li.append(np.stack(light, -1))
    gl.append(see)
    grid.append(shrink(r, FINE))
    everything.append((X2, Z2, n2_, light, see))
    print("side", side, "worked out", flush=True)

join = lambda two: np.concatenate([two[0][:, ::-1], two[1]], 1)  # left bank to right bank
sl, li, gl, r = join(sl), join(li), join(gl), join(grid)
save("slope.webp", [sl[..., 0], sl[..., 1]], 60)
save("light.webp", [li[..., 0], li[..., 1]], 45)
save("glow.webp", [np.sqrt(gl[..., 0]), np.sqrt(gl[..., 1]), np.sqrt(gl[..., 2])], 55)

STEP = 0.01
q = np.round(r / STEP).astype(np.int32)
F = L.rays(MESH)[0]
two = lambda fn: np.stack([line(fn, ROWS, k) for k in (0, 1)])
table = np.concatenate([F.ravel(), two(L.foot).ravel(), two(L.lip).ravel(), two(L.rim).ravel()])
# the beds' colours, 1024 steps from -4 to 24: how pale, and how red
r_ = np.random.default_rng(8)
at = np.linspace(-4, 24, 1024)
which = np.clip(np.searchsorted(L.EDGE, at) - 1, 0, len(L.HARD) - 1)
pale = np.where(L.HARD > 0.6, r_.uniform(0.5, 0.95, len(L.HARD)), r_.uniform(0.05, 0.75, len(L.HARD)))
red = np.where(L.HARD > 0.6, r_.uniform(0.1, 0.6, len(L.HARD)), r_.uniform(0.2, 1.0, len(L.HARD)))
fine = np.repeat(r_.normal(0, 0.09, 512), 2)
beds = np.stack([np.clip(pale[which] + fine, 0, 1), np.clip(red[which] - fine * 0.6, 0, 1)])
with open(os.path.join(OUT, "land.bin"), "wb") as f:
    f.write(zlib.compress(table.astype("<f4").tobytes() + (beds * 255).astype(np.uint8).tobytes() + packed(q), 9))
print("land.bin", os.path.getsize(f.name) // 1024, "KB")

# The river: how deep, how white, and the light on its face, across -5 to 5
BW, BH, BU = 128, 1024, 5.0
ss, xs = (np.arange(BH) + 0.5) / BH * P, ((np.arange(BW) + 0.5) / BW * 2 - 1) * BU
deep = np.zeros((BH, BW))
for j, s in enumerate(ss):
    for i, x in enumerate(xs):
        side, u = int(x > 0), abs(x)
        deep[j, i] = max(L.bed(s, x), L.scree(s, u, side))
wx = line(middle, BH)[:, None] + xs[None] * np.sqrt(1 + line(slope, BH) ** 2)[:, None]
flat, up = np.zeros((BH, BW)) + 0.02, np.zeros((BH, BW, 3)) + np.array([0, 0, 1.0])
b1 = backs[::FINE]
wl = [sunlit(T, b1, wx, flat, up, d, 5) for d in (DAY, DUSK)]
ws = seen(T, b1, wx, flat, up, 48, DAY, DUSK)
white = np.repeat(line(L.narrow, BH)[:, None], BW, 1)
bump = np.maximum(0, deep + 0.30) * 2.2  # it breaks where it is shallow and fast
white = np.clip(white * (0.35 + bump), 0, 1)
save("bed.webp", [(deep + 1.0) / 1.5, white, *wl, np.sqrt(ws[..., 0]), np.sqrt(ws[..., 1])], 80)

# Where things grow: on ledges and rims flat enough to hold soil, in clumps
rng = np.random.default_rng(3)
trees = []
for side in (0, 1):
    X2, Z2, N2, light, see = everything[side]
    R2, C2 = X2.shape
    area = np.linalg.norm(
        np.cross(
            np.stack([np.gradient(X2, axis=1), 0 * X2, np.gradient(Z2, axis=1)], -1), np.array([0, P / R2, 0])
        ),
        axis=-1,
    )
    s = (np.arange(R2) + 0.5) / R2 * P
    clump = np.array([[L.n2(a, b, 40, 700 + side) for b in np.arange(C2) * 0.05] for a in s[::4]]).repeat(4, 0)
    z0 = Z2
    good = np.clip((N2[..., 2] - 0.70) / 0.15, 0, 1) * (z0 > 0.75) * np.clip((clump - 0.40) / 0.2, 0, 1)
    ledge = np.arange(C2) < C2 * 0.80
    want = good * area * np.where(ledge, 5.5, 2.6)
    pick = np.argwhere(rng.random(want.shape) < want)
    for j, i in pick:
        high = min(1.0, z0[j, i] / 9)
        pine = rng.random() < (0.35 if ledge[i] else 0.8)
        size = rng.uniform(0.55, 1.25) * (0.75 + 0.5 * high) if pine else rng.uniform(0.16, 0.42)
        g = see[j // 2, i // 2]
        a, b = (l[max(0, j - 1) : j + 2, max(0, i - 1) : i + 2].mean() for l in light)
        row = [X2[j, i], s[j], z0[j, i] - 0.03, size, (rng.integers(4) + (0 if pine else 4))]
        trees.append(row + [a, b, np.sqrt(g[0])])
trees = np.array(sorted(trees, key=lambda t: t[1]))
n = len(trees)
q = np.zeros((n, 6), "<u2")
q[:, 0] = (trees[:, 0] + 40) / 80 * 65535
q[:, 1] = trees[:, 1] / P * 65535
q[:, 2] = (trees[:, 2] + 2) / 22 * 65535
q[:, 3] = trees[:, 3] / 2 * 65535
q[:, 4] = trees[:, 4] * 256 + (trees[:, 5] * 255).astype(int)
q[:, 5] = (trees[:, 6] * 255).astype(int) * 256 + (np.clip(trees[:, 7], 0, 1) * 255).astype(int)
with open(os.path.join(OUT, "trees.bin"), "wb") as f:
    f.write(zlib.compress(q.T.tobytes(), 9))
print("trees.bin", n, "plants", os.path.getsize(f.name) // 1024, "KB")
