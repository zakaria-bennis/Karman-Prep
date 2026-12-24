"""The cenote: a round pool deep in pale limestone, seen from a ledge at the water. The walls lean in overhead to an
opening where jungle hangs over and long roots come down to drink; the midday sun falls through it. Scanned cliffs bent
round the pool (river-walls.py), a real pebble bed under clear blue water (canyons_stream.py). The beam itself is drawn
by src/lib/places/cenote/scene.ts, along the same line.

    python scripts/dev/cenote-scene.py day /tmp/day.exr 1920 1200 160
"""
import importlib.util
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import canyons_kit as canyon  # noqa: E402
import canyons_rock as cut  # noqa: E402
import canyons_stream as stream  # noqa: E402
import scene_kit as kit  # noqa: E402

spec = importlib.util.spec_from_file_location("river_walls", os.path.join(HERE, "river-walls.py"))
walls = importlib.util.module_from_spec(spec)
spec.loader.exec_module(walls)
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = float(os.environ.get("FINE", "1"))
EYE, PITCH, HALF = 2.3, 7.0, 42.0  # nearly level and wide, so that what hangs plumb looks plumb
CX, CY, RX, RY = 0.0, 14.8, 17.0, 18.5  # the wall's foot
TOP = 18.5  # how high the rim is over the water
SUN = (62.0, 72.0)  # left of the view, and high: scene.ts has them too
ROUND = 112.0
rng = kit.rng
scene = kit.start()


def turn(t):
    """All the way round; it begins and ends behind the camera."""
    return np.radians(-90 + 360 * np.asarray(t) / ROUND)


def lean(h, t):
    """How far the wall has come in over the water at a height: a bell, wider on one side than the other."""
    up = np.clip(np.asarray(h) / TOP, 0, 1.1)
    return (7.5 + 1.2 * np.sin(np.asarray(t) / 9.0)) * up**2.1 + 0.9 * np.sin(up * 7 + np.asarray(t) / 6.0) * up


class Bell(walls.Gorge):
    def bend(self, side, t, h, proud):
        a = turn(t)
        off = 1.0 * np.sin(np.asarray(t) / 7.1 + 1) + 0.6 * np.sin(np.asarray(t) / 3.1) - lean(h, t) - proud
        # a notch at the foot, where the water has eaten in
        off = off + 1.8 * np.exp(-(((np.asarray(h) - 0.2) / 1.3) ** 2))
        nx, ny = np.cos(a) / RX, np.sin(a) / RY
        k = 1 / np.hypot(nx, ny)
        return np.stack([CX + RX * np.cos(a) + off * nx * k, CY + RY * np.sin(a) + off * ny * k, h], -1)


TONE = ((1.00, 0.97, 0.88), 0.62, 1.10)
DEEP = dict(clear=(0.62, 0.135, 0.085), body=(0.004, 0.060, 0.092))
wet = lambda asset, names, tone=TONE: stream.scan(asset, names, *tone, **DEEP)


def cliff(asset, near, far, *tone, upright=False):
    both = wet(asset, list(dict.fromkeys([near, far])), tone)
    if upright:  # its layers stood on end: water running down has fluted the stone
        for o in both:
            v = walls.read(o)
            o.data.vertices.foreach_set("co", np.stack([-v[:, 2], v[:, 1], v[:, 0]], -1).astype("f4").ravel())
            if o.data.has_custom_normals:
                o.data.attributes.remove(o.data.attributes["custom_normal"])
            o.data.update()
    cut.stained(both, (0.45, 9.0), 0.62, (0.32, 0.31, 0.29), damp=0.45)
    return walls.Scan(both[0], both[-1])


scans = {
    "fluted": (cliff("rock_face_01", "rock_face_01", "rock_face_01", (1.02, 0.98, 0.88), 0.62, 1.60, upright=True), (1.3, 2.1)),
    "jointed": (cliff("namaqualand_cliff_02", "namaqualand_cliff_02_LOD1", "namaqualand_cliff_02_LOD3", (1.02, 0.98, 0.88), 0.62, 1.75), (0.9, 1.3)),
    "layered": (cliff("rock_face_01", "rock_face_01", "rock_face_01", (1.02, 0.98, 0.88), 0.62, 1.60), (1.3, 1.9)),
    "mossy": (cliff("rock_face_02", "rock_face_02", "rock_face_02", (1.00, 0.98, 0.88), 0.62, 1.60), (1.4, 2.0)),
}
bell = Bell(None, None, None, rng)
bell.build(scans, 1, 16, ROUND - 16, -5.5, lambda t: TOP - 2.2, 200, {"fluted": 0.46, "jointed": 0.17, "layered": 0.09, "mossy": 0.28})
# and a second, plainer layer, larger and lighter to draw, so that no gap between them shows what is behind
scans["jointed"] = (scans["jointed"][0], (1.5, 2.1))
bell.build(scans, 1, 14, ROUND - 14, -4.0, lambda t: TOP - 2.0, 0, {"jointed": 1.0})

# solid rock behind the scans, the whole way round, and the forest's floor above
ts, m = np.linspace(0, ROUND, 220), 46
rows = []
for t in ts:
    h = np.concatenate([np.linspace(-7, TOP - 0.3, 30), np.full(16, TOP - 0.3)])
    rows.append(bell.bend(1, np.full(m, t), h, -np.concatenate([np.full(30, 1.5), np.linspace(1.7, 46, 16)])))
q = np.arange(len(ts) * m).reshape(len(ts), m)
core = kit.mesh("core", np.concatenate(rows), np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4))
core.data.materials.append(canyon.stone("behind", (("rock_face_03", 4),) * 3, (("rock_face_03", 4),) * 3, 1.4))
for key, v in (("steep", 1.0), ("size", 0.0)):
    core.data.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.full(len(core.data.vertices), v, "f4"))
core.data.attributes.new("tint", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.tile(np.array([0.20, 0.19, 0.165], "f4"), len(core.data.vertices)))


# the pool: shallow over broken stone on the near left, deep and blue to the right and beyond
def half(y):
    return np.maximum(0.9, 18.4 * np.sqrt(np.clip(1 - ((np.asarray(y, float) - CY) / 20.0) ** 2, 0, 1)))


pool = stream.Stream(lambda y: CX + 0 * np.asarray(y, float), half, lambda y: 1.4 + 5.0 * np.exp(-(((np.asarray(y) - 18) / 9.5) ** 2)), 0.0, 19, (-4.5, 35.3), (TONE, DEEP))
pool.floor("coast_sand_05", 5.2, 20, (int(1200 / fine), int(300 / fine), int(1000 / fine)), 0.07)
pool.water(rng, 19, 20, (int(1100 / fine), int(300 / fine), int(1000 / fine)), strong=0.055, spread=1.6)
big = [wet(f"namaqualand_boulder_0{k}", [f"namaqualand_boulder_0{k}_LOD1"], (TONE[0], 0.7, 1.1))[0] for k in (2, 3, 4, 5, 6)] + wet("boulder_01", ["boulder_01_LOD1"], (TONE[0], 0.7, 1.1))
cut.stained(big, (0.6, 4.0), 0.3, (0.50, 0.48, 0.45), damp=0.13)  # a wet, dark line where the water laps
# what fell from the roof lies in a heap under the opening, most of it drowned
n = 150
a, r = rng.uniform(0, math.tau, n), 7.5 * np.sqrt(rng.random(n))
x, y = -5.5 + r * np.cos(a), 19.5 + 0.8 * r * np.sin(a)
z = pool.bed(x, y) + np.maximum(0, 1 - r / 7.5) * 4.6
kit.scatter("fallen", big, np.stack([x, y, z - 0.3], -1), 0.7 * (3.2 ** (rng.random(n) ** 1.6)), [1] * 6, 0.4)
n = 60
a = rng.uniform(0, math.tau, n)
x, y = 16.6 * np.cos(a), CY + 18.0 * np.sin(a)
ok = y > 6
kit.scatter("at the foot", big, np.stack([x, y, pool.bed(x, y) - 0.2], -1)[ok], 0.5 * (3.4 ** (rng.random(n) ** 1.8))[ok], [1] * 6, 0.4)

n = 90
x, y = rng.uniform(-9, 11, n), 4 + 12 * rng.random(n)
kit.scatter("in the light", big, np.stack([x, y, pool.bed(x, y) - 0.12], -1), 0.16 * 4.5 ** (rng.random(n) ** 1.5), [1] * 6, 0.4)
# single stones lie on the pale silt, in drifts, clear to see where the water is shallow
stones = wet("namaqualand_stones_01", [f"namaqualand_stones_01_{k}_LOD1" for k in "abcde"], (TONE[0], 0.7, 1.0))
n = 5200
x, y = rng.uniform(-15, 15, n), 2.5 + 22 * rng.random(n) ** 1.3
ok = rng.random(n) < np.clip(0.12 + 0.6 * pool.rough(x, y, 2.6), 0.03, 0.8)
kit.scatter("stones", stones, np.stack([x, y, pool.bed(x, y) - 0.03], -1)[ok], 0.35 * (7.0 ** (rng.random(n) ** 1.7))[ok], [1] * 5, 0.5)


# roots from the forest above: bundles of fine cords, some short, some down to the water
def cords(name, strands, colour, rough=0.85):
    """`strands`: (points n x 3, radius) each, as one curve object."""
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u = "3D", 1.0, 1, 1
    for p, thick in strands:
        s = c.splines.new("POLY")
        s.points.add(len(p) - 1)
        s.points.foreach_set("co", np.concatenate([p, np.ones((len(p), 1))], 1).astype("f4").ravel())
        s.points.foreach_set("radius", np.asarray(thick, "f4"))
    o = bpy.data.objects.new(name, c)
    scene.collection.objects.link(o)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    grain, tone, where = nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeMix"), nodes.new("ShaderNodeNewGeometry")
    grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = 7, 4
    link(where.outputs["Position"], grain.inputs["Vector"])
    tone.data_type = "RGBA"
    link(grain.outputs[0], tone.inputs[0])
    tone.inputs[6].default_value, tone.inputs[7].default_value = (*(np.array(colour) * 0.45), 1), (*(np.array(colour) * 1.7), 1)
    link(tone.outputs[2], nodes["Principled BSDF"].inputs["Base Color"])
    nodes["Principled BSDF"].inputs["Roughness"].default_value = rough
    c.materials.append(mat)
    return o


# a ragged fringe under the rim, not curtains: every root thins out to a hair, wanders, and forks near its end
strands, leafy = [], []
for t0 in np.concatenate([rng.uniform(24, ROUND - 24, 40), rng.uniform(42, 70, 34)]):
    root = bell.bend(1, np.array([t0]), np.array([TOP - 0.2]), np.array([rng.uniform(0.0, 0.7)]))[0]
    if root[1] < 14:  # none near the eye
        continue
    # only at the far wall does a curtain come all the way down, some of it into the water
    curtain = root[1] > 23
    long_ = 4.0 + 15.0 * rng.random() ** 0.9 if curtain else 0.8 + 4.0 * rng.random() ** 2.0
    for _ in range(int(3 + 26 * rng.random() ** 1.8)):
        length, thick = long_ * rng.uniform(0.2, 1.0), (0.009 if curtain else 0.005) * 3.0 ** rng.random()
        k = np.linspace(0, 1, 40)
        walk = np.cumsum(np.cumsum(rng.normal(0, 1, (40, 2)), 0), 0) / 40**1.5 * 0.30 * min(length, 4.0) * k[:, None] ** 0.3
        crook = 0.035 * np.sin(k[:, None] * length * rng.uniform(1.2, 3.0, 2) + rng.uniform(0, 6, 2))
        # they part and come together again on the way
        p = np.concatenate([root[:2] + rng.normal(0, 0.42, 2) * (0.55 + 0.45 * np.cos(k[:, None] * rng.uniform(3, 8))) + walk + crook, (root[2] + 0.4 - (length + 0.4) * k)[:, None]], 1)
        strands.append((p, thick * (1 - 0.93 * k**1.3)))
        for _ in range(rng.integers(0, 5)):  # the fine ones it splits into
            i = int(rng.integers(12, 34))
            j = np.linspace(0, 1, 16)[:, None]
            off = rng.normal(0, 0.16, 2) * j**0.7 + np.cumsum(rng.normal(0, 0.012, (16, 2)), 0)
            q = np.concatenate([p[i, :2] + off, p[i, 2] - rng.uniform(0.2, 0.9) * j], 1)
            strands.append((q, thick * 0.5 * (1 - 0.9 * j[:, 0])))
        if rng.random() < 0.10:
            leafy.append(p[:22][rng.random(22) < 0.5])
cords("roots", strands, (0.105, 0.085, 0.066))
leafy = np.concatenate(leafy)

# leaves: on some of the cords, over the rim, and wherever a ledge holds a little soil
fern = cut.vary(kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), (0.80, 0.80, 0.66), 0.45, share=0.15)
broad = cut.vary(kit.grab("anthurium_botany_01", [f"anthurium_botany_{k}" for k in ("01_a", "01_b", "01_c", "04_d")]), (0.70, 0.78, 0.55), 0.4, share=0.05)
palm = cut.vary(kit.grab("pachira_aquatica_01", [f"pachira_aquatica_01_leaves_{k}" for k in "abcd"]), (0.72, 0.80, 0.58), 0.4, share=0.05)
small = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD1" for k in "abcdef"]), (0.70, 0.76, 0.55), 0.45, share=0.1)
leafy = leafy + rng.normal(0, 0.05, leafy.shape)
some = rng.random(len(leafy)) < 0.7
kit.scatter("vines", small, leafy[some], 0.07 * 5.0 ** rng.random(some.sum()), [1] * 6, 1.2)
kit.scatter("vine leaves", broad, leafy[~some], rng.uniform(0.15, 0.45, (~some).sum()), [1] * 4, 1.2)


def rim(count, inward, low, high):
    t = rng.uniform(4, ROUND - 4, count)
    b = inward[0] + (inward[1] - inward[0]) * rng.random(count)
    at = np.stack([bell.bend(1, np.array([a_]), np.array([TOP - 0.25]), np.array([b_]))[0] for a_, b_ in zip(t, b)])
    return at, rng.uniform(low, high, count)


at, size = rim(1500, (-7, 1.6), 1.0, 2.6)
kit.scatter("rim ferns", fern, at, size, [1] * 4, 0.35)
at, size = rim(900, (-8, 1.2), 0.5, 1.3)
kit.scatter("rim leaves", broad, at, size, [1] * 4, 0.4)
at, size = rim(620, (-10, 0.6), 1.2, 3.2)
kit.scatter("rim palms", palm, at, size, [1] * 4, 0.35)
at, size = rim(500, (-12, 0.4), 0.9, 2.4)
kit.scatter("rim shrubs", small, at, size, [1] * 6, 0.25)
trees = [cut.vary(canyon.scan(k, [f"{k}_LOD1"], (0.95, 1.0, 0.78), 0.1, 0.95), (0.85, 0.92, 0.75), 0.35, share=0.0)[0] for k in ("jacaranda_tree", "island_tree_01", "island_tree_03", "tree_small_02")]
tall = [max(v.co.z for v in o.data.vertices) for o in trees]
at, _ = rim(110, (-22, -1.5), 1, 1)
kind = rng.integers(0, 4, len(at))
for k, tree in enumerate(trees):
    kit.scatter(f"jungle {k}", [tree], at[kind == k], rng.uniform(6, 13, (kind == k).sum()) / tall[k], [1], 0.16)
spots = np.concatenate(bell.found)
spots = spots[(spots[:, 2] > 1.0) & (spots[:, 2] < TOP - 1) & (np.hypot(spots[:, 0], spots[:, 1]) > 9)]
clump = pool.rough(spots[:, 0] + spots[:, 2] * 0.6, spots[:, 1], 6)
spots = spots[rng.random(len(spots)) < np.clip(0.10 + 0.5 * clump, 0.0, 0.8) * min(1, 9000 / len(spots))]
luck = rng.random(len(spots))
for name, objects, a, b, low, high in (("ferns", fern, 0, 0.62, 0.7, 1.8), ("leaves", broad, 0.62, 0.88, 0.6, 1.5), ("shrubs", small, 0.88, 1.0, 0.4, 0.9)):
    p = spots[(luck >= a) & (luck < b)]
    kit.scatter(name, objects, p[:, :3] - [0, 0, 0.03], rng.uniform(low, high, len(p)), [1] * len(objects), 0.3)
print("roots", len(strands), "leaves on them", len(leafy), "on ledges", len(spots), flush=True)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", *SUN, 8.0, (0.92, 0.96, 1), 2.4)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", *SUN, 42.0, (1, 0.95, 0.85), 26.0)
cut.only(os.environ.get("CROP"))
scene.view_layers[0].use_pass_object_index = True
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
