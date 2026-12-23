"""Snow pines: tall pines on a slope of old snow, the low sun behind them laying their shadows toward you; by night
the moon does the same.

    python scripts/dev/places/assets.py 2k pine_tree_01 pine_bark bark_brown_02 fir_sapling_medium fir_sapling snow_02 fir_tree_01 \\
        rock_moss_set_01 dry_branches_medium_01 bark_debris_01 qwantani_sunrise_puresky
    python scripts/dev/snow-pines-scene.py day /tmp/day.exr 2560 1600 192      (then night)
    PLACE_STARS=62:20:5:0.045:36 python scripts/dev/places/plate.py snow-pines /tmp/day.exr /tmp/night.exr 1.7 5 32
"""
import importlib.util
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("trees", os.path.join(here, "woods-trees.py"))
trees = importlib.util.module_from_spec(spec)
spec.loader.exec_module(trees)
woods, bpy = trees.woods, trees.bpy
kit, rng = woods.kit, woods.rng

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.7, 5.0, 32.0
kit.start()

NEAR = ((-3.4, 7.6, 1.0, 0.4, 0), (1.5, 11.2, 1.0, 2.0, 1), (5.9, 9.2, 1.0, 4.0, 2), (-7.6, 12.5, 1.05, 1.0, 3), (-1.6, 17.5, 1.0, 3.0, 2), (4.6, 18.5, 0.95, 5.0, 0),
        (9.6, 15.0, 1.0, 0.9, 1), (-11.5, 20, 1.0, 2.7, 0), (-5.6, 25, 1.0, 5.9, 1), (1.9, 27, 1.05, 1.9, 3), (13.5, 24, 1.0, 3.3, 3))  # fmt: skip


def land(x, y):
    """A slope that climbs away, with drifts across it, humps where things lie buried, and a hollow round every trunk."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    z = 0.045 * np.maximum(y - 6, 0) + 0.05 * np.maximum(-x, 0) ** 1.2 * 0.6
    z = z + 0.15 * np.sin(x * 0.42 + 1.3 * np.sin(y * 0.16)) + 0.10 * np.sin(y * 0.55 + x * 0.21)
    z = z + 0.07 * np.sin(x * 1.7 + 1.9 * np.sin(y * 1.1)) * np.sin(y * 1.4 + 1.6 * np.sin(x * 0.8)) + 0.022 * np.sin(x * 4.7 + 2.2 * np.sin(y * 2.9)) * np.sin(y * 4.1 + 1.5 * np.sin(x * 2.3))
    z = z + 0.018 * np.sin(x * 9.1 + 2.5 * np.sin(y * 5.3)) * np.sin(y * 8.3 + 2.1 * np.sin(x * 6.1)) * (1 + np.sin(x * 0.9 + 2 * np.sin(y * 0.5)))
    for a, b, *_ in NEAR:
        d = np.hypot(x - a, y - b)
        side = np.arctan2(y - b, x - a)  # swept up on one side, hollow on the other
        z = z + (0.16 * np.cos(side + 2.4) - 0.05) * np.exp(-((d / 0.55) ** 2)) + 0.05 * np.exp(-(((d - 0.95) / 0.35) ** 2)) * (1 + np.sin(side * 3 + a))
    return z


snow = woods.surface("snow_02", 2.6, 1.75, 0.3, (0.98, 0.99, 1.0), bump=0.012)
skin = snow.node_tree.nodes["Principled BSDF"]
skin.inputs["Subsurface Weight"].default_value = 0.5
skin.inputs["Subsurface Radius"].default_value = (0.03, 0.035, 0.04)
skin.inputs["Roughness"].default_value, skin.inputs["Specular IOR Level"].default_value = 0.45, 0.35
woods.ground(land, snow, "snow_02", 2.6, 0.035, far=230, spread=1.0, fine=(1500, 1300))

bark = woods.surface("bark_brown_02", 1.0, 0.75, 0.55, (1, 0.90, 0.80), bump=0.05, uv=True, own=0.3)
t = bark.node_tree  # an old pine is gray and plated below, and thin and orange further up
where, up, high, much, scan, ragged, add = (t.nodes.new("ShaderNode" + n) for n in ("TexCoord", "SeparateXYZ", "MapRange", "Mix", "TexImage", "TexNoise", "Math"))
scan.image = bpy.data.images.load(woods.scan("pine_bark", "diff"))
t.links.new(where.outputs["UV"], scan.inputs[0])
t.links.new(where.outputs["Object"], up.inputs[0])
t.links.new(where.outputs["Object"], ragged.inputs["Vector"])
ragged.inputs["Scale"].default_value = 1.6
add.operation, add.inputs[1].default_value = "MULTIPLY_ADD", 5.0
t.links.new(ragged.outputs[0], add.inputs[0])
t.links.new(up.outputs[2], add.inputs[2])
t.links.new(add.outputs[0], high.inputs[0])
high.inputs[1].default_value, high.inputs[2].default_value = 4.6, 7.4
colour = t.nodes["Principled BSDF"].inputs["Base Color"]
before = colour.links[0].from_socket
much.data_type = "RGBA"
a, b = [i for i in much.inputs if i.type == "RGBA"][:2]
glow = t.nodes.new("ShaderNodeHueSaturation")
glow.inputs["Saturation"].default_value, glow.inputs["Value"].default_value, glow.inputs["Hue"].default_value = 1.15, 1.35, 0.515
t.links.new(scan.outputs[0], glow.inputs["Color"])
t.links.new(high.outputs[0], much.inputs[0])
t.links.new(before, a)
t.links.new(glow.outputs[0], b)
t.links.new(next(o for o in much.outputs if o.type == "RGBA"), colour)

fine = woods.every("pine_tree_01", tuple(f"_twig_{k}_LOD1" for k in "abcfg"))
far = woods.every("pine_tree_01", tuple(f"_twig_{k}_LOD2" for k in "abcfg"))
real = trees.boles()
pines = [
    trees.tree("pine", 1, 21, 0.23, [], bark, 1.0, 2.9, 0.55, 0.9, 1.0, 0.02, 0.9, twigs=fine, wander=0.3, deep=0.06, foot=0.55, rise=1.6, bole=real[0]),
    trees.tree("old pine", 2, 23, 0.29, [], bark, 1.0, 3.6, 0.50, 0.9, 1.0, 0.03, 0.9, 0, twigs=fine, wander=0.3, deep=0.06, foot=0.55, rise=1.6, bole=real[1]),
    trees.tree("slim pine", 3, 19, 0.16, [], bark, 1.0, 2.4, 0.58, 0.9, 1.0, 0.03, 0.9, twigs=far, wander=0.3, deep=0.06, foot=0.55, rise=1.6, bole=real[2]),
    trees.tree("low pine", 4, 17, 0.19, [], bark, 1.0, 2.8, 0.36, 0.8, 1.0, 0.04, 0.85, twigs=far, wander=0.3, deep=0.06, foot=0.55, rise=1.6, bole=real[0]),
    trees.tree("leaning pine", 5, 20, 0.18, [], bark, 1.0, 2.6, 0.54, 0.9, 1.0, 0.09, 0.85, twigs=far, wander=0.3, deep=0.06, foot=0.55, rise=1.6, bole=real[2]),
    trees.tree("dead pine", 6, 14, 0.14, [], bark, 1.0, 1.3, 0.22, 0.6, 1.0, 0.05, 0.0, twigs=far, wander=0.3, deep=0.06, foot=0.55, rise=1.6, bole=real[1]),
]
lean = np.random.default_rng(8).normal(0, 0.035, (len(NEAR), 2))  # each its own way
close = [woods.put(woods.again(pines[k]), x, y, float(land(x, y)) - 0.10, turn, s, tuple(lean[i])) for i, (x, y, s, turn, k) in enumerate(NEAR)]
r = np.random.default_rng(6)
clods = trees.clods(r)
for o in clods:
    o.data.materials.append(snow)
# it lies broken round every foot, clings to the lowest bark, and has blown into the furrows on one side
spots = []
for x, y, size, _, k in NEAR:
    way, wide = r.uniform(0, 6.3, 260), (0.23, 0.29, 0.16, 0.19)[k] * size * 1.35
    away = wide + np.abs(r.normal(0, 0.13, 260))
    a, b = x + away * np.cos(way), y + away * np.sin(way)
    spots.append(np.stack([a, b, land(a, b) + 0.05 * np.exp(-(away - wide) / 0.07) * r.uniform(-0.3, 1, 260)], -1))
spots = np.concatenate(spots)
kit.scatter("broken snow", clods, spots, np.clip(r.lognormal(-0.1, 0.55, len(spots)), 0.3, 2.6), [1] * len(clods), 0.6)
for m in list(bpy.data.materials):
    if m.use_nodes and "trunk" in m.name:  # it lies on the roots, and the wind has thrown a little against the bark
        woods.regrade(m, 1.2, 0.95, (1.08, 0.97, 0.88), own=0.3)
        woods.whiten(m, 0.10, 0.25, 0.42)
        woods.whiten(m, 1.12, 0.15, 0.5, toward=(-0.80, -0.35, 0.45))
woods.grade("pine_tree_01_twig", 0.9, 1.1, (0.88, 1.0, 0.85))

p = trees.apart(NEAR, (-130, 130, 28, 225), 3800, 4.4, lambda x, y: float(abs(x) < y * 0.7 + 12) * (0.35 if x > 4 and y < 70 else 1))  # a way in for the sun
kit.scatter("wood", pines, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.1], -1), rng.uniform(0.75, 1.2, len(p)), [4, 3, 4, 3, 2, 1], 0.02)
firs = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD2" for k in "abc"])  # the dark wall behind
q = trees.apart(NEAR, (-140, 140, 34, 225), 2600, 3.6, lambda x, y: float(abs(x) < y * 0.7 + 12) * float(np.clip((y - 30) / 60 + (abs(x) - 6) / 40, 0, 1)))
kit.scatter("firs", firs, np.stack([q[:, 0], q[:, 1], land(q[:, 0], q[:, 1]) - 0.2], -1), rng.uniform(0.6, 1.4, len(q)), [1] * 3, 0.02)
young = woods.every("fir_sapling_medium", tuple(f"_{k}_LOD1" for k in "abc"))
tiny = woods.every("fir_sapling", ("_a", "_b", "_c"))
clear = lambda x, y: np.clip((np.abs(x - 0.6) - 3.0) / 3 + np.clip((y - 24) / 10, 0, 1), 0, 1)  # noqa: E731
woods.strew("young firs", young, land, 260, (-90, 90, 13, 150), (0.4, 1.5), None, clear, 0.2, 0.04)
woods.strew("little firs", tiny, land, 60, (-26, 26, 6.5, 40), (0.6, 1.7), None, clear, 0.12, 0.05)
shed = lambda x, y: np.clip(sum(np.exp(-np.hypot(x - a, y - b) / 0.7) for a, b, *_ in NEAR), 0.02, 1)  # noqa: E731
woods.strew("twigs", woods.every("dry_branches_medium_01", ("_a", "_b", "_c")), land, 420, (-20, 20, 3.0, 30), (0.3, 0.9), None, shed, 0.03, 0.3)
woods.strew("flakes", woods.every("bark_debris_01", "LOD1"), land, 2600, (-14, 14, 2.0, 30), (0.08, 0.45), None, shed, 0.006, 0.25)
woods.strew("needles", far, land, 1500, (-14, 14, 2.0, 30), (0.10, 0.35), None, shed, 0.0, 0.5)
woods.strew("dropped sprays", far, land, 160, (-14, 14, 2.4, 26), (0.3, 0.7), None, shed, 0.01, 0.4)
rocks = woods.every("rock_moss_set_01", tuple(f"rock0{k}" for k in range(1, 7)))
for x, y, s, turn, k in ((3.4, 7.4, 0.34, 1.0, 1), (-5.4, 10.4, 0.5, 0.4, 2)):
    woods.put(rocks[k].copy(), x, y, float(land(x, y)) - 0.16, turn, s)
woods.grade("dry_branches", 0.4, 0.8, (1, 0.92, 0.8))
for m in list(bpy.data.materials):
    if m.use_nodes and m is not bark and "trunk" not in m.name and any(k in m.name for k in ("fir_", "pine_tree", "rock_moss")):
        woods.whiten(m, *((0.42, 0.3, 0.45) if "twig" in m.name else (0.35, 0.3, 0.3)))

if light == "night":
    woods.moonlit(-36, 27)
else:
    kit.sky("qwantani_sunrise_puresky", -36, 14, 0.0, (1, 1, 1), 0.5)
    woods.lamp(-36, 21, 24, (1, 0.78, 0.52), 0.5)
woods.corner()
woods.steady()
woods.lens(HALF, 10, 2.8)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
