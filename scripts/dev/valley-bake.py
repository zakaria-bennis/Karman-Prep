# Works out the marketing site's valley once, so a browser only has to draw it (src/lib/valley/).
# Worn-down mountains from layered noise, then, for every place on them: the slope, whether the low sun
# reaches it, and how open it is to the sky. The numbers, sizes and formats here match scene.ts.
# The mountains' outlines are the founder's (2026-12-31: "I like the shape and silhouette they have right now"), so the
# heights stay as they are. What water, frost and falling rock cut into them (gullies down the fall line, ledges along
# the layers) is worked out on top, and goes only into the slopes, the shadows and the snow.
# Writes public/valley/: height.bin (heights, each as its step from its neighbours, zlib), land.webp (slope
# in red and green, sun in blue), open.webp (how open to the sky in red, where snow gathers in green, the rock's layers
# in blue), rock.webp (broken rock that repeats: its slope in red and green, its own shade in blue) and noise.webp.
# Usage: python scripts/dev/valley-bake.py   (needs numpy and pillow; about two minutes). VALLEY_OUT: another folder.
# The shade of the trees is laid on the ground too, from village/far.bin (village/build.py, then village/slopes.py).
# The two still pictures beside them (dusk and day) are photographs of the scene: scripts/dev/valley-stills.mjs
import os
import sys
import zlib

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "village"))
import floor
import slopes as woods

OUT = os.environ.get("VALLEY_OUT") or os.path.join(os.path.dirname(__file__), "../../public/valley")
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


def shape(X, Y):
    """The mountains' own heights, wherever they are asked for."""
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
    return Z * (1 - village) + floor.height(X, Y) * village, village


def gullies(x, y, sx, sy):
    """Water's own drawing: furrows that run down the fall line (sx, sy: the slope), and branch where it turns.
    Returns them from -1, the bed, to 1, the rib."""
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    steep = np.hypot(sx, sy) + 1e-6
    ax, ay = -sy / steep * 2 * np.pi * 0.72, sx / steep * 2 * np.pi * 0.72  # across the slope
    c, s = np.zeros_like(x), np.zeros_like(x)
    for i in (-1, 0, 1, 2):
        for j in (-1, 0, 1, 2):
            ox = i + 0.8 * (TABLE[(xi + i) & 255, (yi + j) & 255] - 0.5) - fx
            oy = j + 0.8 * (TABLE[(xi + i + 91) & 255, (yi + j + 47) & 255] - 0.5) - fy
            w = np.exp(-2.0 * (ox * ox + oy * oy))
            c += w * np.cos(ox * ax + oy * ay)
            s += w * np.sin(ox * ax + oy * ay)
    return c / np.maximum(np.hypot(c, s), 0.25)


def worn(X, Y, slopes):
    """The heights with what weather cut into them. `slopes` turns heights into slopes on this grid."""
    Z, village = shape(X, Y)
    for cell, deep in ((1.25, 0.125), (0.56, 0.095), (0.25, 0.06)):
        gx, gy = slopes(Z)
        steep = np.hypot(gx, gy)
        a = gullies(X / cell + 13, Y / cell + 5, gx, gy)
        # broad ribs, narrow beds; none on flat ground, and the steeper the deeper
        a = 1 - 2 * np.sqrt(np.clip(0.5 - 0.5 * a, 0, 1) + 0.01)
        where = 0.55 + 0.9 * noise(X * 0.9 / cell**0.5 + 3, Y * 0.9 / cell**0.5)[0]
        Z = Z + deep * cell * a * where * np.clip((steep - 0.35) / 1.2, 0, 2.2) * (1 - village)
    # the rock lies in layers, a little tilted: hard ones stand out as ledges and soft ones wear back
    layer = Z + 0.16 * X - 0.05 * Y + 0.5 * noise(X * 0.5 + 40, Y * 0.5)[0]
    steep = np.clip((np.hypot(*slopes(Z)) - 0.8) / 1.2, 0, 1) * (1 - village)
    hard = 0.35 + 0.65 * np.clip(noise(X * 0.35 + 9, Y * 0.35 + 70)[0] * 2.4 - 0.7, 0, 1)
    for tall, much in ((0.52, 0.5), (0.2, 0.3)):
        t = layer / tall + 1.3 * noise(X * 0.8, Y * 0.8 + 20)[0]
        Z = Z - tall * much * steep * hard * np.sin(2 * np.pi * t) / (2 * np.pi)
    return Z, layer


xs, ys = np.linspace(X0, X1, W), np.linspace(Y0, Y1, H)
X, Y = np.meshgrid(xs, ys)
dx, dy = xs[1] - xs[0], ys[1] - ys[0]
Z, _ = shape(X, Y)
def blur(a, r):
    for ax, s in ((0, r / dy), (1, r / dx)):
        k = max(1, int(s))
        for _ in range(2):
            pad = [(k + 1, k) if i == ax else (0, 0) for i in (0, 1)]
            c, m = np.cumsum(np.pad(a, pad, mode="edge"), ax), a.shape[ax]
            a = (np.take(c, range(2 * k + 1, 2 * k + 1 + m), ax) - np.take(c, range(0, m), ax)) / (2 * k + 1)
    return a


KEPT = Z  # the heights the page draws
Z, layer = worn(X, Y, lambda a: np.gradient(a, dy, dx)[::-1])

is_open = np.ones_like(Z)
for r, much in ((0.05, 0.75), (0.12, 0.8), (0.4, 0.55), (1.3, 0.28)):
    is_open *= np.clip(1 - much * np.maximum(0, blur(Z, r) - Z) / r * 1.3, 0.25, 1)
# snow slides off ribs and gathers in beds, on ledges and at the foot of a wall
gathers = np.clip(0.5 + 2.6 * (blur(Z, 0.07) - Z) / 0.07 * 0.35 + 1.1 * (blur(Z, 0.3) - Z) / 0.3, 0, 1)
bands = 0.5 + 0.28 * np.sin(layer * 9.1 + 2 * noise(X * 0.6, Y * 0.6)[0]) + 0.22 * np.sin(layer * 23.7 + 1)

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


# the pictures have more dots where the visitor is (shader.ts, place): near the valley's middle, and near its start
PW, PH = 1280, 2560
t, q = np.meshgrid((np.arange(PW) + 0.5) / PW * 2 - 1, (np.arange(PH) + 0.5) / PH)
WARP_X, WARP_Y = 1.6, 1.0
PY = Y0 + (Y1 - Y0) * q / (1 + WARP_Y - WARP_Y * q)
PX = 0.9 * np.sin(PY * 0.16 + 0.4) + 17.9 * t / (1 + WARP_X - WARP_X * np.abs(t))


def slopes(a):
    au, av = np.gradient(a, axis=1), np.gradient(a, axis=0)
    gx = au / np.gradient(PX, axis=1)
    return gx, (av - gx * np.gradient(PX, axis=0)) / np.gradient(PY, axis=0)


def there(a):
    """A picture of the whole land, read where the kept one's dots are."""
    h, w = a.shape
    u = np.clip((PX - X0) / (X1 - X0) * (w - 1), 0, w - 1.001)
    v = np.clip((PY - Y0) / (Y1 - Y0) * (h - 1), 0, h - 1.001)
    i, j = u.astype(int), v.astype(int)
    f, g = u - i, v - j
    top, low = a[j, i] * (1 - f) + a[j, i + 1] * f, a[j + 1, i] * (1 - f) + a[j + 1, i + 1] * f
    return top * (1 - g) + low * g


def under_trees(Z):
    """How much sky is left round the foot of each tree, and how much sun in the long shadow behind it."""
    sky, sun = np.ones_like(Z), np.ones_like(Z)
    ax, ay = -S[0] / flat, -S[1] / flat  # the way a shadow falls
    kept = woods.parts(zlib.decompress(woods.FAR.read_bytes()))
    for x, y, tall in np.concatenate([woods.spots(p) for p in kept[2:]]):
        s, q = (x - 0.9 * np.sin(y * 0.16 + 0.4)) / 17.9, (y - Y0) / (Y1 - Y0)
        i = (0.5 + 0.5 * (1 + WARP_X) * s / (1 + WARP_X * abs(s))) * PW
        j = (1 + WARP_Y) * q / (1 + WARP_Y * q) * PH
        # the window holds the longest shadow kept
        i0, i1, j0, j1 = int(max(0, i - 24)), int(min(PW, i + 62)), int(max(0, j - 44)), int(min(PH, j + 24))
        if i1 - i0 < 2 or j1 - j0 < 2:
            continue
        here = np.s_[j0:j1, i0:i1]
        u, v = PX[here] - x, PY[here] - y
        wide = tall * 0.2
        sky[here] *= 1 - 0.5 * np.exp(-(u * u + v * v) / (wide * wide))
        on, aside = u * ax + v * ay, v * ax - u * ay
        long = np.clip((S[2] / flat * on + Z[here] - Z[min(PH - 1, int(j)), min(PW - 1, int(i))]) / tall, 0, 1.2)
        narrow = wide * np.clip(1.05 - long, 0.05, 1) * 0.75
        sun[here] *= 1 - 0.8 * (on > 0) * np.exp(-((aside / narrow) ** 2)) * np.clip((1 - long) * 4, 0, 1)
    return sky, sun


WORN = worn(PX, PY, slopes)[0]
gx, gy = slopes(WORN)
sky_left, sun_left = under_trees(WORN)
n = 1 / np.sqrt(1 + gx * gx + gy * gy)
picture("land.webp", [gx * n * 0.5 + 0.5, gy * n * 0.5 + 0.5, there(sun) * sun_left], (1024, 2048), 66)
picture("open.webp", [there(is_open) * sky_left, there(gathers), there(bands)], (PW // 2, PH // 2), 62)
Z = KEPT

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


def splinters(cells, seed, wide):
    """Rock as frost leaves it: blocks with flat faces that lean every way, each standing out of its neighbours as far
    as it happens to. What is highest shows. On a square that repeats; `wide`: how much wider than tall a block is."""
    rnd = np.random.default_rng(seed)
    nx = max(2, int(round(cells / wide)))
    px, py, up, turn, lean_x, lean_y = (rnd.random((cells, nx)) for _ in range(6))
    g = np.arange(SIDE) / SIDE
    u, v = np.meshgrid(g * nx, g * cells)
    u, v = u + 1.1 * (layered(3, seed + 1, 6) - 0.5), v + 1.1 * (layered(3, seed + 2, 6) - 0.5)
    ui, vi = np.floor(u).astype(int), np.floor(v).astype(int)
    top = np.full(u.shape, -9.0)
    for j in range(-2, 3):
        for i in range(-2, 3):
            a, b = (vi + j) % cells, (ui + i) % nx
            x, y = u - (ui + i + px[a, b]), v - (vi + j + py[a, b])
            c, s = np.cos(turn[a, b] * 1.1 - 0.55), np.sin(turn[a, b] * 1.1 - 0.55)
            x, y = x * c - y * s, x * s + y * c
            # a roof of four faces, no two as steep
            near = np.maximum(
                np.where(x > 0, x * (0.55 + 1.5 * lean_x[a, b]), -x * (2.05 - 1.5 * lean_x[a, b])),
                np.where(y > 0, y * (0.45 + 1.2 * lean_y[a, b]), -y * (1.65 - 1.2 * lean_y[a, b])),
            )
            top = np.maximum(top, 0.9 * up[a, b] - near)
    return top


SIDE = 1024
rock = sum(
    tall * splinters(cells, seed, wide)
    for cells, tall, seed, wide in ((3, 0.62, 5, 0.7), (7, 0.25, 15, 0.75), (16, 0.10, 25, 0.9), (37, 0.036, 35, 1.0))
)
rock += 0.16 * layered(8, 60, 7)
wrap = lambda a, ax: (np.roll(a, -1, ax) - np.roll(a, 1, ax)) / 2 * SIDE / 5.0
ru, rv = wrap(rock, 1), wrap(rock, 0)
shade = 0.0
for reach, much in ((4, 2.6), (14, 1.6), (48, 0.8)):
    by = range(-reach, reach + 1, reach // 2)
    shade = shade + much * (rock - sum(np.roll(np.roll(rock, i, 0), j, 1) for i in by for j in by) / 25)
shade = np.clip(0.5 + 1.15 * shade, 0, 1) * (0.72 + 0.5 * layered(6, 80, 6))
squash = lambda a: 0.5 + 0.5 * a / np.sqrt(1 + a * a)
picture("rock.webp", [squash(ru), squash(rv), shade], None, 68)
picture("noise.webp", [layered(4, 1, 7), layered(8, 20, 7), layered(32, 40, 5)], None, 82)
for name in sorted(os.listdir(OUT)):
    print(name, os.path.getsize(os.path.join(OUT, name)) // 1024, "KB")
