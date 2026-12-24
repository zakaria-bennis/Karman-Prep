"""The rain pond: a village pond in Bengal in the monsoon, palms and broad leaves round it, under a low gray sky.

    python scripts/dev/rain-pond-scene.py <day|night> <out.exr> <width> <height> <samples>

The rain itself, its streaks and the rings of its drops, falls live in src/lib/places/rain-pond/scene.ts.
"""
import importlib
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s, still, j_ = (importlib.import_module(f"streams-{k}") for k in ("kit", "still", "jungle"))
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.5, 6.0, 31.0
kit.start()
fine = 1.0 if width > 1200 else 0.6
big, mid, small = s.Wander(11, 1), s.Wander(3.2, 2), s.Wander(0.9, 3)


def outside(x, y):
    """How far a point is beyond the water's edge (below 0: in the water)."""
    d = np.hypot((x - 0.8) / 1.35, (y - 11.5)) - 9.2 - 1.3 * np.sin(np.arctan2(y - 11.5, x) * 3 + 0.6)
    return np.maximum(d, 2.0 - y) + 0.5 * mid(x, y) + 0.14 * small(x, y)


def ground(x, y):
    d = outside(x, y)
    return -1.0 * smooth(0.3, -2.4, d) - 0.08 + 0.42 * smooth(-0.3, 1.5, d) + 0.05 * small(x, y) + 0.09 * np.clip(d - 1, 0, 7) + 0.2 * smooth(3, 20, d) * big(x, y)


mud = s.height_picture("brown_mud_02")
x, y = s.view_grid(1.0, 200, int(800 * fine), int(1000 * fine), 0.85, 3)
z = ground(x, y) + (s.lay(mud, x, y, 1.9) - 0.5) * 0.05 * smooth(50, 12, y)
land = s.sheet("land", x, y, z, [("wild", 0.5 * big(x, y + 9) + 0.5 * mid(x + 7, y))])
p = s.Paint("land")
grassy = p.mix(1.0, p.mix(p.step(p.number("wild"), -0.6, 0.8), p.scan("leafy_grass", "diff", 2.2), p.scan("Moss003", "diff", 1.1)), (0.19, 0.26, 0.10, 1), "MULTIPLY")
p.put(p.mix(p.step(p.height, 0.05, 0.24), p.tone(p.scan("brown_mud_02", "diff", 1.9), 0.9, 0.42), grassy), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.72
gy, gx = np.meshgrid(np.arange(0, 45, 0.25), np.arange(-22, 22, 0.25), indexing="ij")
level = s.Map("water", (np.zeros_like(gx), np.zeros_like(gx), np.maximum(0, -ground(gx, gy)), np.zeros_like(gx)), -22, 0, 0.25)
s.wetted(p, level, (0.40, 0.44, 0.24), 0.3)
land.data.materials.append(p.m)
still.pond(EYE, 0.70, level, far=48, n=int(1500 * fine), steep=0.0010, calm=0.5)
lilies = still.Lilies(False, outside, 23)
lilies.rafts(((-3.4, 6.0, 1.3, 0.8, 300), (3.8, 8.4, 1.6, 1.1, 380), (-4.6, 11.5, 1.9, 1.4, 340), (5.4, 14.0, 2.0, 1.3, 260)), 0.035)

# ---- palms: ringed trunks that lean out over the water, their crowns heavy with rain
trees = j_.Palms()
PALMS = (
    (-7.6, 18.5, 7.4, 5.8, (0.22, -0.06)), (-9.4, 20.5, 10.8, 6.6, (0.10, 0.0)), (-4.6, 22.6, 9.6, 6.4, (-0.05, 0.0)), (-12.6, 18.0, 9.4, 6.4, (0.14, 0.0)), (9.0, 21.0, 10.4, 6.6, (-0.13, 0.0)),
    (11.6, 18.5, 7.8, 5.9, (-0.20, 0.0)), (6.2, 24.5, 11.5, 6.8, (0.05, 0.0)), (14.8, 23.0, 11.6, 6.8, (-0.06, 0.0)), (1.6, 29.0, 10.6, 6.6, (0.08, 0.0)), (-15.6, 26.0, 11.8, 6.8, (0.05, 0.0)),
    (-1.8, 34.0, 12.2, 6.8, (-0.05, 0.0)), (19.5, 30.0, 12.4, 6.8, (-0.05, 0.0)), (10.6, 36.0, 12.4, 6.8, (0.0, 0.0)), (-10.0, 37.0, 12.6, 6.8, (0.04, 0.0)), (-22.0, 33.0, 12.4, 6.8, (0.0, 0.0)),
)  # fmt: skip
for k, (x, y, tall, crown, lean) in enumerate(PALMS):
    trees.at(x, y, float(ground(np.array(x), np.array(y))) - 0.1, tall, lean, crown / 6.4, 40 + k)


# ---- what grows round it, thick and to the water's edge
def spread(name, objects, n, near, far, low, high, clump, cut, by=0.2, lean=0.25, bend=0.6, sink=0.03, extra=3.0):
    x, y = s.sow(n, near, far, 0.8, extra, bend)
    ok = (outside(x, y) > by) & (clump(x, y) > cut + rng.normal(0, 0.3, n)) & (np.hypot(x, y) > 1.6)
    s.plant(name, objects, x[ok], y[ok], ground(x[ok], y[ok]) - sink, low, high, None, lean)


grass = s.leaves(s.tinted(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "mid_c")]), (0.95, 1.2), (0.55, 0.9), (0.482, 0.50)))
broad = s.leaves(s.tinted(kit.grab("anthurium_botany_01", ["anthurium_botany_01_a", "anthurium_botany_01_b", "anthurium_botany_01_c", "anthurium_botany_04_d"]), (0.85, 1.05), (0.7, 1.05), (0.475, 0.50)))
hands = s.leaves(s.tinted(kit.grab("pachira_aquatica_01", [f"pachira_aquatica_01_leaves_{k}" for k in "abcd"]), (0.85, 1.05), (0.65, 1.0), (0.475, 0.50)))
bush = s.leaves(s.tinted(kit.grab("shrub_04", [f"shrub_04_{k}_LOD0" for k in "abcd"]), (0.8, 1.0), (0.55, 0.9), (0.47, 0.50)))
spread("grass", grass, 90000, 1.7, 45, 0.8, 1.7, mid, -1.0, by=-0.12, lean=0.22, sink=0.01)
spread("broad", broad, 5000, 3.0, 40, 1.4, 4.2, s.Wander(2.6, 5), -0.1, 0.1)
for k, (x, y, size) in enumerate(((-7.0, 13.0, 3.2), (-7.9, 13.9, 3.8), (-6.4, 13.9, 2.8), (-8.8, 12.6, 3.4))):  # over a bare bit of bank
    o = s.link(broad[k % 4].copy())
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array(x), np.array(y))) - 0.05), (size,) * 3, (0.1, 0.0, k * 1.9)
spread("hands", hands, 3000, 9.0, 60, 1.2, 3.6, s.Wander(3.4, 7), 0.25, 0.8, 0.12, 0.3)
spread("bushes", bush, 7000, 12.0, 80, 1.2, 3.6, big, -0.7, 1.4, 0.1)
wood = s.leaves(s.tinted(kit.grab("tree_small_02", ["tree_small_02_LOD0"]) + kit.grab("island_tree_01", ["island_tree_01_LOD0"]), (0.8, 1.0), (0.55, 0.9), (0.47, 0.50)))
n = 380
x, y = rng.uniform(-70, 70, n), rng.uniform(30, 110, n)
ok = (outside(x, y) > 5) & (np.abs(x - 2) > 9 - 0.12 * np.maximum(0, y - 60)) & (np.abs(x) < y * 0.85 + 8)
s.plant("wood", wood, x[ok], y[ok], ground(x[ok], y[ok]) - 0.2, 1.5, 3.2, None, 0.05)

s.focus(9.0, 6.3)
s.light_up(
    light,
    ("kloofendal_overcast_puresky", 40, 55, 0.12, (1, 0.98, 0.95), 1.6),
    ("kloofendal_overcast_puresky", -30, 55, 0.02, (1, 1, 1), 0.5, (0.92, 1.0, 1.04)),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
