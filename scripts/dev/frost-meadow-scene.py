"""The frost meadow: low in white grass at sunrise on the Murnau moor in Bavaria (measured land), with bare frosted
trees in the mist and wooded mountains behind. Scanned grass, shrubs, trees and firs;
public/places/frost-meadow/CREDITS.md names them all.

    python scripts/dev/winter-land.py murnau 47.655 11.170 13,16000 11,50000
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01
    python scripts/dev/places/assets.py 2k grass_medium_01 grass_medium_02 grass_bermuda_01 wild_rooibos_bush snow_field_aerial snow_03
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_02 marble_cliff_05 snow_02 qwantani_sunset_puresky qwantani_moonrise_puresky
    for l in day night; do python scripts/dev/frost-meadow-scene.py $l /tmp/fm/$l.exr 1920 1200 64; done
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
w, t = importlib.import_module("winter-kit"), importlib.import_module("winter-trees")
bpy, rng = kit.bpy, kit.rng
EYE, PITCH, HALF = 1.35, 1.2, 28.0
fine = 1.0 if width > 1200 else 0.5
land = w.Land("murnau", 180, smooth=0.5)
land.level = land(0.0, 0.0)
FROST = (0.86, 0.885, 0.92)

# ---- the mountains behind, under dark woods white with frost
meet = lambda x, y, z: z - 45 * np.clip((1400 - y) / 600, 0, 1)  # noqa: E731    under the meadow, where they meet
hills = w.bare_rock("hills", 190, (0.95, 0.97, 1.0), 0.5)
w.true_mountains("hills", land, 700, 30000, HALF, 0.0014 / fine, int(1900 * fine), 0.1, meet, relief_=0.6).data.materials.append(hills.m)
patchy = w.soft((512, 512), (16, 6, 2), 4)


def wood(x, y, z):
    clump = w.map_coordinates(patchy, [y / 18 % 512, x / 18 % 512], order=1, mode="grid-wrap")
    return np.clip(np.where(z > 14, 0.95 + 0.4 * clump, 0.9 * (clump - 1.15)), 0, 0.95)


far = t.grown_firs(0.2, 0.3)  # white only at their tips: from here the woods are dark
t.grow("copses", far, [1] * 6, land, EYE, 900, 3000, 9, 0.7, 1.3, wood, HALF)
t.grow("slopes", far, [1] * 6, land, EYE, 3000, 11000, 9.5, 0.9, 2.4, wood, HALF, top=1000)

# ---- the ground: a meadow that swells and dips a little
swell = w.relief("snow_field_aerial")


def ground(x, y):
    return 0.55 * w.lay(swell, x, y, 95, 0.7) + 0.16 * w.lay(swell, x + 7, y, 23, 0.2) - 0.55 * w.lay(swell, 0.0, 0.0, 95, 0.7) - 0.05


y = np.geomspace(0.5, 1500, int(700 * fine))
y, across = np.meshgrid(y, np.linspace(-1, 1, int(700 * fine)), indexing="ij")
x = across * (y * 0.62 + 1.0)
floor = w.sheet("floor", x, y, ground(x, y) * np.clip(1.4 - y / 700, 0, 1))
p = w.Paint("floor")
p.set(Base_Color=p.mix(0.65, p.tone(p.scan("snow_03", "colour", 1.7), 0.7, 0.75), (0.47, 0.45, 0.45)), Roughness=0.9)
p.set(Normal=p.bump(p.scan("snow_03", "height", 0.55, 0.7), 0.012, 1.0, p.bump(p.scan("snow_field_aerial", "height", 3.1, 1.3), 0.05, 1.0)))  # crusted, trodden, blown
floor.data.materials.append(p.m)


# ---- frost on what grows: white crystals, thickest at the tips
def frosted(o, foot=0.12, tip=0.85, reach=0.25):
    co = w.points_of(o)
    high = np.clip((co[:, 2] - co[:, 2].min()) / reach, 0, 1)
    clump = w.map_coordinates(CLUMP, (co / 0.02 % 64).T, order=1, mode="grid-wrap")
    much = np.clip(foot + (tip - foot) * high + 0.22 * clump, 0, 1)
    o.data.attributes.new("snow", "FLOAT", "POINT").data.foreach_set("value", much.astype("f4"))
    for m in o.data.materials:
        if m and not m.get("white"):
            m["white"] = True
            q = w.Paint("", m)
            w.whiten(q, None, FROST, 0.55, 1.15, 0.49, ((0.50, 0.0), (1.20, 0.86)), 0.004, 0.5)
    return o


CLUMP = w.soft((64, 64, 64), (2.2, 0.8), 8)


def grass(asset, names, **how):
    return [frosted(o, **how) for o in kit.grab(asset, [f"{asset}_{n}" for n in names])]


def lie(x, y):
    """How tall the moor grows at a spot: tussocks, hollows where it lies flat, and the narrow way deer have made."""
    at = lambda wide, k: w.map_coordinates(patchy, [(y / wide + k) % 512, (x / wide + 2 * k) % 512], order=1, mode="grid-wrap")  # noqa: E731
    tall = np.clip(0.88 + 0.30 * at(0.09, 3) + 0.36 * at(0.45, 40), 0.22, 1.7)
    way = 0.9 + 0.55 * np.sin(y / 3.1) - 0.16 * y + 2.4 * np.sin(y / 17.0)
    return tall * (1 - 0.78 * np.exp(-(((x - way) / (0.24 + 0.010 * y)) ** 4)))


def sow(name, kinds, weights, start, end, count, low, high, flock=0.0, sink=0.01, lean=0.16, of=0):
    """Plants over the meadow, as many to a part of the picture near and far."""
    y = 1 / rng.uniform(1 / end, 1 / start, count) if end < 40 else start * (end / start) ** rng.uniform(size=count)
    x = rng.uniform(-1, 1, count) * (y * 0.60 + 0.5)
    thick, clump = lie(x, y), w.map_coordinates(patchy, [(y / 0.3 + 91 * of) % 512, (x / 0.3 + 57 * of) % 512], order=1, mode="grid-wrap")
    keep = clump * flock + rng.uniform(size=count) > flock * 0.9
    x, y, thick = x[keep], y[keep], thick[keep]
    size = rng.uniform(low, high, len(x)) * thick
    kit.scatter(name, kinds, np.stack([x, y, ground(x, y) - sink], -1), size, weights, lean)


tufts = grass("grass_medium_01", [f"{k}_LOD0" for k in ("large_a", "large_b", "large_c", "mid_a", "mid_b", "tall_a", "tall_b", "tall_c")], reach=0.18)
thin = grass("grass_medium_01", [f"{k}_LOD2" for k in ("large_a", "large_b", "mid_a", "tall_a", "tall_b")], foot=0.35, tip=1.0, reach=0.15)
reeds = grass("grass_medium_02", ("b", "c", "d", "e"), foot=0.15, tip=0.95, reach=0.3)
seeds = grass("grass_bermuda_01", [f"seedling_{k}" for k in "abcd"], foot=0.2, tip=1.0, reach=0.12)
heather = grass("wild_rooibos_bush", [f"{k}_LOD1" for k in "abcde"], foot=-0.1, tip=0.55, reach=0.5)
many = 1.0 if width > 1200 else 0.6
# every kind keeps to its own patches; where none of them does well the ground is nearly bare
sow("broad", tufts[:3], [1, 1, 1], 2.6, 18, int(52000 * many), 0.8, 1.6, 1.3, of=1)
sow("short", tufts[3:5], [1, 1], 2.6, 18, int(46000 * many), 0.6, 1.2, 1.3, of=2)
sow("tall", tufts[5:], [1, 1, 1], 2.6, 18, int(46000 * many), 0.8, 1.7, 1.5, of=3)
sow("middle", thin[:3], [3, 3, 2], 16, 190, int(230000 * many), 0.8, 1.7, 1.0, of=1)
sow("yonder", thin[3:], [1, 1], 16, 190, int(210000 * many), 0.9, 2.1, 1.2, of=3)
sow("reeds", reeds, [2, 3, 2, 3], 2.2, 70, 12000, 0.7, 1.35, 1.6, of=4)
sow("seeds", seeds, [3, 3, 3, 3], 1.2, 30, 9000, 1.4, 2.4, 0.7, of=5)
sow("heather", heather, [2, 2, 3, 3, 3], 9, 90, 520, 0.45, 1.3, 1.0, lean=0.3, of=6)
sow("stubble", thin, [1, 1, 3, 2, 2], 2.2, 45, int(70000 * many), 0.35, 0.85, 0.0, lean=0.5, of=7)  # what still looks out of the snow
sow("matted", tufts, [1, 1, 1, 3, 3, 3, 3, 3], 2.6, 26, int(30000 * many), 0.8, 1.6, 0.9, -0.03, 0.95, of=2)  # what the first snow pressed down


# ---- bare trees and willow bushes, every twig white: near ones, a loose row along a ditch, and the edge of the moor
r = np.random.default_rng(17)
# alder, birch, poplar, oak and willow: each grows its own way and has its own share of the frost
trees = [t.bare_tree(k, tall, 1, white, wide, hang, bark) for k, tall, white, wide, hang, bark in (
    (3, 11, 0.95, 1.0, 0.25, (0.115, 0.098, 0.082)), (4, 8, 0.45, 0.9, 0.3, (0.10, 0.075, 0.055)), (7, 14, 0.8, 0.75, 0.75, (0.42, 0.40, 0.37)),
    (8, 10, 0.6, 1.2, 0.1, (0.09, 0.08, 0.07)), (11, 16, 0.7, 0.42, -0.1, (0.13, 0.12, 0.10)), (12, 6, 0.3, 1.0, 0.2, (0.12, 0.07, 0.045)), (15, 9, 1.0, 1.05, 0.5, (0.11, 0.10, 0.09)),
)]  # fmt: skip
bushes = [t.bare_tree(k, tall, n, 0.5, 0.66, hang) for k, tall, n, hang in ((21, 3.2, 9, 0.02), (22, 2.3, 13, 0.0), (23, 1.6, 11, 0.1), (24, 4.2, 6, 0.05), (25, 2.8, 15, -0.05))]
on = lambda x, y: ground(x, y) * np.clip(1.4 - y / 700, 0, 1)  # noqa: E731
near = [(trees, 0, -11.5, 27.0, 1.0), (trees, 1, -16.5, 31.0, 1.0), (trees, 3, 19.0, 44.0, 0.95), (trees, 4, -31.0, 60.0, 1.0), (trees, 1, 26.5, 52.0, 0.8)]
near += [(bushes, 2, 5.2, 13.5, 0.7), (bushes, 0, 9.6, 22.0, 0.8), (bushes, 1, 12.0, 25.0, 1.0), (bushes, 3, -21.0, 38.0, 1.0)]
for kind, k, x, y, size in near:
    w.stand(kind[k], x, y, on(x, y), size, r.uniform(0, 6.3))


def row(name, kinds, gap, many, across, open_, smallest, largest):
    """Some along the ditch, more scattered behind it."""
    x = np.cumsum(r.exponential(gap, many)) - 122
    y = across + 0.35 * x + r.normal(0, 7, many)
    far = 45 * 24 ** r.uniform(size=open_) if gap < 5 else r.uniform(330, 1100, open_)
    x, y = np.append(x, r.uniform(-0.6, 0.6, open_) * far), np.append(y, far)
    kit.scatter(name, kinds, np.stack([x, y, on(x, y)], -1), r.uniform(smallest, largest, len(x)), [1] * len(kinds))


row("trees", trees, 8.5, 34, 175, 260, 0.6, 1.25)
row("bushes", bushes, 3.6, 75, 168, 90, 0.5, 1.3)

# ---- people: an old fence that leans every way, and one of the hay huts that stand all over this moor
def wooden(name, dark):
    p = w.Paint(name)
    grain = p.node("ShaderNodeTexNoise", p.node("ShaderNodeMapping", p.node("ShaderNodeTexCoord").outputs["Object"], None, None, (9, 9, 0.7)).outputs[0], None, 3.0, 6.0).outputs[0]
    up = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Normal"]).outputs[2]
    p.set(Base_Color=p.mix(p.ramp(p.sum("MULTIPLY_ADD", grain, 0.5, p.sum("MULTIPLY", up, 0.75)), (0.45, 0.0), (0.95, 0.75)), p.ramp(grain, (0.3, tuple(c * 0.45 for c in dark)), (0.7, dark)), FROST), Roughness=0.9)
    return p.m


def box(name, size, at, turn=(0, 0, 0), material=None):
    a, b, c = (v / 2 for v in size)
    data = bpy.data.meshes.new(name)
    data.from_pydata([(i * a, j * b, k * c) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    data.materials.append(material)
    o = bpy.data.objects.new(name, data)
    o.location, o.rotation_euler = at, turn
    bpy.context.scene.collection.objects.link(o)


gray = wooden("wood", (0.17, 0.145, 0.12))
tops = []
for along in np.linspace(0, 1, 38):
    x, y = -46 + 88 * along + r.normal(0, 0.15), 34 + 40 * along + 3 * np.sin(5 * along) + r.normal(0, 0.15)
    a, b = r.normal(0, 0.09, 2)
    tall = r.uniform(1.0, 1.3)
    if r.uniform() > 0.08:
        box("post", (r.uniform(0.07, 0.12), r.uniform(0.07, 0.12), tall + 0.3), (x, y, on(x, y) + tall / 2 - 0.15), (a, b, r.uniform(0, 3)), gray)
        tops.append((x + b * tall * 0.5, y - a * tall * 0.5, on(x, y) + tall))
wire = []
for down in (0.12, 0.55):
    for a, b in zip(tops, tops[1:]):
        q = np.linspace(0, 1, 9)[:, None]
        wire.append(np.array(a) * (1 - q) + np.array(b) * q - [0, 0, down] - np.array([0, 0, 1]) * 0.28 * q * (1 - q) * r.uniform(0.3, 1.6))
data = bpy.data.hair_curves.new("wire")
data.add_curves([9] * len(wire))
data.attributes["position"].data.foreach_set("vector", np.concatenate(wire).astype("f4").ravel())
data.attributes.new("radius", "FLOAT", "POINT").data.foreach_set("value", np.full(9 * len(wire), 0.004, "f4"))
data.materials.append(gray)
bpy.context.scene.collection.objects.link(bpy.data.objects.new("wire", data))

x, y, turn = 25.0, 128.0, 0.5
z = on(x, y)
c, s_ = np.cos(turn), np.sin(turn)
boards = wooden("boards", (0.15, 0.115, 0.085))
for side in (-1, 1):
    for k in range(26):  # long walls, board by board, a dark gap here and there
        a, b = -3.2 + 6.4 * k / 25, side * 2.2
        box("board", (0.235, 0.04, 2.5 + r.uniform(-0.05, 0.05)), (x + c * a - s_ * b, y + s_ * a + c * b, z + 1.35), (0, r.normal(0, 0.006), turn), boards)
    for k in range(18):  # gable walls
        a, b = side * 3.2, -2.1 + 4.2 * k / 17
        high = 2.5 + (2.2 - abs(b)) * 0.62
        if not (side < 0 and 6 <= k <= 10):  # the open door
            box("board", (0.04, 0.235, high), (x + c * a - s_ * b, y + s_ * a + c * b, z + 0.1 + high / 2), (0, 0, turn), boards)
    b = side * 1.35
    box("roof", (7.4, 3.25, 0.09), (x - s_ * b, y + c * b, z + 3.2), (-side * 0.555, 0, turn), boards)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", 70, 15, 5.0, (1, 0.97, 0.92), 0.2)
    w.deepen_sky(1.0, 1.0, (0.62, 0.90, 1.14))  # the shade is lit by the blue sky
    w.air(14000, (0.017, 0.040, 0.072))
else:
    kit.sky("qwantani_sunset_puresky", 33, 4.8, 9.0, (1, 0.70, 0.48), 0.27)
    w.one_sun(8.0)
    w.deepen_sky(0.75)  # the page's camera adds the colour
    w.air(11000, (0.31, 0.35, 0.43), (0.74, 0.57, 0.42), 36)
bpy.context.scene.cycles.sample_clamp_indirect = 6
w.focus(24.0, 0.0028)
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
