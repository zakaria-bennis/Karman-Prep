"""The Louisiana coast early on a still morning: a channel that winds through salt meadow cordgrass, the sky lying in the
water, and a far low line of oaks on the old shore ridge.

    python dev/marsh-scene.py <day|night> out.exr 1920 1200 110

SUN_LEFT, SUN_HIGH, EYE, PITCH, HALF, SHIFT, THICK: other light, another camera, thinner grass for trying.
"""
import importlib
import importlib.util
import math
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
spec = importlib.util.spec_from_file_location("woods-kit", os.path.join(here, "woods-kit.py"))
woods = importlib.util.module_from_spec(spec)
spec.loader.exec_module(woods)
kit, bpy = woods.kit, woods.bpy
m = importlib.import_module("meadows-kit")


def given(name, usual):
    return float(os.environ.get(name, usual))


light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF, SHIFT, THICK = given("EYE", 4.3), given("PITCH", 1.0), given("HALF", 31), given("SHIFT", 0), given("THICK", 1)
kit.start()
kit.rng = m.kit.rng = woods.rng = m.rng = rng = np.random.default_rng(41)
lumps, ragged, broad = m.soft(26, 5), m.soft(18, 9), m.soft(30, 23)


def dry(x, y):
    """Over 0 the marsh stands, under 0 there is water: roughly metres from the edge of the channel."""
    x, y = np.asarray(x, float) + SHIFT, np.asarray(y, float)
    # the channel swings across the view, wider where it turns
    middle = 1.5 + 13 * np.sin(y / 27 - 0.55) * np.clip(y / 40, 0.25, 1) + 30 * np.sin(y / 62 - 0.35) * np.clip((y - 40) / 90, 0, 1)
    wide = 6.2 + 2.2 * np.sin(y / 19 + 1) + 0.05 * np.maximum(y - 30, 0)
    river = np.abs(x - middle) - wide
    # ponds lie in the marsh beyond, long and flat
    pond = 6 - 13 * (m.over(broad, x + 60, y * 1.6, 330) - 0.35) + 40 * np.exp(-y / 24)
    edge = 1.3 * m.over(ragged, x, y, 26) + 0.5 * m.over(lumps, x, y, 7)
    return np.minimum(river, pond) + edge


def land(x, y):
    return np.clip(dry(x, y) * 0.16 - 0.19, -0.7, 0.06)


# (that shore has no stones: the scan's own go flat, and its picture is drawn small)
mud = woods.surface("red_dirt_mud_01", 5.5, 0.30, 0.22, (1.0, 0.96, 0.88), bump=0.004)
woods.ground(land, mud, "red_dirt_mud_01", 5.5, 0.0, far=2600, spread=1.0)

# ---- the water: still, dark below, with the faintest breath of wind on it
water = m.Paint("water")
where = water.node("ShaderNodeNewGeometry").outputs["Position"]
stretch = water.node("ShaderNodeMapping", where)
stretch.inputs["Scale"].default_value = (0.8, 2.2, 1)
calm = water.node("ShaderNodeTexNoise", where, None, 0.035, 2.0).outputs[0]
fine = water.node("ShaderNodeTexNoise", stretch.outputs[0], None, 1.6, 3.0).outputs[0]
swell = water.node("ShaderNodeTexNoise", stretch.outputs[0], None, 0.28, 2.0).outputs[0]
high = water.sum("ADD", water.sum("MULTIPLY", fine, water.ramp(calm, (0.42, 0.10), (0.62, 1.0))), water.sum("MULTIPLY", swell, 1.4))
bump = water.node("ShaderNodeBump")
bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 1.0, given("WIND", 0.006)
water.put(high, bump.inputs["Height"])
body = water.body
water.put((0.016, 0.022, 0.018, 1), body.inputs["Base Color"])
water.put(0.02, body.inputs["Roughness"])
water.put(1.5, body.inputs["IOR"])
water.put(bump.outputs[0], body.inputs["Normal"])
far = 9000.0
plane = kit.mesh("water", [(-far, -30, 0), (far, -30, 0), (far, far, 0), (-far, far, 0)], [(0, 1, 2, 3)])
plane.data.materials.append(water.m)

# ---- cordgrass: tall, close, this year's green over last year's straw
fresh = dict(hue=0.512, sat=0.95, value=1.15, through=0.5)
fine_, tuft = m.leaves("grass_medium_01", dry=0.16, straw=(0.52, 0.38, 0.17), **fresh), m.leaves("grass_medium_02", dry=0.20, straw=(0.50, 0.37, 0.17), **fresh)


once = {}


def plants(asset, pattern):
    """Read once: every reading brings all of the asset's pictures with it again."""
    if (asset, pattern) not in once:
        once[asset, pattern] = m.plants(asset, pattern)
    return once[asset, pattern]


def mixes(lod, thin, big):
    return [
        (plants("grass_medium_01", rf"01_tall_._LOD{lod}"), fine_, 120 * thin * THICK, 2.0 * big, 3.6 * big, 0.3),
        (plants("grass_medium_01", rf"01_mid_._LOD{lod}"), fine_, 26 * thin * THICK, 1.8 * big, 3.2 * big),
        (plants("grass_medium_02", r"02_[de]$"), tuft, 9 * thin * THICK, 1.3 * big, 2.3 * big, 0.4),
    ]


for start, end, wide, lod, thin, big, many in ((3.0, 16, 0.42, 0, 1.0, 1.0, 6), (16, 50, 0.7, 1, 0.75, 1.05, 5), (50, 150, 1.25, 2, 0.42, 1.2, 4), (150, 420, 2.4, 2, 0.16, 1.5, 3)):
    x, y = m.places(start, end, wide * 1.15, HALF, wide * 2)
    d = dry(x, y)
    ok = d > wide * 0.10 - 0.15
    x, y, d = x[ok], y[ok], d[ok]
    # lower where it wades at the edge, and never one height over the meadow
    tall = np.clip(0.58 + d * 0.10, 0.5, 1.0) * np.clip(1.0 + 0.16 * m.over(lumps, x + 40, y, 60) + 0.10 * m.over(ragged, x, y, 15), 0.7, 1.4)
    m.spread(f"cordgrass {start}", [m.patch("cordgrass", mixes(lod, thin, big), wide, seed=k + int(start)) for k in range(many)], x, y, land, tall, None, 0.03, wide=wide)
x, y = m.places(420, 1100, 15, HALF, 15)
ok = dry(x, y) > 3
m.spread("far marsh", [m.patch("far marsh", mixes(2, 0.035, 2.0), 11, seed=k) for k in range(2)], x[ok], y[ok], land, 1.0, None, 0.02, wide=8)

# ---- the old shore ridge, a low dark line of oaks half a mile off, broken by open sky
oaks = woods.every("tree_small_02", "02_LOD1")
m.freshen(oaks, 0.505, 0.6, 0.5)
p = np.stack([rng.uniform(-800, 800, 5200), rng.uniform(560, 700, 5200)], -1)
line = np.sin(p[:, 0] / 105 + 0.6) + 0.6 * np.sin(p[:, 0] / 41 + 2.0)
p, line = p[line > 0.1], line[line > 0.1]
size = rng.uniform(1.3, 2.3, len(p)) * np.clip(0.62 + 0.35 * line, 0.5, 1.15)
kit.scatter("ridge", oaks, np.stack([p[:, 0], p[:, 1], np.full(len(p), -0.4)], -1), size, [1] * len(oaks), 0.04)

if light == "night":
    woods.evening((0.10, 0.11, 0.24), (0.46, 0.22, 0.26), (given("SUN_LEFT", 50), 2, 62, (0.62, 0.24, 0.16)))
else:
    left, tall = given("SUN_LEFT", 48), given("SUN_HIGH", 22)
    kit.sky("kloppenheim_06_puresky", left, tall, 0.0, (1, 1, 1), 1.0)
    woods.lamp(left, tall, given("SUN", 48), (1, 0.86, 0.68), 0.5)
print("built, using", round(__import__("resource").getrusage(__import__("resource").RUSAGE_SELF).ru_maxrss / 1e6, 1), "GB at most", flush=True)
for gone in filter(None, os.environ.get("WITHOUT", "").split(",")):  # for finding out what costs
    for o in [o for o in bpy.context.scene.collection.objects if o.name.startswith(gone)]:
        bpy.data.objects.remove(o)
bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
woods.corner()
woods.steady()
kit.render(out, width, height, samples, EYE, PITCH, HALF)
