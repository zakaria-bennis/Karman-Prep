"""The boulder creek: clear green snow water between pale granite boulders, below Cathedral Peak in the Sierra Nevada
(measured land: US Geological Survey 3D Elevation Program, 1/3 arc-second, public domain).

    python scripts/dev/boulder-creek-scene.py <day|night> <out.exr> <width> <height> <samples>
"""
import importlib
import math
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s = importlib.import_module("streams-kit")
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 2.5, 0.5, 32.0
kit.start()
fine = 1.0 if width > 1200 else 0.6
big, mid, small = s.Wander(14, 1), s.Wander(3.4, 2), s.Wander(0.9, 3)

# ---- the measured mountain
URL = "https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/n38w120/USGS_13_n38w120.tif"
WEST, NORTH, LAT, LON, FACING = -119.46, 37.90, 37.858, -119.415, math.radians(152)
kept = f"{kit.ASSETS}/cathedral.npy"
if not os.path.exists(kept):
    import rasterio
    from rasterio.windows import from_bounds

    with rasterio.open("/vsicurl/" + URL) as d:
        np.save(kept, d.read(1, window=from_bounds(WEST, 37.80, -119.34, NORTH, d.transform)).astype("f4"))
DEM = np.load(kept)
MY, MX = 111120 / 10800, 111320 * math.cos(math.radians(37.86)) / 10800
ROW, COL = (NORTH - LAT) * 10800, (LON - WEST) * 10800


def measured(field, x, y):
    e, n = math.sin(FACING) * y + math.cos(FACING) * x, math.cos(FACING) * y - math.sin(FACING) * x
    return map_coordinates(field, [ROW - n / MY, COL + e / MX], order=3, mode="nearest")


HOME = float(measured(DEM, np.zeros(1), np.zeros(1))[0])
gy_, gx_ = np.gradient(gaussian_filter(DEM, 1.0), MY, MX)
SLANT = np.degrees(np.arctan(np.hypot(gx_, gy_)))
y, across = np.meshgrid(np.geomspace(150, 6500, int(1350 * fine)), np.linspace(-1, 1, int(1350 * fine)), indexing="ij")
x = across * y * 0.75
steep = smooth(24, 42, measured(SLANT, x, y))
rock = s.height_picture("marble_cliff_05")
rock = rock - gaussian_filter(rock, 45, mode="wrap")
rock /= rock.std()
tall = measured(DEM, x, y) - HOME
face = s.height_picture("cliff_side")
face = face - gaussian_filter(face, 60, mode="wrap")
face /= face.std()
z = tall + steep * (s.lay(rock, x, y + tall * 1.4, 420) * 5.0 + s.lay(face, x + 0.3 * y, tall * 1.2, 230) * 3.4 + s.lay(rock, y, x, 130) * 2.2)
z = z * smooth(120, 420, y) - 4 * (1 - smooth(150, 300, y))
hills = s.sheet("mountain", x, y, z, [("steep", steep)])
p = s.Paint("mountain")
stone = p.mix(0.5, p.scan("marble_cliff_05", "diff", 90, 0.3, True), p.scan("marble_cliff_05", "diff", 310, 1.3, True))
stone = p.mix(1.0, p.tone(stone, 0.45, 0.42), (1.0, 0.96, 0.90, 1), "MULTIPLY")
crack = p.scan("marble_cliff_05", "disp", 60, 0.4, True)
stone = p.mix(0.8, stone, p.ramp(crack, (0.3, 0.30), (0.7, 1.0)), "MULTIPLY")
floor = p.mix(p.scan("gray_rocks", "disp", 60), (0.050, 0.052, 0.026, 1), (0.085, 0.080, 0.050, 1))
p.put(p.mix(p.step(p.number("steep"), 0.05, 0.45), floor, stone), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
fine_ = p.sum("ADD", crack, p.sum("MULTIPLY", p.scan("cliff_side", "disp", 24, 0.9, True), 0.5))
p.put(p.bump(fine_, 11.0, 1.0), p.body.inputs["Normal"])
hills.data.materials.append(p.m)

# ---- the creek
STEPS = ((7.2, 0.27), (12.0, 0.55), (17.5, 0.6), (23.5, 0.75), (30.0, 0.8), (37.0, 0.9))


def middle(y):
    return -0.5 + 1.5 * np.sin((y - 1.0) / 7.0) + 0.0035 * np.maximum(0, y - 20) ** 2


def half(y):
    return 2.9 + 0.5 * np.sin(y / 3.1 + 1) - 0.4 * smooth(14, 34, y)


def floor_(y):
    z = 0.012 * np.minimum(y, 60)
    for at, drop in STEPS:
        z = z + drop * smooth(at - 0.4, at + 0.5, y)
    return z


def ground(x, y):
    d = np.abs(x - middle(y)) - half(y) - 0.5 * mid(x, y) * smooth(2, 5, y)
    channel = -0.75 * smooth(0.3, -2.0, d)
    bank = 0.7 * smooth(-0.1, 1.8, d) + 0.09 * np.maximum(0, d - 1)
    return floor_(y + 0.95 * mid(x, y) + 0.45 * small(x, y)) + channel + bank + 0.07 * small(x, y) + 0.45 * big(x, y) * smooth(1, 7, d)


rocks = s.Rocks()
BIG = ["boulder_01", "namaqualand_boulder_02", "namaqualand_boulder_03", "namaqualand_boulder_04", "namaqualand_boulder_06"]
LOOSE = ["namaqualand_boulder_05", "namaqualand_boulder_06", "boulder_01", "rock_07", "namaqualand_boulder_04"]


def boulder(asset, x, y, size, turn, sink, tilt=0.12):
    return rocks.put(asset, x, y, float(ground(np.array(x), np.array(y))) - size * sink * 0.5, size, turn, None, tuple(rng.normal(0, tilt, 2)))


bed_ = s.Bed(rocks, ground, middle, half, BIG)
for x, y, size, turn, k in (
    (-4.1, 6.4, 1.5, 2.4, 0), (4.1, 6.0, 2.6, 2.0, 3), (-3.8, 9.6, 2.8, 1.1, 3), (3.7, 9.8, 2.2, 4.0, 0), (1.5, 8.3, 1.3, 3.0, 4), (-1.7, 7.1, 1.1, 0.3, 0),
    (5.6, 13.2, 3.4, 5.2, 2), (-4.4, 14.8, 3.2, 0.8, 2), (1.8, 12.7, 1.8, 2.6, 3), (-1.4, 12.4, 1.5, 1.7, 1), (4.2, 18.6, 2.8, 1.5, 3), (-2.8, 19.0, 2.5, 0.2, 0),
    (1.2, 18.0, 1.8, 2.9, 2), (-5.0, 23.8, 3.6, 4.4, 3), (4.9, 25.2, 3.6, 3.4, 2), (0.9, 24.0, 2.2, 0.1, 0), (7.4, 32.0, 4.0, 1.0, 3), (-4.0, 31.0, 3.6, 2.4, 2),
):  # fmt: skip
    bed_.stone(x, y, size, 0.18, 0.08, BIG[k], turn)
for at, drop in STEPS:
    c, w = float(middle(np.array(at))), float(half(np.array(at)))
    for t in np.linspace(-1.0, 1.0, 9):
        size = rng.uniform(0.6, 1.3) * (0.8 + 0.5 * abs(t))
        bed_.stone(c + t * w + rng.normal(0, 0.15), at + rng.normal(0.05, 0.3), size, 0.28)
bed_.pack(90, 1.0, 1.9, 6.0, 48, -1.2, 2.4, 0.85, 0.2)
bed_.pack(260, 0.5, 1.0, 4.5, 45, -2.4, 2.0, 0.82, 0.17)
bed_.pack(620, 0.25, 0.5, 3.0, 36, -2.8, 1.7, 0.78, 0.14)
bed_.pack(1100, 0.12, 0.25, 2.7, 20, -2.9, 1.5, 0.75, 0.12)

CELL, X0, Y0 = 0.055, -7.0, 0.6
gy, gx = np.meshgrid(Y0 + np.arange(816) * CELL, X0 + np.arange(290) * CELL, indexing="ij")
solid = rocks.over(ground(gx, gy), X0, Y0, CELL)
full = ground(gx, gy) + 0.30 - 9 * (np.abs(gx - middle(gy)) > half(gy) - 0.5)
level = s.run("boulder-creek", solid, X0, Y0, CELL, 1.7, 18, full, fine=3, foam=1.2, thread=0.45, life=0.8, rough=0.05, rush=(1.5, 0.75, 1.0))
water = s.water_sheet(level, 1, 0.1)
water.data.materials.append(s.water_material(level, ridge=0.0035, ripple=0.0028, tint=(0.90, 0.96, 0.92), broken=1.2, threads=0.6, painted=0.22))

# ---- its ground
dirt = s.height_picture("ganges_river_pebbles")
x, y = s.view_grid(2.4, 260, int(1200 * fine), int(1500 * fine), 0.78, 2.5)
under = 1 - smooth(-0.4, 0.45, np.abs(x - middle(y)) - half(y) + 0.4 * small(x, y))
z = ground(x, y) + smooth(60, 15, y) * (s.lay(dirt, x, y, 2.4) - 0.5) * 0.065 * (0.35 + 0.65 * under)
land = s.sheet("land", x, y, z, [("bed", under), ("wild", 0.6 * mid(x + 9, y) + 0.4 * big(x, y + 5))])
p = s.Paint("land")
turf = p.mix(p.step(p.number("wild"), -0.7, 0.7), p.tone(p.scan("forest_leaves_02", "diff", 2.4), 0.8, 0.42), p.tone(p.scan("rocks_ground_09", "diff", 2.2), 0.9, 0.34))
gravel = p.tone(p.scan("ganges_river_pebbles", "diff", 2.4), 0.5, 0.72)
p.put(p.mix(p.step(p.number("bed"), 0.25, 0.75), turf, gravel), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.92
p.put(p.bump(p.scan("rocks_ground_09", "disp", 2.2), 0.03, 0.7), p.body.inputs["Normal"])
s.wetted(p, level, (0.48, 0.70, 0.52), 0.9)
land.data.materials.append(p.m)
for m in rocks.materials:
    q = s.Paint("", m)
    # granite and what else the ice brought: mostly gray, some brown, none alike
    s.of_many(q, ["Rock030", "Rock051", "dark_rock", "Rock063", "rocks_ground_09"], 1.1, 0.6)
    s.varied(q, (0.35, 1.0), (0.45, 0.95))
    s.mossy(q, 0.22, tint=(0.55, 0.50, 0.32), worn=0.6)
    s.wetted(q, level, (0.48, 0.70, 0.52), 0.9, 0.30)


# ---- plants
def beside(x, y, by):
    return np.abs(x - middle(y)) - half(y) > by


grass = s.leaves(s.tinted(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "mid_c")]), 0.85, 1.15, 0.475))
x, y = s.sow(30000, 3.0, 60, 0.75, 2)
ok = beside(x, y, 0.5) & (mid(x + 30, y) > -0.1 + rng.normal(0, 0.4, len(x)))
s.plant("grass", grass, x[ok], y[ok], ground(x[ok], y[ok]) - 0.01, 0.7, 1.5, None, 0.2)
x, y = s.sow(42000, 11, 110, 0.75, 2, 0.35)
ok = beside(x, y, 0.4) & (mid(x + 30, y) > -0.6 + rng.normal(0, 0.4, len(x)))
s.plant("far grass", grass, x[ok], y[ok], ground(x[ok], y[ok]) - 0.01, 1.0, 2.6, None, 0.2)
x, y = s.sow(60000, 3.0, 30, 0.72, 2)
ok = beside(x, y, -0.1) & (mid(x + 11, y + 4) > -1.0 + rng.normal(0, 0.4, len(x)))
s.litter("bank", ground, x[ok], y[ok], 0.9, 0.012, 0.11)
bush = s.leaves(kit.grab("shrub_02", [f"shrub_02_{k}_LOD0" for k in "abcd"]) + kit.grab("shrub_04", [f"shrub_04_{k}_LOD0" for k in "abcd"]))
x, y = s.sow(1900, 4.0, 90, 0.75, 2, 0.5)
ok = beside(x, y, 0.7) & (big(x + 60, y) > -0.2)
s.plant("bushes", bush, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, 0.8, 1.7, [1, 1, 1, 1, 2, 2, 2, 2], 0.1)
young = s.leaves(kit.grab("pine_sapling_small", [f"pine_sapling_small_{k}" for k in "abc"]) if os.path.isdir(f"{kit.ASSETS}/pine_sapling_small") else kit.grab("fir_sapling", [f"fir_sapling_{k}" for k in "abc"]))
x, y = s.sow(150, 7.0, 70, 0.75, 2)
ok = beside(x, y, 2.0)
s.plant("young", young, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, 0.8, 2.4, None, 0.04)
# their second-closest versions: the closest would not leave the machine room to breathe
middle_ = kit.grab("pine_tree_01", [f"pine_tree_01_{k}_LOD1" for k in "ab"]) + kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD1" for k in "abc"])
s.tinted(middle_[:2], 0.8, 0.95, 0.52)  # the pine's scan is of a dry one
near = [middle_[k] for k in (0, 1, 2, 3, 4)]
for x, y, size, k, turn in ((-9.5, 15.5, 1.05, 0, 0.4), (-12.5, 20.0, 1.25, 1, 2.0), (12.5, 19.0, 1.15, 2, 1.0), (-8.8, 27.0, 1.0, 3, 1.0), (14.0, 27.0, 1.3, 0, 4.0), (16.5, 23.0, 1.0, 4, 0.0), (-15.5, 29.0, 1.4, 2, 5.0)):
    o = s.link(near[k].copy())
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array(x), np.array(y))) - 0.3), (size,) * 3, (0.02, 0.02, turn)
x, y = s.sow(1500, 32, 240, 0.75, 4)
open_ = np.abs(x - middle(np.minimum(y, 60))) > 7 + 0.10 * y
ok = open_ & (big(x, y) > -0.5)
s.plant("wood", middle_, x[ok], y[ok], ground(x[ok], y[ok]) - 0.5, 0.45, 1.45, [2, 2, 2, 2, 2], 0.05)
# half-grown trees at the wood's edge and in the open, so that it does not end like a wall
half_grown = s.tinted(kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD2" for k in "abc"]) + kit.grab("pine_sapling_medium", [f"pine_sapling_medium_{k}_LOD2" for k in "abc"]), 0.85, 0.95)
x, y = s.sow(1500, 17, 190, 0.75, 4, 0.4)
ok = (np.abs(x - middle(np.minimum(y, 60))) > np.where(y > 62, 0, 5.5 + 0.03 * y)) & (big(x + 21, y * 0.7) > -0.2)
s.plant("half-grown", half_grown, x[ok], y[ok], ground(x[ok], y[ok]) - 0.1, 0.3, 1.15, [2, 2, 2, 1, 1, 1], 0.06)
x, y = s.sow(2600, 30, 170, 0.6, 4, 0.4)
s.plant("far bushes", bush, x, y, ground(x, y) - 0.05, 1.2, 3.2, [1, 1, 1, 1, 2, 2, 2, 2], 0.1)
fallen_ = kit.grab("dead_tree_trunk", ["dead_tree_trunk"])
for x, y, size, turn in ((-7.5, 13.5, 2.0, 0.5), (8.0, 21.0, 2.6, -0.6), (-6.5, 27.0, 2.8, 1.0), (3.5, 36.0, 3.0, 0.2)):
    o = s.link(fallen_[0].copy())
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array(x), np.array(y))) + 0.1), (size,) * 3, (0.0, 0.07, turn)
far = kit.grab("pine_tree_01", [f"pine_tree_01_{k}_LOD2" for k in "abc"]) + kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD2" for k in "abc"])
y = np.sqrt(rng.uniform(240**2, 3600**2, 90000))
x = rng.uniform(-1, 1, len(y)) * y * 0.72
h = measured(DEM, x, y) - HOME
h = h * smooth(120, 420, y) - 4 * (1 - smooth(150, 300, y))
patch = s.Wander(160, 9)(x, y) + 0.6 * s.Wander(45, 10)(x, y)
ok = (measured(SLANT, x, y) < 37 + 6 * patch) & (h < 390 + 80 * patch) & (patch > -1.3)
s.plant("slopes", far, x[ok], y[ok], h[ok] - 0.6, 0.7, 1.4, [1, 1, 1, 2, 2, 2], 0.02)

rocks.moss("moss", 500000, 16, level, (0.9, 2.0), 0.75)
s.focus(11.0, 4.0)
s.light_up(
    light,
    ("kloofendal_48d_partly_cloudy_puresky", -68, 38, 10.0, (1, 0.90, 0.76), 3.4),
    ("qwantani_moonrise_puresky", -75, 34, 5.5, (0.80, 0.88, 1), 0.35),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
