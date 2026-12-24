"""The lake: Lake Rotoiti, New Zealand, from the pebbles of its northern bay, looking south between forest walls to bare tops
with new snow. The land is a laser scan of the treetops and the ground (1 m) under photographs from the air (Land
Information New Zealand, CC BY 4.0); every tree stands where the scan found one. Shore, trees: Poly Haven, CC0. By night
the southern lights stand where they do stand, in the south. public/places/lake/CREDITS.md

    for l in day night; do python scripts/dev/lake-scene.py $l /tmp/lake/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py lake /tmp/lake eye=2.7 pitch=5.5 half=32 day=1.7 night=1.6 sky=29450760:1:1:0.7 stars=-41.8:186:1:0.045:-118 glow=5474505:1:0.32:0.38:0.8
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, minimum_filter

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_sky  # noqa: E402
import lakes_survey as survey  # noqa: E402

kit, rng, Paint, sheet = lakes.kit, lakes.rng, lakes.Paint, lakes.sheet
light, picture, fine = lakes.begin()
EYE, PITCH, HALF, LEVEL = 2.7, 5.5, 32.0, 617.4
DAY, NIGHT = (1.7, "29450760:1:1:0.7"), (1.6, "-41.8:186:1:0.045:-118", "5474505:1:0.32:0.38:0.8")  # as for lakes-plate.py: the water shows them

# ---- the land and its forest
SHEETS = "BS24", "BR24", "BS25", "BR25"
view = survey.View(-41.8078, 172.8419, 186, "EPSG:2193")
FAR, MID = (-9000, 9000, 0, 15000), (-1900, 1900, 0, 3300)


def scan(kind, box, metres, name):
    z = view.cut(survey.linz(kind, SHEETS), *box, metres, name=name) - LEVEL
    return np.where(np.isnan(z) | (z < 0.8), -4.0, z)


south, north = survey.linz_photos(SHEETS[::2], "marlborough/marlborough_2021-2022_0.25m", "tasman/tasman_2020_0.3m"), survey.linz_photos(SHEETS[1::2], "tasman/tasman_2016-2017_0.3m")
wide, base, top, ground = scan("dsm", FAR, 3, "lake_far"), scan("dem", FAR, 3, "lake_base"), scan("dsm", MID, 1, "lake_top"), scan("dem", MID, 1, "lake_ground")
wide, base = survey.ashore(wide, base, 3, 8000), survey.ashore(base, base, 3, 8000)
top, ground = survey.ashore(top, ground, 1, 3000), survey.ashore(ground, ground, 1, 3000)
FILM = dict(grade=(0.95, 0.84, 0.66), quiet=0.95, also=north)
pictures = survey.paint("lake_mid", view, south, MID, 0.75, top, 1, 9000, **FILM), survey.paint("lake_far", view, south, FAR, 2.5, wide, 3, 9000, dust=(760, 1080), **FILM)
close = np.where(ground > 0, ground + 0.4 * minimum_filter(np.clip(top - ground, 0, 40), 9), ground)
far = np.where(base > 0, base + 0.5 * minimum_filter(np.clip(wide - base, 0, 40), 3), base)
land = survey.Relief((close, MID[0], MID[2], 1), (far, FAR[0], FAR[2], 3))
near_ones = survey.crowns(top, ground, 1, MID[0], MID[2])
far_ones = survey.crowns(wide, base, 3, FAR[0], FAR[2], apart=4.5, least=3.0)
del top, ground, wide, base
survey.carpet(lakes, land, pictures, 150, 14800, 0.70, int(2500 * fine), int(2500 * fine), joints=((40, 3.0), (15, 1.4)), from_=2500, sharp=1800.0, grain=0.5)
WOODS = dict(tone=(0.62, 0.50, (0.84, 1.0, 0.84)))
x, y, h, tall = near_ones
keep = (y > 160) & (np.abs(x) < y * 0.68 + 15) & (h > 0.3) & (y < 3250) & (tall < 45)
keep &= survey.seen(land, EYE, x, np.maximum(y, 41), h + tall, 0.72, spare=4)
survey.wood(lakes, "wood", survey.MIXED, (x[keep], y[keep], h[keep], np.maximum(tall[keep], 3)), pictures[0], **WOODS)
x, y, h, tall = far_ones
keep = (y > 1500) & (y < 11000) & (np.abs(x) < y * 0.68) & (h > 0.3) & (tall < 45) & ((np.abs(x) > MID[1] - 60) | (y > 3240))
x, y, h, tall = x[keep], y[keep], h[keep], tall[keep]
keep = survey.seen(land, EYE, x, y, h + tall, 0.70) & (rng.uniform(size=len(x)) < (6000 / y) ** 2)
print("far trees", keep.sum(), flush=True)
survey.wood(lakes, "far wood", survey.MIXED, (x[keep], y[keep], h[keep], np.maximum(tall[keep], 7)), pictures[1], **WOODS)

#: water as clear as glass, brown-green where it deepens
CLEAR = dict(left=((0.0, (1.0, 1.0, 1.0)), (0.06, (0.62, 0.78, 0.66)), (0.22, (0.10, 0.22, 0.17)), (0.5, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (0.22, (0.006, 0.016, 0.014)), (1.0, (0.004, 0.014, 0.016))))

# ---- the near shore: a bed of scanned pebbles going down into the water
wander = gaussian_filter(rng.normal(size=4096), 60, mode="wrap")
wander /= wander.std()


def water_edge(x):
    sides = np.clip((np.abs(x + 1) - 7) / 5, 0, 1)
    return 10.4 + 0.75 * np.interp((x + 60) * 24, np.arange(4096), wander) + 9.0 * sides * sides * (3 - 2 * sides)


def bed(x, y):
    q = y - water_edge(x)
    return np.where(q < 0, -q * 0.075, np.maximum(-0.055 * q - 0.0011 * q * q, -9.0))


pebble = lakes.height_picture("ganges_river_pebbles")
patch = gaussian_filter(rng.normal(size=(512, 512)), 9, mode="wrap")
patch = np.clip(0.5 + patch / patch.std() * 1.6, 0, 1)
y = 1 / np.linspace(1 / 4.6, 1 / 95, int(1100 * fine))
y, across = np.meshgrid(y, np.linspace(-1, 1, int(1500 * fine)), indexing="ij")
x = across * (y * 0.78 + 1.5)
which = map_coordinates(patch, [y * 9 % 512, x * 9 % 512], order=1, mode="wrap")
one = lakes.lay(pebble, x, y, 2.16)
c, s = math.cos(0.9), math.sin(0.9)
two = lakes.lay(pebble, c * x - s * y + 0.7, s * x + c * y, 2.16 * 1.35)
bottom = sheet("bed", x, y, bed(x, y) + ((one * which + two * (1 - which)) - 0.5) * 0.085, [("which", which)])


p = Paint("bed")
turned = p.scan("ganges_river_pebbles", "diff", 2.16 * 1.35, 0.9, False)
turned.node.inputs[0].links[0].from_node.inputs["Location"].default_value = (0.7 / 2.916, 0, 0)
p.put(p.mix(p.number("which"), turned, p.scan("ganges_river_pebbles", "diff", 2.16, 0, False)), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.8
lakes.wetted(p, look=CLEAR)
bottom.data.materials.append(p.m)
y, across = np.meshgrid(np.geomspace(94, 9000, 40), np.linspace(-1, 1, 30), indexing="ij")
sheet("deep", across * y, y, np.full(y.shape, -9.0)).data.materials.append(p.m)


# ---- its loose stones and boulders
small = lakes.stones("stone_01") + lakes.stones("rock_07") + lakes.stones("rock_09") + lakes.stones("namaqualand_boulder_05")
big = [o for a in ("boulder_01", *(f"namaqualand_boulder_0{k}" for k in (2, 3, 4, 6))) for o in lakes.stones(a)]


def strew(name, kinds, n, low, high, power, near, far, sink, spread=0.8):
    y = 1 / rng.uniform(1 / far, 1 / near, n)
    x = rng.uniform(-1, 1, n) * (y * spread + 1)
    keep = map_coordinates(patch, [y * 14 % 512, x * 14 % 512], order=1, mode="wrap") > rng.uniform(-0.3, 0.9, n)
    x, y = x[keep], y[keep]
    size = low + (high - low) * rng.uniform(size=len(x)) ** power
    kit.scatter(name, kinds, np.stack([x, y, bed(x, y) - size * sink], -1), size, [1] * len(kinds), 0.25)


strew("cobbles", small, 5200, 0.06, 0.24, 2.5, 5, 40, 0.12)
strew("stones", small + big, 420, 0.22, 0.55, 2.2, 6, 45, 0.16)
# boulders are placed by hand: they make the picture
for k, (x, y, size, turn) in enumerate((
    (-6.6, 12.2, 2.0, 0.4), (-8.6, 15.5, 2.9, 2.0), (-4.9, 10.0, 0.9, 1.2), (-5.4, 17.5, 1.3, 3.0),
    (6.9, 11.6, 1.7, 5.1), (9.8, 16.0, 3.1, 0.9), (5.2, 9.4, 0.7, 2.2), (6.8, 20.5, 1.5, 4.0),
    (2.2, 24.0, 1.1, 0.3), (-13.5, 27.0, 2.6, 1.0), (15.5, 30.0, 2.2, 3.3), (-1.6, 8.3, 0.55, 1.9),
)):  # fmt: skip
    o = big[k % len(big)].copy()
    o.location, o.scale, o.rotation_euler = (x, y, float(bed(np.array(x), np.array(y))) - size * 0.13), (size,) * 3, (0.05, 0.08, turn)
    bpy.context.scene.collection.objects.link(o)

# two trees at the sides, close enough to see their leaves
for asset, px, py, size, turn in (("island_tree_02", -12.4, 17.5, 2.0, 0.5), ("island_tree_01", 14.6, 21.0, 1.7, 1.0)):
    o = kit.grab(asset, [f"{asset}_LOD0"])[0]
    lakes.tone([o], 0.65, 0.6, (0.86, 1.0, 0.84))
    lakes.place(o, px, py, float(bed(np.array(px), np.array(py))) - 0.2, size, turn)

lakes.lake(waves=((2.1, 0.3, 0.0030), (7.0, -0.4, 0.0026), (31.0, 0.15, 0.0016)), rough=(0.006, 0.040), calm=0.50, gust=2.2, streak=(300, 90), far=15000)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", 118, 24, 1.6, (0.90, 0.95, 1.0), 0.25)
    survey.night_air(-118)
    lakes_sky.mirrored(HALF, PITCH, lakes_sky.by_night((800, 1280), HALF, PITCH, *NIGHT[1:]), NIGHT[0], night=True)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 112, 30, 5.2, (1, 0.93, 0.84), 0.7)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
