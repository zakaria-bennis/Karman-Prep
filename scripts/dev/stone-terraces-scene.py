"""The stone terraces: a hill of white travertine in Anatolia, tier over tier of powder-blue pools, seen across the lowest.

    python scripts/dev/stone-terraces-scene.py <day|night> <out.exr> <width> <height> <samples>

Hot springs build such rims themselves: where water runs thinnest it leaves the most stone, so every edge grows into
round lobes that hang over the pool below in folds. Here a field of lobes, cut into level steps, does the same. Nothing
stands before the camera but water.

Judged once, 2026-12-24 (sure it is not a photograph: day 96 and 93, evening 96 and 96), and mended since: uneven tiers that
break off and run into each other, rust in the hollows, a rougher wall, calmer water.
"""
import importlib
import math
import os
import sys

import numpy as np
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s, still = importlib.import_module("streams-kit"), importlib.import_module("streams-still")
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF, SUN = 1.75, 3.5, 31.0, 74
kit.start()
fine = 1.0 if width > 1200 else 0.6
big, mid, small, folds, swell = s.Wander(15, 1), s.Wander(3.4, 2), s.Wander(0.8, 3), s.Wander(0.42, 90), s.Wander(5.5, 91)

# ---- the tiers: how deep each is from its rim to the wall behind, and how high that wall
r_ = np.random.default_rng(12)
DEEP = np.concatenate([[13.5, 5.6, 2.4], 0.9 + 5.6 * r_.uniform(size=20) ** 1.7, [400]])
HIGH = np.concatenate([[0.55, 0.95, 0.40], 0.22 + 1.75 * r_.uniform(size=20) ** 1.6, [0.0]])
EDGE, LEVEL = np.concatenate([[0], np.cumsum(DEEP)]), np.concatenate([[0], np.cumsum(HIGH)])
SEEDS = [(cKDTree(r_.uniform((-110, -12), (110, 140), (int(220 * 152 / a**2), 2))), a) for a in (6.0, 2.6, 1.0)]


def lobes(x, y):
    """How far the round lobes push an edge downhill."""
    at, total = np.stack([np.ravel(x), np.ravel(y)], -1), 0
    for (tree, a), push in zip(SEEDS, (4.6, 2.1, 0.62)):
        total = total + push * np.sqrt(np.clip(1 - (tree.query(at)[0] / (0.95 * a)) ** 2, 0, 1))
    return total.reshape(np.shape(x))


def steps(x, y):
    """Which tier a point is on, the metres behind its rim, and the metres before the wall."""
    wall_ = smooth(2.0, 9.0, y)
    def course(x):
        return y - 1.6 + (lobes(x, y) + 5.0 * big(x, 0.6 * y) + 1.7 * swell(x, y) - 4.2) * wall_ + 0.004 * x**2 * smooth(6, 40, y)

    p = course(x)
    across = (course(x + 0.05) - p) / 0.05
    # it hangs in folds; not where the edge runs toward us, or they would cut it into teeth
    p = p + 0.045 * folds(x + 0.25 * y, 0.05 * y) * wall_ / (1 + (2.2 * across) ** 4)
    k = np.clip(np.searchsorted(EDGE, p, side="right") - 1, 0, len(DEEP) - 1)
    return k, p - EDGE[k], EDGE[k + 1] - p


def stone(x, y):
    k, behind, before = steps(x, y)
    rim = smooth(0.26, 0.10, behind) * (k > 0)
    face = np.clip(1 - before / (0.20 + 0.32 * HIGH[k]), 0, 1)  # the wall leans back, steepest near its top
    basin = -(0.05 + 0.40 * smooth(0.1, 1.6, behind) * (0.75 + 0.25 * np.sin(k * 1.7))) * (1 - rim)
    basin = basin + 0.05 * mid(x * 1.3, y * 1.3) * (1 - rim)
    foot = smooth(0.0, 0.25, face)
    return LEVEL[k] + 0.020 * rim + basin * (1 - foot) + (HIGH[k] + 0.02) * face**0.72


crust = s.height_picture("Rock058")
rows, cols = int(4600 * fine), int(2100 * fine)
y = 1.0 + 119 * np.linspace(0, 1, rows) ** 2.0
y, x = np.meshgrid(y, np.linspace(-1, 1, cols), indexing="ij")
x = x * (y * 0.72 + 2.5)
k, behind, before = steps(x, y)
wall = smooth(0.20 + 0.32 * HIGH[k], 0.10, before)
rough = wall * smooth(0.02, 0.16, before)  # the rim itself is smooth: water runs over it
z = stone(x, y) + smooth(60, 15, y) * ((s.lay(crust, x, y, 1.5) - 0.5) * (0.010 + 0.09 * rough) + 0.045 * rough * s.Wander(0.24, 92)(x, 2.2 * y))
old = 0.6 * mid(x + 9, y) + 0.7 * big(x, y + 5)
land = s.sheet("land", x, y, z, [("wall", wall), ("old", old)])

CELL, X0, Y0 = 0.07, -36.0, 0.5
gy, gx = np.meshgrid(Y0 + np.arange(1000) * CELL, X0 + np.arange(1030) * CELL, indexing="ij")
gk = steps(gx, gy)[0]
level = s.Map("water", (LEVEL[gk], np.zeros_like(gx), np.maximum(0, LEVEL[gk] - stone(gx, gy)), np.zeros_like(gx)), X0, Y0, CELL)

p = s.Paint("land")
pale = p.tone(p.mix(0.4, p.scan("Rock058", "diff", 1.5, 0.2, True), p.scan("marble_cliff_05", "diff", 3.1, 0.7, True)), 0.25, 1.25)
warm = p.mix(p.step(p.number("old"), 0.1, 1.5), (0.80, 0.785, 0.75, 1), (0.66, 0.56, 0.43, 1))  # where the water has not run for years it grays and yellows
pale = p.mix(0.62, pale, warm)
pale = p.mix(1.0, pale, p.ramp(p.scan("Rock058", "disp", 1.5, 0.2, True), (0.2, 0.74), (0.7, 1.04)), "MULTIPLY")
# iron and algae have run down the walls here and there, and left their colour in the hollows
hang = p.node("ShaderNodeMapping", p.spot)
hang.inputs["Scale"].default_value = (2.6, 2.6, 0.30)
stain = p.node("ShaderNodeTexNoise", hang.outputs[0], None, 1.0, 6.0, 0.65).outputs[0]
where = p.node("ShaderNodeTexNoise", p.spot, None, 0.11, 3.0, 0.6).outputs[0]
stain = p.sum("MULTIPLY", p.sum("MULTIPLY", p.step(stain, 0.50, 0.68), p.step(where, 0.50, 0.66)), p.number("wall"))
pale = p.mix(p.sum("MULTIPLY", stain, 0.7), pale, p.mix(p.scan("Rock058", "disp", 0.9, 0.0, True), (0.20, 0.13, 0.07, 1), (0.50, 0.33, 0.17, 1)))
p.put(pale, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.55
p.put(p.bump(p.scan("Rock058", "disp", 0.7, 0.0, True), 0.014, 0.8), p.body.inputs["Normal"])
s.wetted(p, level, (0.36, 0.76, 0.90), 0.75, 0.05)
land.data.materials.append(p.m)

# ---- the water: one level sheet in every pool
row = EYE / np.tan(np.linspace(math.atan(EYE / 1.2), math.atan(EYE / 17), int(900 * fine)))
row = np.concatenate([row, np.linspace(17.02, 72, int(1500 * fine))])
y, x = np.meshgrid(row, np.linspace(-1, 1, int(1500 * fine)), indexing="ij")
x = x * (y * 0.72 + 1.5)
k, behind, before = steps(x, y)
cell = np.maximum(np.gradient(y, axis=0), np.gradient(x, axis=1))
wet = (np.sin(k * 5.3) > -0.72) | (k < 3)  # some pools have run dry
water = s.sheet("water", x, y, LEVEL[k] + still.waves(x, y, cell, steep=0.0008, calm=0.3), keep=wet & (LEVEL[k] > stone(x, y) - 0.004) & (behind > 0.02) & (k < len(DEEP) - 1))
water.data.materials.append(s.water_material(level, ridge=0, ripple=0.00012, tint=(0.90, 0.97, 0.99), roughness=0.012))
water.pass_index = 9  # streams-plate.py finds the pools by it: each lies at its own height

# ---- and the thin sheet that runs over the rims, from pool to pool; what it does live is in the place's scene.ts
y = np.linspace(9, 72, int(2400 * fine))
y, x = np.meshgrid(y, np.linspace(-1, 1, int(1700 * fine)), indexing="ij")
x = x * (y * 0.72 + 1.5)
k, behind, before = steps(x, y)
runs = (s.Wander(1.9, 31)(x, 0.1 * y) + 0.6 * small(x, 0.3 * y) > 0.15) & (np.sin((k + 1) * 5.3) > -0.72)
sheet = s.sheet("running", x, y, stone(x, y) + 0.014, keep=runs & (before < 0.24 + 0.32 * HIGH[k]) & (k < len(DEEP) - 2))
q = s.Paint("running")
gloss = q.node("ShaderNodeBsdfGlossy", (1, 1, 1, 1), 0.10)
q.put(q.node("ShaderNodeMixShader", 0.10, q.node("ShaderNodeBsdfTransparent", (0.955, 0.98, 0.985, 1)).outputs[0], gloss.outputs[0]).outputs[0], q.out.inputs[0])
sheet.data.materials.append(q.m)
sheet.pass_index = 8

s.focus(16.0, 8.0)
s.light_up(
    light,
    ("kloofendal_48d_partly_cloudy_puresky", SUN, 38, 9.0, (1, 0.94, 0.86), 1.4),
    ("qwantani_dawn_puresky", 128, 9, 3.2, (1, 0.69, 0.46), 0.38, (0.74, 0.96, 1.10)),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
