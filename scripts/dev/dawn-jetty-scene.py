"""The jetty at dawn: an old rowing boat tied up on a still northern lake, spruce woods behind one another in the mist, in the
first light and under the moon. Boat and jetty are built in lakes_boat.py; trees, grass and wood: Poly Haven, CC0.
public/places/dawn-jetty/CREDITS.md

    for l in day night; do python scripts/dev/dawn-jetty-scene.py $l /tmp/jetty/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py dawn-jetty /tmp/jetty eye=2.0 pitch=-1 half=31 day=1.7 night=2.2 swell=0.012 sky=18501117:0:0.95:0.75:0.9 stars=61:60:20:0.045:-125
"""
import importlib
import os
import sys

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_boat as boats  # noqa: E402
import lakes_flowers as flowers  # noqa: E402
import lakes_sky  # noqa: E402
import lakes_survey as survey  # noqa: E402
import lakes_trees  # noqa: E402
import lakes_water as water  # noqa: E402

kit, rng = lakes.kit, lakes.rng
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 2.0, -1.0, 31.0
DAY = 1.7, "18501117:0:0.95:0.75:0.9"  # as for lakes-plate.py: the water shows it

# ---- the jetty goes out on the right, the boat lies on its left
boats.jetty((4.3, 2.6), (1.9, 13.4))
boats.rowing_boat(-1.15, 9.6, 1.93)
c, s = np.cos(1.93), np.sin(1.93)
bow = np.array((-1.15 + 2.2 * c, 9.6 + 2.2 * s, 0.60))
boats.rope(bow, (1.55, 12.24, 0.72), 0.14)

# ---- the woods: a point of land at the left, then shore behind shore, each paler in the mist
trees = lakes_trees.clothed(lakes.trees(2), 3, 1)
lakes.tone(trees, 0.85, 0.75, (0.86, 1.0, 0.90))
near = lakes_trees.clothed(lakes.trees(1), 1, 5)
lakes.tone(near, 0.85, 0.75, (0.86, 1.0, 0.90))
bumps = lakes.soft((600, 600), (26, 10, 4), 8)


def shore(name, kinds, n, start, reach, x0, x1, high, size, seed):
    """A strip of wooded land beginning at `start` metres, between x0 and x1; its back rises to `high`."""
    r = np.random.default_rng(seed)
    across, back = np.meshgrid(np.linspace(0, 1, 240), np.linspace(0, 1, 60), indexing="ij")
    x = x0 + (x1 - x0) * across
    taper = np.clip(np.minimum(across, 1 - across) * 5, 0, 1) if x1 - x0 < start * 1.5 else np.ones_like(x)
    line = start + reach * 0.35 * bumps[(across * 599).astype(int), 40 * seed % 600]
    y = line + reach * back
    lump = bumps[(across * 599).astype(int), (back * 120 + 60 * seed).astype(int) % 600]
    z = -0.5 + taper * (np.minimum(back * reach * 0.12, 1.4) + high * back**1.3 * (0.8 + 0.25 * lump))
    ground = lakes.plain(name + " ground", (0.035, 0.036, 0.018), look=dict(left=((0.0, (1, 1, 1)), (0.1, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (1.0, 0.0))))
    lakes.sheet(name, x, y, z).data.materials.append(ground)
    i, j = r.integers(0, 240, n), (59.9 * r.uniform(size=n) ** 1.4).astype(int)
    keep = z[i, j] > 0.15
    i, j = i[keep], j[keep]
    tall = size * np.clip(np.exp(r.normal(0, 0.30, len(i))), 0.4, 1.7)
    kit.scatter(name + " trees", kinds, np.stack([x[i, j] + r.uniform(-1, 1, len(i)) * (x1 - x0) / 480, y[i, j] + r.uniform(-0.5, 0.5, len(i)), z[i, j] - 0.3], -1), tall, [1] * len(kinds), 0.03)
    return x, y, z


shore("point", near, 420, 62, 34, -95, -19, 5.0, 0.85, 1)
shore("bay", trees, 1700, 190, 70, 10, 190, 12.0, 0.95, 2)
shore("far shore", trees, 6500, 430, 170, -420, 420, 34.0, 1.0, 3)
shore("last ridge", trees, 9000, 900, 420, -900, 900, 120.0, 1.0, 4)

# ---- where one stands: sedge and grass at both corners, standing in the shallows
grass, often = lakes.grasses()
lakes.tone(grass, 0.8, 1.05, (1.02, 0.96, 0.62))
n = 5200
y = 1 / rng.uniform(1 / 11, 1 / 2.4, n)
x = rng.uniform(-1, 1, n) * (y * 0.70 + 0.7)
drift = lakes.soft((256, 256), (10, 4), 12)[(y * 12 % 256).astype(int), (x * 12 % 256).astype(int)]
keep = (np.abs(x + 0.4) > 0.9 + 0.44 * y + 0.35 * drift) & ((x < 0) | (x > 4.9 - 0.23 * (y - 2.6)))
x, y = x[keep], y[keep]
kit.scatter("sedge", grass[6:9], np.stack([x, y, 0 * x - 0.10], -1), rng.uniform(1.5, 3.2, len(x)), [1, 1, 1], 0.12)
reeds = []
for k in range(4):
    h = flowers.Heap(50 + k)
    for _ in range(26):
        foot, a = flowers.way(h.r.uniform(0, 6.3), 0) * h.r.uniform(0, 0.28), h.r.uniform(0, 6.3)
        high = h.r.uniform(0.9, 1.75)
        spot = lambda t, foot=foot, a=a, high=high: foot + flowers.way(a, 0) * 0.16 * high * t**2.5 + flowers.UP * high * t  # noqa: E731
        tone = np.array((0.20, 0.155, 0.060)) * h.r.uniform(0.7, 1.3) if h.r.random() < 0.55 else np.array((0.095, 0.115, 0.035))
        h.stalk([spot(t) for t in np.linspace(-0.15, 1, 7)], 0.007, tone, 4)
        for t in h.r.uniform(0.2, 0.85, 4):
            h.blade(spot(t), flowers.way(h.r.uniform(0, 6.3), 0.95), flowers.UP, h.r.uniform(0.28, 0.5), 0.014, tone, tone * 1.2, droop=0.35, rows=6)
    reeds.append(h.plant(f"reed_{k}"))
m = 460
y = rng.uniform(4.5, 26, m)
x = np.where(rng.random(m) < 0.65, -1, 1) * (0.46 * y + 1.6 + 2.8 * rng.uniform(size=m) ** 1.5 + 0.4 * np.sin(y))
kit.scatter("reeds", reeds, np.stack([x, y, 0 * x - 0.05], -1), rng.uniform(0.7, 1.15, m), [1] * 4, 0.05)

DARK = dict(left=((0.0, 0.0), (1.0, 0.0)), own=((0.0, (0.0035, 0.0050, 0.0050)), (1.0, (0.0035, 0.0050, 0.0050))))
lakes.deep(lakes.plain("floor", (0.05, 0.05, 0.04), look=DARK), 4000, -1.4)
surface = water.still(EYE, HALF, 23, wind=0.00012, shortest=0.10, longest=2.6, breath=14.0, calm=0.05)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", 125, 36, 2.6, (0.90, 0.95, 1.0), 0.28)
    survey.night_air(-125)
else:
    kit.sky("qwantani_morning_puresky", 58, 10, 6.4, (1, 0.76, 0.52), 0.95)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
scene = bpy.context.scene
scene.render.use_simplify, scene.cycles.texture_limit_render = True, "2048"
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
