"""The white beach: Hill Inlet at Whitehaven Beach from a high lookout, white silica sand drawn into tongues by the tide
under clear shallow water, a sand spit and forested hills beyond.

    A=scripts/dev/places/assets.py
    python $A 8k kloppenheim_05_puresky qwantani_moon_noon_puresky
    python $A 4k coast_sand_01 coast_sand_02 damp_beach_sand aerial_grass_rock coast_land_rocks_01
    python $A 2k island_tree_01 island_tree_02 island_tree_03 searsia_lucida
    python scripts/dev/white-beach-scene.py day /tmp/day.exr 1920 1200 64 [<first> <last>]
"""
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import importlib  # noqa: E402

import coasts_land as land  # noqa: E402
import coasts_sea as sea  # noqa: E402
import scene_kit as kit  # noqa: E402
import white_beach_land as real  # noqa: E402
h = importlib.import_module("heights-kit")
from coasts_water import Water, shoot  # noqa: E402

light = sys.argv[1]
frames = range(int(sys.argv[6]), int(sys.argv[7])) if len(sys.argv) > 6 else None
small = int(sys.argv[3]) < 1000  # a quick look: fewer points
EYE, PITCH, HALF = 75.0, -8.0, 27.0
FPS, BAND = 12, 0.28
scene = kit.start()
rng = land.rng
inlet = real.Inlet(kit.ASSETS)

# sand, sea bed and hills, one surface
ahead = np.geomspace(105, 9500, 1300 if small else 2300)
side = np.linspace(-1, 1, 900 if small else 1600)
Y = np.repeat(ahead[:, None], len(side), 1)
X = side[None] * (ahead[:, None] * 0.60 + 10)
Z, back = inlet.ground(X, Y)
# the sand's own small relief, from the scans: humps and pools a few metres across, then ripples
relief, humps = h.relief("coast_sand_02"), h.relief("coast_sand_01")
lay = lambda r, metres, turn=0.0: h.map_coordinates(r, np.stack([(-Y * math.cos(turn) + X * math.sin(turn)) * 2048 / metres % 2048, (X * math.cos(turn) + Y * math.sin(turn)) * 2048 / metres % 2048]), order=1, mode="wrap")  # noqa: E731
Z = Z + (0.10 * lay(relief, 83, 0.4) + 0.08 * lay(humps, 37, 1.1) + 0.04 * lay(relief, 13, 2.0)) * (0.7 + 0.6 * h.patches(X, Y, 160, 3)) * np.clip(1.4 - Y / 1500, 0, 1) * (back < 12)
shore = land.sheet("land", X, Y, Z, inland=np.clip(back / 100 + 0.5, 0, 1))
p = land.Paint("land")
near, wide = p.scan("damp_beach_sand", "diff", 7, 0.3), p.scan("coast_sand_02", "diff", 60, 1.0)
grain = p.mix(0.5, p.tone(near, 0.25, 1.0), p.tone(wide, 0.25, 1.0))
# white silica: the scans keep their marks, but not their yellow
sand = p.mix(0.22, p.mix(1.0, grain, (2.2, 2.2, 2.2), "MULTIPLY"), (0.74, 0.715, 0.66))
level = p.sum("ADD", p.height(), p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("coast_sand_02", "disp", 38, 0.9), 0.5), 0.22))
# ridges catch the light, hollows hold darker grains and weed torn loose by the tide
marks = p.mix(0.5, p.mix(0.5, p.scan("coast_sand_02", "disp", 37, 0.7), p.scan("coast_sand_01", "disp", 23, 1.9)), p.scan("damp_beach_sand", "disp", 8.3, 2.6))
sand = p.mix(1.0, sand, p.mix(p.ramp(marks, 0.25, 0.70), (0.90, 0.90, 0.885), (1.05, 1.045, 1.035)), "MULTIPLY")
damp = p.sum("MULTIPLY", p.ramp(level, 0.34, 0.03), p.ramp(p.height(), -0.35, -0.02))
sand = p.mix(damp, sand, p.mix(1.0, sand, (0.80, 0.765, 0.70), "MULTIPLY"))
floor = p.mix(1.0, p.scan("aerial_grass_rock", "diff", 40, 0.4), (0.10, 0.13, 0.07), "MULTIPLY")
wood = p.ramp(p.sum("ADD", p.number("inland"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("coast_sand_02", "disp", 38, 0.4), 0.5), 0.12)), 0.60, 0.68)
p.bump(p.sum("ADD", p.scan("damp_beach_sand", "disp", 7, 0.3), p.sum("MULTIPLY", marks, 2.0)), 0.30, 0.9)
shore.data.materials.append(p.finish(p.mix(wood, sand, floor), 0.85))

# the forest
trees = [kit.grab(f"island_tree_0{k}", [f"island_tree_0{k}_LOD1"])[0] for k in (1, 2, 3)]
# three greens: no forest is one kind of tree
greens = []
for tint in ((0.85, 0.9, (1, 1, 1)), (0.7, 1.35, (1.05, 1.0, 0.75)), (0.9, 0.62, (0.85, 1.0, 0.95))):
    some = [t.copy() for t in trees]
    for t in some:
        t.data = t.data.copy()
        for k, m in enumerate(t.data.materials):
            t.data.materials[k] = m.copy()
    h.recolour(some, *tint)
    greens += some
close = [kit.grab(f"island_tree_0{k}", [f"island_tree_0{k}_LOD0"])[0] for k in (1, 2, 3)]


def wood_of(name, y0, y1, apart, low, high):
    n = int((y1**2 - y0**2) * 0.60 / apart**2)
    y = np.sqrt(rng.uniform(y0**2, y1**2, n))
    x = rng.uniform(-0.60, 0.60, n) * y
    z, back = inlet.ground(x, y)
    keep = back > 17 + 7 * land.roll(x, y, 300)
    x, y, z, back = x[keep], y[keep], z[keep], back[keep]
    tall = rng.uniform(low, high, len(x)) * np.clip(0.45 + (back - 14) / 60, 0.45, 1) * (1 + 0.16 * land.roll(x, y, 500)) * np.where(rng.uniform(size=len(x)) < 0.10, 1.5, 1)
    o = kit.scatter(name, greens, np.stack([x, y, z - 0.3], -1), np.clip(tall, 0.6, 5.5), [6, 4, 2, 3, 2, 1, 4, 3, 1])
    o["not_rock"] = True


wood_of("near wood", 250, 2000, 6.2, 2.0, 3.6)
wood_of("far wood", 2000, 4500, 9.0, 2.4, 4.0)
wood_of("farthest wood", 4500, 9000, 16.0, 4.0, 6.5)

# the crowns of trees that stand on the slope just below the lookout
sx, sy = np.meshgrid(np.linspace(2, 80, 120), np.linspace(22, 120, 120))
slope = lambda x, y: 45.5 + 0.20 * (x - 18) - 0.55 * np.maximum(y - 46, 0) - 0.9 * np.maximum(13 - x, 0) + 0.7 * land.roll(x, y, 40)
land.sheet("slope", sx, sy, slope(sx, sy)).data.materials.append(land.turf("slope"))
q = np.stack([rng.uniform(11, 46, 260), rng.uniform(38, 70, 260)], -1)
o = kit.scatter("crowns", close, np.stack([q[:, 0], q[:, 1], slope(q[:, 0], q[:, 1]) - 0.3], -1), rng.uniform(1.1, 1.9, 260), [3, 2, 1])
o["not_rock"] = True

deep = kit.mesh("floor", [(-60000, 60, -12), (60000, 60, -12), (60000, 60000, -14), (-60000, 60000, -14)], [(0, 1, 2, 3)])
deep["not_rock"] = True
deep.data.materials.append(shore.data.materials[0])

# the water: hardly a wave, never any surf
sea.region(real.WEST_, real.EAST_, real.NEAR_, real.FAR_, 3.0)
gx, gy = np.meshgrid(np.arange(sea.WEST, sea.EAST, sea.CELL) + sea.CELL / 2, np.arange(sea.SOUTH, sea.NORTH, sea.CELL) + sea.CELL / 2)
dry = np.stack([gx, gy, inlet.ground(gx, gy)[0]], -1).reshape(-1, 3).astype("f4")
waves = sea.waves(((26, 0.020), (17, 0.014)), (0.5, 0.86), wind=0.011, longest=7.0, slow=0.6)
moments = [n / FPS for n in range(int(sea.LOOP * FPS))]
look = dict(shallow=(0.03, 0.20, 0.21), deep=(0.006, 0.075, 0.135), body=0.03, thick=0.62, soak=(0.05, 0.80, 0.86))
water = Water([dry], EYE, HALF, moments if frames else moments[:1], waves, (0, 30, 160, 190), kit.ASSETS, bool(frames), down=27,
              foam=dict(strong=0.001, reach=2.0), fine=(0.2, 1.5), look=look)
# close by, what is under the water is seen clearly: roughness there would blur it like frosted glass
least = 0.42 if light == "night" else 0.12  # and by night the moon's path stays one soft path
rough = np.empty(len(water.x), "f4")
water.mesh.attributes["rough"].data.foreach_get("value", rough)
water.mesh.attributes["rough"].data.foreach_set("value", (rough * (least + (1 - least) * np.clip((water.y - 500) / 1500, 0, 1))).astype("f4"))

if light == "night":
    land.sky("qwantani_moon_noon_puresky", 24, 60, 1.1, (0.72, 0.84, 1), 0.17, 1.5, (0.62, 0.90, 1.30))
    land.sun(20, 19, 0.10)
    land.graze(38, 26, 3.0, (0.72, 0.84, 1))
else:
    land.sky("kloppenheim_05_puresky", 24, 74, 3.9, (1, 0.95, 0.87), 0.62, 12.0, (0.80, 1.0, 1.16), 1.25)
    land.sun(84, 36)

shoot(water, moments, frames, sys.argv[2], *map(int, sys.argv[3:6]), EYE, PITCH, HALF, BAND)
