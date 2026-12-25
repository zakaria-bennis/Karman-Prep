"""The plain below Ostuni in Puglia, Italy, from the last rise before it: a million olive trees in rows on red earth, dry stone
walls between the fields, and the Adriatic a thin line behind them; at sunrise the sun low over the water.
The land is the measured one (NASA SRTM, by way of AWS Terrain Tiles, public domain).

    python scripts/dev/places/assets.py 2k bark_willow_02 red_laterite_soil_stones leafy_grass namaqualand_stones_01 namaqualand_boulders_01 \\
        grass_medium_02 grass_bermuda_01 kloppenheim_06_puresky industrial_sunset_puresky
    python scripts/dev/woods-survey.py
    python scripts/dev/olive-grove-scene.py day /tmp/day.exr 2560 1600 192      (then night, and PLACE_DUSK=1 for plate.py)
"""
import importlib
import importlib.util
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import Voronoi, cKDTree

here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)


def beside(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(here, f"woods-{name}.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


trees, flowers, olives, banyan = beside("trees"), beside("flowers"), beside("olives"), beside("banyan")
flowers.trees = banyan.trees = trees
olives.trees, olives.flowers = trees, flowers
woods, bpy = trees.woods, trees.bpy
kit, rng = woods.kit, woods.rng
m = importlib.import_module("meadows-kit")

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
# metres east and north of the middle of the survey, the bearing, how far the camera looks down, half its width, metres up
SPOTS = {"a": (1200, 0, 30, -5.5, 27.0, 26.0), "b": (300, 300, 25, -4.0, 22.0, 34.0), "c": (-2500, 1700, 40, -7.0, 30.0, 22.0)}
SPOT = SPOTS[os.environ.get("PLACE_SPOT", "a")]
PITCH, HALF, EYE = SPOT[3:]
kit.start()
r = np.random.default_rng(23)
survey = np.load(f"{kit.ASSETS}/survey/ostuni.npz")
TRUE, STEP, ROW, COL = gaussian_filter(survey["land"], 1.2), float(survey["step"]), float(survey["row"]), float(survey["col"])
SIN, COS = np.sin(np.radians(SPOT[2])), np.cos(np.radians(SPOT[2]))
soft = m.soft(14, 5)


def land(x, y):
    x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
    e, n = SPOT[0] + SIN * y + COS * x, SPOT[1] + COS * y - SIN * x
    z = map_coordinates(TRUE, [ROW - n / STEP, COL + e / STEP], order=3, mode="nearest", prefilter=False)
    return z + m.over(soft, x, y, 700) * 0.5 - BASE


BASE = 0.0
BASE = float(land(np.zeros(1), np.zeros(1))[0])

# the fields: each has rows of its own, planted by another hand in another century; some are ploughed, some left to grass, some empty
seeds = np.concatenate([r.uniform((-900, -60), (900, 1700), (150, 2)), r.uniform((-8000, 1700), (8000, 12000), (2600, 2))])
tree_ = cKDTree(seeds)
turn, gap = r.normal(0.35, 0.45, len(seeds)), r.uniform(8.2, 11.5, len(seeds))
kind = r.choice(3, len(seeds), p=(0.58, 0.30, 0.12))  # ploughed, grass between the rows, no trees
full = np.where(kind == 2, 0.0, r.choice([0.97, 0.9, 0.7], len(seeds), p=(0.6, 0.3, 0.1)))
tint = r.uniform(0, 1, len(seeds))


def field(x, y):
    """Which field a point is in, and how many metres from its border."""
    d, i = tree_.query(np.stack([np.ravel(x), np.ravel(y)], -1), 2)
    apart = np.linalg.norm(seeds[i[:, 0]] - seeds[i[:, 1]], axis=1)
    return i[:, 0].reshape(np.shape(x)), ((d[:, 1] ** 2 - d[:, 0] ** 2) / 2 / apart).reshape(np.shape(x))


ahead, across = np.meshgrid(np.concatenate([np.geomspace(1, 300, 260), np.geomspace(302, 9500, 1500)]), np.linspace(-1, 1, 1300), indexing="ij")
side = across * (ahead * np.tan(np.radians(HALF)) * 1.15 + 5)
which, border = field(side, ahead)
c, s = np.cos(turn[which]), np.sin(turn[which])
turf = m.sheet("land", side, ahead, land(side, ahead), [("grown", np.clip((kind[which] == 1) * 0.85 + (kind[which] == 2) * 0.5 + np.clip(1 - border / 2.5, 0, 1), 0, 1)), ("dry", (kind[which] == 2).astype(float)), ("tint", tint[which]), ("far", np.clip(ahead / 700, 0, 1)), ("across", side * c + ahead * s)])
p = m.Paint("land")
here = p.node("ShaderNodeNewGeometry").outputs["Position"]
tufts, clumps, wide = (p.node("ShaderNodeTexNoise", here, None, k, 6.0).outputs[0] for k in (1.1, 0.15, 0.018))
earth = p.mix(p.number("tint"), (0.150, 0.068, 0.042, 1), (0.215, 0.122, 0.080, 1))
scan = p.tone(p.scan("red_laterite_soil_stones", "diff", 6), 0.5, 0.62, 0.55)
earth = p.mix(p.ramp(p.number("far"), (0.0, 0.7), (0.5, 0.15)), earth, scan)
earth = p.mix(1.0, earth, p.ramp(p.sum("ADD", p.sum("MULTIPLY", tufts, 0.5), p.sum("MULTIPLY", clumps, 0.5)), (0.36, (0.72, 0.70, 0.68)), (0.5, (1.0, 1.0, 1.0)), (0.64, (1.22, 1.20, 1.16))), "MULTIPLY")
furrow = p.sum("SINE", p.sum("MULTIPLY", p.number("across"), 5.2))  # the plough's lines, every 1.2 m
earth = p.mix(1.0, earth, p.ramp(p.sum("ADD", 0.5, p.sum("MULTIPLY", furrow, 0.5)), (0.0, (0.93, 0.92, 0.92)), (1.0, (1.04, 1.04, 1.04))), "MULTIPLY")
green = p.mix(clumps, (0.055, 0.068, 0.026, 1), (0.135, 0.125, 0.058, 1))
green = p.mix(p.number("dry"), green, (0.300, 0.235, 0.110, 1))
much = p.sum("ADD", p.sum("MULTIPLY", p.number("grown"), 1.25), p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", clumps, 0.5), 2.2), p.sum("MULTIPLY", p.sum("SUBTRACT", tufts, 0.5), 1.8)))
p.put(p.mix(p.ramp(much, (0.42, 0.0), (0.75, 1.0)), earth, green), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", 0.6)
bump.inputs["Distance"].default_value = 0.25
p.put(p.sum("ADD", p.sum("MULTIPLY", furrow, 0.15), tufts), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# five trees, each whole in one mesh: a twisted bole, its limbs, and a hundred thousand leaves, dark above and silver beneath
bark = olives.boxed(woods.surface("bark_willow_02", 0.9, 0.80, 0.34, (1.0, 0.96, 0.91), bump=0.02, own=0.15))
thin = woods.surface("bark_willow_02", 0.9, 0.75, 0.32, (1.0, 0.96, 0.91), bump=0.01, uv=True)
silver, crowns = olives.silver(), []
for k, (wide_, fork, limbs, size) in enumerate(((0.62, 1.5, 3, 2.2), (0.50, 1.7, 3, 2.3), (0.74, 1.3, 4, 2.1), (0.42, 1.6, 3, 2.2), (0.56, 1.2, 3, 2.0))):
    bole, ends = olives.trunk(f"olive trunk {k}", 30 + k, wide_, fork, limbs, bark, voxel=0.05)
    wood, tips = olives.crown(f"olive wood {k}", 30 + k, ends, thin, size)
    at, way = (np.array([q[i] for q in tips]) for i in (0, 1))
    many = int(150000 / len(at))
    at, way = np.repeat(at, many, 0), np.repeat(way, many, 0)
    n = len(at)
    root = at + way * r.uniform(-0.05, 0.26, (n, 1)) + r.normal(0, 0.05, (n, 3))
    long = way * 0.6 + r.normal(0, 0.55, (n, 3))
    long /= np.linalg.norm(long, axis=1)[:, None]
    flat = np.cross(long, np.array([0, 0, 1.0]) + r.normal(0, 0.45, (n, 3)))
    flat /= np.linalg.norm(flat, axis=1)[:, None]
    size_ = r.uniform(0.045, 0.080, (n, 1))
    v = np.stack([root, root + long * size_ * 0.5 + flat * size_ * 0.13, root + long * size_, root + long * size_ * 0.5 - flat * size_ * 0.13], 1).reshape(-1, 3)
    tone = np.repeat(np.array([0.125, 0.140, 0.100]) * r.uniform(0.7, 1.5, (n, 1)), 4, 0)
    leafy = flowers.painted(f"olive leaves {k}", [(v, np.arange(4 * n).reshape(-1, 4), tone)], silver)
    crowns.append(trees.joined(f"olive {k}", [bole, wood, leafy]))
    print("olive", k, len(tips), "shoots", n, "leaves", flush=True)

x, y = [], []
edge = np.tan(np.radians(HALF)) * 1.12
for i in range(len(seeds)):
    if not full[i] or seeds[i, 1] > 11500 or abs(seeds[i, 0]) > seeds[i, 1] * edge + 260:
        continue
    reach = 150 if seeds[i, 1] < 1700 else 260
    u, v = np.meshgrid(np.arange(-reach, reach, gap[i]), np.arange(-reach, reach, gap[i]))
    u, v = u + r.normal(0, 0.5, u.shape), v + r.normal(0, 0.5, v.shape)
    a, b = seeds[i, 0] + u * np.cos(turn[i]) - v * np.sin(turn[i]), seeds[i, 1] + u * np.sin(turn[i]) + v * np.cos(turn[i])
    f, d = field(a, b)
    ok = (f == i) & (d > 2.5) & (r.uniform(size=a.shape) < full[i]) & (b > 60) & (np.abs(a) < b * edge + 15)
    x.append(a[ok]), y.append(b[ok])
x, y = np.concatenate(x), np.concatenate(y)
shore = land(x, y) + BASE > 2.5
x, y = x[shore], y[shore]
z = land(x, y)
kit.scatter("olives", crowns, np.stack([x, y, z - 0.08], -1), np.clip(r.normal(0.95, 0.16, len(x)), 0.45, 1.35), [1] * 5, 0.03)
print(len(x), "olive trees, the nearest", round(float(y.min())), "m off", flush=True)

# the walls between the fields, of the stones that were in them
stones = [o for a in ("namaqualand_stones_01", "namaqualand_boulders_01") for o in woods.every(a, "") if o.type == "MESH" and max(o.dimensions) > 0.04]
for material in {s_.material for o in stones for s_ in o.material_slots if s_.material}:
    woods.regrade(material, 1.05, 0.30, (1.0, 0.97, 0.90), 0.3)
blocks = olives.evened(stones)
net, line = Voronoi(seeds), []
for a, b in net.ridge_vertices:
    if a >= 0 and b >= 0:
        q, w = net.vertices[a], net.vertices[b]
        if 40 < (q[1] + w[1]) / 2 < 1500 and np.hypot(*(q - w)) < 600 and r.uniform() < 0.75:
            t_ = np.arange(0, 1, 0.26 / np.hypot(*(q - w)))[:, None]
            line.append(q + (w - q) * t_ + 1.2 * np.sin(t_ * np.hypot(*(q - w)) / 19) * np.array([[1, 0.4]]) * np.sin(np.pi * t_))
line = np.repeat(np.concatenate(line), 3, 0)
line = line[(line[:, 1] > 40) & (np.abs(line[:, 0]) < line[:, 1] * edge + 5)]
high = np.tile([0.12, 0.40, 0.66], len(line) // 3 + 1)[: len(line)]
line = line + r.normal(0, 0.10, line.shape)
kit.scatter("walls", blocks, np.stack([line[:, 0], line[:, 1], land(line[:, 0], line[:, 1]) + high + r.normal(0, 0.05, len(line))], -1), r.uniform(0.26, 0.46, len(line)), [1] * len(blocks), 0.9)

broad, tuft = m.leaves("grass_bermuda_01", hue=0.485, sat=0.6, value=1.0), m.leaves("grass_medium_02", hue=0.485, sat=0.6, value=1.0, through=0.3)
weeds = lambda: [(m.plants("grass_medium_02", r"02_[cde]$"), tuft, 5, 0.5, 1.1, 0.6), (m.plants("grass_bermuda_01", r"01_medium"), broad, 40, 1.0, 2.2, 0.5)]  # noqa: E731


def grown(x, y):
    f, d = field(x, y)
    return r.uniform(size=len(x)) < np.where(kind[f] > 0, 0.8, 0.10) + (d < 2) * 0.6


m.carpet("weeds", ((25, 150, 2.6, 3, weeds),), land, EYE, HALF, grown, vary=0.4)
banyan.water(-BASE, (-40000, 40000, 3000, 58000), (0.006, 0.030, 0.050), 0.20)

if light == "night":
    # the sun just up, half behind the bar of cloud over the sea: it reaches the crowns from the right, and the walls
    m.photographed("industrial_sunset_puresky", -24, 5.2, 4.4, (1, 0.52, 0.26), 0.34, face=0.536, shown=0.8, angle=1.4)
    # but not the sea, where its image would be one white block: the sky's own glow lies there
    dark = bpy.data.collections.new("no sun")
    dark.objects.link(bpy.data.objects["water"])
    dark.collection_objects[0].light_linking.link_state = "EXCLUDE"
    bpy.data.objects["sun"].light_linking.receiver_collection = dark
    woods.milk(6500, (-45000, 45000, -40, 57000, -BASE - 5, 420), (0.170, 0.108, 0.092))
else:
    kit.sky("kloppenheim_06_puresky", 95, 38, 0.0, (1, 1, 1), 0.9)
    woods.lamp(95, 38, 9, (1, 0.94, 0.84), 8)  # a thin veil of cloud before the sun: shadows, but no hard ones
    woods.milk(15000, (-45000, 45000, -40, 57000, -BASE - 5, 420), (0.42, 0.49, 0.56))
woods.corner()
woods.steady()
kit.render(out, width, height, samples, EYE, PITCH, HALF)
