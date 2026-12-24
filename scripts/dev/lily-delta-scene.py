"""A flooded grassland with lilies and tall palms: a channel of a great African delta early in the morning, seen from a hand's
breadth over the water. Lilies, papyrus and palms are grown in code (meadows-wetland.py); grass, bushes and trees are scans.

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/lily-delta/CREDITS.md>
    python scripts/dev/places/assets.py 2k leafy_grass withered_grass palm_bark
    python scripts/dev/places/assets.py 16k qwantani_sunset_puresky drackenstein_quarry_puresky
    python scripts/dev/lily-delta-scene.py day /tmp/day.exr 2560 1600 128      (then night)
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
wet = importlib.import_module("meadows-wetland")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 0.62, -1.2, 25.0
kit.start()
blot, small, tiny = m.soft(9, 6), m.soft(5, 7), m.soft(3, 8)


def shore(x, y):
    """Above 0: an island or the far bank; below: water, in metres to the edge, about."""
    wave = m.over(blot, x, y, 1100) * 9 + m.over(small, x, y, 420) * 3
    left = 46 - np.hypot((x + 88) / 1.5, y - 150) + wave
    right = 38 - np.hypot((x - 92) / 1.4, y - 215) + wave
    small_ = 15 - np.hypot((x - 36) / 1.8, y - 118) + wave * 0.5
    far = y - 390 - 0.12 * x + wave * 3
    return np.maximum(np.maximum(left, right), np.maximum(small_, far))


def ground(x, y):
    d = shore(x, y)
    return np.where(d > 0, 0.85 * (1 - np.exp(-np.clip(d, 0, None) / 22)) + 0.10 * m.over(small, x, y, 60) * np.clip(d / 6, 0, 1), np.clip(d * 0.12, -1.2, 0) - 0.02)


still = lambda x, y: np.zeros(len(x))  # noqa: E731  the water's own level

ahead, across = np.meshgrid(np.concatenate([np.geomspace(20, 700, 420), np.geomspace(705, 9000, 80)]), np.linspace(-1, 1, 900), indexing="ij")
side = across * (ahead * 0.56 + 4)
turf = m.sheet("land", side, ahead, ground(side, ahead), [("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 260) + 0.16 * m.over(small, side, ahead, 70), 0, 1))])
p = m.Paint("land")
c = p.mix(p.number("blot"), p.tone(p.scan("withered_grass", "diff", 4), 0.5, 0.9, 0.8), p.tone(p.scan("leafy_grass", "diff", 6), 0.5, 1.0, 0.85))
p.put(c, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
turf.data.materials.append(p.m)
# the water: brown and clear, dark where one looks down into it, a mirror farther off
pool = m.sheet("water", *np.meshgrid(np.linspace(-9000, 9000, 40), np.linspace(-30, 9000, 40), indexing="ij"), np.zeros((40, 40)))
w = m.Paint("water")
w.body.inputs["Base Color"].default_value = (0.012, 0.014, 0.008, 1)
w.body.inputs["Roughness"].default_value, w.body.inputs["Specular IOR Level"].default_value, w.body.inputs["IOR"].default_value = 0.012, 0.5, 1.33
where = w.node("ShaderNodeNewGeometry").outputs["Position"]
ripple = w.node("ShaderNodeBump", 0.05)
ripple.inputs["Distance"].default_value = 0.05
w.put(w.sum("ADD", w.node("ShaderNodeTexNoise", where, None, 1.3, 2.0).outputs[0], w.sum("MULTIPLY", w.node("ShaderNodeTexNoise", where, None, 0.22, 2.0).outputs[0], 2.0)), ripple.inputs["Height"])
w.put(ripple.outputs[0], w.body.inputs["Normal"])
pool.data.materials.append(w.m)


# ---- lilies: rafts of pads with lanes of open water between, thick to the sides, open in the middle
def raft(x, y):
    lane = np.exp(-(((x - 0.5 - 2.2 * np.sin(y / 11)) / (0.7 + y * 0.055)) ** 2))  # where a boat would go
    return m.over(blot, x, y * 0.6, 260) * 0.55 + m.over(small, x, y * 0.7, 75) * 0.35 + 0.28 - 0.95 * lane


for close, near, far, apart in ((0, 1.0, 8, 0.16), (1, 8, 32, 0.21), (2, 32, 150, 0.42)):
    x, y = m.places(near, far, apart, HALF, 1)
    r = raft(x, y)
    ok = (shore(x, y) < -1) & (rng.uniform(size=len(x)) < np.clip(r * 1.5, 0.004, 0.80))
    x, y, r = x[ok], y[ok], r[ok]
    size = np.clip(rng.lognormal(np.log(0.115), 0.32, len(x)), 0.05, 0.21) * (1.0 if close < 2 else 1.7)
    print("pads", near, len(x), flush=True)
    m.spread(f"pads {near}", wet.pads(m, close), x, y, lambda x, y: 0.003 * rng.uniform(size=len(x)), size, None, 0.0, 0.0, 0.012, 0.01)
    ok = rng.uniform(size=len(x)) < np.clip(0.02 + 0.07 * r + 0.05 * m.over(tiny, x + 40, y, 60), 0.004, 0.2) * (1.0 if close < 2 else 1.5)
    m.spread(f"lilies {near}", wet.lilies(m, close), x[ok], y[ok], still, rng.uniform(0.8, 1.25, ok.sum()) * (1.0 if close < 2 else 1.3), None, 0.0, 0.0, 0.05, 0.01)
    print("lilies", ok.sum(), flush=True)

# ---- grass that stands in the water, papyrus, the islands' own grass, their bushes, trees and palms
fresh = dict(hue=0.505, sat=1.0, value=1.5, through=0.5, straw=(0.42, 0.33, 0.13))
blade, flat = m.leaves("grass_medium_01", dry=0.30, **fresh), m.leaves("grass_medium_01", dry=0.35, cut="flat", **fresh)
reeds = lambda lod, big: lambda: [(m.plants("grass_medium_01", rf"01_(tall|large)_._LOD{lod}"), blade if lod < 2 else flat, 34 if lod < 2 else 20, 1.6 * big, 3.6 * big, 0.7)]  # noqa: E731
stands = lambda x, y: (shore(x, y) < 0) & (m.over(small, x + 210, y * 0.5, 230) * 0.8 + m.over(blot, x, y, 700) * 0.4 + np.clip(shore(x, y) / 9 + 1, 0, 1) * 2.4 + np.clip(np.abs(x) / (y * 0.47) - 0.62, 0, 1) * 1.6 > 1.15)  # noqa: E731
m.carpet("reeds", [(5, 40, 0.8, 5, reeds(1, 1.0)), (40, 420, 2.2, 5, reeds(2, 1.25))], still, EYE, HALF, stands, vary=0.5)
m.carpet("island grass", [(60, 460, 2.4, 5, lambda: [(m.plants("grass_medium_01", r"01_(tall|large)_._LOD2"), flat, 18, 1.6, 3.8, 0.7), (m.plants("grass_medium_02", r"02_[cde]$"), m.leaves("grass_medium_02", dry=0.6, **fresh), 5, 1.4, 2.8, 0.7)]), (460, 1500, 7, 4, lambda: [(m.plants("grass_medium_01", r"01_(tall|large)_._LOD2"), flat, 7, 2.4, 4.6, 0.6)])], ground, EYE, HALF, lambda x, y: shore(x, y) > 0, vary=0.5)
x, y = m.places(14, 420, 3.2, HALF, 6)
edge = shore(x, y)
ok = (edge < 1.5) & (edge > -7) & (rng.uniform(size=len(x)) < np.clip(0.30 + 0.35 * m.over(small, x, y, 160), 0, 0.8))
m.spread("papyrus", wet.papyrus(m, 1), x[ok], y[ok], still, rng.uniform(0.8, 1.35, ok.sum()), None, 0.0, 0.0, 0.05)
o = wet.papyrus(m, 0, 2)
for k, (x0, y0, size) in enumerate(((-4.9, 9.6, 0.92), (6.6, 13.0, 1.05), (-9.5, 19.0, 1.1))):
    q = o[k % 2].copy()
    q.location, q.scale, q.rotation_euler = (x0, y0, 0), (size,) * 3, (0, 0, k * 2.0)
    bpy.context.scene.collection.objects.link(q)
trees = kit.grab("island_tree_01", ["island_tree_01_LOD1"]) + kit.grab("island_tree_02", ["island_tree_02_LOD1"])
bush = kit.grab("searsia_burchellii", [f"searsia_burchellii_{k}_LOD1" for k in ("large", "medium", "small")]) + kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD1" for k in "abcd"])
m.freshen(trees, 0.50, 0.85, 1.0), m.freshen(bush, 0.50, 0.85, 1.1)
for name, kinds, near, far, apart, share, low, high, tall in (("bushes", bush, 80, 1500, 6, 0.32, 0.6, 1.5, 1.0), ("trees", trees, 90, 2500, 11, 0.20, 5.0, 12.0, 4.6), ("palms", wet.palms(m), 100, 2600, 9, 0.065, 0.6, 1.3, 1.0)):
    x, y = m.places(near, far, apart, HALF, 10)
    ok = (shore(x, y) > 2.5) & (rng.uniform(size=len(x)) < share * np.clip((0.9, 0.25)[name == "palms"] + (1.0, 1.7)[name == "palms"] * m.over(small, x + 300 * len(name), y, 520), 0.03, 2.5))
    ok &= (np.abs(x) > y * 0.10) | (y > 380)  # the middle stays open
    print(name, ok.sum(), flush=True)
    m.spread(name, kinds, x[ok], y[ok], ground, rng.uniform(low, high, ok.sum()) / tall, None, 0.15, 0.0, 0.03)

if light == "night":  # copper African dusk, the sun going down in its own dust
    m.photographed("qwantani_sunset_puresky", 8, 5.7, 1.6, (1, 0.46, 0.18), 0.40, face=0.622, shown=0.9, angle=3)
    m.moon(8, 5.7, (1.0, 0.30, 0.04), 8.0)  # the sun, red and dim enough to look at
else:
    m.photographed("drackenstein_quarry_puresky", 92, 11, 8.5, (1, 0.72, 0.46), 0.62, face=0.86, shown=1.0)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
