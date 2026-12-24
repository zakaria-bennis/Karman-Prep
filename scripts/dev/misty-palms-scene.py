"""Wax palms in the Cocora valley, Colombia: the tallest palms there are, fifty metres of pale ringed stem over green pasture,
the farther ones going into the mist one after the other; at nightfall the mist is silver.

    python scripts/dev/places/assets.py 2k leafy_grass grass_medium_01 grass_medium_02 grass_bermuda_01 fern_02 tree_small_02 rock_moss_set_01 \\
        trident_maple_bark
    python scripts/dev/misty-palms-scene.py day /tmp/day.exr 2560 1600 192      (then night)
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


trees, flowers, tropics = beside("trees"), beside("flowers"), beside("tropics")
flowers.trees = tropics.trees = trees
tropics.flowers = flowers
woods, bpy = trees.woods, trees.bpy
kit, rng = woods.kit, woods.rng
m = importlib.import_module("meadows-kit")

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.6, 10.0, 31.0
kit.start()
r = np.random.default_rng(57)


def land(x, y):
    """A pasture that falls away from the eye into a valley and climbs again beyond it in soft folds."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    fall = -20 * (1 / (1 + np.exp(-(y - 62) / 17)) - 1 / (1 + np.exp(62 / 17)))
    rise = 62 * np.clip((y - 130) / 330, 0, 1.6) ** 1.25
    folds = (3.0 * np.sin(x / 31 + 0.8 * np.sin(y / 40)) + 1.6 * np.sin(x / 13 + y / 23)) * np.clip(y / 70, 0, 1)
    paths = 0.10 * np.sin((y + 5 * np.sin(x / 19)) * 1.15) * np.clip((y - 8) / 20, 0, 1)  # the steps cattle wear into a slope
    rough = 0.05 * np.sin(x * 1.1 + 1.6 * np.sin(y * 0.8)) * np.sin(y * 1.3 + np.sin(x * 0.7))
    return fall + rise + folds + paths + rough + 0.05 * x * np.clip(y / 30, 0, 1)


woods.ground(land, woods.surface("leafy_grass", 2.0, 0.50, 0.85, (0.82, 1, 0.55), bump=0.02), "leafy_grass", 2.0, 0.03, far=800, spread=1.0)

wax = bpy.data.materials.new("wax")
p = m.Paint("wax", wax)
skin = next(n for n in p.t.nodes if n.type == "BSDF_PRINCIPLED")
where = p.node("ShaderNodeTexCoord").outputs["Object"]
x, y, z = p.node("ShaderNodeSeparateXYZ", where).outputs


def cloud(across, up, detail, low, high):
    place = p.node("ShaderNodeMapping", where)
    place.inputs["Scale"].default_value = (across, across, up)
    n = p.node("ShaderNodeTexNoise")
    p.put(place.outputs[0], n.inputs["Vector"])
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 1.0, detail
    return p.node("ShaderNodeMapRange", n.outputs[0], low, high).outputs[0]


# a ring for every leaf that has fallen, a hand's breadth apart, dark and not quite level; between them wax, lichen, streaks
tilt = p.sum("ADD", z, p.sum("MULTIPLY", cloud(1.8, 0.9, 3, 0.0, 1.0), 0.26))
ring = p.sum("POWER", p.sum("ABSOLUTE", p.sum("SINE", p.sum("MULTIPLY", tilt, np.pi / 0.21))), 0.5)
dark = p.sum("SUBTRACT", 1.0, p.node("ShaderNodeMapRange", ring, 0.12, 0.42).outputs[0])
tone = p.mix(cloud(3.5, 0.28, 6, 0.38, 0.62), (0.42, 0.41, 0.37, 1), (0.17, 0.165, 0.135, 1))
tone = p.mix(p.sum("MULTIPLY", cloud(9, 2.4, 4, 0.54, 0.62), 0.6), tone, (0.20, 0.25, 0.14, 1))
tone = p.mix(p.sum("MULTIPLY", p.sum("MULTIPLY", dark, 0.88), cloud(4, 1.7, 4, 0.30, 0.52)), tone, (0.060, 0.052, 0.042, 1))
p.put(tone, skin.inputs["Base Color"])
skin.inputs["Roughness"].default_value = 0.72
lift = p.node("ShaderNodeBump")
lift.inputs["Strength"].default_value, lift.inputs["Distance"].default_value = 0.8, 0.012
p.put(p.sum("SUBTRACT", cloud(14, 5, 5, 0.3, 0.7), p.sum("MULTIPLY", dark, 1.4)), lift.inputs["Height"])
p.put(lift.outputs[0], skin.inputs["Normal"])

crowns = tropics.palms(r, 5, (0, 0), (3.0, 4.3), (20, 30))
palms = []
for k, (tall, thick, lean) in enumerate(((46, 0.21, 0.7), (52, 0.23, 1.6), (39, 0.19, 0.4), (57, 0.24, 1.1), (30, 0.18, 0.9))):
    t = np.linspace(0, 1, 260)
    a = r.uniform(0, 6.28)
    bow = lean * (t**1.6) + 0.12 * np.sin(t * 7 + a)
    line = np.stack([bow * np.cos(a), bow * np.sin(a), t * tall - 0.4], -1)
    wide = thick * (1.10 - 0.42 * t + 0.35 * np.exp(-t * tall / 0.5)) * (1 + 0.018 * np.sin(t * tall * np.pi / 0.105))
    v, f, _ = trees.tube(line, wide, 20, 1.0)
    stem = woods.quads(f"stem {k}", v, f)
    stem.data.materials.append(wax)
    bpy.context.scene.collection.objects.unlink(stem)
    head = crowns[k].copy()
    head.data = crowns[k].data.copy()
    n = len(head.data.vertices)
    co = np.empty(n * 3, "f4")
    head.data.vertices.foreach_get("co", co)
    head.data.vertices.foreach_set("co", (co.reshape(-1, 3) + line[-1].astype("f4") - [0, 0, 0.15]).astype("f4").ravel())
    palms.append(trees.joined(f"wax palm {k}", [stem, head]))

near = ((-6.4, 15.5, 1.0, 0.4, 0), (8.6, 20, 1.0, 2.0, 1), (12.2, 27, 0.95, 4.0, 2), (-15.5, 33, 1.0, 1.0, 3), (-10.2, 41, 0.95, 5.0, 4), (17, 47, 1.0, 3.0, 0), (6.9, 56, 0.95, 0.5, 3), (-21, 58, 1.0, 2.2, 1), (-5.6, 74, 1.0, 1.7, 1), (26, 76, 1.0, 0.2, 3), (12.6, 92, 1.0, 5.2, 0))
for x, y, s, turn, k in near:
    woods.put(woods.again(palms[k]), x, y, float(land(x, y)), turn, s, (0.012 * r.normal(), 0.012 * r.normal()))
q = trees.apart(near, (-260, 260, 84, 520), 900, 11, lambda x, y: float(abs(x) < y * 0.7 + 15) * (0.25 + 0.75 * (np.sin(x / 37 + 1) * np.sin(y / 46) > -0.1)))
kit.scatter("palms", palms, np.stack([q[:, 0], q[:, 1], land(q[:, 0], q[:, 1])], -1), rng.uniform(0.7, 1.05, len(q)), [1] * 5, 0.012)
print("palms", len(q), flush=True)

# the pasture: short grass, ferns and low bushes in its folds, a wood in the valley
green = dict(hue=0.500, sat=0.92, value=1.5, through=0.5)
blade, tuft, broad = m.leaves("grass_medium_01", **green), m.leaves("grass_medium_02", **green), m.leaves("grass_bermuda_01", hue=0.50, sat=0.95, value=1.45)


def grass(lod, thin, big):
    return lambda: [
        (m.plants("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), blade, 42 * thin, 0.45 * big, 0.95 * big),
        (m.plants("grass_medium_02", r"02_[cde]$"), tuft, 7 * thin, 0.4 * big, 0.95 * big, 0.6),
        (m.plants("grass_bermuda_01", r"01_medium"), broad, 80 * thin, 1.0 * big, 2.0 * big),
    ]


m.carpet("pasture", ((1.2, 9, 0.6, 4, grass(0, 1.0, 1.0)), (9, 40, 1.5, 3, grass(1, 0.8, 1.05)), (40, 150, 4.5, 3, grass(2, 0.4, 1.5))), land, EYE, HALF, vary=0.3)
folds = lambda x, y: np.clip(0.9 * np.sin(x / 9 + 1.3 * np.sin(y / 11)) + 0.7 * np.sin(y / 7 + x / 17) - 1.0, 0, 1)  # noqa: E731
ferns = trees.fernery(np.random.default_rng(3), 14)
woods.grade("fern_02", 1.1, 0.95, (0.95, 1.0, 0.7), 0.4)
woods.strew("ferns", ferns, land, 5200, (-60, 60, 7, 120), (0.5, 1.3), None, folds, 0.0, 0.15)
bush = woods.every("tree_small_02", "LOD1") or woods.every("tree_small_02", "")
m.freshen(bush, 0.49, 0.85, 0.8)
tall = max(o.dimensions.z for o in bush)
w = np.stack([rng.uniform(-300, 300, 9000), rng.uniform(70, 560, 9000)], -1)
w = w[np.sin(w[:, 0] / 33 + 2) + np.sin(w[:, 1] / 27 + w[:, 0] / 60) > np.where(np.abs(w[:, 1] - 122) < 26, -0.2, 0.95)]
kit.scatter("woods", bush, np.stack([w[:, 0], w[:, 1], land(w[:, 0], w[:, 1]) - 0.3], -1), rng.uniform(3.5, 10, len(w)) / tall, [1] * len(bush), 0.04)
rocks = [o for o in woods.every("rock_moss_set_01", "") if o.type == "MESH"]
woods.strew("stones", rocks, land, 40, (-30, 30, 7, 70), (0.08, 0.30), None, None, 0.10, 0.1)

if light == "night":
    woods.evening((0.100, 0.108, 0.116), (0.155, 0.162, 0.166), (-22, 24, 45, (0.12, 0.125, 0.125)))
    fog, far = (0.118, 0.125, 0.128), (0.100, 0.106, 0.112)
else:
    woods.evening((0.62, 0.72, 0.74), (0.86, 0.92, 0.84), (-26, 34, 60, (1.6, 1.5, 1.15)))
    woods.lamp(-26, 38, 2.6, (1, 0.96, 0.86), 24)
    fog, far = (0.82, 0.88, 0.80), (0.75, 0.83, 0.78)
woods.milk(190, (-900, 900, -4, 900, -60, 170), far)
woods.milk(70, (-900, 900, 48, 899, -59, -7), fog)  # it lies in the valley, level on top
woods.milk(260, (-900, 900, 47, 899, -58, 9), fog)
woods.corner()
woods.steady()
woods.lens(HALF, 14, 4.0)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
