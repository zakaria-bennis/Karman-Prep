"""Wax palms in the Cocora valley, Colombia: the tallest palms there are, fifty metres of pale stem, standing alone and in
companies on green pasture across an open valley, cloud drifting between them; after rain in the evening it is all green dusk.
The land is the measured one (NASA SRTM, by way of AWS Terrain Tiles, public domain).

    python scripts/dev/places/assets.py 2k leafy_grass aerial_grass_rock grass_medium_01 grass_medium_02 grass_bermuda_01 tree_small_02
    python scripts/dev/woods-survey.py
    python scripts/dev/misty-palms-scene.py day /tmp/day.exr 2560 1600 192      
"""
import importlib
import importlib.util
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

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
# metres east and north of the middle of the survey, the bearing, and the camera (EYE above the ground at the spot)
SPOTS = {"a": (-600, 900, 120, -4.5, 30.0), "b": (0, -700, 20, -3.0, 28.0), "c": (-100, 900, 190, -4.0, 30.0)}
SPOT = SPOTS[os.environ.get("PLACE_SPOT", "b")]
EYE, PITCH, HALF = 8.0, SPOT[3], SPOT[4]
kit.start()
r = np.random.default_rng(57)
survey = np.load(f"{kit.ASSETS}/survey/cocora.npz")
TRUE, STEP, ROW, COL = gaussian_filter(survey["land"], 0.9), float(survey["step"]), float(survey["row"]), float(survey["col"])
small, blot = m.soft(5, 3), m.soft(20, 4)
SIN, COS = np.sin(np.radians(SPOT[2])), np.cos(np.radians(SPOT[2]))


def land(x, y):
    """The true hills, and what is too small for a survey: hummocks, slips, and the folds water cuts."""
    x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
    e, n = SPOT[0] + SIN * y + COS * x, SPOT[1] + COS * y - SIN * x
    z = map_coordinates(TRUE, [ROW - n / STEP, COL + e / STEP], order=3, mode="nearest", prefilter=False)
    return z + m.over(blot, x, y, 900) * 1.6 + m.over(small, x, y, 1900) * 1.1 + m.over(small, x + 70, y, 260) * 0.32 + steps(x, y, z) - BASE


def steps(x, y, z):
    """The paths cattle tread level along a slope, one above another, broken here and there."""
    return 0.26 * np.sin(z / 1.9 * 2 * np.pi + 2.5 * m.over(small, x, y, 700)) * np.clip(0.6 + m.over(small, x + 300, y, 420), 0, 1.3) * np.clip((np.hypot(x, y) - 30) / 60, 0, 1)


BASE = 0.0
BASE = float(land(np.zeros(1), np.zeros(1))[0])


def wooded(x, y):
    """The wood keeps to the ravines and the steepest ground; the rest is grazed."""
    return np.clip(np.clip(m.hollow(land, x, y, 40) / 2.6 - 0.18, 0, 1) + np.clip((m.slope(land, x, y, 24) - 33) / 8, 0, 1) + 0.42 * m.over(blot, x + 500, y, 2600) - 0.05, 0, 1)


ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.8, 160, 160), np.geomspace(162, 9000, 1500)]), np.linspace(-1, 1, 1300), indexing="ij")
side = across * (ahead * 0.68 + 4)
steep = np.clip((m.slope(land, side, ahead, 12) - 22) / 16, 0, 1)
turf = m.sheet("land", side, ahead, land(side, ahead), [("wood", wooded(side, ahead)), ("steep", steep), ("far", np.clip(ahead / 700, 0, 1)), ("damp", np.clip(0.5 + m.hollow(land, side, ahead, 26) / 3, 0, 1))])
p = m.Paint("land")
here = p.node("ShaderNodeNewGeometry").outputs["Position"]
tufts, clumps, wide = (p.node("ShaderNodeTexNoise", here, None, k, 6.0).outputs[0] for k in (0.9, 0.17, 0.021))
grass = p.ramp(wide, (0.30, (0.036, 0.088, 0.018)), (0.50, (0.058, 0.120, 0.024)), (0.70, (0.094, 0.142, 0.034)))
grass = p.mix(p.ramp(p.number("far"), (0.0, 0.55), (0.5, 0.12)), grass, p.tone(p.scan("leafy_grass", "diff", 7), 0.49, 1.0, 1.0))
_, there, _ = p.turfed("aerial_grass_rock", 15, 0.6, 0.52, 1.1, 0.8)
grass = p.mix(p.ramp(p.number("far"), (0.1, 0.0), (0.6, 0.35)), grass, there)
grass = p.mix(1.0, grass, p.ramp(p.sum("ADD", p.sum("MULTIPLY", tufts, 0.5), p.sum("MULTIPLY", clumps, 0.5)), (0.36, (0.50, 0.58, 0.48)), (0.50, (1.0, 1.0, 1.0)), (0.64, (1.38, 1.28, 1.15))), "MULTIPLY")
grass = p.mix(p.sum("MULTIPLY", p.ramp(p.number("damp"), (0.55, 0.0), (0.95, 1.0)), 0.55), grass, (0.030, 0.072, 0.014, 1))
# the level paths cattle tread along a slope, and slips where the red earth shows
gx, gy, gz = p.node("ShaderNodeSeparateXYZ", here).outputs
tread = p.node("ShaderNodeTexNoise", p.node("ShaderNodeCombineXYZ", p.sum("MULTIPLY", gx, 0.022), p.sum("MULTIPLY", gy, 0.022), p.sum("MULTIPLY", gz, 0.85)).outputs[0], None, 1.0, 3.0).outputs[0]
paths = p.sum("MULTIPLY", p.ramp(tread, (0.54, 0.0), (0.62, 1.0)), p.ramp(p.number("steep"), (0.0, 0.1), (0.4, 1.0)))
grass = p.mix(p.sum("MULTIPLY", paths, 0.45), grass, (0.155, 0.135, 0.060, 1))
bare = p.sum("ADD", p.number("steep"), p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", clumps, 0.5), 2.2), p.sum("MULTIPLY", p.sum("SUBTRACT", tufts, 0.5), 1.4)))
grass = p.mix(p.ramp(bare, (1.05, 0.0), (1.55, 0.75)), grass, (0.170, 0.095, 0.050, 1))
p.put(p.mix(p.ramp(p.number("wood"), (0.5, 0.0), (0.9, 0.85)), grass, (0.022, 0.040, 0.012, 1)), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.12
bump = p.node("ShaderNodeBump", 0.7)
bump.inputs["Distance"].default_value = 0.9
p.put(p.sum("ADD", p.sum("ADD", p.relief("leafy_grass", 9), p.sum("MULTIPLY", clumps, 1.3)), p.sum("MULTIPLY", tread, 1.2)), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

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

crowns = tropics.palms(r, 10, (0, 0), (4.0, 5.8), (22, 40))
palms = []
for k, (tall, thick, lean) in enumerate(((46, 0.24, 0.7), (52, 0.26, 1.6), (39, 0.22, 0.4), (57, 0.27, 1.1), (30, 0.21, 0.9), (48, 0.24, 2.4), (43, 0.25, 0.3), (55, 0.25, 1.9), (24, 0.20, 0.5), (50, 0.27, 0.8))):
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

# they stand as cattle and axes have left them: alone, in loose companies, thick only at the edges of the woods
company = lambda x, y: np.clip(0.10 + 0.55 * m.over(blot, x, y + 300, 1700) + 0.35 * m.over(small, x, y, 1500), 0.03, 1) * (m.slope(land, x, y, 20) < 36)  # noqa: E731
q = [np.stack(m.places(a, b, gap, HALF, 30), -1) for a, b, gap in ((150, 700, 17), (700, 2600, 24))]
q = np.concatenate(q)
q = q[rng.uniform(size=len(q)) < company(q[:, 0], q[:, 1]) * 0.42]
q = q[m.seen(q[:, 0], q[:, 1], land, EYE, 48, 2)]
tall = np.clip(rng.lognormal(0, 0.20, len(q)), 0.45, 1.25)
kit.scatter("palms", palms, np.stack([q[:, 0], q[:, 1], land(q[:, 0], q[:, 1]) - 0.3], -1), tall, [1] * 10, 0.022)
print("palms", len(q), "nearest", round(float(q[:, 1].min())), flush=True)

# woods in the ravines, single bushes on the pasture, and grass as far as a tuft can be told
bush = woods.every("tree_small_02", "LOD1") or woods.every("tree_small_02", "")
m.freshen(bush, 0.485, 0.8, 0.62)
size = max(o.dimensions.z for o in bush)
for name, a, b, gap, chance, low, high in (("ravines", 130, 900, 5.5, 0.9, 5, 14), ("ravines far", 900, 5200, 11, 0.9, 8, 18), ("bushes", 110, 2200, 9, 0.12, 0.8, 4.5), ("trees", 150, 3500, 30, 0.16, 5, 13)):
    x, y = m.places(a, b, gap, HALF, 30)
    want = np.clip(wooded(x, y) * 1.5 - 0.35, 0, 1) if "ravines" in name else 1 - wooded(x, y)
    ok = rng.uniform(size=len(x)) < want * chance
    x, y = x[ok], y[ok]
    ok = m.seen(x, y, land, EYE, high, 2)
    x, y = x[ok], y[ok]
    kit.scatter(name, bush, np.stack([x, y, land(x, y) - 0.4], -1), rng.uniform(low, high, len(x)) / size, [1] * len(bush), 0.05)
    print(name, len(x), flush=True)
green = dict(hue=0.500, sat=0.92, value=1.5, through=0.5)
blade, tuft, broad = m.leaves("grass_medium_01", **green), m.leaves("grass_medium_02", **green), m.leaves("grass_bermuda_01", hue=0.50, sat=0.95, value=1.45)


def grass_of(lod, thin, big):
    return lambda: [
        (m.plants("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), blade, 42 * thin, 0.45 * big, 0.95 * big),
        (m.plants("grass_medium_02", r"02_[cde]$"), tuft, 7 * thin, 0.4 * big, 0.95 * big, 0.6),
        (m.plants("grass_bermuda_01", r"01_medium"), broad, 60 * thin, 1.0 * big, 2.0 * big),
    ]


m.carpet("pasture", ((8, 45, 1.7, 3, grass_of(1, 0.7, 1.0)), (45, 190, 4.5, 3, grass_of(2, 0.35, 1.3))), land, EYE, HALF, lambda x, y: wooded(x, y) < 0.5, vary=0.3)

woods.evening((0.66, 0.74, 0.78), (0.90, 0.93, 0.90), (-30, 32, 55, (1.5, 1.4, 1.15)))
woods.lamp(-30, 36, 2.2, (1, 0.96, 0.88), 22)
# the air of a wet morning, and cloud lying in the valley: seen, not lit. The page lets more drift through
floor = float(np.min(land(np.linspace(-300, 300, 60), np.full(60, 700.0))))
woods.milk(9000, (-9000, 9000, -40, 8990, -900, 1500), (0.80, 0.86, 0.86))
woods.milk(620, (-8900, 8900, 60, 8950, -890, floor + 48), (0.84, 0.89, 0.87))
print("floor", floor, flush=True)
woods.corner()
woods.steady()
kit.render(out, width, height, samples, EYE, PITCH, HALF)
