"""The plain below Ostuni in Puglia, Italy, from the hill above it: olive trees in rows on red, stony and grassy fields, dry stone
walls, a white track, a few old farmhouses, and the Adriatic a thin line behind them; at sunrise the sun low over the water.
The land is the measured one (NASA SRTM, by way of AWS Terrain Tiles, public domain).

    python scripts/dev/places/assets.py 2k bark_willow_02 red_laterite_soil_stones namaqualand_stones_01 namaqualand_boulders_01 \\
        grass_medium_02 grass_bermuda_01 kloppenheim_06_puresky industrial_sunset_puresky
    python scripts/dev/woods-survey.py
    python scripts/dev/olive-grove-scene.py day /tmp/day.exr 2560 1600 192      (then night, and PLACE_DUSK=1 for plate.py)
"""
import importlib
import importlib.util
import os
import sys

import numpy as np
from scipy.ndimage import binary_fill_holes, gaussian_filter, label, map_coordinates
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
SPOTS = {"a": (1200, 0, 30, -5.5, 27.0, 64.0), "b": (300, 300, 25, -4.0, 22.0, 34.0), "c": (-2500, 1700, 40, -7.0, 30.0, 22.0)}
SPOT = SPOTS[os.environ.get("PLACE_SPOT", "a")]
PITCH, HALF, EYE = SPOT[3:]
kit.start()
r = np.random.default_rng(23)
survey = np.load(f"{kit.ASSETS}/survey/ostuni.npz")
TRUE, STEP, ROW, COL = gaussian_filter(survey["land"], 1.2), float(survey["step"]), float(survey["row"]), float(survey["col"])
SIN, COS = np.sin(np.radians(SPOT[2])), np.cos(np.radians(SPOT[2]))
soft = m.soft(14, 5)
# the sea is one: what the survey shows of specks and shoals in it is noise, and lies on its bed
wet, _ = label(TRUE < 1.4)
SEA = binary_fill_holes(wet == np.bincount(wet[wet > 0]).argmax())
TRUE = np.where(SEA, np.minimum(TRUE, -4), np.maximum(TRUE, 1.6))


def land(x, y):
    x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
    e, n = SPOT[0] + SIN * y + COS * x, SPOT[1] + COS * y - SIN * x
    z = map_coordinates(TRUE, [ROW - n / STEP, COL + e / STEP], order=3, mode="nearest", prefilter=False)
    z = z + m.over(soft, x, y, 700) * 0.5
    return np.where(z < 1.2, z - (1.2 - z) * 9, z) - BASE  # the survey's sea lies at 0, as ours does: its bed must not poke through


BASE = 0.0
BASE = float(land(np.zeros(1), np.zeros(1))[0])
level = lambda x, y: float(land([x], [y])[0])  # noqa: E731

# the fields: each has rows of its own, planted by another hand in another century; some are ploughed, some left to grass, some empty
seeds = np.concatenate([r.uniform((-900, -60), (900, 1700), (150, 2)), r.uniform((-8000, 1700), (8000, 12000), (2600, 2))])
tree_ = cKDTree(seeds)
turn, gap = r.normal(0.35, 0.45, len(seeds)), r.uniform(7.0, 11.5, len(seeds))
kind = r.choice(3, len(seeds), p=(0.46, 0.44, 0.10))  # ploughed, grass between the rows, no trees
full = np.where(kind == 2, 0.0, r.choice([0.97, 0.9, 0.7], len(seeds), p=(0.6, 0.3, 0.1)))
tint = r.uniform(0, 1, len(seeds))
old = np.clip(r.normal(1.0, 0.16, len(seeds)), 0.6, 1.3)  # one farmer's trees are of one age


def field(x, y):
    """Which field a point is in, and how many metres from its border."""
    d, i = tree_.query(np.stack([np.ravel(x), np.ravel(y)], -1), 2)
    apart = np.linalg.norm(seeds[i[:, 0]] - seeds[i[:, 1]], axis=1)
    return i[:, 0].reshape(np.shape(x)), ((d[:, 1] ** 2 - d[:, 0] ** 2) / 2 / apart).reshape(np.shape(x))


# a white track winds down from the hill, and another crosses it
def tracks(x, y):
    """How many metres a point is from the middle of each."""
    down = -78 + 0.30 * (y - 170) + 44 * np.sin((y - 170) / 150)
    over = 690 + 0.12 * x + 55 * np.sin(x / 230 + 1)
    return (x - down) / np.sqrt(1 + (0.30 + 0.293 * np.cos((y - 170) / 150)) ** 2), (y - over) / np.sqrt(1 + (0.12 + 0.239 * np.cos(x / 230 + 1)) ** 2)


FARMS = [(150, 655, 0.5), (-250, 760, -0.2), (420, 1010, 0.9), (-560, 1290, 0.3), (60, 1500, 1.2), (820, 1750, 0.1), (-1050, 2300, 0.6), (330, 2500, 0.4)]


def free(x, y):
    a, b = tracks(x, y)
    ok = (np.abs(a) > 5.5) & (np.abs(b) > 5.0)
    for p, q, _ in FARMS:
        ok &= np.hypot(x - p, y - q) > 24
    return ok


# where the trees stand: in rows, a few missing
x, y, age = [], [], []
edge = np.tan(np.radians(HALF)) * 1.12
for i in range(len(seeds)):
    if not full[i] or seeds[i, 1] > 11500 or abs(seeds[i, 0]) > seeds[i, 1] * edge + 260:
        continue
    reach = 150 if seeds[i, 1] < 1700 else 260
    u, v = np.meshgrid(np.arange(-reach, reach, gap[i]), np.arange(-reach, reach, gap[i]))
    u, v = u + r.normal(0, 0.5, u.shape), v + r.normal(0, 0.5, v.shape)
    a, b = seeds[i, 0] + u * np.cos(turn[i]) - v * np.sin(turn[i]), seeds[i, 1] + u * np.sin(turn[i]) + v * np.cos(turn[i])
    f, d = field(a, b)
    ok = (f == i) & (d > 2.5) & (r.uniform(size=a.shape) < full[i]) & (b > 100) & (np.abs(a) < b * edge + 40) & free(a, b)
    ok &= m.over(soft, a, b, 190) < 1.15  # and here and there a few together
    x.append(a[ok]), y.append(b[ok]), age.append(np.full(ok.sum(), old[i]))
x, y, age = np.concatenate(x), np.concatenate(y), np.concatenate(age)
shore = land(x, y) + BASE > 2.5
x, y, age = x[shore], y[shore], age[shore]
z = land(x, y)
feet = cKDTree(np.stack([x, y], -1))

ahead, across = np.meshgrid(np.concatenate([np.geomspace(55, 700, 1000), np.geomspace(702, 9500, 1000)]), np.linspace(-1, 1, 1250), indexing="ij")
side = across * (ahead * np.tan(np.radians(HALF)) * 1.15 + 5)
which, border = field(side, ahead)
c, s = np.cos(turn[which]), np.sin(turn[which])
lane, cross = tracks(side, ahead)
yard = np.min([np.hypot(side - p, ahead - q) for p, q, _ in FARMS], 0)
turf = m.sheet("land", side, ahead, land(side, ahead), [
    ("grown", np.clip(0.10 + (kind[which] == 1) * (0.45 + 0.4 * tint[which]) + (kind[which] == 2) * 0.36 + 0.42 * np.clip(1.2 - border / 2.6, 0, 1), 0, 1)),
    ("dry", np.where(kind[which] == 2, 1.0, (kind[which] == 1) * np.clip(1.6 * (tint[which] * 7.31 % 1) - 0.75, 0, 0.8))), ("tint", tint[which]), ("stony", (tint[which] * 13.7) % 1),
    ("far", np.clip(ahead / 700, 0, 1)), ("across", side * c + ahead * s - seeds[which, 0] * c - seeds[which, 1] * s), ("gap", gap[which]),
    ("foot", np.exp(-((feet.query(np.stack([side, ahead], -1))[0] / 2.1) ** 2))), ("lane", np.minimum(np.abs(lane), np.abs(cross))), ("yard", yard)])
p = m.Paint("land")
here = p.node("ShaderNodeNewGeometry").outputs["Position"]
tufts, clumps, wide = (p.node("ShaderNodeTexNoise", here, None, k, 6.0).outputs[0] for k in (1.1, 0.15, 0.018))
# red earth, brown earth, and the pale kind that is half limestone
earth = p.ramp(p.number("tint"), (0.0, (0.118, 0.073, 0.053)), (0.35, (0.150, 0.100, 0.076)), (0.65, (0.158, 0.120, 0.092)), (1.0, (0.245, 0.204, 0.158)))
scan = p.tone(p.scan("red_laterite_soil_stones", "diff", 6), 0.5, 0.48, 0.55)
earth = p.mix(p.ramp(p.number("far"), (0.0, 0.5), (0.8, 0.12)), earth, scan)
earth = p.mix(1.0, earth, p.ramp(p.sum("ADD", p.sum("MULTIPLY", tufts, 0.5), p.sum("MULTIPLY", clumps, 0.5)), (0.36, (0.55, 0.55, 0.56)), (0.5, (1.0, 1.0, 1.0)), (0.64, (1.45, 1.46, 1.45))), "MULTIPLY")
earth = p.mix(1.0, earth, p.ramp(wide, (0.35, (0.78, 0.77, 0.77)), (0.65, (1.22, 1.23, 1.25))), "MULTIPLY")
# limestone the size of a fist, too small and too many to lay one by one: thick in some fields, in drifts
chips = p.node("ShaderNodeTexVoronoi", here, None, 2.6)
pale = p.sum("MULTIPLY", p.ramp(chips.outputs[0], (0.16, 1.0), (0.30, 0.0)), p.ramp(p.sum("ADD", p.sum("MULTIPLY", p.number("stony"), 0.9), p.sum("SUBTRACT", clumps, 0.5)), (0.42, 0.0), (0.85, 1.0)))
earth = p.mix(pale, earth, p.mix(chips.outputs[1], (0.30, 0.25, 0.19, 1), (0.52, 0.47, 0.40, 1)))
# the plough's lines, every 0.9 m: never quite straight, washed out here and there, and not in every field
worn = p.sum("MULTIPLY", p.ramp(clumps, (0.40, 0.15), (0.60, 1.0)), p.ramp(p.number("tint"), (0.20, 1.0), (0.80, 0.25)))
furrow = p.sum("MULTIPLY", worn, p.sum("SINE", p.sum("ADD", p.sum("MULTIPLY", p.number("across"), 7.0), p.sum("ADD", p.sum("MULTIPLY", clumps, 7.0), p.sum("MULTIPLY", tufts, 2.6)))))
earth = p.mix(1.0, earth, p.ramp(p.sum("ADD", 0.5, p.sum("MULTIPLY", furrow, 0.5)), (0.0, (0.80, 0.79, 0.79)), (1.0, (1.12, 1.12, 1.12))), "MULTIPLY")
green = p.mix(p.sum("ADD", p.sum("MULTIPLY", clumps, 0.6), p.sum("MULTIPLY", wide, 0.4)), (0.040, 0.056, 0.022, 1), (0.102, 0.108, 0.056, 1))
green = p.mix(p.number("dry"), green, (0.205, 0.180, 0.128, 1))
litter = p.mix(tufts, (0.050, 0.038, 0.024, 1), (0.150, 0.125, 0.075, 1))
earth = p.mix(p.ramp(p.sum("ADD", p.number("foot"), p.sum("MULTIPLY", p.sum("SUBTRACT", tufts, 0.5), 1.1)), (0.22, 0.0), (0.62, 0.85)), earth, litter)
much = p.sum("ADD", p.sum("ADD", p.sum("MULTIPLY", p.number("grown"), 1.25), p.sum("MULTIPLY", p.number("foot"), 0.30)), p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", clumps, 0.5), 2.6), p.sum("MULTIPLY", p.sum("SUBTRACT", tufts, 0.5), 2.2)))
skin = p.mix(p.ramp(much, (0.50, 0.0), (0.66, 1.0)), earth, green)
# wheels pass between the rows, twice a year, and in the middle of the field
row = p.sum("MULTIPLY", p.sum("ABSOLUTE", p.sum("SUBTRACT", p.sum("FRACT", p.sum("DIVIDE", p.number("across"), p.number("gap"))), 0.5)), p.number("gap"))
wheel = lambda off, w: p.ramp(p.sum("ABSOLUTE", p.sum("SUBTRACT", off, 0.85)), (0.0, 1.0), (w, 0.0))  # noqa: E731
skin = p.mix(p.sum("MULTIPLY", p.sum("MULTIPLY", wheel(row, 0.32), p.ramp(p.number("stony"), (0.45, 0.0), (0.55, 0.55))), p.ramp(clumps, (0.35, 0.2), (0.55, 1.0))), skin, p.mix(0.45, earth, (0.30, 0.22, 0.15, 1)))
# the track: crushed limestone, two bare lines and a little grass between them
road = p.mix(tufts, (0.27, 0.225, 0.17, 1), (0.46, 0.41, 0.335, 1))
road = p.mix(p.sum("MULTIPLY", p.ramp(p.number("lane"), (0.25, 1.0), (0.55, 0.0)), p.ramp(tufts, (0.42, 0.0), (0.55, 0.8))), road, green)
ragged = p.sum("ADD", p.number("lane"), p.sum("MULTIPLY", p.sum("SUBTRACT", tufts, 0.5), 2.2))
skin = p.mix(p.ramp(p.sum("DIVIDE", ragged, 10.0), (0.12, 1.0), (0.17, 0.0)), skin, road)
skin = p.mix(p.ramp(p.sum("DIVIDE", p.sum("ADD", p.number("yard"), p.sum("MULTIPLY", p.sum("SUBTRACT", clumps, 0.5), 26)), 40.0), (0.36, 0.8), (0.52, 0.0)), skin, road)
p.put(skin, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", 0.7)
bump.inputs["Distance"].default_value = 0.25
p.put(p.sum("ADD", p.sum("ADD", p.sum("MULTIPLY", furrow, 0.30), tufts), p.sum("MULTIPLY", pale, 0.35)), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)
del side, ahead, across, which, border, c, s, lane, cross, yard

# The trees. A real crown is a heap of dense domes, dark at heart, each shoot of it a spray of its own that points out and up.
bark = olives.boxed(woods.surface("bark_willow_02", 0.9, 0.55, 0.34, (1.0, 0.96, 0.91), bump=0.02, own=0.15))
thin = woods.surface("bark_willow_02", 0.9, 0.52, 0.32, (1.0, 0.96, 0.91), bump=0.01, uv=True)


def own(material, low, high, hue):
    """Every tree has a tone of its own: laid between the leaf's colour and the light."""
    q = m.Paint("", material)
    each = q.node("ShaderNodeObjectInfo").outputs["Random"]
    other = q.sum("FRACT", q.sum("MULTIPLY", each, 7.13))
    for n in list(q.t.nodes):
        if n.type in ("BSDF_PRINCIPLED", "BSDF_TRANSLUCENT") and n.inputs[0].links:
            socket = n.inputs[0]
            was = socket.links[0].from_socket
            q.put(q.node("ShaderNodeHueSaturation", q.sum("ADD", 0.5 - hue, q.sum("MULTIPLY", other, hue * 2)), 1.0, q.sum("ADD", low, q.sum("MULTIPLY", each, high - low)), 1.0, was).outputs[0], socket)
    return material


silver = olives.silver()
for n in silver.node_tree.nodes:
    if n.type == "MIX":
        next(i for i in list(n.inputs)[::-1] if i.type == "RGBA").default_value = (0.215, 0.245, 0.165, 1)  # the pale side, in their own shade
own(silver, 0.72, 1.35, 0.022)
glossy = own(flowers.silk("carob leaf", 0.2, 0.4), 0.7, 1.2, 0.015)


def crown(name, lobes, ends, leaf, tone, close=95, long=0.36, blade=0.078, thick=0.30, holes=0.2):
    """Shoots over `lobes` (middle, radius: n x 4), `close` to the square metre, about 20 leaves on each, each as wide as two real ones: from the hill none is seen by itself; and the limbs that carry them."""
    at, way, deep = [], [], []
    for k, (cx, cy, cz, rad) in enumerate(lobes):
        n = int(close * 4 * np.pi * rad * rad * 1.35)
        d = r.normal(size=(n, 3))
        d /= np.linalg.norm(d, axis=1)[:, None]
        inner = r.uniform(size=n) ** 1.5 * 0.62
        # lumps within the lumps, and hollows where nothing grows
        lump = sum(np.sin(d @ w * f + o) for w, f, o in ((r.normal(size=3), 2.2, r.uniform(0, 6)), (r.normal(size=3), 3.6, r.uniform(0, 6)), (r.normal(size=3), 5.5, r.uniform(0, 6)))) / 3
        q = np.array([cx, cy, cz]) + d * (rad * (1 - inner) * (1 + 0.16 * lump))[:, None] * [1, 1, 0.86]
        ok = (lump > np.quantile(lump, holes)) | (inner > 0.35)
        ok &= r.uniform(size=n) < np.clip(1.15 + d[:, 2] * 0.75, 0.25, 1)  # open from below
        for j, (ox, oy, oz, other) in enumerate(lobes):
            if j != k:
                ok &= np.linalg.norm(q - [ox, oy, oz], axis=1) > other * 0.72
        at.append(q[ok]), way.append(d[ok] * 0.85 + [0, 0, 0.42] + r.normal(0, 0.33, (ok.sum(), 3))), deep.append(inner[ok])
    at, way, deep = np.concatenate(at), np.concatenate(way), np.concatenate(deep)
    n, many = len(at), 20
    way /= np.linalg.norm(way, axis=1)[:, None]
    reach = long * r.uniform(0.7, 1.25, n) * np.where(r.uniform(size=n) < 0.09, r.uniform(1.5, 2.6, n), 1) * (1 - 0.4 * deep)
    t = np.tile(np.linspace(0.06, 1, many), n)
    bend = np.stack([r.normal(0, 0.25, n), r.normal(0, 0.25, n), r.uniform(-0.55, 0.05, n)], -1)  # and its tip hangs
    who = np.repeat(np.arange(n), many)
    root = at[who] + (way[who] * t[:, None] + bend[who] * (t**2)[:, None]) * reach[who, None]
    along = way[who] + bend[who] * 2 * t[:, None]
    along /= np.linalg.norm(along, axis=1)[:, None]
    out_ = np.cross(along, r.normal(size=(n * many, 3)))
    out_ /= np.linalg.norm(out_, axis=1)[:, None] + 1e-9
    leaf_way = along * 0.75 + out_ * 0.75
    flat = np.cross(leaf_way, np.array([0, 0, 1.0]) + r.normal(0, 0.45, (n * many, 3)))
    flat /= np.linalg.norm(flat, axis=1)[:, None] + 1e-9
    size_ = blade * r.uniform(0.75, 1.25, (n * many, 1)) * (1 - 0.35 * t[:, None] ** 3)
    v = np.stack([root, root + leaf_way * size_ * 0.5 + flat * size_ * thick / 2, root + leaf_way * size_, root + leaf_way * size_ * 0.5 - flat * size_ * thick / 2], 1).reshape(-1, 3)
    shade = np.array(tone) * (r.uniform(0.72, 1.32, n) * (1.12 - 1.15 * deep))[:, None]
    leafy = flowers.painted(f"{name} leaves", [(v, np.arange(4 * n * many).reshape(-1, 4), np.repeat(shade[who] * r.uniform(0.85, 1.15, (n * many, 1)), 4, 0))], leaf)
    tubes = []
    for cx, cy, cz, rad in lobes:
        goal = np.array([cx, cy, cz])
        start, _, wide_ = min(ends, key=lambda e: np.linalg.norm(e[0] - goal))
        s_ = np.linspace(0, 1, 9)[:, None]
        line = start + (goal - start) * s_ + np.sin(s_ * np.pi) * r.normal(0, 0.16, 3) + r.normal(0, 0.03, (9, 3)) * s_
        tubes.append(trees.tube(line, np.linspace(wide_ * 0.75, 0.03, 9), 8, 0.9))
        for _ in range(6):
            d = r.normal(size=3) + [0, 0, 0.5]
            tubes.append(trees.tube(goal - (goal - start) * r.uniform(0, 0.35) + np.linspace(0, 1, 5)[:, None] * d / np.linalg.norm(d) * rad * 0.6, np.linspace(0.024, 0.006, 5), 4, 0.9))
    counts = np.cumsum([0] + [len(q[0]) for q in tubes[:-1]])
    faces = np.concatenate([q[1] + c_ for q, c_ in zip(tubes, counts)])
    wood = woods.quads(f"{name} wood", np.concatenate([q[0] for q in tubes]), faces)
    wood.data.uv_layers.new(name="UVMap")
    wood.data.uv_layers[0].data.foreach_set("uv", np.concatenate([q[2] for q in tubes])[faces.ravel()].astype("f4").ravel())
    wood.data.materials.append(thin)
    bpy.context.scene.collection.objects.unlink(wood)
    print(name, n, "shoots", flush=True)
    return leafy, wood


def heap(ends, wide_, tall, count, low):
    """Domes round and above where the limbs end: the outer ones hang lower."""
    made = []
    for k in range(count):
        a, far = 2.4 * k + r.normal(0, 0.5), wide_ * np.sqrt((k + 0.35) / count) * r.uniform(0.75, 1.2)
        rad = wide_ * r.uniform(0.32, 0.60) * (1.15 - 0.35 * far / wide_)
        made.append((np.cos(a) * far, np.sin(a) * far, low + rad * 0.7 + tall * (1 - min(far / wide_, 1.1) ** 2) * r.uniform(0.55, 1.05) + r.normal(0, 0.12), rad))
    mid = np.mean([e[0][:2] for e in ends], 0) * 0.5
    made = [(cx + mid[0], cy + mid[1], cz, rad) for cx, cy, cz, rad in made]
    return made + [(*(e[0] + e[1] * wide_ * 0.12), wide_ * r.uniform(0.32, 0.42)) for e in ends]  # no limb ends in the air


GREEN = (0.098, 0.107, 0.064)
SHAPES = [  # trunk, where it forks, limbs, how wide the crown, how tall above its skirt, how many domes, how low the skirt; how common
    (0.44, 1.3, 3, 1.75, 1.5, 7, 1.1, 5), (0.36, 1.4, 3, 1.55, 1.7, 6, 1.2, 5), (0.60, 1.3, 3, 2.15, 1.6, 9, 1.1, 4), (0.52, 1.1, 4, 1.95, 1.2, 8, 0.9, 5),
    (0.72, 1.2, 4, 2.55, 1.7, 11, 1.2, 3), (0.24, 1.1, 3, 1.15, 1.3, 5, 0.9, 4), (0.30, 1.2, 4, 1.40, 1.1, 6, 0.8, 5), (0.80, 1.4, 3, 2.30, 1.9, 7, 1.5, 2),
    (0.48, 1.5, 3, 1.70, 2.0, 7, 1.3, 4), (0.40, 1.2, 4, 1.90, 0.9, 8, 0.9, 4), (0.66, 1.3, 3, 1.35, 1.0, 4, 1.7, 2), (0.56, 1.5, 4, 1.60, 1.2, 4, 1.8, 2)]
crowns = []
for k, (wide_, fork, limbs, across_, tall, count, low, _) in enumerate(SHAPES):
    bole, ends = olives.trunk(f"olive trunk {k:02}", 30 + k, wide_, fork, limbs, bark, voxel=0.06)
    crowns.append(trees.joined(f"olive {k:02}", [bole, *crown(f"olive {k:02}", heap(ends, across_ * 1.18, tall, count, low - 0.45), ends, silver, GREEN, holes=0.38 if count == 4 else 0.2)[::-1]]))
bole, ends = olives.trunk("olive trunk dead", 77, 0.5, 1.4, 3, bark, voxel=0.06)
crowns.append(trees.joined("olive 12", [bole, olives.crown("olive wood dead", 77, ends, thin, 1.8, 0.35)[0]]))
young = r.uniform(size=len(x)) < 0.05  # planted where an old one died
kit.scatter("olives", crowns, np.stack([x, y, z - 0.08], -1), np.where(young, 0.55, 1.0) * np.clip(age * r.normal(1.14, 0.13, len(x)), 0.5, 1.5), [q[-1] for q in SHAPES] + [0.25], 0.05)
print(len(x), "olive trees, the nearest", round(float(y.min())), "m off", flush=True)

# taller and darker among them: carobs, pines and holm oaks by the farms and along the walls; and scrub of the same green
others = []
for k, (across_, tall, count, low) in enumerate(((3.1, 1.9, 15, 0.7), (2.5, 2.8, 13, 0.9), (2.0, 4.2, 13, 1.2))):
    bole, ends = olives.trunk(f"carob trunk {k}", 60 + k, 0.45, 1.6, 4, bark, voxel=0.07)
    others.append(trees.joined(f"carob {k}", [bole, *crown(f"carob {k}", heap(ends, across_, tall, count, low), ends, glossy, ((0.058, 0.069, 0.034), (0.066, 0.075, 0.038), (0.050, 0.061, 0.036))[k], close=42, long=0.5, blade=0.115, thick=0.52, holes=0.34)[::-1]]))
scrub = [trees.joined(f"scrub {k}", list(crown(f"scrub {k}", [(*r.normal(0, 0.5, 2), 0.35, r.uniform(0.5, 0.8)) for _ in range(4)], [(np.zeros(3), 0, 0.05)], glossy, ((0.060, 0.080, 0.028), (0.085, 0.090, 0.040), (0.045, 0.062, 0.022))[k], close=80, long=0.3, blade=0.06, thick=0.4))) for k in range(3)]

# the walls between the fields, of the stones that were in them
stones = [o for a in ("namaqualand_stones_01", "namaqualand_boulders_01") for o in woods.every(a, "") if o.type == "MESH" and max(o.dimensions) > 0.04]
for material in {s_.material for o in stones for s_ in o.material_slots if s_.material}:
    woods.regrade(material, 0.80, 0.35, (1.0, 0.97, 0.90), 0.3)
blocks = olives.evened(stones)
net, line = Voronoi(seeds), []
for a, b in net.ridge_vertices:
    if a >= 0 and b >= 0:
        q, w = net.vertices[a], net.vertices[b]
        if 90 < (q[1] + w[1]) / 2 < 1700 and np.hypot(*(q - w)) < 600 and r.uniform() < 0.75:
            t_ = np.arange(0, 1, 0.25 / np.hypot(*(q - w)))[:, None]
            line.append(q + (w - q) * t_ + 1.2 * np.sin(t_ * np.hypot(*(q - w)) / 19) * np.array([[1, 0.4]]) * np.sin(np.pi * t_))
line = np.concatenate(line)
t_ = np.arange(120, 640, 0.22)
for off in (-4.2, 4.4):  # and on both sides of the track, as far as the first farms
    line = np.concatenate([line, np.stack([-78 + 0.30 * (t_ - 170) + 44 * np.sin((t_ - 170) / 150) + off * 1.08, t_], -1)])
gone = np.abs(m.over(soft, line[:, 0], line[:, 1], 45)) > 1.75  # fallen down
a, b = tracks(line[:, 0], line[:, 1])
line = line[(line[:, 1] > 90) & (np.abs(line[:, 0]) < line[:, 1] * edge + 5) & ~gone & (np.abs(a) > 3.4) & (np.abs(b) > 3.0)]
foot_ = line.copy()
# five courses, two faces and a filling: the large stones below, small ones in the gaps, flat ones on top
stack = [(h, off, size) for h, size in ((0.10, 0.44), (0.30, 0.40), (0.50, 0.37), (0.70, 0.33), (0.86, 0.36)) for off in (-0.20, 0.0, 0.20) if h < 0.8 or off != 0.0]
near_ = line[:, 1] < 900  # further off three stones do for all of them
spots, sizes = [], []
for h, off, size in stack:
    q = line if (h, off) in ((0.10, -0.20), (0.50, 0.0), (0.86, -0.20)) else line[near_]
    q = q[r.uniform(size=len(q)) < 0.8] + r.normal(0, 0.05, (1, 2))
    lift_ = np.minimum(1, 0.82 + 0.25 * m.over(soft, q[:, 0], q[:, 1], 28))  # sagging here and there
    p_ = q + r.normal(0, 0.05, q.shape) + off * np.array([[0.7, 0.7]])
    spots.append(np.stack([p_[:, 0], p_[:, 1], land(p_[:, 0], p_[:, 1]) + h * lift_ + r.normal(0, 0.03, len(q))], -1))
    sizes.append(size * r.lognormal(0, 0.18, len(q)))
kit.scatter("walls", blocks, np.concatenate(spots), np.concatenate(sizes), [1] * len(blocks), 0.5)

# scrub grows into the walls, and the large dark trees stand by them and round the farms
pick = foot_[r.uniform(size=len(foot_)) < 0.022] + r.normal(0, 0.8, (1, 2))
kit.scatter("scrub", scrub, np.stack([pick[:, 0], pick[:, 1], land(pick[:, 0], pick[:, 1]) - 0.1], -1), r.lognormal(np.log(0.8), 0.4, len(pick)), [1, 1, 1], 0.1)
a_, b_ = r.uniform(-1, 1, 9000), 150 * (9000 / 150) ** r.uniform(0, 1, 9000) ** 0.6
a_ = a_ * (b_ * edge + 10)
f_, d_ = field(a_, b_)
here_ = (d_ < 5) & free(a_, b_) & (r.uniform(size=len(a_)) < 0.36) & (land(a_, b_) + BASE > 3)
rim = [(p_ + np.cos(w) * d, q_ + np.sin(w) * d) for p_, q_, _ in FARMS for w, d in zip(r.uniform(0, 6.3, 9), r.uniform(17, 30, 9))]
rim = [(p_, q_) for p_, q_ in rim if min(abs(v) for v in tracks(np.float64(p_), np.float64(q_))) > 4]
a_, b_ = np.concatenate([a_[here_], [v[0] for v in rim]]), np.concatenate([b_[here_], [v[1] for v in rim]])
kit.scatter("carobs", others, np.stack([a_, b_, land(a_, b_) - 0.1], -1), np.clip(r.normal(1.0, 0.22, len(a_)), 0.5, 1.5), [4, 3, 2], 0.05)

# whitewashed farmhouses, flat or tiled, with small dark windows; then only their white far off, and the towns on the shore
lime, tiles, dark_ = m.Paint("lime"), m.Paint("tiles"), m.Paint("window")
stain = lime.node("ShaderNodeTexNoise", lime.node("ShaderNodeNewGeometry").outputs["Position"], None, 0.6, 6.0).outputs[0]
lime.put(lime.mix(lime.ramp(stain, (0.35, 0.0), (0.68, 1.0)), (0.44, 0.40, 0.33, 1), (0.70, 0.68, 0.62, 1)), lime.body.inputs["Base Color"])
stain = tiles.node("ShaderNodeTexNoise", tiles.node("ShaderNodeNewGeometry").outputs["Position"], None, 1.7, 5.0).outputs[0]
tiles.put(tiles.mix(stain, (0.17, 0.110, 0.080, 1), (0.34, 0.250, 0.185, 1)), tiles.body.inputs["Base Color"])
dark_.put((0.030, 0.034, 0.036, 1), dark_.body.inputs["Base Color"])
for q in (lime, tiles, dark_):
    q.body.inputs["Roughness"].default_value, q.body.inputs["Specular IOR Level"].default_value = 0.9, 0.1
houses = {"lime": [], "tiles": [], "window": []}


def slab(what, x_, y_, z_, long_, deep_, tall_, way_, gable=0.0):
    c_, s_ = np.cos(way_), np.sin(way_)
    q = np.array([(sx * long_ / 2, sy * deep_ / 2, h) for h in (0, tall_) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], float)
    if gable:
        q[4:, 1] *= 0.02
        q[4:, 2] = gable
    houses[what].append(np.stack([x_ + q[:, 0] * c_ - q[:, 1] * s_, y_ + q[:, 0] * s_ + q[:, 1] * c_, z_ + q[:, 2]], -1))


def house(x_, y_, long_, deep_, tall_, way_, roof, windows=True):
    z_ = level(x_, y_) - 0.5
    slab("lime", x_, y_, z_, long_, deep_, tall_ + 0.5, way_)
    c_, s_ = np.cos(way_), np.sin(way_)
    if roof:
        slab("tiles", x_, y_, z_ + tall_ + 0.5, long_ + 0.7, deep_ + 0.7, 0, way_, deep_ * 0.24)
    elif windows:  # a low parapet round a flat roof
        for u, v, a, b in ((0, deep_ / 2, long_, 0.3), (0, -deep_ / 2, long_, 0.3), (long_ / 2, 0, 0.3, deep_), (-long_ / 2, 0, 0.3, deep_)):
            slab("lime", x_ + u * c_ - v * s_, y_ + u * s_ + v * c_, z_ + tall_ + 0.4, a + 0.06, b + 0.06, 0.55, way_)
    if windows:
        for u in np.arange(-long_ / 2 + 1.6, long_ / 2 - 1.0, r.uniform(2.6, 3.8)):
            for side_ in (-1, 1):
                door = r.uniform() < 0.3
                v = side_ * deep_ / 2
                slab("window", x_ + u * c_ - v * s_, y_ + u * s_ + v * c_, z_ + (0.5 if door else 1.7 + 3 * (tall_ > 5 and r.uniform() < 0.5)), 1.1 if door else 0.75, 0.08, 2.1 if door else 1.05, way_)


for p_, q_, way_ in FARMS:
    main, deep_ = r.uniform(12, 18), r.uniform(6.5, 8.5)
    c_, s_ = np.cos(way_), np.sin(way_)
    house(p_, q_, main, deep_, r.uniform(5.6, 7.2), way_, r.uniform() < 0.4)
    house(p_ + c_ * (main / 2 + 4) - s_ * 1.5, q_ + s_ * (main / 2 + 4) + c_ * 1.5, 8.5, 5.5, 3.2, way_, r.uniform() < 0.6)
    house(p_ - s_ * 11 - c_ * 4, q_ + c_ * 11 - s_ * 4, r.uniform(7, 14), 5.0, 3.0, way_ + 1.571, r.uniform() < 0.6)
far_ = [(a, b) for a, b in zip(r.uniform(-1, 1, 900), 2700 + 6500 * r.uniform(0, 1, 900) ** 0.8)]
for a, b in far_[:150]:
    a, h = a * b * edge, level(a * b * edge, b)
    if h + BASE > 3:
        for _ in range(int(r.integers(1, 4))):
            house(a + r.normal(0, 12), b + r.normal(0, 12), r.uniform(8, 18), r.uniform(6, 10), r.uniform(3.5, 7), r.uniform(0, 3), r.uniform() < 0.3, False)
a, b = np.meshgrid(np.linspace(-1, 1, 1400), np.arange(4000, 14000, 40.0))
high_ = land(a * b * edge, b) + BASE
first = np.where((high_ < 0).any(0), (high_ < 0).argmax(0), 0)
for k in np.flatnonzero(first > 1):
    b_ = b[first[k], k]
    a_ = a[0, k] * b_ * edge
    if r.uniform() < np.clip(0.10 + 0.55 * m.over(soft, [a_], [0], 3800)[0], 0.0, 0.7):
        for _ in range(2):
            p_, q_ = a_ + r.normal(0, 14), b_ - r.uniform(50, 420)
            if level(p_, q_) + BASE > 1.5:
                house(p_, q_, r.uniform(9, 22), r.uniform(7, 10), r.uniform(4, 9), r.uniform(0, 3), False, False)
six = np.array([(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
for what, paint_ in (("lime", lime), ("tiles", tiles), ("window", dark_)):
    n = len(houses[what])
    walls_ = woods.quads("houses " + what, np.concatenate(houses[what]), (six[None] + np.arange(n)[:, None, None] * 8).reshape(-1, 4)).data
    walls_.polygons.foreach_set("use_smooth", np.zeros(len(walls_.polygons), bool))  # corners are corners
    walls_.materials.append(paint_.m)
print(len(houses["lime"]), "white boxes", flush=True)

# a line of old poles along the track that crosses
post, posts = m.Paint("post"), []
post.put((0.105, 0.085, 0.068, 1), post.body.inputs["Base Color"])
for a in np.arange(-700, 760, 42.0):
    b = 690 + 0.12 * a + 55 * np.sin(a / 230 + 1) + 4.2
    h = level(a, b)
    lean_ = r.normal(0, 0.12, 2)
    posts.append(trees.tube(np.array([[a, b, h - 0.3], [a + lean_[0], b + lean_[1], h + 8.2]]), np.array([0.15, 0.10]), 8, 1.0)[:2])
    posts.append(trees.tube(np.array([[a - 0.1, b - 0.7, h + 7.7], [a + 0.1, b + 0.7, h + 7.7]]), np.array([0.06, 0.06]), 6, 1.0)[:2])
starts = np.cumsum([0] + [len(q[0]) for q in posts[:-1]])
woods.quads("posts", np.concatenate([q[0] for q in posts]), np.concatenate([q[1] + k for q, k in zip(posts, starts)])).data.materials.append(post.m)

# loose limestone the plough turns up, small and pale, in drifts
a_, b_ = r.uniform(-1, 1, 160000), 120 * (460 / 120) ** r.uniform(0, 1, 160000)
a_ = a_ * (b_ * edge + 4)
f_, _ = field(a_, b_)
here_ = r.uniform(size=len(a_)) < np.clip((m.over(soft, a_, b_, 38) * 0.6 + (tint[f_] * 13.7 % 1) * 1.3 - 0.35), 0.03, 1)
a_, b_ = a_[here_], b_[here_]
kit.scatter("loose stones", blocks, np.stack([a_, b_, land(a_, b_) + 0.01], -1), np.clip(r.lognormal(np.log(0.13), 0.5, len(a_)), 0.05, 0.50), [1] * len(blocks), 0.9)
print(len(a_), "loose stones", flush=True)

broad, tuft = m.leaves("grass_bermuda_01", hue=0.485, sat=0.6, value=1.0), m.leaves("grass_medium_02", hue=0.485, sat=0.6, value=1.0, through=0.3)
weeds = lambda: [(m.plants("grass_medium_02", r"02_[cde]$"), tuft, 5, 0.5, 1.1, 0.6), (m.plants("grass_bermuda_01", r"01_medium"), broad, 40, 1.0, 2.2, 0.5)]  # noqa: E731


def grown(x, y):
    f, d = field(x, y)
    return free(x, y) & (r.uniform(size=len(x)) < np.where(kind[f] > 0, 0.8, 0.16) + (d < 2) * 0.6 + (feet.query(np.stack([x, y], -1))[0] < 2.4) * 0.35)


m.carpet("weeds", ((110, 330, 3.2, 3, weeds),), land, EYE, HALF, grown, vary=0.4)
banyan.water(-BASE, (-40000, 40000, 3000, 58000), (0.006, 0.030, 0.050), 0.30)
# from ten kilometres off no single ripple is seen, only their sheen: wide lanes, smoother where the wind lets go
sea = m.Paint("", bpy.data.objects["water"].data.materials[0])
skin = sea.body
sea.m.node_tree.links.remove(skin.inputs["Normal"].links[0])
lanes = sea.node("ShaderNodeVectorMath", sea.node("ShaderNodeNewGeometry").outputs["Position"], (1 / 4200, 1 / 1900, 0), operation="MULTIPLY").outputs[0]
sea.put(sea.ramp(sea.node("ShaderNodeTexNoise", lanes, None, 1.0, 4.0).outputs[0], (0.32, 0.23), (0.68, 0.33)), skin.inputs["Roughness"])

if light == "night":
    # the sun just up beyond the right edge, where it stands in the photograph: every crown has a lit side and a shaded one
    m.photographed("industrial_sunset_puresky", -46, 7.5, 15.0, (1, 0.64, 0.38), 0.34, face=0.475, shown=0.8, angle=1.2)
    # but not the sea, where its image would be one white block: the sky's own glow lies there
    dark = bpy.data.collections.new("no sun")
    dark.objects.link(bpy.data.objects["water"])
    dark.collection_objects[0].light_linking.link_state = "EXCLUDE"
    bpy.data.objects["sun"].light_linking.receiver_collection = dark
    woods.milk(20000, (-45000, 45000, -40, 57000, -BASE - 5, 160), (0.250, 0.205, 0.195))
else:
    # high sun from the left, out between the clouds
    m.photographed("kloppenheim_06_puresky", 95, 38, 11.0, (1, 0.94, 0.84), 0.75, angle=1.5, shown=1.2)
    woods.milk(17000, (-45000, 45000, -40, 57000, -BASE - 5, 420), (0.42, 0.49, 0.56))
woods.corner()
woods.steady()
for q in list(bpy.data.meshes):  # memory is short: drop what was only on the way
    if not q.users:
        bpy.data.meshes.remove(q)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
