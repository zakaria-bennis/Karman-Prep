# Works out the live coast once, so a browser only has to draw it (src/lib/places/coast/).
# A coastline that repeats every PERIOD metres without a seam: a cliff wall built up from its foot (beds of
# hard and soft rock, gullies, joints, a grassy brow, hills behind), standing rocks and low rocks beside it,
# then what the sea needs to know: how far each bit of water is from the rock, how deep it is, how open to
# the swell, and when each swell arrives.
# Writes public/places/coast/: shape.bin (the mesh), rock.webp (grey pictures one under another), sea.webp
# (the same for the water), phase.bin (the swell's arrival), noise.webp and foam.webp.
# The layout is described once, here and in shape.ts: change both together.
# Usage: python scripts/dev/coast-bake.py [quick]   (numpy, scipy, numba, pillow; under a minute)
import json
import os
import sys
import zlib

import numpy as np
from numba import njit, prange
from PIL import Image
from scipy import ndimage

QUICK = "quick" in sys.argv
OUT = os.path.join(os.path.dirname(__file__), "../../public/places/coast")
os.makedirs(OUT, exist_ok=True)
PERIOD = 3072.0
Z0, Z1 = -640.0, 384.0  # the land and water that are mapped, sea to inland (x runs along the coast)
TW, TH, FACE = 3072, 384, 2 / 3  # the wall's pictures: along, up, and the share of rows on the face
GW, GH = 1536, 97  # the wall's mesh
rng = np.random.default_rng(5)
PERM = rng.permutation(4096).astype(np.int64)
RAND = rng.random((4096, 3))
GRAD = rng.normal(size=(4096, 3))
GRAD /= np.linalg.norm(GRAD, axis=1)[:, None]


@njit(inline="always")
def cell(i, j, k, per):
    return PERM[(PERM[(PERM[(i % per) & 4095] + j) & 4095] + k) & 4095]


@njit(inline="always")
def grad3(x, y, z, per):
    """Smooth noise, about -1 to 1, that repeats every `per` cells along x."""
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z))
    fx, fy, fz = x - i, y - j, z - k
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
    v = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    w = fz * fz * fz * (fz * (fz * 6 - 15) + 10)
    s = 0.0
    for a in range(2):
        for b in range(2):
            for c in range(2):
                g = GRAD[cell(i + a, j + b, k + c, per)]
                t = (u if a else 1 - u) * (v if b else 1 - v) * (w if c else 1 - w)
                s += t * (g[0] * (fx - a) + g[1] * (fy - b) + g[2] * (fz - c))
    return s * 1.6


@njit(parallel=True)
def noise(x, y, z, size, tall, seed):
    """Noise of about `size` metres, `tall` times taller than wide."""
    per = max(1, int(round(PERIOD / size)))
    f = per / PERIOD
    out = np.empty(x.size)
    X, Y, Z = x.ravel(), y.ravel(), z.ravel()
    for n in prange(X.size):
        out[n] = grad3(X[n] * f, Y[n] * f / tall + seed * 7.3, Z[n] * f + seed * 3.1, per)
    return out.reshape(x.shape)


@njit(parallel=True)
def blocks(x, y, z, size, tall, seed):
    """Rock broken along joints: a number for each block, and how near the joint is (0 at it)."""
    per = max(1, int(round(PERIOD / size)))
    f = per / PERIOD
    X, Y, Z = x.ravel(), y.ravel(), z.ravel()
    val, edge = np.empty(X.size), np.empty(X.size)
    for n in prange(X.size):
        px, py, pz = X[n] * f, Y[n] * f / tall + seed * 5.7, Z[n] * f + seed * 9.1
        i, j, k = int(np.floor(px)), int(np.floor(py)), int(np.floor(pz))
        d1, d2, r1 = 1e9, 1e9, 0.0
        for a in range(-1, 2):
            for b in range(-1, 2):
                for c in range(-1, 2):
                    h = cell(i + a, j + b, k + c, per)
                    r = RAND[h]
                    q = (i + a + r[0] - px) ** 2 + (j + b + r[1] - py) ** 2 + (k + c + r[2] - pz) ** 2
                    if q < d1:
                        d2, d1, r1 = d1, q, RAND[(h * 31 + 7) & 4095][0]
                    elif q < d2:
                        d2 = q
        val[n], edge[n] = r1, np.sqrt(d2) - np.sqrt(d1)
    return val.reshape(x.shape), edge.reshape(x.shape)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# --- the line of the coast: headlands (where, how far out, how wide) and rounded coves between them
HEADS = [(130, 205, 95), (560, 120, 80), (905, 255, 120), (1440, 150, 85), (1800, 235, 110), (2290, 130, 95), (2660, 225, 105)]
fine = np.arange(0, PERIOD, 0.5)
zero = np.zeros_like(fine)
line = np.full_like(fine, 95.0)
for at, far, wide in HEADS:
    d = np.abs((fine - at + PERIOD / 2) % PERIOD - PERIOD / 2)
    line -= far * np.exp(-((d / wide) ** 1.45))
line += 26 * noise(fine, zero, zero, 170, 1, 1) + 12 * noise(fine, zero, zero, 70, 1, 2)
line = ndimage.gaussian_filter1d(line, 16, mode="wrap")
arc = np.concatenate([[0], np.cumsum(np.hypot(0.5, np.diff(np.append(line, line[0]))))])


def column(n):
    """n places evenly spaced along the coast: where they are and which way is out to sea."""
    s = np.interp(np.arange(n) / n * arc[-1], arc, np.append(fine, PERIOD))
    big = ndimage.gaussian_filter1d(line, 24, mode="wrap")
    slope = np.gradient(np.concatenate([big[-2:], big, big[:2]]), 0.5)[2:-2]
    z, g = np.interp(s, fine, line, period=PERIOD), np.interp(s, fine, slope, period=PERIOD)
    m = np.hypot(1, g)
    far = ndimage.gaussian_filter1d(line, 360, mode="wrap")
    slope = np.interp(s, fine, np.gradient(np.concatenate([far[-2:], far, far[:2]]), 0.5)[2:-2], period=PERIOD)
    return s, z, g / m, -1 / m, slope / np.hypot(1, slope), -1 / np.hypot(1, slope)


# --- beds of rock: hard ones stand up straight, soft ones lie back
bed_at, bed_run, bed_tone = [-40.0], [], []
while bed_at[-1] < 260:
    hard = rng.random() < 0.6
    bed_at.append(bed_at[-1] + (rng.uniform(4, 12) if hard else rng.uniform(1.2, 3.5)))
    bed_run.append(rng.uniform(0.02, 0.10) if hard else rng.uniform(0.8, 1.7))
    bed_tone.append(rng.uniform(0.42, 0.95) if hard else rng.uniform(0.0, 0.35))
bh = np.arange(-40, 260, 0.1)
bi = np.clip(np.searchsorted(bed_at, bh) - 1, 0, len(bed_run) - 1)
back = np.cumsum(np.array(bed_run)[bi]) * 0.1
back -= np.interp(0, bh, back)
LEAN = back[-1] / 260
TONE = ndimage.gaussian_filter1d(np.array(bed_tone)[bi], 2)


def plateau(x, z):
    """How high the grassy land is, everywhere."""
    o = np.zeros_like(x)
    inland = np.clip(z + 60, 0, None)
    h = 92 + 34 * noise(x, o, z, 620, 1, 3) + 20 * noise(x, o, z, 260, 1, 4) + 6 * noise(x, o, z, 90, 1, 5)
    h += 0.20 * inland * (0.65 + 0.9 * noise(x, o, z, 512, 1, 6)) + 2.0 * noise(x, o, z, 34, 1, 7)
    return np.maximum(h, 34)


def rock(x, h, z, size=1.0):
    """How far the face stands out (+) or is cut in (-) here, and the tone of the rock."""
    wob = 9 * noise(x, 0 * h, z, 420, 1, 8) + 2.5 * noise(x, 0 * h, z, 90, 1, 9)
    hb = h + wob
    keep = smooth(-0.45, 0.25, noise(x, h, z, 75, 0.8, 10))
    lay = np.interp(hb, bh, back) - np.interp(wob, bh, back)
    d = -(lay * keep + LEAN * h * (1 - keep))
    g1 = np.abs(noise(x, h, z, 105, 4, 11))
    g2 = np.abs(noise(x, h, z, 44, 3.2, 12))
    g3 = np.abs(noise(x, h, z, 17, 2.4, 13))
    g4 = np.abs(noise(x, h, z, 7, 1.6, 14))
    d += size * (30 * g1 + 14 * g2 + 6.5 * g3 * (0.4 + g2 * 2)) + 1.8 * g4
    v1, e1 = blocks(x, hb, z, 15, 1.5, 15)
    v2, e2 = blocks(x, hb, z, 6, 1.1, 16)
    v3, e3 = blocks(x, hb, z, 2.6, 0.9, 17)
    d += size * 3.4 * (v1 - 0.5) + 1.7 * (v2 - 0.5) + 0.75 * (v3 - 0.5)
    d -= 0.9 * np.exp(-e1 * 14) + 0.5 * np.exp(-e2 * 10)
    d += 0.7 * noise(x, h, z, 2.2, 0.7, 18)
    foot = np.clip((11 - h) / 13, 0, 1.2) ** 1.6
    b1, f1 = blocks(x, h, z, 8, 0.8, 20)
    d += size * foot * (13 * np.clip(noise(x, 0 * h, z, 60, 1, 21) + 0.35, 0, 1.2) + 5 * b1 * np.clip(f1 * 3, 0, 1))
    tone = np.interp(hb, bh, TONE) * 0.70 + 0.16 * v1 + 0.14 * v2 + 0.14 * noise(x, h, z, 24, 0.4, 22)
    tone += 0.10 * noise(x, h, z, 3, 0.25, 23) - 0.25 * np.exp(-e1 * 12) - 0.12 * np.exp(-e2 * 9)
    return d, tone, g1


def wall(cols, rows):
    """The coast as a sheet: along, and from under the water up the face and inland over the hills."""
    s, cz, nx, nz, ix, iz = (a[None, :] for a in column(cols))
    v = np.arange(rows)[:, None] / (rows - 1)
    one = np.ones((rows, cols))
    top = plateau(s, cz + 14)
    g = np.abs(noise(s, 0 * s + 60, cz, 105, 4, 11))
    brow = 5 + 34 * smooth(-0.35, 0.65, noise(s, 0 * s, cz, 150, 1, 24)) + 16 * np.exp(-g * 9)
    edge = np.maximum(top - brow, 16)
    t = np.clip(v / FACE, 0, 1)
    h = -7 + (edge + 7) * t * one
    w = np.clip((v - FACE) / (1 - FACE), 0, 1)
    inland = 620 * (0.10 * w + 0.90 * w**2.6)
    d, tone, _ = rock(s * one, h, cz * one)
    fade = np.exp(-inland / 16)
    d = d * fade
    turn = 1 - np.exp(-inland / 45)  # lines run straight in from the edge, then all the same way
    steps = np.diff(np.concatenate([np.zeros((1, 1)), inland * np.ones((rows, 1))]), axis=0)
    dx, dz = -ix * (1 - turn), -iz * (1 - turn) + turn
    m = np.hypot(dx, dz)
    X = s + np.cumsum(steps * dx / m, 0) + nx * d
    Z = cz + np.cumsum(steps * dz / m, 0) + nz * d
    hill = plateau(X, Z) + 1.1 * noise(X, 0 * X, Z, 13, 1, 25) + 0.4 * noise(X, 0 * X, Z, 5, 1, 26)
    rise = 1 - np.exp(-inland / (7 + 0.7 * brow))
    H = np.where(v <= FACE, h, edge + (hill - edge) * rise)
    H -= 90 * smooth(0.93, 1, w) * one
    return X, H, Z, tone


def stack(cx, cz, r, high, oval, turn, cols, rows, top_share=0.24):
    """A standing rock: around, and from under the water to the middle of its top."""
    a = np.arange(cols)[None, :] / cols * 2 * np.pi
    v = np.arange(rows)[:, None] / (rows - 1)
    ex, ez = np.cos(a), np.sin(a)
    q = 1 / np.sqrt((np.cos(a - turn) / oval) ** 2 + (np.sin(a - turn) * oval) ** 2)
    q = q * (1 + 0.13 * np.cos(3 * a + turn * 5) + 0.08 * np.cos(5 * a + turn * 11) + 0.05 * np.cos(7 * a + turn * 3))
    t, w = np.clip(v / (1 - top_share), 0, 1), np.clip((v - 1 + top_share) / top_share, 0, 1)
    tip = high * (1 + 0.16 * np.cos(a - turn * 2.3))
    h = -7 + (tip + 7) * t
    size = min(1.0, r / 48)
    bx, bz = cx + ex * r * q, cz + ez * r * q
    d, tone, _ = rock(bx * np.ones_like(h), h, bz * np.ones_like(h), size)
    up = np.clip(h / high, 0, 1)
    d = d - np.mean(d[: rows // 3]) + r * (0.30 * (1 - up) ** 2.5 - 0.05)
    d += r * 0.34 * noise(bx * np.ones_like(h), h, bz * np.ones_like(h), max(r * 1.1, 12), 0.7, 28)
    rim = np.maximum(r * q + 0.75 * d, r * 0.2)
    calm = ndimage.gaussian_filter1d(rim, cols / 24, axis=1, mode="wrap")
    reach = (calm + (rim - calm) * np.exp(-w * 7)) * (1 - w) ** 0.9
    X, Z = cx + ex * reach, cz + ez * reach
    ring = h + (high * 1.06 + min(high * 0.16, 9) - tip) * (1 - (1 - w) ** 2.2)
    H = ring + (w > 0) * 0.5 * noise(X, 0 * X, Z, 6, 1, 27) * np.clip(w * 5, 0, 1) * (1 - w)
    return X, H, Z, tone


# standing rocks: along, out, radius, height, how oval, turned. Then the low rocks the surf works on.
BIG = [(205, -205, 27, 70, 1.25, 0.5), (985, -232, 30, 104, 1.2, 1.1), (1062, -250, 14, 46, 1.15, 0.2),
       (1890, -222, 36, 78, 1.25, 0.9), (2745, -214, 17, 52, 1.2, 2.4), (2400, -578, 30, 62, 1.4, 0.4)]  # fmt: skip
LOW = [(268, -232, 9, 9, 1.4, 0.3), (330, -205, 6, 4, 1.3, 1.3), (1108, -236, 9, 8, 1.5, 0.6), (850, -240, 9, 7, 1.4, 2.2),
       (1590, -152, 8, 7, 1.3, 0.1), (1960, -226, 9, 11, 1.3, 1.9), (1480, -130, 9, 8, 1.5, 0.8), (2790, -198, 8, 7, 1.5, 2.7),
       (2446, -560, 10, 9, 1.4, 1.2), (590, -95, 9, 8, 1.5, 2.0), (2330, -110, 8, 6, 1.2, 0.5), (2452, -80, 7, 6, 1.2, 1.5)]  # fmt: skip
BW, BH, BGW, BGH = 512, 192, 128, 65  # one standing rock's pictures and mesh
LW, LH, LGW, LGH = 256, 96, 48, 25  # one low rock's

print("shaping")
sheets = [(wall(TW, TH), 0, 0)]
sheets += [(stack(*s, BW, BH), i * BW, TH) for i, s in enumerate(BIG)]
sheets += [(stack(*s, LW, LH, 0.4), i * LW, TH + BH) for i, s in enumerate(LOW)]
AW, AH = TW, TH + BH + LH  # AH is in shape.bin too, for shape.ts

# --- everything seen from above, one metre to a pixel, to find shadows and the water's edge
MW, MH = int(PERIOD), int(Z1 - Z0)
above = np.full((MH, MW), -30.0)


@njit
def drop(above, X, H, Z, wraps):
    rows, cols = X.shape
    for j in range(rows - 1):
        for i in range(cols if wraps else cols - 1):
            k = (i + 1) % cols
            x0, x1 = X[j, i], X[j, k]
            if wraps == 1 and x1 < x0 - PERIOD / 2:
                x1 += PERIOD
            x2, x3 = X[j + 1, i], X[j + 1, k]
            if wraps == 1 and x3 < x2 - PERIOD / 2:
                x3 += PERIOD
            far = max(abs(x2 - x0), abs(x1 - x0), abs(Z[j + 1, i] - Z[j, i]), abs(Z[j, k] - Z[j, i]), abs(x3 - x0))
            n = min(40, int(far * 1.7) + 1)
            for p in range(n):
                for q in range(n):
                    a, b = p / n, q / n
                    x = (x0 * (1 - a) + x2 * a) * (1 - b) + (x1 * (1 - a) + x3 * a) * b
                    z = (Z[j, i] * (1 - a) + Z[j + 1, i] * a) * (1 - b) + (Z[j, k] * (1 - a) + Z[j + 1, k] * a) * b
                    h = (H[j, i] * (1 - a) + H[j + 1, i] * a) * (1 - b) + (H[j, k] * (1 - a) + H[j + 1, k] * a) * b
                    r, c = int(np.floor(z - Z0)), int(np.floor(x)) % MW
                    if 0 <= r < MH and h > above[r, c]:
                        above[r, c] = h


for (X, H, Z, _), _, _ in sheets:
    drop(above, X, H, Z, 1 if X.shape[1] == TW else 2)
above[-6:] = np.maximum(above[-6:], 60)


@njit(parallel=True)
def reach(above, X, H, Z, dirs, soft, start):
    """How much of these directions each place can see: a list of (x, up, z, weight)."""
    out = np.zeros(X.size)
    xs, hs, zs = X.ravel(), H.ravel(), Z.ravel()
    for n in prange(xs.size):
        s = 0.0
        for d in range(len(dirs)):
            dx, dy, dz, w = dirs[d]
            flat = np.hypot(dx, dz)
            ux, uz, up = dx / flat, dz / flat, dy / flat
            t, see = start, 1.0
            while t < 620:
                h = hs[n] + up * t
                if h > 190:
                    break
                r, c = int(zs[n] + uz * t - Z0), int(np.floor(xs[n] + ux * t)) % MW
                if r < 0 or r >= MH:
                    break
                see = min(see, 0.5 + (h - above[r, c]) / (soft * t + 1.2))
                if see <= 0:
                    see = 0.0
                    break
                t += max(1.0, t * 0.09)
            s += w * see
        out[n] = s
    return out.reshape(X.shape)


def unit(*v):
    v = np.array(v, float)
    return v / np.linalg.norm(v)


SUN = unit(-0.30, 0.62, -0.72)  # the morning sun: from the sea, a little behind the eye
GLOW = 22  # the sunset: this many degrees out to sea from straight ahead (scene.ts knows both)
day_dirs = np.array([[*unit(*(SUN + 0.03 * np.array(o))), 1 / 3] for o in ((0, 0, 0), (1, 0, -1), (-1, 0, 1))])
glow_dirs = []
for deg, w in ((-34, 0.1), (-18, 0.2), (0, 0.4), (18, 0.2), (34, 0.1)):
    a = np.radians(GLOW + deg)
    for up, wu in ((0.035, 0.5), (0.12, 0.5)):
        glow_dirs.append([*unit(np.cos(a), up, -np.sin(a)), w * wu])
sky_dirs = []
for ring, up in enumerate((0.15, 0.55, 1.2)):
    for k in range(10):
        a = (k + ring * 0.37) / 10 * 2 * np.pi
        sky_dirs.append([*unit(np.cos(a), up, np.sin(a)), 1.0])
sky_dirs = np.array(sky_dirs)
sky_dirs[:, 3] = 0.3 + sky_dirs[:, 1]
sky_dirs[:, 3] /= sky_dirs[:, 3].sum()
glow_dirs = np.array(glow_dirs)

print("lighting")
atlas = {k: np.zeros((AH, AW), np.float32) for k in ("a", "b", "tone", "day", "glow", "sky", "grass")}
for (X, H, Z, tone), ax, ay in sheets:
    rows, cols = X.shape
    main = cols == TW

    def across(A, jump):
        d = np.roll(A, -1, 1) - np.roll(A, 1, 1)
        if jump:
            d = (d + PERIOD / 2) % PERIOD - PERIOD / 2
        return d

    tu = np.stack([across(X, main), across(H, False), across(Z, False)], -1)
    tv = np.stack([np.gradient(A, axis=0) for A in (X, H, Z)], -1)
    n = np.cross(tv, tu)
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    if not main:
        n[-3:] = (0, 1, 0)
    soft_n = np.stack([ndimage.gaussian_filter(n[..., k], 5, mode=("nearest", "wrap")) for k in range(3)], -1)
    soft_n /= np.linalg.norm(soft_n, axis=-1, keepdims=True) + 1e-9
    n[..., 1] = np.maximum(n[..., 1], 0.02)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    # two numbers for a direction in the upper half: well behaved on upright rock
    q = np.abs(n).sum(-1)
    px, pz = n[..., 0] / q, n[..., 2] / q
    lift = 1.6
    lx, lh, lz = X + soft_n[..., 0] * lift, H + soft_n[..., 1] * lift, Z + soft_n[..., 2] * lift
    spread = noise(X, H, Z, 9, 0.7, 30) * 0.10 + noise(X, H, Z, 38, 1, 31) * 0.14 + noise(X, H, Z, 3.4, 1, 32) * 0.08
    grass = smooth(0.50, 0.66, soft_n[..., 1] * 0.7 + n[..., 1] * 0.3 + spread + np.clip(H - 30, -30, 40) * 0.002)
    grass *= smooth(9, 24, H + spread * 60)
    put = dict(a=(px + pz) * 0.5 + 0.5, b=(px - pz) * 0.5 + 0.5, tone=np.clip(tone, 0, 1), grass=grass)
    put["day"] = reach(above, lx, lh, lz, day_dirs, 0.03, 2.0)
    put["glow"] = reach(above, lx, lh, lz, glow_dirs, 0.05, 2.0)
    r = H + 0 * X
    hollow = sum(
        np.clip(((ndimage.gaussian_filter(A, s, mode=("nearest", "wrap")) - A) * soft_n[..., k]), -4, 4) / s
        for s in (3, 9)
        for A, k in ((r, 1), (Z, 2))
    )
    put["sky"] = reach(above, lx, lh, lz, sky_dirs, 0.12, 2.0) * np.clip(1 - 1.3 * hollow, 0.35, 1.15)
    for k, A in put.items():
        atlas[k][ay : ay + rows, ax : ax + cols] = A


def grey(name, pictures, quality):
    """Grey pictures one under another: a colour picture would blur two of its three numbers."""
    img = Image.fromarray((np.concatenate(pictures) * 255 + 0.5).clip(0, 255).astype(np.uint8))
    img.convert("RGB").save(os.path.join(OUT, name), quality=quality, method=2 if QUICK else 6)


def half(A):
    return A.reshape(A.shape[0] // 2, 2, A.shape[1] // 2, 2).mean((1, 3))


soft = lambda A: ndimage.gaussian_filter(A, 0.6)  # the finest grain is drawn live, and costs too much here
grey("rock.webp", [soft(atlas["a"]), soft(atlas["b"]), soft(atlas["tone"])], 42)
grey("light.webp", [half(atlas[k]) for k in ("day", "glow", "sky", "grass")], 44)

# --- the mesh
STEP = 0.2
parts, packed = [], []
s0 = column(GW)[0]
meshes = [(np.array([A[np.round(np.linspace(0, TH - 1, GH)).astype(int)][:, :: TW // GW] for A in sheets[0][0][:3]]), 0, 0, TW, TH)]
meshes[0][0][0] -= s0
for (sh, ax, ay), gw, gh in [(s, BGW, BGH) for s in sheets[1 : 1 + len(BIG)]] + [(s, LGW, LGH) for s in sheets[1 + len(BIG) :]]:
    rows, cols = sh[0].shape
    pick = np.round(np.linspace(0, rows - 1, gh)).astype(int)
    meshes.append((np.array([A[pick][:, np.round(np.arange(gw) * cols / gw).astype(int)] for A in sh[:3]]), ax, ay, cols, rows))
for i, (P, ax, ay, w, h) in enumerate(meshes):
    centre = [0, 0] if i == 0 else [*(BIG + LOW)[i - 1][:2]]
    P[0] -= centre[0]
    P[2] -= centre[1]
    q = np.round(P / STEP).astype(np.int32)
    p = np.pad(q, ((0, 0), (1, 0), (1, 0)))
    packed.append((q - p[:, :-1, 1:] - p[:, 1:, :-1] + p[:, :-1, :-1]).astype("<i2").ravel())
    parts.append(dict(cols=P.shape[2], rows=P.shape[1], x=centre[0], z=centre[1], u=ax / AW, v=ay / AH, w=w / AW, h=h / AH))
along = np.round(np.diff(np.concatenate([[0], s0])) / 0.01).astype("<i2")
halves = np.concatenate([along, *packed]).view(np.uint8).reshape(-1, 2)
head = json.dumps(dict(tall=AH, step=STEP, parts=parts)).encode()
with open(os.path.join(OUT, "shape.bin"), "wb") as f:
    f.write(zlib.compress(len(head).to_bytes(4, "little") + head + np.concatenate([halves[:, 0], halves[:, 1]]).tobytes(), 9))

# --- the water: how far from the rock, how deep, how open to the swell, and when each swell arrives
print("water")
land = above > 0.3
wide = np.concatenate([land[:, -400:], land, land[:, :400]], 1)
dist = ndimage.distance_transform_edt(~wide)[:, 400:-400]
gx, gz = np.meshgrid(np.arange(MW) + 0.5, np.arange(MH) + 0.5 + Z0)
o = np.zeros_like(gx)
shelf = smooth(-120, 60, gz)  # coves are shallow and sandy, headlands stand in deep water
deep = (0.05 + 0.13 * (1 - shelf)) * dist ** 1.12 * (1 + 0.5 * noise(gx, o, gz, 110, 1, 40))
deep += 1.1 + 1.6 * noise(gx, o, gz, 46, 1, 41) + 1.2 * noise(gx, o, gz, 17, 1, 42)
deep = np.clip(deep, 0.25, 60)
TO = unit(-0.62, 0.0, 0.78)  # the way the swell travels: in from the sunset, toward the cliffs
LONG = 104.0


@njit(parallel=True)
def shelter(land, dirs):
    out = np.zeros((MH // 2, MW // 2))
    for r in prange(MH // 2):
        for c in range(MW // 2):
            s = 0.0
            for d in range(len(dirs)):
                t, hit = 3.0, 1.0
                while t < 500:
                    y, x = int(r * 2 + dirs[d, 1] * t), int(c * 2 + dirs[d, 0] * t) % MW
                    if y < 0:
                        break
                    if y < MH and land[y, x]:
                        hit = 0.0
                        break
                    t += 2.0
                s += hit
            out[r, c] = s / len(dirs)
    return out


dirs = np.array([[-np.cos(a) * TO[0] + np.sin(a) * TO[2], -np.cos(a) * TO[2] - np.sin(a) * TO[0]] for a in np.linspace(-0.9, 0.9, 19)])
open_to = shelter(land, dirs)
open_to = ndimage.gaussian_filter(open_to, 6, mode=("nearest", "wrap"))
Q = 4
dq = ndimage.zoom(deep, 1 / Q, order=1, grid_mode=True, mode="nearest")
kk = 2 * np.pi / LONG * np.clip(1 / np.sqrt(np.tanh(np.maximum(dq, 1.5) * 2 * np.pi / LONG * 1.6)), 1, 2.3)
lq = land[Q // 2 :: Q, Q // 2 :: Q]
K0 = 2 * np.pi / LONG


@njit
def arrive(kk, wall, lap, kx):
    """The swell's phase as it bends in around the headlands (the first arrival at each place)."""
    R, C = kk.shape
    T = np.full((R, C), 1e9)
    for c in range(C):
        T[0, c] = kx * c * Q
    for it in range(14):
        for r in range(1, R) if it % 2 == 0 else range(R - 2, 0, -1):
            for way in (1, -1):
                for c0 in range(2 * C):
                    c = c0 % C if way > 0 else C - 1 - c0 % C
                    f = kk[r, c] * Q * (3.0 if wall[r, c] else 1.0)
                    l = T[r, c - 1] if c > 0 else T[r, C - 1] - lap
                    q = T[r, c + 1] if c < C - 1 else T[r, 0] + lap
                    a, b = min(l, q), min(T[r - 1, c], T[r + 1, c] if r < R - 1 else 1e9)
                    if a > 1e8 and b > 1e8:
                        continue
                    v = min(a, b) + f if abs(a - b) >= f else 0.5 * (a + b + np.sqrt(2 * f * f - (a - b) ** 2))
                    if v < T[r, c]:
                        T[r, c] = v
    return T


kx = K0 * TO[0]
T = arrive(kk, lq, kx * PERIOD, kx)
rows, cols = T.shape
plain = kx * np.arange(cols)[None, :] * Q + K0 * TO[2] * np.arange(rows)[:, None] * Q
extra = ndimage.gaussian_filter(T - plain, 1.2, mode=("nearest", "wrap"))[::2, ::2]
print("phase", extra.shape, extra.min(), extra.max())
q = np.round(extra / 0.02).astype(np.int32)
p = np.pad(q, ((1, 0), (1, 0)))
halves = (q - p[:-1, 1:] - p[1:, :-1] + p[:-1, :-1]).astype("<i2").ravel().view(np.uint8).reshape(-1, 2)
with open(os.path.join(OUT, "phase.bin"), "wb") as f:
    f.write(zlib.compress(np.concatenate([halves[:, 0], halves[:, 1]]).tobytes(), 9))

flat = (gx[::2, ::2], np.full_like(gx[::2, ::2], 1.0), gz[::2, ::2])
day = reach(above, *flat, day_dirs, 0.02, 1.0)
sky = reach(above, *flat, sky_dirs, 0.12, 1.0)
up = lambda A: ndimage.zoom(A, 2, order=1, grid_mode=True, mode="nearest")
near = np.sqrt(np.clip(dist, 0, 256) / 256)
sw = lambda A: A.reshape(MH // 2, 2, MW // 2, 2).mean((1, 3))
grey("sea.webp", [near], 80)
grey("water.webp", [np.sqrt(sw(deep) / 60), open_to, day, sky], 64)


# --- squares that repeat without a seam: soft noise, rock grain, and foam
N = 512


def tile(cells, seed):
    r, g = np.random.default_rng(seed).random((cells, cells)), np.arange(N) / N * cells
    i = g.astype(int)
    f = g - i
    f, j = f * f * f * (f * (f * 6 - 15) + 10), (i + 1) % cells
    top = r[np.ix_(i, i)] * (1 - f) + r[np.ix_(i, j)] * f
    return top * (1 - f[:, None]) + (r[np.ix_(j, i)] * (1 - f) + r[np.ix_(j, j)] * f) * f[:, None]


def norm(s):
    lo, hi = np.percentile(s, (0.3, 99.7))
    return np.clip((s - lo) / (hi - lo), 0, 1)


def layered(cells, seed, layers, fall=0.5):
    return norm(sum(tile(min(N // 2, cells * 2**k), seed + k) * fall**k for k in range(layers)))


def webbed(points, seed, warp):
    """Foam's lace: the walls between bubbles, pulled about."""
    r = np.random.default_rng(seed).random((points, 2)) * N
    y, x = np.meshgrid(np.arange(N), np.arange(N), indexing="ij")
    y = y + warp * (layered(6, seed + 50, 4) - 0.5)
    x = x + warp * (layered(6, seed + 90, 4) - 0.5)
    from scipy.spatial import cKDTree

    tree = cKDTree(r, boxsize=N)
    d, _ = tree.query(np.stack([y.ravel() % N, x.ravel() % N], -1), 2)
    return (d[:, 1] - d[:, 0]).reshape(N, N) / np.sqrt(N * N / points)




def broken(across_, up_, seed):
    """Stone split into blocks: each block's own height, and the cracks between."""
    from scipy.spatial import cKDTree

    gen = np.random.default_rng(seed)
    pts = gen.random((across_ * up_, 2)) * (up_, across_)
    y, x = np.meshgrid(np.arange(N) / N * up_, np.arange(N) / N * across_, indexing="ij")
    y = y + 0.5 * (layered(5, seed + 1, 5) - 0.5) * up_ / 6
    x = x + 0.9 * (layered(5, seed + 2, 5) - 0.5) * across_ / 6
    d, i = cKDTree(pts, boxsize=(up_, across_)).query(np.stack([y.ravel() % up_, x.ravel() % across_], -1), 2)
    tilt = gen.normal(size=(len(pts), 2)) * 0.35
    off = np.stack([y.ravel() % up_, x.ravel() % across_], -1) - pts[i[:, 0]]
    off = (off + np.array([up_, across_]) / 2) % np.array([up_, across_]) - np.array([up_, across_]) / 2
    h = gen.random(len(pts))[i[:, 0]] + (off * tilt[i[:, 0]]).sum(1)
    return h.reshape(N, N), (d[:, 1] - d[:, 0]).reshape(N, N)


h1, c1 = broken(7, 12, 200)
h2, c2 = broken(18, 30, 210)
h3, c3 = broken(44, 70, 220)
stone = 0.8 * h1 + 0.42 * h2 + 0.22 * h3 + 0.5 * layered(6, 230, 7, 0.6)
stone -= 0.55 * np.exp(-c1 * 16) + 0.30 * np.exp(-c2 * 11) + 0.12 * np.exp(-c3 * 9)
grey("noise.webp", [layered(4, 1, 7), layered(8, 20, 6, 0.62), norm(stone)], 78)
web = np.minimum(webbed(70, 3, 90) * 1.0, webbed(260, 4, 60) * 1.35 + 0.05)
web = np.minimum(web, webbed(1100, 5, 34) * 1.7 + 0.14)
lace = norm(1 - np.clip(web * 1.9, 0, 1)) * 0.62 + 0.38 * layered(5, 70, 6, 0.6)
grey("foam.webp", [norm(lace)], 76)

total = 0
for name in sorted(os.listdir(OUT)):
    size = os.path.getsize(os.path.join(OUT, name))
    total += size
    print(name, size // 1024, "KB")
print("all", total // 1024, "KB")
