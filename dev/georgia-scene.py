"""A peach orchard in Middle Georgia: low trees pruned open like a vase, in rows over red clay with grass between them, on
land that dips and climbs again so that the rows are seen going up the far slope. One orchard in several seasons: every
tree, twig and stone stands in the same place in each, so that one picture can turn into the next.

    SEASON=blossom|fruit python dev/georgia-scene.py <day|night> out.exr 2560 1600 192

SUN_LEFT, SUN_HIGH, EYE, PITCH, HALF: other light and another camera, for trying.
"""
import importlib
import importlib.util
import math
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
kit = woods.kit
m = importlib.import_module("meadows-kit")


def given(name, usual):
    return float(os.environ.get(name, usual))


light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
season = os.environ.get("SEASON", "blossom")
EYE, PITCH, HALF = given("EYE", 1.9), given("PITCH", 3.5), given("HALF", 31)
kit.start()
APART, STEP = 7.0, 5.4  # between two rows, and between two trees of a row


WALK = os.environ.get("WALK")  # seven trees in one line across an open field, under a wide sky; how many are in fruit
LINE = 23.0


def rows_away(x, y=0.0):
    """Metres to the nearest row of trees; the eye stands midway between two."""
    if WALK is not None:
        return np.abs(np.asarray(y, float) - LINE - 0.5 * np.sin(np.asarray(x) / 9)) * np.ones_like(np.asarray(x, float))
    return np.abs((np.asarray(x, float) / APART) % 1 - 0.5) * APART


def land(x, y):
    """A dip below the eye, then a long slope the rows climb, and a low hill behind."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    rough = 0.03 * np.sin(x * 1.3 + 1.5 * np.sin(y * 0.9)) * np.sin(y * 1.1 + np.sin(x * 0.7))
    if WALK is not None:  # a low swell under the seven, then fields that fall away to far hills
        swell = 0.55 * np.exp(-(((y - LINE) / 11) ** 2)) - 0.012 * np.maximum(y - 40, 0) + 0.10 * np.exp(-((rows_away(x, y) / 1.1) ** 2))
        hills = np.clip((y - 330) / 260, 0, 1) ** 1.5 * (26 + 13 * np.sin(x / 130 + 0.8) + 7 * np.sin(x / 47 + 2.0))
        return rough + swell + hills
    bank = 0.10 * np.exp(-((rows_away(x) / 1.1) ** 2))  # the soil is drawn up along each row
    dip = -1.5 * np.exp(-(((y - 34) / 20) ** 2))
    climb = 0.0034 * np.maximum(y - 34, 0) ** 1.72 * (1 + 0.10 * np.sin(x / 60 + 0.6))
    return rough + bank * (y < 220) + dip + np.minimum(climb, 17 + 0.02 * y) + 7 * np.exp(-(((y - 430) / 170) ** 2)) * np.sin(x / 80 + 1.9)


ONLY = os.environ.get("ONLY")  # the number of one tree, to be drawn alone on nothing, for the page to set where it likes
clay = woods.surface("red_laterite_soil_stones", 1.9, 0.95, 1.15, (1.0, 0.72, 0.55), bump=0.025)
if ONLY is None:
    woods.ground(land, clay, "red_laterite_soil_stones", 1.9, 0.045, far=800, spread=1.0)

# ---- the trees
bark = woods.surface("japanese_zelkova_bark", 0.55, 0.42, 0.75, (1, 0.84, 0.74), bump=0.02, uv=True, own=0.25)
woods.whiten(bark, 0.7, 0.35, 0.5, (0.42, 0.46, 0.30), "mossy_rock", (-0.6, -0.4, 0.6))


def unit(v):
    return v / (np.linalg.norm(v) + 1e-9)


def peach(k):
    """One pruned tree: a short trunk, four or five limbs that open like a vase, side branches kept off the middle, and
    the place and way of every shoot of last summer."""
    r = np.random.default_rng(900 + k)
    foot = r.uniform(0.105, 0.135)
    top = r.uniform(0.52, 0.66)
    bole = woods.trunk(f"peach {k}", foot, top, bark, 0.55, 0.012, 0.8, 220, 260, 40 + k, True, 6, None, lambda h: np.clip(1 - np.maximum(h - top + 0.24, 0) / 0.25, 0.02, 1) ** 0.6, 1.1, 1.3, 0.5)
    tubes, tips = [], []

    def limb(p, d, long, wide, level):
        n = max(5, int(long / (0.16 if level == 1 else 0.11)))
        at, line, step = np.array(p, float), [np.array(p, float)], long / n
        bend = r.normal(0, 0.05, 3)
        for i in range(n):
            share = (i + 1) / n
            lift = (0.075 if level == 1 else 0.05) * (1 if d[2] < 0.86 else -0.6)
            d = unit(d + bend + r.normal(0, 0.085 if level == 1 else 0.12, 3) + [0, 0, lift])
            at = at + d * step
            line.append(at)
            away = unit(np.array([at[0], at[1], 0]) + 1e-6)
            if level < 3 and share > (0.26 if level == 1 else 0.2) and r.uniform() < step * (4.2 if level == 1 else 4.6):
                side = np.cross(d, [0, 0, 1]) * r.choice([-1, 1])
                way = unit(d * r.uniform(0.5, 0.9) + side * r.uniform(0.7, 1.1) + away * r.uniform(0.1, 0.5) + [0, 0, r.uniform(-0.25, 0.35)])
                limb(at, way, long * (1.12 - 0.6 * share) * r.uniform(0.38, 0.62), wide * (1 - 0.65 * share) * r.uniform(0.45, 0.62), level + 1)
            if level > 1 or share > 0.45:
                for _ in range(r.poisson(step * (10 if level == 3 else 8))):
                    a = r.uniform(0, math.tau)
                    round_ = np.cross(d, unit(r.normal(0, 1, 3)))
                    way = unit(d * r.uniform(0.2, 0.9) + round_ * 0.75 + away * 0.25 + [0, 0, r.uniform(0.0, 0.75)])
                    tips.append((at + round_ * 0.004, way, r.uniform(0.6, 1.25) * (1 if level > 1 else 0.8), math.sin(a)))
        tips.append((at, d, r.uniform(0.9, 1.3), 0.0))
        line = np.array(line)
        t = np.linspace(0, 1, n + 1)
        thin = np.maximum(wide * (1 - 0.72 * t), 0.004)
        if level == 1:
            way = t * long
            thin = thin * (1 + 0.35 * np.exp(-way / 0.12) + 0.06 * np.sin(way * 11 + r.uniform(0, 6)))
        tubes.append(trees.tube(line, thin, {1: 18, 2: 9, 3: 5}[level], 0.55))

    many, turn = int(r.integers(5, 7)), r.uniform(0, 6)
    for j in range(many):
        a = turn + j * math.tau / many + r.normal(0, 0.10)
        flat = np.array([math.cos(a), math.sin(a), 0])
        limb(flat * foot * 0.10 + [0, 0, top - r.uniform(0.20, 0.36)], unit(flat * r.uniform(0.8, 1.1) + [0, 0, r.uniform(0.7, 1.0)]), r.uniform(2.35, 2.8), foot * r.uniform(0.60, 0.74), 1)
    counts = np.cumsum([0] + [len(t[0]) for t in tubes[:-1]])
    faces = np.concatenate([t[1] + c for t, c in zip(tubes, counts)])
    wood = woods.quads(f"peach {k} wood", np.concatenate([t[0] for t in tubes]), faces, np.concatenate([t[2] for t in tubes]))
    wood.data.materials.append(bark)
    bpy.context.scene.collection.objects.unlink(wood)
    p, d, s, _ = (np.array([t[i] for t in tips]) for i in range(4))
    print("peach", k, len(tips), "shoots, reach", round(float(np.hypot(p[:, 0], p[:, 1]).max()), 2), "high", round(float(p[:, 2].max()), 2), flush=True)
    return trees.joined(f"peach {k}", [bole, wood]), p, d, s


# ---- what grows on a shoot
petal = flowers.silk("blossom", 0.55, 0.25)
green = flowers.silk("peach leaf", 0.38, 0.45)
green.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.42
skin = flowers.silk("peach skin", 0.0, 0.3)
skin.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.62
skin.node_tree.nodes["Principled BSDF"].inputs["Sheen Weight"].default_value = 0.35
LONG = 0.42


def stem(r, bow):
    """Last summer's wood: thin, red on the side of the sun."""
    path = lambda t: np.array([bow[0] * t * t, bow[1] * t * t, t - 0.18 * (bow[0] ** 2 + bow[1] ** 2) * t * t]) * LONG  # noqa: E731
    v, f, _ = trees.tube(np.array([path(t) for t in np.linspace(-0.04, 1, 8)]), np.linspace(0.0036, 0.0014, 8), 6, 1.0)
    return path, (v, f, (0.20, 0.075, 0.045))


def blade(r, long, tone):
    """A peach leaf: long and narrow, folded on its pale vein, its tip curled back."""
    t, v = np.meshgrid(np.linspace(0, 1, 9), np.linspace(-1, 1, 5), indexing="ij")
    half = 0.135 * np.sin(np.pi * np.clip(t, 0, 1) ** 0.82) ** 0.85 * (1 - 0.25 * t) + 0.004
    fold, curl, wave = r.uniform(0.25, 0.9), r.uniform(0.15, 0.75), r.uniform(0.004, 0.016)
    x, y = v * half, t
    z = fold * np.abs(x) - curl * t**2 * 0.5 + wave * np.sin(t * 17 + r.uniform(0, 6)) * np.abs(v)
    base = np.array([0.060, 0.135, 0.022]) * tone + np.array([0.05, 0.03, 0.0]) * r.uniform(0, 1) ** 3
    vein = np.exp(-((v / 0.16) ** 2))[..., None] * 0.55
    paint = base * (1 - vein) + np.array([0.20, 0.27, 0.08]) * vein
    return np.stack([x, y * 1.0, z], -1).reshape(-1, 3) * long, flowers.sheet_of(9, 5), paint.reshape(-1, 3)


def fruit(r, wide=0.074):
    """A ripe peach: the seam down one side, the hollow at the stalk, gold under a crimson blush."""
    rows, columns = 22, 32
    a, b = np.meshgrid(np.linspace(0.0, math.pi, rows), np.linspace(0, math.tau, columns, endpoint=False), indexing="ij")
    seam = np.exp(-((np.angle(np.exp(1j * b)) / 0.16) ** 2)) * np.sin(a) ** 0.6
    size = 1 - 0.055 * seam + 0.02 * np.cos(b - 1.0) * np.sin(a)
    x, y = np.sin(a) * np.cos(b) * size, np.sin(a) * np.sin(b) * size
    z = np.cos(a) * 0.95 - 0.20 * np.exp(-((a / 0.34) ** 2)) - 0.05 * np.exp(-(((math.pi - a) / 0.20) ** 2))
    sun = r.uniform(0, math.tau)
    blush = np.clip(0.55 + 0.62 * np.cos(b - sun) * np.sin(a) + 0.12 * np.cos(a) + 0.10 * np.sin(b * 7 + a * 9) * np.sin(a * 13 + b * 3) + r.normal(0, 0.05, a.shape), 0, 1)[..., None]
    gold, red = np.array([0.80, 0.42, 0.08]), np.array([0.55, 0.055, 0.035]) * r.uniform(0.8, 1.2)
    return np.stack([x, y, z], -1).reshape(-1, 3) * wide / 2, flowers.sheet_of(rows, columns, True), (gold * (1 - blush) + red * blush).reshape(-1, 3)


def in_blossom(r, k):
    """One flower or two at every joint, close to the wood, buds toward the end, a first green point here and there."""
    path, wood = stem(r, r.normal(0, 0.20, 2))
    parts, tone, full = [wood], r.uniform(0.62, 1.05), r.uniform(0.62, 1.0)
    for i in range(24):
        t = 0.05 + 0.93 * (i + r.uniform(0.1, 0.9)) / 24
        at, a = path(t), i * 2.4 + r.normal(0, 0.35)
        for j in range(1 + (r.uniform() < 0.5)):
            if r.uniform() > full:
                continue
            d = unit(np.array([math.cos(a + j * 1.2), math.sin(a + j * 1.2), r.uniform(-0.1, 0.6)]))
            bud = r.uniform() < 0.10 + 0.35 * (t > 0.85)
            parts += flowers.placed(flowers.saucer(r, r.uniform(0.031, 0.041), tone * r.uniform(0.8, 1.2) * (1.3 if bud else 1), 5, (0.90, 0.60, 0.67), (0.78, 0.17, 0.31)), at + d * 0.011, d + r.normal(0, 0.25, 3), r, 0.42 if bud else 1)
        if r.uniform() < 0.22:
            v, f, c = blade(r, r.uniform(0.014, 0.034), 2.2)
            parts.append((at + v @ flowers.frame(np.array([math.cos(a), math.sin(a), 1.2]), r)[[0, 2, 1]], f, c))
    return flowers.painted(f"blossom {k}", parts, petal)


def in_leaf(r, k, laden, plump=1.0):
    """Long leaves hanging in the heat, and on some a peach or two close against the wood."""
    path, wood = stem(r, r.normal(0, 0.42, 2))
    leaves, skins = [wood], []
    for i in range(22):
        t = 0.03 + 0.97 * (i + r.uniform(0.2, 0.8)) / 22
        at, a = path(t), i * 2.4 + r.normal(0, 0.3)
        for _ in range(1 + (r.uniform() < 0.35)):
            way = unit(np.array([math.cos(a), math.sin(a), r.uniform(-0.25, 0.75)]) + r.normal(0, 0.2, 3))
            face = np.array([0, 0, 1.0]) + r.normal(0, 0.35, 3)
            face = unit(face - way * (face @ way))
            v, f, c = blade(r, r.uniform(0.095, 0.155) * (1 - 0.45 * (t > 0.88)), r.uniform(0.7, 1.35) * (1.5 if t > 0.88 else 1))
            leaves.append((at + way * 0.006 + v @ np.stack([np.cross(way, face), way, face]), f, c))
    for j in range(laden):
        at, a = path(r.uniform(0.25, 0.7)), r.uniform(0, 6.3)
        v, f, c = fruit(r, r.uniform(0.072, 0.090) * plump)
        lean = flowers.frame(np.array([math.cos(a) * 0.5, math.sin(a) * 0.5, 1.0]), r)
        skins.append((at + np.array([math.cos(a) * 0.026, math.sin(a) * 0.026, -0.036]) * plump * 1.15 + v @ lean, f, c))
    whole = [flowers.painted(f"leaves {k}", leaves, green)] + ([flowers.painted(f"peaches {k}", skins, skin)] if skins else [])
    return trees.joined(f"in leaf {k}", whole)


r = np.random.default_rng(12)
kinds = [peach(k) if ONLY is None or k == int(ONLY) else None for k in range(8)]
if WALK is not None:
    shoots, bearing = [in_blossom(r, k) for k in range(16)], [in_leaf(r, k, (1, 2, 0, 3, 1, 2, 0, 2, 1, 3, 0, 2, 4, 1, 0, 2)[k], given("PLUMP", 1.7)) for k in range(16)]
elif season == "blossom":
    shoots, share = [in_blossom(r, k) for k in range(16)], [1] * 16
else:
    shoots, share = [in_leaf(r, k, (1, 2, 0, 3, 1, 2, 0, 2, 1, 3, 0, 2, 4, 1, 0, 2)[k], given("PLUMP", 1.7)) for k in range(16)], [1] * 16
print("shoots", [len(o.data.polygons) for o in shoots[:4]], "faces", flush=True)

if ONLY is not None:
    wood, p, d, s = kinds[int(ONLY)]
    turn = given("TURN", 0)
    c, q = math.cos(turn), math.sin(turn)
    spin = np.array([[c, q, 0], [-q, c, 0], [0, 0, 1]])
    woods.put(wood, 0, 14, 0, turn)
    flowers.grown("shoots", shoots, p @ spin + [0, 14, 0], d @ spin, s, np.random.default_rng(31))
    kit.sky("kloppenheim_06_puresky", 60, 34, 0.0, (1, 1, 1), 1.0)
    woods.lamp(60, 34, 9, (1, 0.88, 0.72), 0.5)
    fit = lambda scene, *_: (setattr(scene.render, "filepath", os.path.abspath(out)[:-4] + ".png"), setattr(scene.render.image_settings, "media_type", "IMAGE"), setattr(scene.render.image_settings, "file_format", "PNG"), setattr(scene.render.image_settings, "color_mode", "RGBA"), setattr(scene.view_settings, "view_transform", "AgX"), setattr(scene.view_settings, "look", "AgX - Medium High Contrast"))  # noqa: E731
    woods.steady()
    kit.render(out, width, height, samples, 1.75, 0.0, 11.5, clear=True, last=fit)
    sys.exit(0)

r = np.random.default_rng(31)
rows, near = [], []
for row in range(-22, 22) if WALK is None else ():
    x = (row + 0.5) * APART
    for step in range(-1, 40):
        y = 3.4 + STEP * step + (row % 2) * 0.6
        a, b, turn, size, k, gone, thin = r.normal(0, 0.12), r.normal(0, 0.18), r.uniform(0, 6), r.uniform(0.88, 1.12), int(r.integers(8)), r.uniform(), r.uniform(0.85, 1.0)
        if abs(x) > y * 0.70 + 7 or gone < 0.03 or y > 205 or (y < 6.5 and abs(x) < 5):  # nothing across the middle
            continue
        rows.append((x + a, y + b, turn, size, k, thin if y < 40 else 0.62 if y < 90 else 0.42))
if WALK is not None:
    gap = given("GAP", 4.55)
    rows = [((i - 3) * gap + given("SHIFT", 0), LINE + 0.4 * math.sin(i * 2.1), (0.4, 2.2, 1.1, 4.0, 3.1, 5.2, 0.9)[i], (1.0, 0.95, 1.06, 1.0, 0.94, 1.05, 1.0)[i], i, 1.0) for i in range(7)]
points, ways, sizes = [], [], []
for x, y, turn, size, k, thin in rows:
    wood, p, d, s = kinds[k]
    z = float(land(x, y)) - 0.03
    woods.put(woods.again(wood), x, y, z, turn, size)
    some = r.uniform(size=len(p)) < thin
    c, q = math.cos(turn), math.sin(turn)
    spin = np.array([[c, q, 0], [-q, c, 0], [0, 0, 1]])
    points.append(p[some] * size @ spin + [x, y, z])
    ways.append(d[some] @ spin)
    sizes.append(s[some] * size * (1 if y < 40 else 1.3 if y < 90 else 1.6))
if WALK is not None:
    for name, some, picked in (("fruiting", bearing, slice(0, int(WALK))), ("flowering", shoots, slice(int(WALK), 7))):
        if points[picked]:
            flowers.grown(name, some, np.concatenate(points[picked]), np.concatenate(ways[picked]), np.concatenate(sizes[picked]), r)
else:
    flowers.grown("shoots", shoots, np.concatenate(points), np.concatenate(ways), np.concatenate(sizes), r)
near = np.array([(a, b) for a, b, *_ in rows])
print(len(rows), "trees,", sum(map(len, points)), "shoots", flush=True)

# ---- the ground: bare red clay along the rows, grass between them
kit.rng = m.kit.rng = woods.rng = m.rng = rng = np.random.default_rng(77)
summer = season == "fruit"
fresh = dict(hue=0.495 if summer else 0.503, sat=1.0, value=1.35 if summer else 1.6, through=0.5)
fine, tuft, broad = m.leaves("grass_medium_01", dry=0.16 if summer else 0.05, **fresh), m.leaves("grass_medium_02", dry=0.2 if summer else 0.05, **fresh), m.leaves("grass_bermuda_01", hue=0.50, value=1.5)
gold = m.leaves("dandelion_01", patches=False, hue=0.512, vary=0.4, value=1.35, through=0.35)
ragged = m.soft(20, 71)


def turf(x, y):
    """How high the grass stands: none on the clay, ragged where it begins, low where wheels go."""
    away = rows_away(x, y)
    edge = 1.22 + 0.42 * m.over(ragged, x, y, 7) + 0.14 * np.sin(y * 1.9 + x)
    wheels = 0.45 * np.exp(-(((np.abs(away - APART / 2) - 0.8) / 0.26) ** 2)) * (WALK is None)
    return np.clip((away - edge) / 0.45, 0, 1) * np.clip(1 + 0.25 * m.over(ragged, x + 40, y, 30) - wheels, 0.3, 1.4)


def mixes(lod, thin, big):
    return [
        (m.plants("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), fine, 42 * thin, 0.6 * big, 1.15 * big),
        (m.plants("grass_medium_01", rf"01_tall_._LOD{lod}"), fine, 26 * thin, 0.5 * big, 0.95 * big),
        (m.plants("grass_medium_02", r"02_[cde]$"), tuft, 5 * thin, 0.5 * big, 0.9 * big, 0.5),
        (m.plants("grass_bermuda_01", r"01_medium"), broad, 70 * thin, 1.2 * big, 2.3 * big),
    ]


for start, end, wide, lod, thin, big, many in ((1.0, 8, 0.32, 0, 1.0, 0.95, 5), (8, 34, 0.62, 1, 0.8, 1.0, 4), (34, 120, 1.0, 2, 0.45, 1.3, 3), (120, 260, 1.5, 2, 0.22, 1.7, 2)):
    x, y = m.places(start, end, wide * 1.22, HALF, wide)
    tall = turf(x, y)
    ok = tall > 0.12
    m.spread(f"grass {lod} {start}", [m.patch("grass", mixes(lod, thin, big), wide, seed=k) for k in range(many)], x[ok], y[ok], land, tall[ok], None, 0.01, wide=wide * 0.7)
x, y = m.places(260, 640, 12, HALF, 12)  # pasture on the hill behind
m.spread("pasture", [m.patch("pasture", mixes(2, 0.12, 2.2), 11, seed=k) for k in range(2)], x, y, land, 1.0, None, 0.01, wide=8)
# weeds that come up through the clay, few
for start, end, wide, lod, thin in ((1.4, 9, 0.22, 0, 0.5), (9, 36, 0.4, 1, 0.4)):
    x, y = m.places(start, end, wide * 2.2, HALF, wide)
    ok = (turf(x, y) < 0.1) & (rng.uniform(size=len(x)) < 0.10)
    m.spread(f"weeds {lod}", [m.patch("weeds", mixes(lod, thin, 0.6), wide, 0.14, k, True) for k in range(3)], x[ok], y[ok], land, 0.7, wide=wide * 0.7)
if not summer:
    for start, end, wide, lod, thin in ((1.6, 9, 0.4, 0, 0.7), (9, 40, 1.0, 1, 0.5)):
        x, y = m.places(start, end, wide, HALF, wide)
        ok = (turf(x, y) > 0.5) & (rng.uniform(size=len(x)) < 0.10)
        m.spread(f"dandelion {lod}", [m.patch("dandelion", [(m.plants("dandelion_01", "_[abc]_LOD" + str(lod)), gold, 6 * thin, 0.9, 1.5, 0.5)], wide, 0.14, k, True) for k in range(2)], x[ok], y[ok], land, 1.0, wide=wide * 0.7)
    from scipy.spatial import cKDTree

    feet = cKDTree(near)
    under = lambda x, y: np.clip(1.15 * np.exp(-((feet.query(np.stack([x, y], -1))[0] / 2.2) ** 4)) + 0.03, 0, 1)  # noqa: E731
    fallen = flowers.shed(np.random.default_rng(5), 0.75)
    for deep in (-0.012, -0.03):
        woods.strew("petals", fallen, land, 150000, (-22, 22, 1.3, 34), (0.8, 1.25), None, under, deep, 0.7)

# ---- pines and hardwoods along the ridge
kit.rng = m.kit.rng = woods.rng = m.rng = rng = np.random.default_rng(78)  # the same ones in every season
hill = [o for o in woods.every("tree_small_02", "LOD1")] or woods.every("tree_small_02", "")
m.freshen(hill, 0.49 if summer else 0.495, 0.85, 0.6 if summer else 0.75)
p = np.stack([rng.uniform(-520, 520, 16000), rng.uniform(214, 640, 16000)], -1)
if WALK is not None:
    p = np.stack([rng.uniform(-620, 620, 26000), rng.uniform(240, 760, 26000)], -1)
p = p[np.sin(p[:, 0] / 45) + np.sin(p[:, 1] / 38 + p[:, 0] / 90) > np.where(p[:, 1] < 236, 0.1, np.where(p[:, 1] < 330, 0.9, -1.3))]
tall = max(o.dimensions.z for o in hill)
kit.scatter("ridge", hill, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.3], -1), rng.uniform(9, 19, len(p)) / tall, [1] * len(hill), 0.04)

for word in filter(None, os.environ.get("WITHOUT", "").split(",")):  # to find out what costs so much
    for o in [o for o in bpy.context.scene.collection.objects if o.name.startswith(word)]:
        bpy.context.scene.collection.objects.unlink(o)
        print("without", o.name, flush=True)
if light == "night":
    woods.evening((0.10, 0.11, 0.24), (0.46, 0.22, 0.26), (given("SUN_LEFT", 14), 2, 62, (0.62, 0.24, 0.16)))
else:
    left, high = given("SUN_LEFT", 46), given("SUN_HIGH", 24)
    kit.sky("kloppenheim_06_puresky", left, high, 0.0, (1, 1, 1), 1.0)
    woods.lamp(left, high, given("SUN", 55), (1, 0.84, 0.64), 0.5)
print("built, using", round(__import__("resource").getrusage(__import__("resource").RUSAGE_SELF).ru_maxrss / 1e6, 1), "GB at most", flush=True)
woods.corner()
woods.steady()
kit.render(out, width, height, samples, EYE, PITCH, HALF)
