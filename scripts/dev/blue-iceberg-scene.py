"""The blue iceberg: an arch the sea has worn through an old iceberg, on a calm sea under a rose evening sky. Every piece of
ice is made in code (winter-berg.py); public/places/blue-iceberg/CREDITS.md names the skies.

    pip install scikit-image
    python scripts/dev/places/assets.py 4k rosendal_park_sunset_puresky qwantani_moonrise_puresky
    for l in day night; do python scripts/dev/blue-iceberg-scene.py $l /tmp/bi/$l.exr 1920 1200 64; done
"""
import importlib
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
kit.start()
w, b = importlib.import_module("winter-kit"), importlib.import_module("winter-berg")
bpy = kit.bpy
EYE, PITCH, HALF = 5.0, 4.0, 29.0
fine = 1.0 if width > 1200 else 0.5
link = bpy.context.scene.collection.objects.link
r = np.random.default_rng(4)

# ---- the arch: a tall broken tower, a bridge, and a long washed back that slopes into the sea
old = b.ice()
arch = b.berg(
    "arch", 7, old, 0.13 / fine**0.8,
    high=((-46, 0.5), (-41, 11), (-33, 25), (-25, 31), (-17, 27), (-8, 23.5), (4, 21.5), (14, 19), (22, 14), (31, 10), (39, 5.5), (47, 0.4)),
    deep=((-46, 6), (-38, 20), (-26, 30), (-14, 21), (0, 15), (12, 18), (26, 24), (38, 17), (47, 5)),
    holes=((-1.5, 11.5, 15.5, 0.10),),
<<<<<<< HEAD
    seams=((7.0, 0.42, -0.30), (13.5, 0.75, 0.28), (15.6, 0.20, 0.10), (22.0, 0.35, -0.22), (25.5, 0.16, 0.12)), rough=0.62,
=======
>>>>>>> 0cd0293fb729648cbb8b9c6827391dbd1ea689c6
)  # fmt: skip
link(arch)
arch.location, arch.rotation_euler = (9.0, 138.0, 0.0), (0, 0, 0.22)

# ---- others far out, the sea's own fleet
fleet = [
<<<<<<< HEAD
    b.berg("table", 11, old, 0.9, ((-60, 1), (-55, 17), (-20, 20), (30, 19), (56, 16), (61, 1)), ((-60, 22), (0, 46), (61, 20)), under=6, rough=0.5),
    b.berg("block", 13, old, 0.6, ((-38, 1), (-34, 25), (-8, 21), (20, 13), (34, 8), (38, 1)), ((-38, 20), (0, 34), (38, 16)), under=6, rough=0.6),
    b.berg("ship", 17, old, 0.6, ((-40, 1), (-35, 17), (-12, 13), (6, 5), (16, 6), (22, 14), (34, 11), (38, 1)), ((-40, 16), (0, 24), (38, 14)), under=6, rough=0.6),
=======
    b.berg("table", 11, old, 0.9, ((-60, 1), (-55, 17), (-20, 20), (30, 19), (56, 16), (61, 1)), ((-60, 22), (0, 46), (61, 20)), under=6),
    b.berg("horn", 13, old, 0.6, ((-30, 1), (-20, 9), (-8, 26), (0, 33), (6, 20), (18, 9), (30, 1)), ((-30, 9), (0, 26), (30, 8)), under=6),
    b.berg("ship", 17, old, 0.6, ((-36, 1), (-28, 14), (-10, 9), (10, 6), (24, 12), (36, 1)), ((-36, 9), (0, 22), (36, 8)), under=6),
>>>>>>> 0cd0293fb729648cbb8b9c6827391dbd1ea689c6
]
for k, x, y, turn, size in ((1, -640, 1500, 0.4, 1.3), (0, 900, 2600, -0.2, 1.8), (2, 330, 940, 0.9, 0.8), (0, -2300, 4600, 0.5, 2.2), (1, 1900, 4100, 2.0, 1.7), (2, -210, 2300, 2.6, 1.3)):
    o = fleet[k].copy()
    link(o)
    o.location, o.rotation_euler, o.scale = (x, y, 0), (0, 0, turn), (size,) * 3

# ---- what has fallen off it: growlers, and crumbs of ice round it and near us
<<<<<<< HEAD
small = [b.ice(0.25), b.ice(0.25, clear=0.85), b.ice(0.25, clear=0.3, dirt=0.55)]
bits = []
for k in range(24):  # flat plates, shards, worn humps: no two alike
    a, t = r.uniform(9, 30), r.choice([r.uniform(1.0, 2.6), r.uniform(1.6, 4), r.uniform(4, 13)])
    peak = r.uniform(-0.6, 0.6)
    tall = ((-a, 0.4), (-a * 0.75, t * r.uniform(0.2, 0.9)), (a * peak, t), (a * 0.75, t * r.uniform(0.15, 0.9)), (a, 0.4))
    broad = a * r.uniform(0.45, 1.5)
    bits.append(b.berg(f"bit{k}", 40 + k, small[(0, 1, 0, 1, 2)[k % 5]], 0.7, tall, ((-a, broad * r.uniform(0.2, 0.7)), (a * r.uniform(-0.4, 0.4), broad), (a, broad * r.uniform(0.15, 0.6))), under=9, rough=1.6, old=((r.uniform(0.1, 0.8), 0.12 * r.normal(), 0.1 * r.normal()),), shrink=11.0))
spots, sizes = [], []
for _ in range(46):  # they drift in loose companies, a few large ones among many crumbs, open water between
    y = 11 * 26 ** r.uniform()
    x, spread = r.normal(-0.05, 0.36) * y, (1.2 + 0.075 * y) * r.uniform(0.5, 1.8)
    lean, long = r.normal(0.1, 0.25), r.choice((1.7, 4.5))  # some in a cluster, some drawn out in a line by the wind
    for _ in range(int(r.lognormal(2.7, 0.9))):
        far = r.normal(0, spread, 2)
        spots.append((x + far[0] * long, max(y + far[1] * (1.7 / long) + lean * far[0] * long, 8.5), 0))
        sizes.append(np.clip(0.022 + 0.040 * r.pareto(1.2), 0, 1.0 if y > 24 else 0.45))
=======
small = b.ice(0.25)
bits = []
for k in range(18):  # flat plates, shards, worn humps: no two alike
    a, t = r.uniform(9, 34), r.choice([r.uniform(1.6, 4), r.uniform(4, 13)])
    peak = r.uniform(-0.6, 0.6)
    tall = ((-a, 0.4), (-a * 0.75, t * r.uniform(0.2, 0.9)), (a * peak, t), (a * 0.75, t * r.uniform(0.15, 0.9)), (a, 0.4))
    broad = a * r.uniform(0.45, 1.5)
    bits.append(b.berg(f"bit{k}", 40 + k, small, 0.7, tall, ((-a, broad * r.uniform(0.2, 0.7)), (a * r.uniform(-0.4, 0.4), broad), (a, broad * r.uniform(0.15, 0.6))), under=9, old=((r.uniform(0.1, 0.8), 0.12 * r.normal(), 0.1 * r.normal()),), shrink=11.0))
spots, sizes = [], []
for _ in range(34):  # they drift in loose companies, a few large ones among many crumbs, open water between
    y = 11 * 26 ** r.uniform()
    x, spread = r.normal(-0.05, 0.36) * y, (1.2 + 0.075 * y) * r.uniform(0.5, 1.8)
    for _ in range(int(r.lognormal(2.6, 0.9))):
        far = r.normal(0, spread, 2)
        spots.append((x + far[0] * 1.7, max(y + far[1], 8.5), 0))
        sizes.append(np.clip(0.030 + 0.055 * r.pareto(1.25), 0, 1.0 if y > 24 else 0.45))
>>>>>>> 0cd0293fb729648cbb8b9c6827391dbd1ea689c6
spots, sizes = np.array(spots), np.array(sizes)
spots[:, 2] = -0.13 * sizes  # nine tenths of it is under water
keep = ~((np.abs(spots[:, 0] - 9) < 50) & (np.abs(spots[:, 1] - 138) < 20))
kit.scatter("crumbs", bits, spots[keep], sizes[keep], [1] * len(bits), 0.12)

# ---- the sea: long and slow, a mirror far out; deep green under the ice
<<<<<<< HEAD
w.still_water(EYE, 9000, (0.0, 0.022, 0.030) if light == "day" else (0.0, 0.011, 0.021), 2.0)
bed = w.sheet("bed", *np.meshgrid([-9000.0, 9000.0], [1.0, 9000.0]), np.full((2, 2), -14.0))
p = w.Paint("bed")
p.set(Base_Color=(0.003, 0.030, 0.038, 1) if light == "day" else (0.002, 0.014, 0.026, 1), Roughness=1.0)
=======
w.still_water(EYE, 9000, (0.0, 0.022, 0.030), 1.25)
bed = w.sheet("bed", *np.meshgrid([-9000.0, 9000.0], [1.0, 9000.0]), np.full((2, 2), -14.0))
p = w.Paint("bed")
p.set(Base_Color=(0.003, 0.030, 0.038, 1), Roughness=1.0)
>>>>>>> 0cd0293fb729648cbb8b9c6827391dbd1ea689c6
bed.data.materials.append(p.m)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", 80, 26, 4.2, (1, 0.97, 0.92), 0.2)
    w.deepen_sky(1.0, 1.0, (0.62, 0.90, 1.14))  # the shade is lit by the blue sky
    w.air(26000, (0.017, 0.038, 0.068), mirrored=True)
else:
    kit.sky("rosendal_park_sunset_puresky", 80, 9, 6.0, (1, 0.76, 0.56), 0.115)
    w.one_sun(7.0)
    w.deepen_sky(0.62)  # the page's camera adds the colour
    w.air(26000, (0.44, 0.43, 0.49), (0.58, 0.50, 0.49), 80, mirrored=True)
bpy.context.scene.cycles.sample_clamp_indirect = 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
