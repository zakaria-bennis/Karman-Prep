# Works out the sea of clouds once, so a browser only has to draw it (src/lib/places/clouds/). The numbers,
# sizes and formats here match its land.ts and shader.ts. Everything repeats without a seam.
# Writes public/places/clouds/: land.bin (heights, each as its step from its neighbours, zlib), sun.webp
# (where the low sun reaches the mountains), level.webp (how high their shadow stands over the clouds),
# rock.webp (broken rock, close by), dome.webp (cloud tops from above, heaps on heaps), soft.webp (soft noise), puff.webp (a cube of small
# billows, cut in slices) and milky.webp (the Milky Way).
# Usage: python scripts/dev/clouds-bake.py [part ...]   (needs numpy, pillow, scipy and numba)
# Parts: land, rock, clouds, sky; all of them when none is named. The land takes about half a minute.
import importlib
import os
import sys
import zlib

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

sys.dont_write_bytecode = True
shape = importlib.import_module("clouds-land")
P, land, layered = shape.P, shape.land, shape.layered

OUT = os.path.join(os.path.dirname(__file__), "../../public/places/clouds")
os.makedirs(OUT, exist_ok=True)
SUN = np.array([-0.5667, 0.7973, 0.2079])  # the same as SUN in shader.ts
FLOOR, STEP = -0.36, 0.002  # a height is FLOOR + STEP * n; lower than this is always under the clouds
LEVEL = 2.9  # level.webp runs from FLOOR to FLOOR + LEVEL


def save(name, a, quality=80):
    img = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    img.save(os.path.join(OUT, name), quality=quality, method=6)


def unit(a):
    return (a - a.min()) / (a.max() - a.min())


def bake_land():
    n = 2048
    z = np.maximum(land(n) * 0.95 - 1.1, FLOOR)
    q = np.round((z - FLOOR) / STEP).astype(np.int32)
    p = np.pad(q, ((1, 0), (1, 0)))
    step = (q - p[:-1, 1:] - p[1:, :-1] + p[:-1, :-1]).astype("<i2")
    halves = step.view(np.uint8).reshape(-1, 2)
    with open(os.path.join(OUT, "land.bin"), "wb") as f:
        f.write(zlib.compress(np.concatenate([halves[:, 0], halves[:, 1]]).tobytes(), 9))
    # from every place, walk toward the sun: how high would you have to stand to see it over the land?
    half = lambda a: a.reshape(a.shape[0] // 2, 2, -1, 2).mean((1, 3))
    z, n = half(z), n // 2
    flat, cell = np.hypot(SUN[0], SUN[1]), P / n
    i, j = np.meshgrid(np.arange(n), np.arange(n), indexing="ij")
    level = np.full((n, n), FLOOR)
    t = 1.5 * cell
    while t < 12:
        far = map_coordinates(z, [i + SUN[1] / flat * t / cell, j + SUN[0] / flat * t / cell], order=1, mode="grid-wrap")
        level = np.maximum(level, far - t * SUN[2] / flat)
        t += max(cell, t * 0.02)
    sun = gaussian_filter(np.clip(0.5 + (z - level) / 0.03, 0, 1), 0.7, mode="wrap")
    sun = np.where(z > FLOOR + 0.02, sun, 1)
    save("sun.webp", sun, 74)
    save("level.webp", (gaussian_filter(half(level), 1.6, mode="wrap") - FLOOR) / LEVEL, 88)


def heaps(n, rng):
    """Cloud tops seen from above: heaps, with smaller heaps growing out of them, and smaller ones on those."""
    out = np.zeros((n, n))
    for cells, size, sink in ((7, 0.80, 0.25), (17, 0.33, 0.55), (40, 0.14, 0.6), (92, 0.06, 0.6)):
        before = out.copy()
        c = (np.stack(np.meshgrid(np.arange(cells), np.arange(cells)), -1).reshape(-1, 2) + rng.random((cells**2, 2))) / cells
        for x, y in c:
            r = size / 7 * (0.55 + 0.75 * rng.random())
            k = int(r * n) + 1
            u, v = int(x * n), int(y * n)
            a, b = np.arange(v - k, v + k + 1), np.arange(u - k, u + k + 1)
            d2 = ((b[None] / n - x) ** 2 + (a[:, None] / n - y) ** 2) / r**2
            top = before[v % n, u % n] - sink * r + r * np.sqrt(np.maximum(0, 1 - d2))
            at = np.ix_(a % n, b % n)
            out[at] = np.where(d2 < 1, np.maximum(out[at], top), out[at])
    return unit(gaussian_filter(out, 1.0, mode="wrap"))


def puffs(n, rng):
    """A cube of small billows: round lumps with smaller lumps on them, packed close."""
    g = (np.arange(n) + 0.5) / n
    at = np.stack(np.meshgrid(g, g, g, indexing="ij"), -1).reshape(-1, 3)
    total = 0
    for cells, much in ((5, 1.0), (10, 0.5), (20, 0.26)):
        c = np.stack(np.meshgrid(*[np.arange(cells)] * 3, indexing="ij"), -1).reshape(-1, 3)
        d, _ = cKDTree(((c + rng.random(c.shape)) / cells) % 1, boxsize=1).query(at)
        total = total + much * (1 - np.minimum(d * cells, 1.2) ** 2 / 1.44)
    return unit(total.reshape(n, n, n))


def bake_rock():
    """A wall of broken rock: flat faces, each tilted its own way, with smaller faces broken out of them,
    longer than they are wide, as rock splits on a steep mountain."""
    n, rng = 1024, np.random.default_rng(4)
    g = (np.arange(n) + 0.5) / n
    X, Y = np.meshgrid(g, g)
    bend = [0.05 * (layered(n, 6, rng, 6) - 0.5) for _ in range(2)]
    X, Y = X + bend[0], Y + bend[1]
    out = np.zeros((n, n))
    for wide, tall, much in ((9, 4, 1.0), (22, 11, 0.55), (52, 28, 0.30), (120, 70, 0.15)):
        c = np.stack(np.meshgrid(np.arange(wide), np.arange(tall)), -1).reshape(-1, 2) + rng.random((wide * tall, 2))
        at = np.stack([(X * wide) % wide, (Y * tall) % tall], -1).reshape(-1, 2)
        _, k = cKDTree(c, boxsize=[wide, tall]).query(at)
        d = at - c[k]
        d -= np.round(d / [wide, tall]) * [wide, tall]
        tilt = rng.normal(0, 0.55, (len(c), 2))
        out += much * ((d * tilt[k]).sum(1) + 0.5 * rng.random(len(c))[k]).reshape(n, n)
    save("rock.webp", unit(np.clip(gaussian_filter(out, 0.7, mode="wrap"), *np.percentile(out, [0.3, 99.7]))), 82)


def bake_clouds():
    rng = np.random.default_rng(21)
    save("dome.webp", heaps(1024, rng), 86)
    save("soft.webp", unit(layered(1024, 5, rng, 8, 0.52)), 84)
    # twelve slices across and eight down, each with its far side repeated around it so that none bleeds
    cube = np.pad(puffs(96, rng), ((0, 0), (8, 8), (8, 8)), mode="wrap")  # [z, y, x]
    save("puff.webp", np.concatenate([np.concatenate(list(cube[r * 12 : r * 12 + 12]), 1) for r in range(8)]), 90)


def bake_sky():
    """The Milky Way as a camera catches it: a mottled glow, dark dust lanes along its middle, no colour to
    speak of. Across the picture is along the band (100 degrees); down it is across the band (36 degrees)."""
    w, h, n = 2048, 1024, 2048
    rng = np.random.default_rng(77)
    noise = lambda cells, layers, fall=0.55: unit(layered(n, cells, rng, layers, fall))[:h, :w]
    along, over = np.meshgrid(np.linspace(0, 1, w), np.linspace(-1, 1, h))
    bend = over + 0.16 * (noise(5, 5) - 0.5) + 0.05 * np.sin(along * 5)
    bulge = np.exp(-(((along - 0.30) / 0.17) ** 2))
    wide = 0.20 + 0.13 * bulge
    glow = np.exp(-((np.abs(bend) / wide) ** 1.5)) * (0.42 + 0.75 * bulge) + 0.13 * np.exp(-((bend / 0.5) ** 2))
    mottle = 0.50 + 1.0 * noise(12, 7, 0.68) * noise(26, 6, 0.7) ** 0.5
    # the dust: a torn dark river near the middle, with side arms leaning out of it
    lane = np.exp(-(((bend + 0.035 + 0.13 * (noise(7, 6) - 0.5)) / 0.07) ** 2))
    veins = 1 - np.abs(2 * noise(9, 7, 0.62) - 1)
    arms = np.clip((veins - 0.80) / 0.17, 0, 1) * np.exp(-((bend / 0.30) ** 2))
    clots = np.clip((noise(10, 7, 0.6) - 0.52) / 0.2, 0, 1) * np.exp(-((bend / 0.22) ** 2))
    dust = np.clip(1.25 * lane * (0.35 + 1.1 * noise(14, 6, 0.6)) + 0.55 * arms + 0.75 * clots, 0, 1)
    light = glow * mottle * np.exp(-2.5 * dust)
    # what makes it glow: more faint stars than can be told apart
    dots = gaussian_filter(rng.random((h, w)) ** 14, 0.75) + 0.6 * gaussian_filter(rng.random((h, w)) ** 40, 0.9)
    light = light * (0.88 + 0.12 * dots / dots.mean())
    warm = np.clip(bulge * 0.7 + dust * 0.6, 0, 1) * np.exp(-((bend / 0.4) ** 2))
    tint = np.array([0.80, 0.90, 1.08]) + warm[..., None] * np.array([0.32, 0.02, -0.34])
    fade = np.clip((1 - np.abs(over)) / 0.3, 0, 1)
    out = light[..., None] * tint * (fade * fade * (3 - 2 * fade))[..., None]
    save("milky.webp", np.clip(out / np.percentile(out, 99.9), 0, 1) ** (1 / 1.6), 74)


parts = sys.argv[1:] or ["land", "rock", "clouds", "sky"]
for part in parts:
    {"land": bake_land, "rock": bake_rock, "clouds": bake_clouds, "sky": bake_sky}[part]()
for name in sorted(os.listdir(OUT)):
    print(name, os.path.getsize(os.path.join(OUT, name)) // 1024, "KB")
