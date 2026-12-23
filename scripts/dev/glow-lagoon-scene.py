"""The glow lagoon: a sheltered lagoon with a curved sand shore, shore trees and a low headland. By day clear shallow
water over sand; at night the living light in the water, only where it is stirred.

    A=scripts/dev/places/assets.py
    python $A 8k rustig_koppie_puresky qwantani_night_puresky
    python $A 4k coast_sand_02 damp_beach_sand aerial_grass_rock coast_land_rocks_01
    python $A 2k island_tree_01 island_tree_02 island_tree_03 searsia_lucida coast_land_rocks_02 coast_land_rocks_03 grass_medium_01 grass_medium_02
    python scripts/dev/glow-lagoon-scene.py night /tmp/night.exr 1920 1200 64 [<first> <last>]
"""
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import coasts_land as land  # noqa: E402
import coasts_sea as sea  # noqa: E402
import scene_kit as kit  # noqa: E402
from coasts_water import Water, shoot, wet  # noqa: E402

light = sys.argv[1]
frames = range(int(sys.argv[6]), int(sys.argv[7])) if len(sys.argv) > 6 else None
EYE, PITCH, HALF = 2.3, -3.5, 27.0
FPS, BAND = 12, 0.36
scene = kit.start()
rng = land.rng


def out_to(x, y):
    """How far out from the water's edge a place is: below 0 on the sand. The shore runs across in front of the
    camera and then away along the right side."""
    front = y - (8.6 + 0.0045 * (x + 4) ** 2 * (x < -4) + 0.35 * land.roll(x, 0 * x, 34) + 0.9 * np.sin(x * 0.21 + 0.6))
    right = 11.5 + 0.055 * y + 3.2 * np.sin(y * 0.034 + 0.5) + 0.5 * land.roll(0 * y, y, 40) - x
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

# a few rocks at the edge of the water, low ones on the left and one group on the right
for asset, x, y, turn, size, z in (
    ("coast_land_rocks_03", -9.8, 15.5, 25, 0.9, -0.62),
    ("coast_land_rocks_02", -17, 24, 70, 1.3, -0.95),
    ("coast_land_rocks_02", 12.8, 20.5, 200, 0.8, -0.35),
    ("coast_land_rocks_03", 15.5, 47, 120, 1.5, -0.7),
):
    land.put(asset, x, y, turn, size, z)
rocks = land.points()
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


# the lighter models: a million leaves each are lost at this distance
small = [kit.grab(f"island_tree_0{k}", [f"island_tree_0{k}_LOD1"])[0] for k in (1, 2, 3)]
bushes = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD0" for k in "cdef"])
blades = kit.grab("grass_medium_02", [f"grass_medium_02_{k}" for k in "cde"]) + kit.grab("grass_medium_01", [f"grass_medium_01_tall_{k}_LOD0" for k in "abc"])
plant("near trees", small, 60, 14, 44, 20, 60, 0.95, 1.5, 6, 26, [3, 2, 1])
plant("bank trees", small, 900, 14, 90, 60, 330, 1.0, 1.7, 5, 60, [3, 2, 1])
plant("bushes", bushes, 260, 10, 50, 15, 110, 0.8, 1.5, 4.5, 20, [2, 2, 1, 1])
plant("dune grass", blades, 9000, 8, 40, 8, 60, 0.9, 1.9, 3.6, 16, [2, 2, 2, 1, 1, 1])

# the far shore: a low headland under trees
fx, fy = np.meshgrid(np.linspace(-420, 330, 420), np.linspace(395, 900, 220))
far_edge = 430 + 26 * land.roll(fx, 0 * fx, 420) + 60 * np.clip((-fx - 120) / 200, 0, 1) ** 2
rise = np.clip((fy - far_edge) / 130, -0.2, 1)
fz = np.where(rise > 0, 1.0 * np.minimum(rise * 14, 1) + 26 * np.clip(rise, 0, 1) ** 1.2 * np.clip(0.75 + 0.5 * land.roll(fx, 0 * fy, 900) + fx / 700, 0.12, 2), -2.0)
land.sheet("far shore", fx, fy, fz).data.materials.append(land.turf("far", green=(0.36, 0.50, 0.30)))
q = np.stack([rng.uniform(-400, 320, 9000), rng.uniform(400, 760, 9000)], -1)
from scipy.ndimage import map_coordinates  # noqa: E402

at = lambda grid: map_coordinates(grid, [(q[:, 1] - 395) / 505 * 219, (q[:, 0] + 420) / 750 * 419], order=1)
keep = (at(rise) > 0.05) & (at(fz) > 0.8)
q, z = q[keep], at(fz)[keep]
o = kit.scatter("far trees", small, np.stack([q[:, 0], q[:, 1], z - 0.2], -1), rng.uniform(1.0, 2.1, len(q)), [3, 2, 1])
o["not_rock"] = True
floor = kit.mesh("floor", [(-9000, 300, -3.4), (9000, 300, -3.4), (9000, 60000, -8), (-9000, 60000, -8)], [(0, 1, 2, 3)])
floor["not_rock"] = True
floor.data.materials.append(beach.data.materials[0])

# the water, meeting sand as well as rock
sea.region(-30, 22, 5, 62, 0.05)
gx, gy = np.meshgrid(np.arange(sea.WEST, sea.EAST, sea.CELL) + sea.CELL / 2, np.arange(sea.SOUTH, sea.NORTH, sea.CELL) + sea.CELL / 2)
shore = np.stack([gx, gy, ground(gx, gy)], -1).reshape(-1, 3).astype("f4")
waves = sea.waves(((22, 0.040), (15, 0.030), (13, 0.022)), (0.16, -1.0), wind=0.0045, longest=6.0, slow=0.62)
moments = [n / FPS for n in range(int(sea.LOOP * FPS))]
look = dict(shallow=(0.03, 0.17, 0.16), deep=(0.012, 0.10, 0.125), body=0.03, thick=0.34, airy=(0.22, 0.45, 0.42))
if light == "night":
    look.update(glow=2.3, crests=0.10)
water = Water([*rocks, shore], EYE, HALF, moments if frames else moments[:1], waves, (-14, 14, 5.5, 26), kit.ASSETS, bool(frames), down=26,
              foam=dict(strong=9.0, reach=1.3, fade=0.42, churn=0.55), fine=(0.010, 0.025), look=look)

if light == "night":
    land.sky("qwantani_night_puresky", 158, 40, 0.02, (0.55, 0.72, 1), 0.15, 0.75, (0.36, 0.66, 1.42), 0.5)
    # sparks left behind on the wet sand
    n = 90000
    q = np.stack([rng.uniform(-24, 16, n), rng.uniform(5, 40, n)], -1)
    d = out_to(q[:, 0], q[:, 1])
    q = q[(d < 0.5) & (d > -1.5) & (rng.uniform(size=n) < np.exp(-np.abs(d + 0.2) / 0.5) * np.clip(0.5 + land.roll(q[:, 0], q[:, 1], 11) * 0.6, 0, 1))]
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.0011)
    dot = bpy.context.object
    scene.collection.objects.unlink(dot)
    s = land.Paint("spark")
    glow = s.node("Emission", (0.05, 0.42, 1.0, 1), 14.0)
    s.t.links.new(glow.outputs[0], next(m for m in s.t.nodes if m.type == "OUTPUT_MATERIAL").inputs[0])
    dot.data.materials.append(s.m)
    dot.visible_glossy = False  # or each has its mirror image in the wet sand, like a tick below it
    kit.scatter("sparks", [dot], np.stack([q[:, 0], q[:, 1], ground(q[:, 0], q[:, 1]) + 0.004], -1), rng.uniform(0.5, 1.6, len(q)) ** 2, [1]).visible_glossy = False
else:
    land.sky("rustig_koppie_puresky", 58, 50, 6.0, (1, 0.95, 0.86), 1.0)
    land.sun(105, 52)

shoot(water, moments, frames, sys.argv[2], *map(int, sys.argv[3:6]), EYE, PITCH, HALF, BAND)
