"""The coast: the cliffs of the Sonoma coast in California at their true size, headland behind headland, seen from the turf
at their edge in late sun, and again as the sun goes down. The land is measured (one metre, U.S. Geological Survey); the
rock on it is scanned.

    A=scripts/dev/places/assets.py
    python $A 8k belfast_sunset_puresky kloofendal_48d_partly_cloudy_puresky
    python $A 8k coastal_cliff_02 coastal_cliff_04
    python $A 4k aerial_grass_rock coast_land_rocks_01 marble_cliff_03 marble_cliff_05 rock_face_03 cliff_side aerial_rocks_01 gravelly_sand coast_sand_rocks_02
    python $A 2k mountainside namaqualand_cliff_02 coast_land_rocks_02 coast_land_rocks_03 grass_medium_01 grass_medium_02 searsia_lucida
    python $A 2k flower_gazania flower_ursinia flower_heliophila namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    for l in day night; do python scripts/dev/coast-scene.py $l /tmp/coast/$l.exr 2560 1600 192; done
"""
import gc
import importlib
import math
import os
import sys

import bpy  # before the two that live inside it
import bmesh
import mathutils
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, spline_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import coasts_land as coast  # noqa: E402
import coasts_sea as sea  # noqa: E402
from coasts_water import Water  # noqa: E402

h = importlib.import_module("heights-kit")
kit, smooth, rng, patches = h.kit, h.smooth, h.rng, h.patches
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = width > 1500
PITCH, HALF = -5.0, 27.0
WHERE, LOOKS = (492607.0, 4249035.0), 330.0  # where the camera stands (UTM 10 north) and which way it looks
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
z_ = np.where(wet, -0.6 - 7 * (1 - np.exp(-away / 40)), z_)  # the survey stops at the water; its floor is ours
z_ = z_ + 0.7 * np.clip(z_ - gaussian_filter(z_, 2.5), -2, 2)  # it rounds every edge off: some of that is given back
z_ = spline_filter(z_.astype("f4"), 3).astype("f4")
s_, c_ = math.sin(math.radians(LOOKS)), math.cos(math.radians(LOOKS))


def at(x, y, order=3):
    e, n = WHERE[0] - 490600 + x * c_ + y * s_, WHERE[1] - 4246600 - x * s_ + y * c_
    return map_coordinates(z_, [n - 0.5, e - 0.5], order=order, mode="nearest", prefilter=False)


EYE = round(float(at(np.array([0.0]), np.array([0.0]))[0]) + 2.0, 2)
print("eye", EYE, flush=True)
k = 1 if fine else 2
Y, U = np.meshgrid(np.concatenate([np.linspace(1.0, 24, 500 // k), np.geomspace(24.1, 2300, 1900 // k)]), np.linspace(-1, 1, 1900 // k), indexing="ij")
X = U * (Y * 0.60 + 2.5)
Z = at(X, Y)
points = np.stack([X, Y, Z], -1).astype("f4")
n = h.facing(points)
lie = n[..., 2]
step = np.maximum(np.gradient(Y, axis=0), 0.02)
bare = smooth(0.80, 0.62, lie + 0.05 * patches(X, Y, 14, 21) + 0.03 * patches(X, Y, 4, 22))
rock = sum(tall * h.laid(h.relief(what), points, n, wide) for tall, what, wide in ((2.6, "marble_cliff_03", 47), (1.5, "marble_cliff_05", 19), (0.7, "marble_cliff_03", 8)))
turf = 0.35 * patches(X, Y, 9, 5) + 0.13 * patches(X, Y, 2.6, 6) + 0.05 * patches(X, Y, 0.8, 7) * (Y < 60)
q = points + n * (rock * bare)[..., None]
q[..., 2] += turf * (1 - bare) * smooth(2, 7, Z)
worn = smooth(1.0, 1.7, patches(X, Y, 16, 8) + 1.1 * smooth(0.93, 0.80, lie)) * (1 - bare)  # where the turf thins to earth
ground = coast.sheet("land", *(q[..., a] for a in range(3)), bare=bare, worn=worn, tide=np.clip(Z / 40, 0, 1))
p = coast.Paint("land", dots=2048)
grass = p.mix(0.5, p.scan("aerial_grass_rock", "diff", 5.3, 0.3), p.scan("aerial_grass_rock", "diff", 23, 1.2))
grass = p.mix(1.0, grass, p.mix(p.ramp(p.scan("aerial_grass_rock", "disp", 61, 0.8), 0.35, 0.65), (0.36, 0.52, 0.22), (0.62, 0.62, 0.30)), "MULTIPLY")
earth = p.tone(p.scan("gravelly_sand", "diff", 2.3), 0.9, 0.62)
c = p.mix(p.number("worn"), grass, earth)
crag = p.mix(0.5, p.tone(p.scan("cliff_side", "diff", 23, 0.2, True), 0.6, 0.62), p.tone(p.scan("rock_face_03", "diff", 9, 0.9, True), 0.6, 0.66))
crack = p.mix(0.5, p.scan("cliff_side", "disp", 23, 0.2, True), p.scan("rock_face_03", "disp", 9, 0.9, True))
crag = p.mix(1.0, crag, p.mix(p.ramp(crack, 0.25, 0.62), (0.32, 0.30, 0.28), (1.20, 1.15, 1.08)), "MULTIPLY")
wash = p.sum("ADD", p.height(), p.sum("MULTIPLY", p.sum("SUBTRACT", crack, 0.5), 3.0))
crag = p.mix(p.sum("SUBTRACT", 1.0, p.ramp(wash, 1.6, 4.2)), crag, p.mix(1.0, crag, (0.34, 0.33, 0.29), "MULTIPLY"))
p.bump(p.sum("ADD", crack, p.scan("aerial_grass_rock", "disp", 5.3, 0.3)), 0.5, 0.8)
ground.data.materials.append(p.finish(p.mix(p.number("bare"), c, crag), p.sum("ADD", 0.45, p.sum("MULTIPLY", p.ramp(wash, 1.0, 4.0), 0.45))))

# ---- the cliffs: whole scanned walls laid over every steep place, each point on the true surface
wall = h.facing(np.stack([X, Y, gaussian_filter(Z, 14 // k)], -1))
sp = 6 // k
spots = [np.asarray(a)[::sp, ::sp].reshape(-1, *np.shape(a)[2:]) for a in (points, wall, gaussian_filter(bare, 5), Y)]
del X, Y, U, Z, n, lie, rock, turf, q, worn, bare, points, wall
gc.collect()


def cloth(asset, colour, value, tint, level):
    """A scanned wall stood upright, its middle at the origin, one long: ready to be draped."""
    o = kit.grab(asset, [f"{asset}_LOD{level}"])[0]
    o.modifiers.clear()
    co = np.empty(len(o.data.vertices) * 3, "f4")
    o.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    fit = lambda c: np.linalg.lstsq(np.c_[c[:, 0], c[:, 2], np.ones(len(c))], c[:, 1], rcond=None)[0]  # noqa: E731
    t = math.atan(fit(co)[1])
    co = co @ np.array([[1, 0, 0], [0, math.cos(t), math.sin(t)], [0, -math.sin(t), math.cos(t)]])
    t = math.atan(fit(co)[0])
    co = co @ np.array([[math.cos(t), -math.sin(t), 0], [math.sin(t), math.cos(t), 0], [0, 0, 1]])
    for name in ("custom_normal", "sharp_edge"):
        if name in o.data.attributes:
            o.data.attributes.remove(o.data.attributes[name])
    lo, hi = np.percentile(co, 0.5, 0), np.percentile(co, 99.5, 0)
    co = (co - [(lo[0] + hi[0]) / 2, np.median(co[:, 1]), (lo[2] + hi[2]) / 2]) / max(hi[0] - lo[0], hi[2] - lo[2])
    o.data.vertices.foreach_set("co", co.astype("f4").ravel())
    o.data.update()
    h.recolour([o], colour, value, tint)
    print(asset, "faces", len(o.data.polygons), "as wide as", np.round(np.ptp(co, 0), 2), flush=True)
    return o


walls = [cloth("mountainside", *t, level) for t, level in (((0.55, 0.62, (1.05, 0.97, 0.86)), 1), ((0.45, 0.45, (1.0, 0.98, 0.95)), 2), ((0.6, 0.75, (1.08, 0.97, 0.80)), 2))]
place, face, steep, deep = spots
able = np.nonzero((steep > 0.6) & (face[:, 1] < 0.35) & (place[:, 2] > 2) & (deep > 25))[0]
rng.shuffle(able)
taken = []
for i in able:
    big = min(rng.uniform(16, 38), 10 + deep[i] * 0.16) * (1.5 if deep[i] > 500 else 1)
    if any((abs(place[i] - a) < 0.54 * (big + b) / 2).all() for a, b in taken):
        continue
    taken.append((place[i], big))
    first = walls[0 if deep[i] < 160 else rng.choice([1, 2])]
    o = first.copy()
    o.data = first.data.copy()
    co = np.empty(len(o.data.vertices) * 3, "f4")
    o.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    if rng.uniform() < 0.5:
        co = co * [-1, 1, 1]
        o.data.flip_normals()
    rim = np.clip((np.abs(co[:, [0, 2]] * 2).max(1) - 0.62) / 0.33, 0, 1)
    way = face[i] / np.linalg.norm(face[i])
    angles = (-math.asin(np.clip(way[2], 0, 0.95)), 0.22 + rng.normal(0, 0.06), math.atan2(way[0], -way[1]))
    spin = np.array(mathutils.Euler(angles).to_matrix())
    flat = place[i] + (co * [1, 0, 1] * big) @ spin.T
    near, far = np.full(len(co), -big * 0.8), np.full(len(co), big * 0.8)
    for _ in range(12):
        mid = (near + far) / 2
        v = flat + mid[:, None] * way
        above = v[:, 2] > at(v[:, 0], v[:, 1], 1)
        near, far = np.where(above, near, mid), np.where(above, mid, far)
    v = flat + (mid + np.clip(-co[:, 1] * big, -2.5, 4.5) * (1 - rim) + 0.7 - 2.6 * rim)[:, None] * way
    v[:, 2] = np.minimum(v[:, 2], at(v[:, 0], v[:, 1], 1) + 2.0)
    o.data.vertices.foreach_set("co", v.astype("f4").ravel())
    # where the wall under it turns away, or falls back behind an edge, the cloth ends: it is never pulled across a gap
    e = 0.8
    slope = np.stack([at(v[:, 0] - e, v[:, 1], 1) - at(v[:, 0] + e, v[:, 1], 1), at(v[:, 0], v[:, 1] - e, 1) - at(v[:, 0], v[:, 1] + e, 1), np.full(len(v), 2 * e)], -1)
    slope /= np.linalg.norm(slope, axis=1, keepdims=True)
    lost = (np.abs(mid) > 0.24 * big) | (slope @ way < 0.35)
    m = bmesh.new()
    m.from_mesh(o.data)
    m.verts.ensure_lookup_table()
    long_ = 0.09 * big
    bmesh.ops.delete(m, geom=[f for f in m.faces if any(lost[w.index] for w in f.verts) or max(b.calc_length() for b in f.edges) > long_], context="FACES")
    m.to_mesh(o.data)
    m.free()
    scene.collection.objects.link(o)
print("walls draped", len(taken), flush=True)

# rocks that came down, thickest along the water, and a few big ones standing in it
low = np.nonzero((place[:, 2] < 3.5) & (place[:, 2] > -2.5) & (deep > 20) & (deep < 900))[0]
low = low[rng.uniform(size=len(low)) < 0.55 * smooth(-0.3, 1.0, patches(place[low, 0], place[low, 1], 40, 31))]
stones = h.boulders(0.45, 0.42, (1.0, 0.95, 0.86))
v = place[low] + np.stack([rng.normal(0, 1.5, len(low)), rng.normal(0, 1.5, len(low)), np.zeros(len(low))], -1)
v[:, 2] = at(v[:, 0], v[:, 1])
kit.scatter("fallen", stones, v, 0.5 + 0.8 * rng.pareto(1.8, len(v)).clip(0, 5), [1] * 5, 0.5)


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
strew("tall grass", tall, [1] * 3, 1.4, 40, 0.32, 0.7, 1.5, open_(5, 42, -0.25))
strew("tufts", blades + gold, [2] * len(blades) + [1] * len(gold), 26, 190, 0.42, 1.0, 2.2, open_(14, 43))
strew("bushes", bush, [1] * 6, 14, 700, 3.4, 0.35, 1.1, open_(45, 44, -0.35), flat_=0.6)
poppies = kit.grab("flower_gazania", [f"flower_gazania_{j}_LOD1" for j in "abcdefgh"])
daisies = kit.grab("flower_ursinia", [f"flower_ursinia_{j}_LOD1" for j in "abcde"])
blue = kit.grab("flower_heliophila", [f"flower_heliophila_{j}_LOD1" for j in ("small", "medium", "large")])
strew("orange flowers", poppies, [1] * 8, 1.6, 45, 0.16, 0.45, 0.85, open_(4.5, 45, -0.45), flat_=0.9)
strew("yellow flowers", daisies, [1] * 5, 1.6, 70, 0.22, 0.9, 1.8, open_(7, 46, -0.4), flat_=0.9)
strew("blue flowers", blue, [1] * 3, 1.6, 40, 0.20, 0.9, 1.6, open_(5, 47, -0.4), flat_=0.9)

# ---- the sea
sea.region(-260, 160, 20, 620, 0.25)
gx, gy = np.meshgrid(np.arange(sea.WEST, sea.EAST, sea.CELL) + sea.CELL / 2, np.arange(sea.SOUTH, sea.NORTH, sea.CELL) + sea.CELL / 2)
shore = np.stack([gx, gy, at(gx, gy, 1)], -1).reshape(-1, 3).astype("f4")
swell = np.concatenate([sea.waves(((92, 0.20), (64, 0.13)), (0.80, -0.35), wind=0.022, longest=9.0), sea.waves(((41, 0.07), (27, 0.04)), (0.55, -0.8), wind=0.006, longest=14.0)])
look = dict(shallow=(0.020, 0.13, 0.12), deep=(0.008, 0.060, 0.090), body=0.20, thick=0.5, airy=(0.30, 0.46, 0.45))
water = Water([shore[shore[:, 2] > -0.6]], EYE, HALF, [0.0], swell, (-90, 40, 40, 260), kit.ASSETS, not fine, down=30, foam=dict(strong=3.4, reach=5.5, fade=0.20, churn=1.6), fine=(0.05, 0.12), look=look)

if light == "night":
    coast.sky("belfast_sunset_puresky", 12, 4, 0.10, (1, 0.50, 0.24), 0.075, 40.0, (1.0, 0.80, 1.16), 1.12)
    coast.sun(11, 3.5)
    coast.graze(52, 9, 1.1, (1, 0.55, 0.42))
    bpy.data.objects["sun"].visible_transmission = False
else:
    coast.sky("kloofendal_48d_partly_cloudy_puresky", 96, 30, 7.5, (1, 0.87, 0.68), 0.62, 14.0)
    coast.sun(92, 27)
scene.view_layers[0].use_pass_object_index = True
coast.photograph(out, width, height, samples, EYE, PITCH, HALF)  # both with their own sky: the night here is a dusk
