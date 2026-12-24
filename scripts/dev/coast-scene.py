"""The coast: the cliffs of the Sonoma coast in California at their true size, headland behind headland, seen from the turf
at their edge in late sun, and again as the sun goes down. The land is measured (one metre, U.S. Geological Survey); the
rock on it is scanned.

    A=scripts/dev/places/assets.py
    python $A 8k belfast_sunset_puresky kloofendal_48d_partly_cloudy_puresky
    python $A 8k coastal_cliff_02 coastal_cliff_04    (whole sea cliffs)
    python $A 4k aerial_grass_rock coast_land_rocks_01 marble_cliff_03 marble_cliff_05 rock_face_03 cliff_side aerial_rocks_01 gravelly_sand coast_sand_rocks_02
    python $A 2k grass_medium_01 grass_medium_02 searsia_lucida
    python $A 2k flower_gazania flower_ursinia flower_heliophila namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    for l in day night; do python scripts/dev/coast-scene.py $l /tmp/coast/$l.exr 2560 1600 192; done
"""
import gc
import importlib
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, spline_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import coasts_land as coast  # noqa: E402
import coasts_sea as sea  # noqa: E402
from coasts_water import Water  # noqa: E402
from coasts_water import wet as wet_rock  # noqa: E402

h = importlib.import_module("heights-kit")
kit, smooth, rng, patches = h.kit, h.smooth, h.rng, h.patches
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = width > 1500
PITCH, HALF = -5.0, 27.0
WHERE = (490600 + float(os.environ.get("PLACE_EAST", 1160)), 4246600 + float(os.environ.get("PLACE_NORTH", 2950)))  # where the camera stands (UTM 10 north)
LOOKS = float(os.environ.get("PLACE_LOOKS", 70))  # and which way it looks
scene = kit.start()


# ---- the land, as measured
def survey():
    kept = f"{kit.ASSETS}/land/sonoma-coast.npy"
    if not os.path.exists(kept):
        import rasterio
        from rasterio.windows import from_bounds

        name = "CA_NorthernCA_B22"
        with rasterio.open(f"/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/{name}/TIFF/USGS_1M_10_x49y425_{name}.tif") as d:
            z = d.read(1, window=from_bounds(490600, 4246600, 493800, 4249800, d.transform)).astype("f4")
        os.makedirs(os.path.dirname(kept), exist_ok=True)
        np.save(kept, z)
    z = np.load(kept)[::-1]
    return np.where(z < -100, 0, z)


z_ = survey()
wet = z_ < 0.55
away = distance_transform_edt(wet).astype("f4")
inland = distance_transform_edt(~wet).astype("f4")
z_ = np.where(wet, -0.6 - 7 * (1 - np.exp(-away / 40)), z_ - 2.6 * np.exp(-inland / 9))  # the survey stops at the water; its floor is
# ours, and the shore runs down to it under fallen rocks
z_ = z_ + 0.7 * np.clip(z_ - gaussian_filter(z_, 2.5), -2, 2)  # it rounds every edge off: some of that is given back
z_ = spline_filter(z_.astype("f4"), 3).astype("f4")
s_, c_ = math.sin(math.radians(LOOKS)), math.cos(math.radians(LOOKS))


def at(x, y, order=3):
    e, n = WHERE[0] - 490600 + x * c_ + y * s_, WHERE[1] - 4246600 - x * s_ + y * c_
    return map_coordinates(z_, [n - 0.5, e - 0.5], order=order, mode="nearest", prefilter=False)


EYE = round(float(at(np.array([0.0]), np.array([0.0]))[0]) + 2.0, 2)
print("eye", EYE, flush=True)
k = 1 if fine else 2
Y, U = np.meshgrid(np.concatenate([np.linspace(1.0, 24, 500 // k), np.geomspace(24.1, 2300, 1900 // k)]), np.linspace(-1, 1, 1500 // k), indexing="ij")
X = U * (Y * 0.60 + 2.5)
Z = at(X, Y)
points = np.stack([X, Y, Z], -1).astype("f4")
n = h.facing(points)
lie = n[..., 2]
step = np.maximum(np.gradient(Y, axis=0), 0.02)
bare = smooth(0.80, 0.62, lie + 0.05 * patches(X, Y, 14, 21) + 0.03 * patches(X, Y, 4, 22))
bare = np.maximum(bare, smooth(6.5, 4.5, Z + 0.8 * patches(X, Y, 6, 23)))  # the spray lets nothing grow so low
rock = sum(tall * h.laid(h.relief(what), points, n, wide) for tall, what, wide in ((2.6, "marble_cliff_03", 47), (1.5, "marble_cliff_05", 19), (0.7, "marble_cliff_03", 8)))
turf = 0.35 * patches(X, Y, 9, 5) + 0.13 * patches(X, Y, 2.6, 6) + 0.05 * patches(X, Y, 0.8, 7) * (Y < 60)
q = points + n * (rock * bare * smooth(5, 16, Y))[..., None]
q[..., 2] += turf * (1 - bare) * smooth(2, 7, Z)
worn = smooth(1.3, 2.0, patches(X, Y, 16, 8) + 1.1 * smooth(0.93, 0.80, lie)) * (1 - bare)  # where the turf thins to earth
ground = coast.sheet("land", *(q[..., a] for a in range(3)), bare=bare, worn=worn, tide=np.clip(Z / 40, 0, 1))
p = coast.Paint("land", dots=1024)
grass = p.mix(0.5, p.scan("aerial_grass_rock", "diff", 5.3, 0.3), p.scan("aerial_grass_rock", "diff", 23, 1.2))
grass = p.mix(1.0, grass, p.mix(p.ramp(p.scan("aerial_grass_rock", "disp", 61, 0.8), 0.35, 0.65), (0.36, 0.52, 0.22), (0.62, 0.62, 0.30)), "MULTIPLY")
earth = p.mix(1.0, p.tone(p.scan("gravelly_sand", "diff", 2.3), 0.6, 0.62), (0.92, 0.84, 0.56), "MULTIPLY")
c = p.mix(p.number("worn"), grass, earth)
crag = p.mix(0.5, p.tone(p.scan("cliff_side", "diff", 23, 0.2, True), 0.32, 0.62), p.tone(p.scan("rock_face_03", "diff", 9, 0.9, True), 0.32, 0.66))
crag = p.mix(1.0, crag, (0.90, 0.78, 0.56), "MULTIPLY")  # as brown as the scans that stand before it
crack = p.mix(0.5, p.scan("cliff_side", "disp", 23, 0.2, True), p.scan("rock_face_03", "disp", 9, 0.9, True))
crag = p.mix(1.0, crag, p.mix(p.ramp(crack, 0.25, 0.62), (0.32, 0.30, 0.28), (1.20, 1.15, 1.08)), "MULTIPLY")
wash = p.sum("ADD", p.height(), p.sum("MULTIPLY", p.sum("SUBTRACT", crack, 0.5), 3.0))
crag = p.mix(p.sum("SUBTRACT", 1.0, p.ramp(wash, 1.6, 4.2)), crag, p.mix(1.0, crag, (0.34, 0.33, 0.29), "MULTIPLY"))
p.bump(p.sum("ADD", crack, p.scan("aerial_grass_rock", "disp", 5.3, 0.3)), 0.5, 0.8)
ground.data.materials.append(p.finish(p.mix(p.number("bare"), c, crag), p.sum("ADD", 0.45, p.sum("MULTIPLY", p.ramp(wash, 1.0, 4.0), 0.45))))

sp = 6 // k
spots = [np.asarray(a)[::sp, ::sp].reshape(-1, *np.shape(a)[2:]) for a in (points, Y)]
del X, Y, U, Z, n, lie, rock, turf, q, worn, bare, points
gc.collect()
place, deep = spots

# ---- the cliffs further off: a survey sees a wall from above and draws it out like dough, so whole scanned sea cliffs, about half
# as large again as they are, stand along the measured line, each as high as the land behind it
from skimage.measure import find_contours  # noqa: E402

gx, gy = np.meshgrid(np.arange(-760, 700, 2.0), np.arange(-60, 1900, 2.0))
land_ = at(gx, gy, 1)
calm = gaussian_filter(land_, 3.0)
dy, dx = np.gradient(calm, 2.0)
HIGH = {"coastal_cliff_02": 9.3, "coastal_cliff_04": 10.2}
stood = 0
for line in find_contours(calm, 9.0):
    x, y = line[:, 1] * 2 - 760, line[:, 0] * 2 - 60
    arc = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))])
    if arc[-1] < 50:
        continue
    here = rng.uniform(0, 10)
    while here < arc[-1]:
        deep_ = float(np.interp(here, arc, y))
        size = rng.uniform(1.35, 1.65) * (1.0 if deep_ < 500 else 1.25)
        asset = "coastal_cliff_02" if deep_ < 90 or rng.uniform() < 0.45 else "coastal_cliff_04"
        wide = coast.LONG[asset] * size
        a, b = max(here - wide * 0.36, 0), min(here + wide * 0.36, arc[-1])
        some = np.linspace(a, b, 9)
        px, py = np.interp(some, arc, x), np.interp(some, arc, y)
        r_, c__ = np.clip(((py + 60) / 2).astype(int), 0, len(gy) - 1), np.clip(((px + 760) / 2).astype(int), 0, gx.shape[1] - 1)
        way = -np.array([dx[r_, c__].mean(), dy[r_, c__].mean()])
        steep = np.hypot(dx[r_, c__], dy[r_, c__]).mean()
        way /= np.hypot(*way) + 1e-6
        cx, cy = px.mean(), py.mean()
        seen = 60 < cy < 1700 and abs(cx) < cy * 0.62 + 45 and way @ np.array([cx, cy]) / np.hypot(cx, cy) < 0.8
        if seen and steep > 0.3:
            rim = float(np.median(at(cx - way[0] * np.arange(6, 22, 3.0), cy - way[1] * np.arange(6, 22, 3.0), 1)))
            foot = float(at(np.array([cx + way[0] * 13]), np.array([cy + way[1] * 13]), 1)[0])
            foot = -1.2 if foot < 4 else foot - 1.5
            tall = np.clip((rim - foot + 0.4) / (HIGH[asset] * size), 0.6, 2.0)
            out_ = 2.2 * size + 1.5
            coast.put(asset, cx + way[0] * out_, cy + way[1] * out_, math.degrees(math.atan2(way[0], -way[1])) + rng.normal(0, 3), size, foot, flip=rng.uniform() < 0.5, tall=tall)
            stood += 1
        here += wide * 0.62
print("cliffs", stood, flush=True)
for o in coast.SCANS.values():
    for skin in o.data.materials:
        wet_rock(skin, 2.6)
h.recolour(list(coast.SCANS.values()), 0.8, 0.95, (1.0, 0.97, 0.92))

# rocks that came down, thickest along the water, and a few big ones standing in it
low = np.nonzero((place[:, 2] < 4.5) & (place[:, 2] > -2.5) & (deep > 20) & (deep < 900))[0]
low = low[rng.uniform(size=len(low)) < 0.9 * smooth(-1.1, 0.7, patches(place[low, 0], place[low, 1], 40, 31))]
stones = h.boulders(0.45, 0.42, (1.0, 0.95, 0.86))
v = place[low] + np.stack([rng.normal(0, 1.5, len(low)), rng.normal(0, 1.5, len(low)), np.zeros(len(low))], -1)
v[:, 2] = at(v[:, 0], v[:, 1])
kit.scatter("fallen", stones, v, 0.45 + 0.75 * rng.pareto(1.7, len(v)).clip(0, 5.5), [1] * 5, 0.5)


# ---- what grows: turf blade by blade near the eye, tufts and low bushes further off, flowers in drifts
def strew(name, things, weights, near_, far_, apart, small, large, thick, sink=0.03, lean=0.14, flat_=0.78):
    n_ = int((far_**2 - near_**2) * 0.6 / apart**2)
    y = np.sqrt(rng.uniform(near_**2, far_**2, n_))
    x = rng.uniform(-1, 1, n_) * (y * 0.60 + 1.5)
    z = at(x, y)
    lies = 1 / np.sqrt(1 + (at(x + 0.7, y, 1) - at(x - 0.7, y, 1)) ** 2 / 1.96 + (at(x, y + 0.7, 1) - at(x, y - 0.7, 1)) ** 2 / 1.96)
    keep = (z > 4) & (lies > flat_) & (rng.uniform(size=n_) < thick(x, y))
    x, y, z = x[keep], y[keep], z[keep]
    z = z + 0.35 * patches(x, y, 9, 5) + 0.13 * patches(x, y, 2.6, 6)
    size = np.exp(rng.uniform(math.log(small), math.log(large), len(x)))
    kit.scatter(name, things, np.stack([x, y, z - sink * size], -1), size, weights, lean)["not_rock"] = True
    print(name, len(x), flush=True)


blades = h.grasses()
tall = kit.grab("grass_medium_01", [f"grass_medium_01_tall_{j}_LOD0" for j in "abc"])
gold = coast.dyed(blades, 0.75, 1.25, (1.15, 1.0, 0.62))
h.recolour(tall, 0.75, 1.3, (1.15, 1.0, 0.62))
bush = kit.grab("searsia_lucida", [f"searsia_lucida_{j}_LOD1" for j in "abcdef"])
h.recolour(bush, 0.85, 0.75, (0.95, 1.0, 0.75))
open_ = lambda metres, seed, more=0.0: lambda x, y: np.clip(0.55 + more + 0.45 * patches(x, y, metres, seed), 0, 1)  # noqa: E731
strew("turf", blades + gold, [3] * len(blades) + [1] * len(gold), 1.2, 26, 0.075, 0.7, 1.45, open_(3.5, 41, 0.6), flat_=0.7)
strew("turf underfoot", blades + gold, [3] * len(blades) + [1] * len(gold), 0.8, 9, 0.042, 0.55, 1.1, lambda x, y: 0 * x + 0.95, flat_=0.25)
strew("tall grass", tall, [1] * 3, 2.4, 40, 0.32, 0.7, 1.5, open_(5, 42, -0.25))
strew("tufts", blades + gold, [2] * len(blades) + [1] * len(gold), 26, 190, 0.42, 1.0, 2.2, open_(14, 43))
strew("bushes", bush, [1] * 6, 14, 1500, 3.4, 0.35, 1.3, open_(70, 44, -0.35), flat_=0.6)
poppies = kit.grab("flower_gazania", [f"flower_gazania_{j}_LOD1" for j in "abcdefgh"])
daisies = kit.grab("flower_ursinia", [f"flower_ursinia_{j}_LOD1" for j in "abcde"])
blue = kit.grab("flower_heliophila", [f"flower_heliophila_{j}_LOD1" for j in ("small", "medium", "large")])
strew("orange flowers", poppies, [1] * 8, 3.2, 60, 0.13, 0.35, 0.8, open_(2.6, 45, -0.42), flat_=0.8)
strew("yellow flowers", daisies, [1] * 5, 2.6, 80, 0.13, 0.7, 1.4, open_(3.4, 46, -0.3), flat_=0.8)
strew("blue flowers", blue, [1] * 3, 2.6, 50, 0.12, 0.45, 0.85, open_(2.2, 47, -0.25), flat_=0.8)

# ---- the sea
sea.region(-260, 160, 20, 620, 0.25)
gx, gy = np.meshgrid(np.arange(sea.WEST, sea.EAST, sea.CELL) + sea.CELL / 2, np.arange(sea.SOUTH, sea.NORTH, sea.CELL) + sea.CELL / 2)
shore = np.stack([gx, gy, at(gx, gy, 1)], -1).reshape(-1, 3).astype("f4")
swell = np.concatenate([sea.waves(((92, 0.20), (64, 0.13)), (0.80, -0.35), wind=0.022, longest=9.0), sea.waves(((41, 0.07), (27, 0.04)), (0.55, -0.8), wind=0.006, longest=14.0)])
look = dict(shallow=(0.020, 0.13, 0.12), deep=(0.008, 0.060, 0.090), body=0.20, thick=0.5, airy=(0.30, 0.46, 0.45), edge=(0.20, 0.62))
water = Water([shore[shore[:, 2] > -0.6]], EYE, HALF, [0.0], swell, (-90, 40, 40, 260), kit.ASSETS, not fine, down=30, foam=dict(strong=2.1, reach=5.0, fade=0.11, churn=2.2), fine=(0.08, 0.20), look=look)

if light == "night":
    coast.sky("belfast_sunset_puresky", -19, 4, 0.10, (1, 0.50, 0.24), 0.075, 40.0, (1.0, 0.80, 1.16), 1.12)
    coast.sun(-20, 3.5)  # it comes up in the east, over the far side of the bay
    coast.graze(-52, 9, 1.1, (1, 0.55, 0.42))
    bpy.data.objects["sun"].visible_transmission = False
else:
    coast.sky("kloofendal_48d_partly_cloudy_puresky", -112, 34, 7.5, (1, 0.87, 0.68), 0.62, 14.0)
    coast.sun(-112, 34)  # south, where it is at noon late in the year
for img in bpy.data.images:  # the great scans stand far off: they need no more than this
    if img.size[0] > 4096 and "puresky" not in img.name:
        img.scale(2048, 2048)
scene.view_layers[0].use_pass_object_index = True
coast.photograph(out, width, height, samples, EYE, PITCH, HALF)  # both with their own sky: the night here is a dusk
