"""An olive grove a thousand years old on the red earth of Puglia, Italy: trunks like twisted rope, silver leaves in a light wind
under a clear blue noon, a dry stone wall and a small stone hut; by night a gold moon just up.

    python scripts/dev/places/assets.py 2k bark_willow_02 red_laterite_soil_stones namaqualand_stones_01 namaqualand_boulders_01 \\
        grass_medium_02 grass_bermuda_01 flower_ursinia qwantani_afternoon_puresky
    python scripts/dev/olive-grove-scene.py day /tmp/day.exr 2560 1600 192      (then night)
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


trees, flowers, olives = beside("trees"), beside("flowers"), beside("olives")
flowers.trees = trees
olives.trees, olives.flowers = trees, flowers
woods, bpy = trees.woods, trees.bpy
kit, rng = woods.kit, woods.rng
m = importlib.import_module("meadows-kit")

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.55, 5.0, 32.0
kit.start()
r = np.random.default_rng(23)


def land(x, y):
    """Nearly level: the soft ridges an old plough leaves, and far off a long low rise."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    rough = 0.030 * np.sin(x * 2.1 + 0.7 * np.sin(y * 0.8)) * np.sin(y * 1.7 + np.sin(x)) + 0.035 * np.sin((x * 0.94 + y * 0.34) * 7.4 + 0.8 * np.sin(y * 0.3))
    return rough * np.clip(1.4 - np.abs(y) / 60, 0.1, 1) + 0.08 * np.sin(x * 0.2 + 1) + 10 * np.exp(-(((y - 900) / 330) ** 2)) * (1 + 0.6 * np.sin(x / 160 + 1))


earth = woods.surface("red_laterite_soil_stones", 2.4, 0.44, 0.74, (1.0, 0.86, 0.78), bump=0.03)
woods.ground(land, earth, "red_laterite_soil_stones", 2.4, 0.045, far=1400, spread=1.0)

bark = olives.boxed(woods.surface("bark_willow_02", 0.9, 0.80, 0.34, (1.0, 0.96, 0.91), bump=0.02, own=0.15))
thin = woods.surface("bark_willow_02", 0.9, 0.75, 0.32, (1.0, 0.96, 0.91), bump=0.01, uv=True)
kinds = []
for k, (wide, fork, limbs, size) in enumerate(((0.62, 1.5, 3, 2.2), (0.50, 1.7, 3, 2.3), (0.74, 1.3, 4, 2.1), (0.42, 1.6, 2, 2.2), (0.56, 1.2, 3, 2.0))):
    bole, ends = olives.trunk(f"olive trunk {k}", 30 + k, wide, fork, limbs, bark)
    wood, tips = olives.crown(f"olive wood {k}", 30 + k, ends, thin, size)
    print("olive", k, len(tips), "shoots", flush=True)
    kinds.append((trees.joined(f"olive {k}", [bole, wood]), tips))
shoot = olives.shoots(r)

rows = [(-3.9, 6.6, 0.4, 1.1, 2), (5.6, 9.6, 2.2, 1.0, 0), (-8.6, 14.5, 4.1, 1.0, 1), (10.8, 17.5, 1.0, 1.05, 2), (-3.4, 24.0, 5.2, 0.95, 4)]
for i in range(-22, 23):
    for j in range(0, 30):
        x, y = i * 9.4 + (j % 2) * 4.7 + r.normal(0, 1.0), 26 + j * 8.6 + r.normal(0, 1.0)
        if abs(x) > y * 0.72 + 6 or min(np.hypot(x - a, y - b) for a, b, *_ in rows) < 6.5 or np.hypot(x - 7.5, y - 47) < 9 or (0 < x < 9 and y < 47):
            continue
        rows.append((x, y, r.uniform(0, 6), r.uniform(0.8, 1.1), int(r.integers(5))))
points, ways, sizes = [], [], []
for x, y, turn, size, k in rows:
    tree, tips = kinds[k]
    z = float(land(x, y)) - 0.06
    woods.put(woods.again(tree), x, y, z, turn, size)
    share = 1.0 if y < 30 else 0.55 if y < 80 else 0.22
    p, d = (np.array([t[i] for t in tips]) for i in (0, 1))
    some = r.uniform(size=len(p)) < share
    c, s = np.cos(turn), np.sin(turn)
    spin = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
    points.append(p[some] * size @ spin + [x, y, z])
    ways.append(d[some] @ spin)
    sizes.append(size * r.uniform(0.8, 1.2, some.sum()) / share**0.5)
flowers.grown("olive leaves", shoot, np.concatenate(points), np.concatenate(ways), np.concatenate(sizes), r)
print(len(rows), "trees", sum(map(len, points)), "shoots", flush=True)

# walls of the stones that were in the field, and the hut that was built of them
stones = [o for a in ("namaqualand_stones_01", "namaqualand_boulders_01") for o in woods.every(a, "") if o.type == "MESH" and max(o.dimensions) > 0.04]
for material in {s.material for o in stones for s in o.material_slots if s.material}:
    woods.regrade(material, 1.05, 0.30, (1.0, 0.97, 0.90), 0.3)
print("stones", [(o.name, tuple(round(v, 2) for v in o.dimensions)) for o in stones], flush=True)
blocks = olives.evened(stones)
olives.wall(r, blocks, [(-34, 31), (-14, 33.5), (-3, 36), (1.6, 37)], land)
olives.wall(r, blocks, [(5.0, 38.5), (14, 40.5), (24, 40), (48, 42)], land)
lime = woods.surface("red_laterite_soil_stones", 3.0, 1.0, 0.0, bump=0.012)
mix = next(n for n in lime.node_tree.nodes if n.type == "MIX")
mix.blend_type, [i for i in mix.inputs if i.type == "RGBA"][1].default_value = "MIX", (0.66, 0.63, 0.57, 1)
mix.inputs[0].default_value = 0.86
dark = bpy.data.materials.new("inside")
dark.use_nodes = True
dark.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.05, 0.045, 0.04, 1)
olives.trullo(r, blocks, 7.5, 47, float(land(7.5, 47)), lime, dark)

# what grows in the turned earth: thin new grass and a few daisies near the wall and the trunks, bare soil down the middle
near = np.array([(a, b) for a, b, *_ in rows])
gap = lambda x, y: np.hypot(np.asarray(x)[:, None] - near[None, :, 0], np.asarray(y)[:, None] - near[None, :, 1]).min(1)  # noqa: E731
tuft, broad = m.leaves("grass_medium_02", hue=0.50, sat=0.8, value=1.5, through=0.4), m.leaves("grass_bermuda_01", hue=0.50, sat=0.85, value=1.4)
daisy = m.leaves("flower_ursinia", patches=False, petals=((1.05, 1.02, 0.96), 1.12), vary=0.4, value=1.3, through=0.3)
patches = m.soft(14, 5)
for start, end, wide, lod, thin_ in ((1.3, 10, 0.5, 0, 1.0), (10, 45, 1.4, 1, 0.8), (45, 200, 4.0, 2, 0.5)):
    x, y = m.places(start, end, wide * 1.1, HALF, wide)
    chance = np.clip(0.55 * np.exp(-((gap(x, y) - 0.9) / 1.3) ** 2) + 0.42 * (m.over(patches, x, y, 26) - 0.15), 0, 0.9)
    ok = (rng.uniform(size=len(x)) < chance) & (gap(x, y) > 0.5)
    mixes = [(m.plants("grass_medium_02", r"02_[cde]$"), tuft, 6 * thin_, 0.35, 0.8, 0.6), (m.plants("grass_bermuda_01", r"01_medium"), broad, 70 * thin_, 0.9, 1.9, 0.5), (m.plants("flower_ursinia", "_[abcd]_LOD" + str(lod)), daisy, 2.5 * thin_, 0.35, 0.65, 0.9)]
    m.spread(f"weeds {lod}", [m.patch("weeds", mixes, wide, seed=k, fades=True) for k in range(3)], x[ok], y[ok], land, 1.0, None, 0.01, wide=wide * 0.7)
fallen = [o for o in shoot]
woods.strew("pebbles", blocks, land, 2600, (-26, 26, 1.6, 40), (0.012, 0.07), None, None, 0.005, 0.5)
woods.strew("prunings", fallen, land, 420, (-14, 14, 2.0, 24), (0.7, 1.1), None, lambda x, y: np.exp(-(gap(x, y) / 3.0) ** 2), -0.01, 1.5)

if light == "night":
    woods.evening((0.018, 0.022, 0.052), (0.105, 0.060, 0.078), (3, 0, 42, (0.075, 0.036, 0.018)), (3.2, 7.2, 0.5, (1.9, 1.05, 0.33), 0.32, (1, 0.72, 0.42)))  # a gold moon, just up
else:
    kit.sky("qwantani_afternoon_puresky", 72, 44, 0.0, (1, 1, 1), 1.0)
    woods.lamp(72, 44, 60, (1, 0.93, 0.82), 0.5)
woods.corner()
woods.steady()
woods.lens(HALF, 9, 2.8)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
