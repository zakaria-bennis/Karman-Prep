"""An old cherry orchard in full blossom: rows of low spreading trees, white and pink, over fresh grass with daisies in it,
on a clear April morning; at dusk in rose light. Every flower has its petals, every blade of grass is a scanned one.

    python scripts/dev/places/assets.py 2k japanese_zelkova_bark mossy_rock leafy_grass grass_medium_01 grass_medium_02 grass_bermuda_01 \\
        flower_ursinia dandelion_01 tree_small_02 kloppenheim_06_puresky
    (and from ambientCG, 2K-JPG, unpacked beside them: LeafSet014)
    python scripts/dev/orchard-scene.py day /tmp/day.exr 2560 1600 192      (then night)
"""
import importlib
import importlib.util
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)


def beside(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(here, f"woods-{name}.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


trees, flowers = beside("trees"), beside("flowers")
flowers.trees = trees
woods, bpy = trees.woods, trees.bpy
kit, rng = woods.kit, woods.rng
m = importlib.import_module("meadows-kit")

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.5, 5.0, 32.0
kit.start()


def land(x, y):
    """A gentle dip between two rows, then a slope that carries the orchard up to a low green hill."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    rough = 0.05 * np.sin(x * 1.3 + 1.5 * np.sin(y * 0.9)) * np.sin(y * 1.1 + np.sin(x * 0.7))
    return rough + 0.10 * np.sin(x * 0.25 + 1) + 0.0016 * np.maximum(y - 14, 0) ** 1.75 + 6 * np.exp(-(((y - 420) / 190) ** 2)) * (1 + 0.8 * np.sin(x / 70 + 1.9))


woods.ground(land, woods.surface("leafy_grass", 2.0, 0.42, 1.0, (0.72, 1, 0.42), bump=0.02), "leafy_grass", 2.0, 0.03, far=700, spread=1.0)

# the trees: low, wide, forked at the height of a hand, each shoot covered in flower
r = np.random.default_rng(12)
bark = woods.surface("japanese_zelkova_bark", 0.8, 0.5, 0.75, (1, 0.90, 0.84), bump=0.03, uv=True, own=0.3)
woods.whiten(bark, 0.7, 0.35, 0.5, (0.42, 0.50, 0.24), "mossy_rock", (-0.6, -0.4, 0.6))
spring = (trees.leaves("LeafSet014", 0.045, 0.05), trees.sheet("LeafSet014", 0.62, 0.95, 0.5, 0.42, 0.03), 1)  # still bronze
white, pink = flowers.shoots(r, 12, blush=0.16, leaf=spring), flowers.shoots(r, 12, blush=0.68, leaf=spring)
kinds = []
for k, (tall, wide, thick) in enumerate(((6.2, 3.6, 0.19), (5.4, 3.3, 0.16), (6.8, 3.9, 0.22), (5.0, 3.0, 0.15), (5.8, 3.9, 0.21), (4.4, 2.9, 0.17), (6.4, 3.2, 0.18))):
    tips = []
    wood = trees.tree(f"cherry {k}", 60 + k, tall, thick, [], bark, 0.8, wide, float(r.uniform(0.26, 0.34)), float(r.uniform(1.0, 1.5)), 0.8, 0.10, 0.0, int(r.integers(2, 5)), wander=float(r.uniform(1.4, 3.0)), deep=0.05, foot=2.3, rise=0.7, tips=tips, gnarl=float(r.uniform(0.35, 0.8)), bare=1.7)
    kinds.append((wood, tips))
    print("cherry", k, len(tips), "shoots", flush=True)


def orchard(rows):
    """Rows of trees: (x, y, turn, size, which, pink?). Their wood, then every flowering shoot where it grows."""
    at = {"white": [], "pink": []}
    for x, y, turn, size, k, blush, share in rows:
        wood, tips = kinds[k]
        z = float(land(x, y)) - 0.05
        woods.put(woods.again(wood), x, y, z, turn, size)
        p, d = (np.array([t[i] for t in tips]) for i in (0, 1))
        some = r.uniform(size=len(p)) < share
        c, s = np.cos(turn), np.sin(turn)
        spin = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
        at["pink" if blush else "white"].append(np.c_[p[some] * size @ spin + [x, y, z], d[some] @ spin, np.full(some.sum(), size * (1 if share > 0.65 else 1.35))])
    for name, shoots in (("white", white), ("pink", pink)):
        a = np.concatenate(at[name])
        flowers.grown(name, shoots, a[:, :3], a[:, 3:6], a[:, 6], r)


rows = []
for row, x in enumerate((-31, -24.5, -18, -11.3, -4.6, 4.4, 11.0, 17.6, 24.2, 30.8)):
    for step in range(16):
        y = 7.5 + 6.2 * step + (row % 2) * 1.4
        if abs(x) > y * 0.72 + 5 or r.uniform() < 0.06:
            continue
        rows.append((x + r.normal(0, 0.35), y + r.normal(0, 0.4), r.uniform(0, 6), r.uniform(0.85, 1.15), int(r.integers(7)), r.uniform() < 0.42, r.uniform(0.7, 1.0) if y < 32 else r.uniform(0.4, 0.6)))
orchard(rows)

# the grass, fresh and uneven, with daisies and the first dandelions, and petals already down
green = dict(hue=0.505, sat=1.05, value=1.7, through=0.5)
blade, tuft, broad = m.leaves("grass_medium_01", **green), m.leaves("grass_medium_02", **green), m.leaves("grass_bermuda_01", hue=0.505, value=1.6)
daisy = m.leaves("flower_ursinia", patches=False, petals=((1.05, 1.02, 0.96), 1.12), vary=0.4, value=1.35, through=0.35)
gold = m.leaves("dandelion_01", patches=False, hue=0.512, vary=0.4, value=1.35, through=0.35)


near = np.array([(a, b) for a, b, *_ in rows])
under = lambda x, y: np.clip(1.2 * np.exp(-(np.hypot(x[:, None] - near[None, :, 0], y[:, None] - near[None, :, 1]).min(1) / 3.0) ** 2) + 0.05, 0, 1)  # noqa: E731


def trodden(x, y):
    """How high the grass stands: two wheel tracks down the middle, short under the trees, uneven all over."""
    way = np.abs(x + 0.1 - 0.5 * np.sin(y / 13))
    tracks = 0.62 * np.exp(-(((way - 0.85) / 0.30) ** 2)) * (0.75 + 0.25 * np.sin(y * 1.7))
    return np.clip(1.0 + 0.22 * m.over(m.soft(18, 71), x, y, 30) - tracks - 0.35 * under(x, y), 0.32, 1.6)


def grass(lod, thin, big):
    return lambda: [
        (m.plants("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), blade, 40 * thin, 0.7 * big, 1.3 * big),
        (m.plants("grass_medium_01", rf"01_tall_._LOD{lod}"), blade, 45 * thin, 0.6 * big, 1.2 * big),
        (m.plants("grass_medium_02", r"02_[cde]$"), tuft, 6 * thin, 0.6 * big, 1.1 * big, 0.5),
        (m.plants("grass_bermuda_01", r"01_medium"), broad, 70 * thin, 1.3 * big, 2.5 * big),
    ]


for start, end, wide, lod, thin, big, many in ((1.2, 9, 0.6, 0, 1.0, 1.0, 4), (9, 36, 1.5, 1, 0.8, 1.05, 3), (36, 130, 4.5, 2, 0.45, 1.3, 3), (130, 420, 11, 2, 0.12, 2.2, 2)):
    x, y = m.places(start, end, wide * 1.22, HALF, wide)
    mixes = grass(lod, thin, big)()
    m.spread(f"grass {lod}", [m.patch("grass", mixes, wide, seed=k) for k in range(many)], x, y, land, trodden(x, y) if end < 100 else 1.0, None, 0.01, wide=wide * 0.7)
drift = m.soft(26, 41)
for name, asset, pattern, paint, number, low, high, like in (("daisy", "flower_ursinia", "_[abcd]_LOD", daisy, 16, 0.32, 0.6, 0.45), ("dandelion", "dandelion_01", "_[abc]_LOD", gold, 7, 1.0, 1.7, 0.5)):
    for start, end, wide, lod, thin in ((1.6, 9, 0.55, 0, 0.8), (9, 40, 1.6, 1, 0.5)):
        x, y = m.places(start, end, wide, HALF, wide)
        ok = rng.uniform(size=len(x)) < np.clip(0.12 + 0.5 * (m.over(drift, x + 7 * like, y, 22) + like - 0.5), 0.02, 1) * (trodden(x, y) > 0.55)
        m.spread(f"{name} {lod}", [m.patch(name, [(m.plants(asset, pattern + str(lod)), paint, number * thin, low, high, 0.5)], wide, 0.14, k, True) for k in range(2)], x[ok], y[ok], land, 1.0, wide=wide * 0.7)
fallen = flowers.shed(r, 0.25)
for deep in (-0.02, -0.05, -0.09):  # some on the ground, most caught in the grass
    woods.strew("petals", fallen, land, 130000, (-20, 20, 1.5, 30), (0.7, 1.1), None, under, deep, 0.9)

# a wood in new leaf on the hill behind
hill = [o for o in woods.every("tree_small_02", "LOD1")] or woods.every("tree_small_02", "")
m.freshen(hill, 0.495, 0.9, 0.95)
p = np.stack([rng.uniform(-360, 360, 13000), rng.uniform(150, 620, 13000)], -1)
p = p[np.sin(p[:, 0] / 45) + np.sin(p[:, 1] / 38 + p[:, 0] / 90) > np.where(p[:, 1] < 260, 0.5, -1.3)]
tall = max(o.dimensions.z for o in hill)
kit.scatter("hill wood", hill, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.3], -1), rng.uniform(6, 19, len(p)) / tall, [1] * len(hill), 0.04)

if light == "night":
    woods.evening((0.12, 0.12, 0.23), (0.42, 0.20, 0.25), (18, 3, 60, (0.55, 0.20, 0.15)))  # the rose afterglow
else:
    kit.sky("kloppenheim_06_puresky", 62, 34, 0.0, (1, 1, 1), 1.0)
    woods.lamp(62, 34, 55, (1, 0.90, 0.76), 0.5)
woods.corner()
woods.steady()
woods.lens(HALF, 9, 2.4)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
