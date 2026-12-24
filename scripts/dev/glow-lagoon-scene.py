"""The glow lagoon: a bay with a curved sand shore, shore trees and a low headland, at sunrise and at night. The water
in it is real, filmed (glow-lagoon-film.py lays it in); this is the land around it and the light on both.

    A=scripts/dev/places/assets.py
    python $A 8k qwantani_sunrise_puresky
    python $A 4k coast_sand_02 damp_beach_sand aerial_grass_rock coast_land_rocks_01
    python $A 2k island_tree_01 island_tree_02 island_tree_03 tree_small_02 pine_tree_01 searsia_lucida coast_land_rocks_02 coast_land_rocks_03 grass_medium_01 grass_medium_02
    for l in day night; do python scripts/dev/glow-lagoon-scene.py $l /tmp/lagoon/$l.exr 2560 1600 192; done
"""
import importlib
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import coasts_land as land  # noqa: E402
import scene_kit as kit  # noqa: E402
from coasts_water import wet  # noqa: E402

more = importlib.import_module("heights-kit")

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 2.3, -3.5, 27.0
scene = kit.start()
rng = land.rng


def out_to(x, y):
    """How far out from the water's edge a place is: below 0 on the sand. The beach comes in from the lower left as the
    filmed one does, leaves the picture on the right, and comes back into it further off as the bank of the bay."""
    front = (y - 13.6 - 0.98 * x) * 0.71 + 0.3 * land.roll(x, 0 * x, 34)
    right = 17.0 + 0.055 * np.maximum(y - 30, 0) + 3.2 * np.sin(y * 0.034 + 0.2) + 0.5 * land.roll(0 * y, y, 40) - x
    h = np.clip(0.5 + 0.5 * (front - right) / 9, 0, 1)
    return front * (1 - h) + right * h - 9 * h * (1 - h)


def ground(x, y):
    d = out_to(x, y)
    under = -0.055 * d - 2.0 * (1 - np.exp(-np.maximum(d - 12, 0) / 45)) + 0.05 * land.roll(x, y, 13) * np.clip(d / 6, 0, 1)
    back = -d
    over = 0.075 * back + 2.6 * np.clip((back - 7) / 22, 0, 1) ** 1.6 * (1 + 0.35 * land.roll(x, y, 38)) + 0.02 * land.roll(x, y, 6) * np.clip(back, 0, 1)
    return np.where(d > 0, under, over)


# the sand, above the water and below it
ahead = np.concatenate([np.linspace(1.2, 40, 900), np.geomspace(40.2, 420, 420)])
Y = np.repeat(ahead[:, None], 1100, 1)
X = np.linspace(-1, 1, 1100)[None] * (ahead[:, None] * 0.72 + 6)
beach = land.sheet("sand", X, Y, ground(X, Y))
p = land.Paint("sand")
wide, close = p.scan("coast_sand_02", "diff", 15, 0.4), p.scan("damp_beach_sand", "diff", 2.0, 1.0)
sand = p.mix(0.5, p.tone(wide, 0.7, 1.25), p.tone(close, 0.7, 1.5))
sand = p.mix(1.0, sand, (1.25, 1.17, 1.02), "MULTIPLY")
level = p.sum("ADD", p.height(), p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("coast_sand_02", "disp", 9, 0.9), 0.5), 0.05))
dry = p.ramp(level, 0.035, 0.15)
# dark only along the tide line: under the water white sand is white again
dull = p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, dry), p.ramp(p.height(), -0.16, -0.02))
sand = p.mix(dull, sand, p.mix(1.0, sand, (0.56, 0.53, 0.50), "MULTIPLY"))
sand = p.mix(p.ramp(p.height(), -0.30, -0.05), p.mix(1.0, sand, (1.12, 1.20, 1.18), "MULTIPLY"), sand)
p.bump(p.sum("ADD", p.scan("damp_beach_sand", "disp", 2.0, 1.0), p.sum("MULTIPLY", p.scan("coast_sand_02", "disp", 15, 0.4), 1.2)), 0.022, 0.6)
beach.data.materials.append(p.finish(sand, p.ramp(level, 0.03, 0.12, 0.28, 0.95)))

# a few rocks at the edge of the water, on the bank
for asset, x, y, turn, size, z in (("coast_land_rocks_02", 18.5, 62, 200, 1.1, -0.45), ("coast_land_rocks_03", 21.5, 88, 120, 1.7, -0.8)):
    land.put(asset, x, y, turn, size, z)
for o in land.SCANS.values():
    for skin in o.data.materials:
        wet(skin, 0.35)


# shore trees along the right bank and on the far shore, and dune grass below them
def plant(name, kinds, n, x0, x1, y0, y1, low, high, back0, back1, weights):
    q = np.stack([rng.uniform(x0, x1, n), rng.uniform(y0, y1, n)], -1)
    d = -out_to(q[:, 0], q[:, 1])
    q = q[(d > back0) & (d < back1)]
    z = ground(q[:, 0], q[:, 1])
    o = kit.scatter(name, kinds, np.stack([q[:, 0], q[:, 1], z - 0.05], -1), rng.uniform(low, high, len(q)), weights, 0.06)
    o["not_rock"] = True


# the lighter models: a million leaves each are lost at this distance. Several kinds, each in greens of its own, and here
# and there a dead one: no real wood is one tree many times over
def dyed(things, *tint):
    some = [t.copy() for t in things]
    for t in some:
        t.data = t.data.copy()
        for k, m in enumerate(t.data.materials):
            t.data.materials[k] = m.copy()
    more.recolour(some, *tint)
    return some


small = [kit.grab(f"island_tree_0{k}", [f"island_tree_0{k}_LOD1"])[0] for k in (1, 2, 3)]
broad = kit.grab("tree_small_02", ["tree_small_02_LOD1"])
pines = kit.grab("pine_tree_01", [f"pine_tree_01_{k}_LOD2" for k in "abc"])
wood = small + broad + dyed(small, 0.75, 0.62, (0.92, 1.0, 0.95)) + dyed(small + broad, 0.8, 1.25, (1.08, 1.0, 0.70))
WOOD = [3, 2, 2, 3, 4, 3, 3, 1.2, 1, 1, 1]
grey = dyed(small[:1], 0.25, 0.9, (1.0, 0.93, 0.85))
bushes = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD0" for k in "cdef"])
under = dyed(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD1" for k in "abcdef"]), 0.8, 0.6, (0.95, 1.0, 0.85))
blades = kit.grab("grass_medium_02", [f"grass_medium_02_{k}" for k in "cde"]) + kit.grab("grass_medium_01", [f"grass_medium_01_tall_{k}_LOD0" for k in "abc"])
plant("near trees", wood, 130, 14, 60, 36, 80, 0.7, 1.7, 6, 26, WOOD)
plant("bank trees", wood, 2600, 14, 120, 70, 330, 0.8, 2.1, 5, 70, WOOD)
giants = wood[3:4] + wood[4:7]  # a few old trees stand above the rest, and only three pines, no two alike
plant("bank giants", giants, 40, 24, 130, 100, 330, 1.9, 3.0, 14, 70, [2, 1, 1, 1])
for pine, x, y, tall in zip(pines, (66, 58, 93), (150, 205, 172), (0.62, 1.0, 0.8)):
    z = ground(np.array([x]), np.array([y]))
    kit.scatter(f"pine {x}", [pine], np.array([[x, y, z[0] - 0.2]]), np.array([tall]), [1], 0.05)["not_rock"] = True
plant("bushes", bushes, 700, 10, 60, 34, 140, 0.6, 1.6, 4.5, 24, [2, 2, 1, 1])
plant("undergrowth", under, 5000, 12, 120, 60, 330, 0.8, 1.9, 4.5, 60, [1] * 6)
plant("dune grass", blades, 12000, 8, 50, 30, 90, 0.9, 1.9, 3.6, 16, [2, 2, 2, 1, 1, 1])

# the far shore: a low headland under trees
fx, fy = np.meshgrid(np.linspace(-420, 330, 420), np.linspace(395, 900, 220))
far_edge = 430 + 26 * land.roll(fx, 0 * fx, 420) + 60 * np.clip((-fx - 120) / 200, 0, 1) ** 2
rise = np.clip((fy - far_edge) / 130, -0.2, 1)
fz = np.where(rise > 0, 1.0 * np.minimum(rise * 14, 1) + 26 * np.clip(rise, 0, 1) ** 1.2 * np.clip(0.75 + 0.5 * land.roll(fx, 0 * fy, 900) + fx / 700, 0.12, 2), -2.0)
far = land.sheet("far shore", fx, fy, fz)
p = land.Paint("far floor")  # leaves, roots and shade; at the water's edge a rough dark bank
litter = p.mix(1.0, p.scan("aerial_grass_rock", "diff", 23, 0.3), (0.16, 0.17, 0.10), "MULTIPLY")
edge = p.tone(p.scan("coast_land_rocks_01", "diff", 9, 0.4), 0.7, 0.55)
far.data.materials.append(p.finish(p.mix(p.ramp(p.height(), 1.2, 2.6), edge, litter), 0.95))
from scipy.ndimage import map_coordinates  # noqa: E402


def far_wood(name, kinds, n, low, high, weights, thick, back=0.05):
    q = np.stack([rng.uniform(-400, 320, n), rng.uniform(400, 780, n)], -1)
    at = lambda grid: map_coordinates(grid, [(q[:, 1] - 395) / 505 * 219, (q[:, 0] + 420) / 750 * 419], order=1)  # noqa: E731
    keep = (at(rise) > back) & (at(fz) > 0.7) & (rng.uniform(size=n) < thick(q[:, 0], q[:, 1]))
    q, z = q[keep], at(fz)[keep]
    tall = np.exp(rng.uniform(np.log(low), np.log(high), len(q))) * np.clip(1 + 0.22 * land.roll(q[:, 0], q[:, 1], 90), 0.6, 1.6)
    kit.scatter(name, kinds, np.stack([q[:, 0], q[:, 1], z - 0.25], -1), tall, weights, 0.10)["not_rock"] = True


full = lambda x, y: np.clip(0.92 + 0.25 * land.roll(x, y, 70), 0.35, 1)  # noqa: E731
far_wood("far trees", wood, 26000, 0.8, 2.3, WOOD, full)
far_wood("far giants", giants, 700, 2.0, 3.2, [2, 1, 1, 1], lambda x, y: np.clip(0.5 * land.roll(x + 200, y, 160) + 0.25, 0, 0.9), 0.05)
far_wood("far dead", grey, 260, 0.9, 1.7, [1], full)
far_wood("far bushes", under, 30000, 0.9, 2.2, [1] * 6, full, 0.0)
for k in range(26):  # stones and ledges along the water over there
    x = rng.uniform(-300, 260)
    y = 430 + 26 * float(land.roll(np.array([x]), np.zeros(1), 420)[0]) + 60 * np.clip((-x - 120) / 200, 0, 1) ** 2
    land.put(rng.choice(["coast_land_rocks_02", "coast_land_rocks_03"]), x, y + 1, rng.uniform(0, 360), rng.uniform(1.0, 2.6), -0.9)
floor = kit.mesh("floor", [(-9000, 300, -3.4), (9000, 300, -3.4), (9000, 60000, -8), (-9000, 60000, -8)], [(0, 1, 2, 3)])
floor["not_rock"] = True
floor.data.materials.append(beach.data.materials[0])

# still water: only its light and its mirrors are used, under the filmed waves
m = bpy.data.materials.new("mirror")
m.use_nodes = True
skin = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
skin.inputs["Base Color"].default_value, skin.inputs["Roughness"].default_value, skin.inputs["IOR"].default_value = (0.03, 0.09, 0.09, 1), 0.13, 1.333
water = kit.mesh("sea", [(-60000, -50, 0), (60000, -50, 0), (60000, 60000, 0), (-60000, 60000, 0)], [(0, 1, 2, 3)])
water.data.materials.append(m)
water.pass_index = 1

if light == "night":
    land.stars(-24.6, 60, 9.0, 0.020, left=125, high=24, power=0.7)
else:
    land.sky("qwantani_sunrise_puresky", -128, 5, 2.4, (1, 0.62, 0.36), 0.62, 12.0)
    land.sun(-128, 7)
scene.view_layers[0].use_pass_object_index = True
land.photograph(out, width, height, samples, EYE, PITCH, HALF, light == "night")
