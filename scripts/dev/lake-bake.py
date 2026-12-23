# Works out the lake's land once, so a browser only has to draw it (src/lib/places/lake/).
# The mountains are real: the east face of the Teton range, from the US Geological Survey's 3D Elevation
# Program (1/3 arc-second, public domain; public/places/lake/SOURCES.md). The strip is joined to itself in two
# canyons, so it repeats without a seam. The valley in front is flooded, and low points of land are added.
# Then, for every place: the slope, whether the sun reaches it, how open it is to the sky, where snow lies and
# where trees grow. Only what can be seen from the camera's shore is kept.
# Writes public/places/lake/: height.bin, land.webp (grey planes, one under another), stones.webp,
# trees.webp.
# Usage: python scripts/dev/lake-bake.py <work folder>  (numpy pillow scipy numba rasterio; about a minute)
import os
import sys
import zlib

import numpy as np
from numba import njit, prange
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter

WORK = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), "../../public/places/lake")
os.makedirs(OUT, exist_ok=True)
URL = "https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/n44w111/USGS_13_n44w111.tif"

# these numbers match land.ts
SPAN, NEAR, FAR = 19800.0, 420.0, 8900.0  # metres: along the shore before it repeats; nearest and farthest land
GW, GH = 1024, 512
W, H = GW * 2, GH * 2
LEVEL, TALL = 2122.0, 1.17  # the lake's height above the sea; the mountains stand a sixth taller than they do
CAM = 1700.0  # the camera's shore lies this far in front of the line the strip is measured from
LOW, STEP = -40.0, 0.5
SUN = np.array([-0.74, 0.40, 0.50])  # x along the shore, y up, z toward the camera
SUN /= np.linalg.norm(SUN)


def dem():
    kept = os.path.join(WORK, "teton.npy")
    if not os.path.exists(kept):
        import rasterio
        from rasterio.windows import from_bounds

        with rasterio.open("/vsicurl/" + URL) as d:
            np.save(kept, d.read(1, window=from_bounds(-111.0, 43.45, -110.5, 44.0, d.transform)).astype("f4"))
    return np.load(kept)


def noise(shape, cells, seed, layers=5):
    """Soft noise, 0 to 1, that repeats along x."""
    total = np.zeros(shape)
    for k in range(layers):
        cy, cx = cells[0] * 2**k, cells[1] * 2**k
        t = np.random.default_rng(seed + k).random((cy + 3, cx))
        t = np.concatenate([t, t[:, :4]], 1)
        yy = np.linspace(0, cy, shape[0], endpoint=False)
        xx = np.arange(shape[1]) / shape[1] * cx
        total += map_coordinates(t, np.meshgrid(yy, xx, indexing="ij"), order=1) * 0.55**k
    lo, hi = np.percentile(total, [0.5, 99.5])
    return np.clip((total - lo) / (hi - lo), 0, 1)


deg = 10800
my, mx = 111120 / deg, 111320 * np.cos(np.radians(43.8)) / deg
A, B = np.array([2600 * mx, 3600 * my]), np.array([3160 * mx, 600 * my])
u = (B - A) / np.hypot(*(B - A))  # north along the range; the camera looks west
w = np.array([u[1], -u[0]])
land = dem()


def strip(s, d):
    e, n = A[0] + s * u[0] + d * w[0], A[1] + s * u[1] + d * w[1]
    return map_coordinates(land, [n / my, e / mx], order=3, mode="nearest")


x = (np.arange(W) + 0.5) / W * SPAN
dist = NEAR + (np.arange(H) + 0.5) / H * (FAR - NEAR)
X, D = np.meshgrid(x, dist)
START, JOIN = 3900.0, 1500.0
Z = strip(START + X, D - CAM)
t = np.clip((X - (SPAN - JOIN)) / JOIN, 0, 1)
t = t * t * (3 - 2 * t)
Z = Z * (1 - t) + strip(START + X - SPAN, D - CAM) * t
Z = (Z - LEVEL) * TALL
# the valley in front is lake bed
sink = np.clip((CAM + 900 - D) / 900, 0, 1)
Z -= sink * sink * 260
Z = np.where(Z < 0, np.maximum(Z * 0.7, -38), Z)
# low points of land reaching out from both sides, with trees on them
rough = noise((H, W), (14, 34), 5, 6)
for at, off, long, wide, tall in (
    (1500, 1020, 520, 75, 20), (4700, 760, 330, 60, 15), (8300, 1250, 700, 90, 24),
    (11900, 880, 420, 70, 17), (15100, 1150, 620, 85, 22), (18100, 700, 260, 55, 13),
):  # fmt: skip
    ax = (X - at + SPAN / 2) % SPAN - SPAN / 2
    bump = np.exp(-((ax / long) ** 2) - ((D - off - 0.12 * ax) / wide) ** 2)
    Z = np.maximum(Z, -38 + (38 + tall) * np.clip(bump * 1.75, 0, 1) ** 0.5 + (rough - 0.5) * 22 * (bump > 0.02))

dx, dz = SPAN / W, (FAR - NEAR) / H


def slopes(z):
    gy = np.gradient(z, dz, axis=0)
    gx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * dx)
    n = 1 / np.sqrt(1 + gx * gx + gy * gy)
    return gx, gy, n


@njit(parallel=True, fastmath=True)
def horizon(z, dx, dz, ax, ay, far):
    """The steepest rise from every place toward one direction."""
    h, w = z.shape
    out = np.zeros((h, w), np.float32)
    for j in prange(h):
        for i in range(w):
            best, r = -1.0, 12.0
            while r < far:
                fi, fj = i + ax * r / dx, j + ay * r / dz
                if fj < 0 or fj >= h - 1:
                    break
                i0, j0 = int(np.floor(fi)), int(fj)
                a, b = fi - i0, fj - j0
                i0 %= w
                i1 = (i0 + 1) % w
                hh = (z[j0, i0] * (1 - a) + z[j0, i1] * a) * (1 - b) + (z[j0 + 1, i0] * (1 - a) + z[j0 + 1, i1] * a) * b
                best = max(best, (hh - z[j, i]) / r)
                r *= 1.045
                r += 2.0
            out[j, i] = best
    return out


@njit(parallel=True)
def seen(z, span, near, dx, dz):
    """What the camera can see from anywhere along its shore."""
    h, w = z.shape
    out = np.zeros((h, w), np.uint8)
    for c in prange(int(span / 60)):
        for k in range(-260, 261):
            slope = np.tan(k / 260 * 0.90)
            top = -1.0
            for j in range(h):
                d = near + (j + 0.5) * dz
                i = int((c * 60 + slope * d) / dx) % w
                e = (z[j, i] - 3) / d
                if e > top - 0.004:
                    out[j, i] = 1
                top = max(top, e)
    return out


gx, gz, n = slopes(Z)
flat = np.hypot(SUN[0], SUN[2])
rise = horizon(Z, dx, dz, SUN[0] / flat, -SUN[2] / flat, 6000.0)
sun = np.clip(0.5 + (SUN[1] / flat - rise) / 0.05, 0, 1)
sky = np.zeros_like(Z)
for k in range(12):
    a = k / 12 * 2 * np.pi
    sky += 1 - np.sin(np.arctan(np.maximum(horizon(Z, dx, dz, np.cos(a), np.sin(a), 1500.0), 0)))
sky = (sky / 12) ** 1.2

# snow: where it is not too steep, more of it in gullies and higher up
hollow = np.clip((gaussian_filter(Z, 5, mode=("nearest", "wrap")) - Z) / 26, -1, 1)
small = np.clip((gaussian_filter(Z, 1.6, mode=("nearest", "wrap")) - Z) / 7, -1, 1)
slant = np.degrees(np.arccos(n))
patchy = noise((H, W), (40, 90), 60, 5)
snow = 0.5 + (52 - slant) / 60 + 0.34 * hollow + 0.30 * small + np.clip((Z - 900) / 2200, -0.55, 0.28)
snow += (patchy - 0.5) * 0.35
# trees: below the tree line, off the cliffs, thin where snow slides down
trees = 0.5 + (42 - slant) / 26 + (430 - Z) / 300 - 0.9 * np.clip(hollow, 0, 1) + (patchy - 0.5) * 1.3
trees = np.where(Z < 3, 0, trees)
print("land above water", (Z > 0).mean().round(2), "highest", Z.max().round())

view = seen(Z, SPAN, NEAR, dx, dz)
view = maximum_filter(view, (7, 7), mode=("nearest", "wrap")) * (Z > -6)
print("seen", view.mean().round(2))


def plane(a, rest=0.5):
    return np.clip(np.where(view > 0, a, rest) * 255, 0, 255).astype(np.uint8)


half = lambda p: np.array(Image.fromarray(p).resize((W // 2, H // 2), Image.LANCZOS))
grey = np.concatenate([
    plane(gx * n * 0.5 + 0.5), plane(gz * n * 0.5 + 0.5), plane(sun), plane(np.clip(snow, 0, 1)),
    np.concatenate([half(plane(sky)), half(plane(np.clip(trees, 0, 1)))], 1),
])  # fmt: skip
Image.fromarray(grey).save(os.path.join(OUT, "land.webp"), quality=62, method=6)

grid = Z.reshape(GH, 2, GW, 2).mean((1, 3))
shown = view.reshape(GH, 2, GW, 2).max((1, 3)) > 0
q = np.round((grid - LOW) / STEP).astype(np.int32)
known = maximum_filter(shown, (5, 5), mode=("nearest", "wrap"))
for j in range(1, GH):  # what nobody sees carries on level from the row in front
    q[j] = np.where(known[j], q[j], q[j - 1])
p = np.pad(q, ((1, 0), (1, 0)))
step = (q - p[:-1, 1:] - p[1:, :-1] + p[:-1, :-1]).astype("<i2")
bits = np.packbits(shown)
halves = step.view(np.uint8).reshape(-1, 2)
with open(os.path.join(OUT, "height.bin"), "wb") as f:
    f.write(zlib.compress(np.concatenate([halves[:, 0], halves[:, 1], bits]).tobytes(), 9))

# a square of the shore, STONE metres wide, that repeats: water-worn stones packed together
S, STONE = 1024, 7.0
rng = np.random.default_rng(3)
high, tone = np.full((S, S), -1.0), np.zeros((S, S))
for size, count in ((0.30, 34), (0.19, 130), (0.12, 520), (0.075, 2000), (0.045, 6500), (0.026, 17000)):
    for _ in range(count):
        a = size * rng.uniform(0.7, 1.35)
        b = a * rng.uniform(0.55, 0.95)
        c = b * rng.uniform(0.35, 0.7)
        turn, cx, cy = rng.uniform(0, np.pi), rng.integers(S), rng.integers(S)
        r = int(a / STONE * S) + 2
        yy, xx = np.mgrid[-r : r + 1, -r : r + 1] * (STONE / S)
        p1 = (xx * np.cos(turn) + yy * np.sin(turn)) / a
        p2 = (-xx * np.sin(turn) + yy * np.cos(turn)) / b
        e = rng.uniform(2.1, 3.2)
        rr = np.abs(p1) ** e + np.abs(p2) ** e
        z = c * np.clip(1 - rr, 0, 1) ** (1 / e) + c * (p1 * rng.uniform(-0.2, 0.2) + p2 * rng.uniform(-0.2, 0.2))
        jj, ii = np.ix_((cy + np.arange(-r, r + 1)) % S, (cx + np.arange(-r, r + 1)) % S)
        # a stone rests on the ones below it only a little: they are packed, not piled
        z = np.where(rr < 1, z - 0.25 * c, -9)
        put = z > high[jj, ii]
        high[jj, ii] = np.where(put, z, high[jj, ii])
        tone[jj, ii] = np.where(put, rng.uniform(0, 1), tone[jj, ii])
high = np.clip(high, 0, None)
print("stones up to", high.max().round(3), "m")
Image.fromarray(np.concatenate([
    (np.clip(high / 0.2, 0, 1) * 255).astype(np.uint8), (tone * 255).astype(np.uint8),
])).save(os.path.join(OUT, "stones.webp"), quality=60, method=6)  # fmt: skip

# four stands of spruce and fir: how light each place is, and under that where the tree is
C, N = 384, 4
light, solid = np.zeros((C, C * N)), np.zeros((C, C * N))
rng = np.random.default_rng(8)


def stroke(x0, y0, x1, y1, thick, shade, left, right):
    m = int(max(abs(x1 - x0), abs(y1 - y0)) * 1.4) + 2
    for f in np.linspace(0, 1, m):
        px, py, r = x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + 5 * f * f, thick * (1 - 0.7 * f)
        a, b = int(max(py - r, 0)), int(min(py + r + 1, C))
        c, d = int(max(px - r, left)), int(min(px + r + 1, right))
        light[a:b, c:d], solid[a:b, c:d] = shade, 1


for s in range(N):
    left = s * C
    places = sorted(rng.uniform(0.16, 0.84, 6), key=lambda _: rng.random())
    for k, at in enumerate(places):
        tall = rng.uniform(0.50, 0.97) * C * (1 if k else 0.98)
        cx, wide = left + at * C, tall * rng.uniform(0.10, 0.155)
        deep = 0.55 + 0.45 * k / 5
        stroke(cx, C - tall, cx + rng.uniform(-2, 2), C - 1, 2.6, 0.12, left, left + C)
        y = C - tall + 4
        while y < C + 6:
            down = (y - (C - tall)) / tall
            reach = wide * (down**0.8) * (1 if down < 0.85 else 0.9)
            for _ in range(4 + int(9 * down)):
                side = rng.uniform(-1, 1)
                out = reach * side * rng.uniform(0.6, 1.2) + side * 2
                # the sun comes from the left; the lower half of each branch is in shade
                shade = np.clip(0.42 - 0.26 * side + rng.uniform(-0.16, 0.2), 0.05, 1) * deep
                yy = y + rng.uniform(-3, 3)
                stroke(cx + out * 0.1, yy + 3, cx + out, yy + abs(out) * 0.34 + 3, 3.4, shade * 0.45, left, left + C)
                stroke(cx + out * 0.1, yy, cx + out, yy + abs(out) * 0.34, 2.2, shade, left, left + C)
            y += rng.uniform(4.5, 8.5)
pack = np.concatenate([light, solid]) * 255
Image.fromarray(pack.astype(np.uint8)).resize((1024, 512), Image.LANCZOS).save(
    os.path.join(OUT, "trees.webp"), quality=70, method=6
)
for name in sorted(os.listdir(OUT)):
    print(name, os.path.getsize(os.path.join(OUT, name)) // 1024, "KB")
