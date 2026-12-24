"""An old lane under jacarandas in Pretoria, South Africa, in October: two rows of dark crooked trees that meet overhead, all in
mauve, and as much mauve on the gray road; in the evening violet rain.

    python scripts/dev/places/assets.py 2k asphalt_02 jolcham_oak_bark_01 mossy_rock grass_medium_01 grass_medium_02 grass_bermuda_01 \\
        tree_small_02 namaqualand_stones_01 namaqualand_boulders_01 qwantani_afternoon_puresky
    python scripts/dev/jacarandas-scene.py day /tmp/day.exr 2560 1600 192      (then night)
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


trees, flowers, tropics, olives = (beside(n) for n in ("trees", "flowers", "tropics", "olives"))
for module in (flowers, tropics, olives):
    module.trees, module.flowers = trees, flowers
woods, bpy = trees.woods, trees.bpy
kit, rng = woods.kit, woods.rng
m = importlib.import_module("meadows-kit")

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.05, 9.0, 33.0
kit.start()
r = np.random.default_rng(29)
SIDE = 2.7  # half the lane


def bend(y):
    return 0.0011 * np.maximum(np.asarray(y, float) - 12, 0) ** 2 * np.exp(-np.maximum(np.asarray(y, float) - 12, 0) / 160)


def land(x, y):
    """A cambered lane, a verge a hand higher, and level gardens gone wild on both sides."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    off = np.abs(x - bend(y))
    road = 0.05 * (1 - (np.minimum(off, SIDE) / SIDE) ** 2)
    verge = 0.13 * np.clip((off - SIDE) / 0.10, 0, 1) + 0.30 * np.clip((off - SIDE - 1) / 9, 0, 1)
    rough = 0.05 * np.sin(x * 1.3 + 1.6 * np.sin(y * 0.9)) * np.sin(y * 1.2 + np.sin(x * 0.8)) * np.clip((off - SIDE) / 1.5, 0, 1)
    return road + verge + rough + 0.00009 * np.maximum(y - 30, 0) ** 2


lane = woods.surface("asphalt_02", 3.0, 0.62, 0.30, (0.95, 0.96, 1.0), bump=0.012)
woods.ground(land, lane, "asphalt_02", 3.0, 0.004, far=380, spread=1.0, fine=(1500, 1100))
stones = [o for a in ("namaqualand_stones_01", "namaqualand_boulders_01") for o in woods.every(a, "LOD1") if o.type == "MESH"]
for material in {s.material for o in stones for s in o.material_slots if s.material}:
    woods.regrade(material, 0.75, 0.30, (1.0, 0.98, 0.94), 0.3)
blocks = olives.evened(stones, 0.45)
for side in (-1, 1):  # a low kerb of field stones
    y = np.arange(0.6, 150, 0.25) + r.uniform(-0.05, 0.05, 598)
    x = bend(y) + side * (SIDE + 0.06) + r.normal(0, 0.025, len(y))
    kit.scatter("kerb", blocks, np.stack([x, y, land(bend(y) + side * (SIDE + 0.3), y) - 0.05], -1), r.uniform(0.24, 0.34, len(y)), [1] * len(blocks), 0.25)

# the trees: dark furrowed stems that fork low, arms reaching over the lane
bark = woods.surface("jolcham_oak_bark_01", 0.8, 0.42, 0.45, (1.0, 0.95, 0.92), bump=0.03, uv=True, own=0.25)
woods.whiten(bark, 0.62, 0.4, 0.5, (0.36, 0.40, 0.26), "mossy_rock", (-0.5, -0.4, 0.6))
kinds = []
for k, (tall, wide, thick, first, forks) in enumerate(((12.5, 6.6, 0.33, 0.24, 4), (11.0, 6.2, 0.27, 0.26, 3), (13.5, 7.0, 0.38, 0.22, 4), (10.5, 5.8, 0.24, 0.28, 3), (12.0, 6.8, 0.30, 0.20, 5))):
    tips = []
    wood = trees.tree(f"jacaranda {k}", 260 + k, tall, thick, [], bark, 0.8, wide, first, 1.05, 0.8, 0.12, 0.0, forks, wander=2.0, deep=0.04, foot=1.6, rise=1.0, tips=tips, gnarl=0.5, bare=2.6)
    kinds.append((wood, tips))
    print("jacaranda", k, len(tips), "shoots", flush=True)
bloom = flowers.panicles(r, 9, (0.40, 0.315, 0.50))
points, ways, sizes, near = [], [], [], []
for row, side in enumerate((-1, 1)):
    for step in range(20):
        y = 5.6 + 7.6 * step + 3.4 * row + r.normal(0, 0.5)
        x, turn, size, k = float(bend(y)) + side * (4.35 + r.normal(0, 0.25)), r.uniform(0, 6), r.uniform(0.85, 1.1), int((step * 2 + row) % 5)
        near.append((x, y))
        z = float(land(x, y)) - 0.06
        wood, tips = kinds[k]
        woods.put(woods.again(wood), x, y, z, turn, size, (0, side * 0.07))
        p, d = (np.array([t[i] for t in tips]) for i in (0, 1))
        share = 0.95 if y < 40 else 0.5 if y < 85 else 0.28
        some = r.uniform(size=len(p)) < share
        c, s, a = np.cos(turn), np.sin(turn), side * 0.07
        q = p[some] * size @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
        q = np.stack([q[:, 0] * np.cos(a) + q[:, 2] * np.sin(a), q[:, 1], q[:, 2] * np.cos(a) - q[:, 0] * np.sin(a)], -1)
        points.append(q + [x, y, z])
        ways.append(d[some] @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]) + [0, 0, 0.35])
        sizes.append(size * r.uniform(0.8, 1.25, some.sum()) / share**0.5)
points, ways, sizes = map(np.concatenate, (points, ways, sizes))
flowers.grown("bloom", bloom, points, ways, sizes, r)
print("bloom", len(points), flush=True)

# what has come down: whole flowers, thick along the kerb and thin where the wind runs, one lying on the other
single = [flowers.painted(f"fallen {k}", [flowers.bell(r, 0.036, (0.42, 0.335, 0.50))[0]], bpy.data.materials["jacaranda"]) for k in range(8)]
heaps = lambda x, y: np.clip(0.13 + 0.26 * np.sin(x * 1.9 + 1.7 * np.sin(y * 0.6)) * np.sin(y * 0.9 + x) + 0.75 * np.exp(-(((np.abs(x - bend(y)) - SIDE + 0.25) / 0.38) ** 2)), 0.05, 1)  # noqa: E731
lying = lambda x, y: land(x, y) + 0.012 + rng.uniform(0, 0.012, np.shape(x))  # noqa: E731
woods.strew("fallen", single, lying, 420000, (-22, 22, 0.9, 34), (0.8, 1.15), None, heaps, 0.0, 1.4)
woods.strew("fallen far", single, lying, 130000, (-14, 14, 16, 110), (1.3, 2.0), None, heaps, 0.0, 1.4)

# verge and gardens: grass gone long, bushes, other trees in fresh green behind
green = dict(hue=0.492, sat=0.68, value=0.95, through=0.5)
blade, tuft, broad = m.leaves("grass_medium_01", **green), m.leaves("grass_medium_02", **green), m.leaves("grass_bermuda_01", hue=0.492, sat=0.7, value=0.95)
for start, end, wide, lod, thin, big in ((1.0, 10, 0.4, 0, 1.0, 0.9), (10, 45, 1.0, 1, 0.8, 1.0), (45, 170, 4.0, 2, 0.45, 1.3)):
    x, y = m.places(start, end, wide * 1.15, 44, wide)
    ok = np.abs(x - bend(y)) > SIDE + 0.20 + wide * 0.55
    mixes = [(m.plants("grass_medium_01", rf"01_(large|mid|tall)_._LOD{lod}"), blade, 60 * thin, 0.6 * big, 1.25 * big), (m.plants("grass_medium_02", r"02_[cde]$"), tuft, 6 * thin, 0.6 * big, 1.1 * big, 0.5), (m.plants("grass_bermuda_01", r"01_medium"), broad, 60 * thin, 1.2 * big, 2.4 * big)]
    m.spread(f"grass {lod}", [m.patch("grass", mixes, wide, seed=k) for k in range(3)], x[ok], y[ok], land, 1.0, None, 0.01, wide=wide * 0.7)
bush = woods.every("tree_small_02", "LOD1") or woods.every("tree_small_02", "")
m.freshen(bush, 0.487, 0.70, 0.55)
tall = max(o.dimensions.z for o in bush)
q = np.stack([rng.uniform(-90, 90, 5200), rng.uniform(4, 210, 5200)], -1)
q = q[(np.abs(q[:, 0] - bend(q[:, 1])) > 9.5 + 3 * np.sin(q[:, 1] / 7)) | (q[:, 1] > 185)]
kit.scatter("gardens", bush, np.stack([q[:, 0], q[:, 1], land(q[:, 0], q[:, 1]) - 0.2], -1), rng.uniform(1.4, 1.4 + np.clip((np.abs(q[:, 0]) - 6) / 1.6, 1, 9)) / tall, [1] * len(bush), 0.05)

if light == "night":
    tropics.wet(0.8)
    skin = next(n for n in lane.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    skin.inputs["Coat Weight"].default_value, skin.inputs["Coat Roughness"].default_value = 1.0, 0.09  # the lane is a dark mirror
    woods.evening((0.24, 0.20, 0.38), (0.46, 0.31, 0.50), (4, 8, 50, (0.75, 0.42, 0.52)))
else:
    kit.sky("qwantani_afternoon_puresky", 40, 50, 0.0, (1, 1, 1), 1.1)
    woods.lamp(40, 50, 62, (1, 0.94, 0.84), 0.5)
woods.corner()
woods.steady()
woods.lens(HALF, 9, 2.4)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
