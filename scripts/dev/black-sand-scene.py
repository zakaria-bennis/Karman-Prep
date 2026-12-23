"""The black sand: Stokksnes in Iceland after the tide has gone out. Vestrahorn (measured land, 5 m) stands over black
sand under a skin of still water, between low dunes with yellow dune grass.

    python scripts/dev/heights-land.py vestrahorn 64.2475 -14.9661 14 6
    A=scripts/dev/places/assets.py
    python $A 8k scythian_tombs_puresky kloppenheim_02_puresky
    python $A 4k marble_cliff_03 cliff_side rock_face_03 marble_cliff_05 gravelly_sand aerial_rocks_04 aerial_grass_rock damp_beach_sand coast_sand_02 aerial_rocks_01
    python $A 2k grass_medium_01 grass_medium_02 namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01 mountainside namaqualand_cliff_02 bark_debris_01
    python scripts/dev/black-sand-scene.py day /tmp/day.exr 2560 1600 192
"""
import gc
import importlib
import json
import math
import os
import sys

import bpy
import mathutils
import numpy as np
from numba import njit, prange
from scipy.ndimage import distance_transform_edt, gaussian_filter, grey_opening, map_coordinates, spline_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import coasts_land as coast  # noqa: E402
import coasts_sea as sea  # noqa: E402

h = importlib.import_module("heights-kit")
kit, smooth, rng = h.kit, h.smooth, h.rng


def patches(x, y, metres, seed=0):
    """As the kit's, moved so that the faint line where they begin again is never in front of the camera."""
    return h.patches(np.asarray(x) + 15.3 * metres, np.asarray(y) + 3 * metres, metres, seed)


EYE, PITCH, HALF = 1.9, 1.0, 28.0
kit.start()

land = h.Land("vestrahorn", 0, 0, 3)
land.foot = 0.0

# the 2 m survey over the coarser one, whose heights count from another zero (65.6 m below the sea here)
root = f"{kit.ASSETS}/vestrahorn"
fine_, at = np.load(f"{root}/fine.npy"), json.load(open(f"{root}/fine.json"))
land.layers = [(z - 66.2, k) for z, k in land.layers[:2]]
gone = np.isnan(fine_)
north, east = at["north"] - np.nonzero(gone)[0] * at["step"], at["east"] + np.nonzero(gone)[1] * at["step"]
t = land.b
fine_[gone] = land.at(east * math.cos(t) - north * math.sin(t), east * math.sin(t) + north * math.cos(t)) + (east**2 + north**2) / 14.9e6


@njit(parallel=True, fastmath=True)
def fallen(noise_, ge, gs, steps):
    """Noise drawn out along the way a stone would fall, uphill and down: the streaks of a scree."""
    rows, cols = noise_.shape
    out = np.zeros_like(noise_)
    for i in prange(rows):
        for j in range(cols):
            total, count = 0.0, 0
            for way in (-1.0, 1.0):
                y_, x_ = float(i), float(j)
                for _ in range(steps):
                    a, b = int(y_), int(x_)
                    if a < 0 or b < 0 or a >= rows or b >= cols:
                        break
                    total += noise_[a, b]
                    count += 1
                    size = math.sqrt(ge[a, b] ** 2 + gs[a, b] ** 2) + 1e-3
                    y_ += way * gs[a, b] / size
                    x_ += way * ge[a, b] / size
            out[i, j] = total / max(count, 1)
    return out


# needles that stand far out of a ridge are the survey's own, and so is the step where it ends
low = gaussian_filter(grey_opening(fine_, 13), 2)
fine_ = np.where(fine_ - low > 14, low + 5, fine_)
seam = np.clip(distance_transform_edt(~gone) / 60, 0, 1).astype("f4")
smoothed = gaussian_filter(fine_, 20)
fine_ = fine_ * seam + smoothed * (1 - seam)
del low, smoothed

gs, ge = (g.astype("f4") for g in np.gradient(gaussian_filter(fine_, 3)))
seeds = np.random.default_rng(31)
streaks = []
for size, steps in ((0.7, 45), (3.0, 90), (9.0, 160)):
    v = fallen(gaussian_filter(seeds.normal(size=fine_.shape).astype("f4"), size), ge, gs, steps)
    streaks.append((v / v.std()).astype("f4"))
hollow = [np.clip((gaussian_filter(fine_, 8) - fine_) / 1.6, -2, 2).astype("f4"), *streaks]
del gs, ge, streaks, v
# the survey rounds every edge off: a little of what it lost is given back
fine_ = fine_ + 0.9 * seam * (fine_ - gaussian_filter(fine_, 4))
land.layers.append((spline_filter(fine_, 3).astype("f4"), at))
del fine_, gone, north, east, seam


def look(m, x, y, order=1):
    e, n = y * math.sin(t) + x * math.cos(t), y * math.cos(t) - x * math.sin(t)
    return map_coordinates(m, [(at["north"] - n) / at["step"], (e - at["east"]) / at["step"]], order=order, mode="nearest")


# ---- the mountain: its own shape, with rock standing out of it only where it is too steep for stones to lie
upright = np.rot90(h.relief("cliff_side"))  # its beds stood on end, as the ribs of this rock are
Y, U = np.meshgrid(np.geomspace(1300, 5100, int(1500 / h.fine)), np.linspace(-1, 1, int(1700 / h.fine)), indexing="ij")
X = U * Y * 0.585
Z = land.at(X, Y, 3)
Z = np.where(Z > -1, -1 + (Z + 1) * smooth(1300, 1430, Y), Z)  # it rises out of the water, where the beach before it ends
points = np.stack([X, Y, Z], -1).astype("f4")
n = h.facing(points)
out = h.facing(np.stack([X, Y, gaussian_filter(Z, 5 / h.fine)], -1))  # the way the slope as a whole looks
lie = out[..., 2]
wall = h.facing(np.stack([X, Y, gaussian_filter(Z, 22 / h.fine)], -1))  # and the wall it belongs to
large, thin, broad, band = (look(m, X, Y) for m in hollow)
bare = smooth(0.80, 0.64, lie + 0.05 * patches(X, Y, 70, 21) + 0.02 * band)
ribs = h.relief("marble_cliff_03"), h.relief("marble_cliff_05")
stone = sum(tall * h.laid(what, points, n, wide) for tall, what, wide in ((8, ribs[1], 310), (5, upright, 170), (3.5, ribs[0], 83), (2.0, upright, 41), (1.0, ribs[1], 17)))
stones = 0.5 * h.laid(h.relief("aerial_rocks_01"), points, n, 46) + 0.35 * thin + 0.9 * broad + 1.5 * band
q = points + out * (stone * bare + stones * (1 - bare))[..., None]
broken = h.laid(h.relief("aerial_rocks_04"), points, n, 74) + 0.5 * h.laid(h.relief("aerial_rocks_01"), points, n, 31)
grass = smooth(0.46, 0.60, np.interp(Z, [1, 26, 70, 330], [1.3, 0.85, 0.15, -0.1]) + 0.22 * patches(X, Y, 120, 23) + 0.10 * patches(X, Y, 18, 24) + 0.10 * broad + 0.55 * broken) * smooth(0.55, 0.72, lie)
step = 5 if h.fine == 1 else 3
spots = [np.asarray(a)[::step, ::step].reshape(-1, *np.shape(a)[2:]) for a in (points, wall, bare, grass)]
# the same for the great forms: how the whole buttress looks, and how much of what is around is rock
spots += [np.asarray(a)[::step, ::step].reshape(-1, *np.shape(a)[2:]) for a in (h.facing(np.stack([X, Y, gaussian_filter(Z, 55 / h.fine)], -1)), gaussian_filter(bare, 26 / h.fine), 0.4 * thin + 0.6 * broad + 0.5 * band)]
del wall
q[..., 2][(out[..., 1] > 0.42) & (Z > 60)] = np.nan  # its far side is never seen
massif = coast.sheet("mountain", *(q[..., k] for k in range(3)), bare=bare, runs=0.5 + 0.13 * thin + 0.13 * broad + 0.12 * band - 0.05 * large, grass=grass, moss=smooth(0.55, 0.85, lie + 0.1 * patches(X, Y, 90, 25)))
del X, Y, U, Z, points, n, out, lie, large, thin, broad, band, bare, stone, stones, q, grass, broken, hollow
gc.collect()
p = coast.Paint("mountain", dots=1024)
crag = p.mix(0.5, p.scan("cliff_side", "diff", 47, 0.2, True), p.scan("rock_face_03", "diff", 19, 0.9, True))
crag = p.mix(1.0, p.tone(crag, 0.16, 0.23), (0.98, 0.98, 0.97), "MULTIPLY")
crack = p.mix(0.5, p.scan("cliff_side", "disp", 47, 0.2, True), p.scan("rock_face_03", "disp", 19, 0.9, True))
crag = p.mix(1.0, crag, p.mix(p.ramp(crack, 0.25, 0.62), (0.22, 0.21, 0.21), (1.18, 1.15, 1.12)), "MULTIPLY")
# old moss on the ledges
crag = p.mix(p.sum("MULTIPLY", p.number("moss"), 0.85), crag, p.mix(1.0, crag, (1.35, 1.30, 0.62), "MULTIPLY"))
scree = p.mix(0.5, p.scan("gravelly_sand", "diff", 7, 0.3), p.scan("aerial_rocks_01", "diff", 38, 1.2))
scree = p.mix(1.0, p.tone(scree, 0.22, 0.21), (1.03, 0.99, 0.93), "MULTIPLY")
scree = p.mix(1.0, scree, p.mix(p.ramp(p.number("runs"), 0.15, 0.85), (1.55, 1.42, 1.22), (0.30, 0.30, 0.31)), "MULTIPLY")
c = p.mix(p.number("bare"), scree, crag)
straw = p.mix(0.5, p.scan("aerial_grass_rock", "diff", 24, 0.4), p.scan("aerial_rocks_04", "diff", 33, 1.0))
c = p.mix(p.number("grass"), c, p.mix(1.0, p.tone(straw, 0.55, 0.62), (1.10, 1.0, 0.70), "MULTIPLY"))
p.bump(crack, 1.2, 0.8)
massif.data.materials.append(p.finish(c, 0.85))


# a survey sees a wall from above and draws it out like dough: real scanned rock is set into every steep place, turned
# the way the slope looks and leaning as it leans, its beds slanting as they do on this mountain
def pieces(asset, colour, value, tint, level=0):
    o = kit.grab(asset, [f"{asset}_LOD{level}"])[0]
    o.modifiers.clear()  # with one, every copy is built anew: a thousand rocks in place of one
    co = np.empty(len(o.data.vertices) * 3, "f4")
    o.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    # the scan leans too: stand it upright, so that it leans only as the mountain does
    fit = np.linalg.lstsq(np.c_[co[:, 0], co[:, 2], np.ones(len(co))], co[:, 1], rcond=None)[0]
    print(asset, "leans", np.degrees(np.arctan(fit[:2])).round(1))
    a = math.atan(fit[1])
    co = co @ np.array([[1, 0, 0], [0, math.cos(a), math.sin(a)], [0, -math.sin(a), math.cos(a)]])
    a = math.atan(fit[0])
    co = co @ np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    # and its rim is bent back into the slope, so that no edge stands out of it
    lo, hi = co.min(0), co.max(0)
    if level:  # it will be draped, and each copy is its own: carry no more than it needs
        for name in ("custom_normal", "sharp_edge"):
            if name in o.data.attributes:
                o.data.attributes.remove(o.data.attributes[name])
        co[:, 1] -= np.median(co[:, 1])
    rim = np.abs((co[:, [0, 2]] - (lo + hi)[[0, 2]] / 2) / ((hi - lo)[[0, 2]] / 2)).max(1)
    co[:, 1] += (0 if level else 1) * (hi - lo).max() * 0.16 * np.clip((rim - 0.55) / 0.45, 0, 1) ** 1.5
    co = (co - [(lo[0] + hi[0]) / 2, np.median(co[:, 1]), (lo[2] + hi[2]) / 2]) / max(hi[0] - lo[0], hi[2] - lo[2])
    o.data.vertices.foreach_set("co", co.astype("f4").ravel())
    o.data.update()
    h.recolour([o], colour, value, tint)
    return o


tones = ((0.16, 0.22, (1.02, 0.99, 0.95)), (0.12, 0.17, (0.98, 0.99, 1.00)), (0.24, 0.27, (1.05, 1.00, 0.88)))
slabs = [pieces("mountainside", *t) for t in tones]
cloths = [pieces("mountainside", *t, level=2) for t in tones]
block = pieces("namaqualand_cliff_02", 0.16, 0.21, (1.0, 0.99, 0.97))
where, way, steep, mossy, face_, bulk, chute = spots
able = np.nonzero((steep > 0.75) & (way[:, 1] < 0.25) & (where[:, 2] > 25))[0]
rng.shuffle(able)


def turned(look_, lean=0.0, roll=0.0, turn=0.0):
    look_ = look_ / np.linalg.norm(look_)
    return look_, (-math.asin(np.clip(look_[2], 0, 0.95)) + lean, 0.12 + roll, math.atan2(look_[0], -look_[1]) + turn)


# the great beds: whole scanned walls, 80 to 140 m across, draped over the mountain. Every point keeps its own relief
# and is laid on the true surface, so the outline stays the mountain's and no edge stands out
taken = []
for i in able[bulk[able] > 0.42]:
    big = rng.uniform(85, 150)
    if any((abs(where[i] - a) < 0.56 * (big + b) / 2).all() for a, b in taken):
        continue
    taken.append((where[i], big))
    first = cloths[rng.choice(3, p=(0.5, 0.3, 0.2))]
    o = first.copy()
    o.data = first.data.copy()
    co = np.empty(len(o.data.vertices) * 3, "f4")
    o.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    rim = np.clip((np.abs(co[:, [0, 2]] * 2).max(1) - 0.62) / 0.33, 0, 1)
    level_, angles = turned(face_[i], roll=rng.normal(0, 0.05))
    spin = np.array(mathutils.Euler(angles).to_matrix())
    flat_ = where[i] + (co * [1, 0, 1] * big) @ spin.T
    near_, far_ = np.full(len(co), -big * 0.7), np.full(len(co), big * 0.7)
    for _ in range(12):  # how far along the way the wall looks its surface is
        mid = (near_ + far_) / 2
        p_ = flat_ + mid[:, None] * level_
        above = p_[:, 2] > land.at(p_[:, 0], p_[:, 1])
        near_, far_ = np.where(above, near_, mid), np.where(above, mid, far_)
    stands = np.clip(-co[:, 1] * big, -5, 11) * (1 - rim) + 1.2 - 5.5 * rim
    p_ = flat_ + (mid + stands)[:, None] * level_
    p_[:, 2] = np.minimum(p_[:, 2], land.at(p_[:, 0], p_[:, 1]) + 8)  # over a sharp ridge it would stand up in needles
    o.data.vertices.foreach_set("co", p_.astype("f4").ravel())
    o.data.update()
    bpy.context.scene.collection.objects.link(o)
print("rock set in, draped", len(taken))

for least, most, apart, need, looks, deep_ in ((34, 62, 1.10, 0.55, way, 0.07), (14, 30, 1.0, 0.40, way, 0.03)):
    # what stands on them, and broken pieces: never one size
    taken = []
    for i in able[bulk[able] > need]:
        big = least + (most - least) * rng.uniform() ** 1.4
        if any((abs(where[i] - a) < apart * (big + b) / 2).all() for a, b in taken):
            continue
        taken.append((where[i], big))
        o = (block if most < 100 and rng.uniform() < 0.25 else slabs[rng.choice(3, p=(0.5, 0.3, 0.2))]).copy()
        level_, angles = turned(looks[i], rng.normal(-0.04, 0.05), rng.normal(0, 0.05), rng.normal(0, 0.12))
        o.rotation_mode = "XYZ"
        o.rotation_euler = angles  # the beds slant the same way all over the mountain, as they were laid
        o.scale = (big * rng.uniform(0.75, 1.0), big, big * rng.uniform(1.0, 1.3))
        o.location = where[i] - level_ * big * deep_
        bpy.context.scene.collection.objects.link(o)
    print("rock set in", most, len(taken))

# stones that came down: many small, a few as big as a house, thickest under the crags and at the foot of the fans
loose = np.nonzero((steep < 0.3) & (where[:, 2] > 3) & (mossy < 0.9))[0]
near_foot = np.interp(where[loose, 2], [3, 30, 120, 400], [1.0, 0.75, 0.30, 0.16]) * smooth(-0.6, 1.0, patches(where[loose, 0], where[loose, 1], 110, 41))
loose = np.repeat(loose, 2)[rng.uniform(size=2 * len(loose)) < np.repeat(near_foot, 2)]
# and streams of coarse stones down the chutes, side by side with fine ones
streams = np.nonzero((steep < 0.35) & (where[:, 2] > 12) & (mossy < 0.8))[0]
streams = np.repeat(streams, 5)
streams = streams[rng.uniform(size=len(streams)) < 0.75 * smooth(0.35, 1.5, chute[streams])]
loose = np.concatenate([loose, streams])
stones_ = [h.boulders(0.25, v, (1.0, 0.96, 0.92)) for v in (0.17, 0.30)]
q = where[loose] + np.stack([rng.normal(0, 5, len(loose)), rng.normal(0, 5, len(loose)), np.zeros(len(loose))], -1)
q[:, 2] = land.at(q[:, 0], q[:, 1], 3) - 0.15
kit.scatter("fallen", stones_[0] + stones_[1], q, 0.7 + 0.75 * rng.pareto(2.0, len(q)).clip(0, 9), [1] * 10, 0.5)
del where, way, steep, mossy, face_, bulk, chute, streams, spots
gc.collect()


# ---- the beach: hardly any slope, so a finger of height decides what stays wet
def dunes(x, y):
    """The dunes at both sides, and a low one far out in front of the mountain's foot."""
    left = smooth(0.0, 9.0, -x - 0.9 - 0.21 * y + 1.3 * patches(x, y, 22, 5))
    right = smooth(0.0, 11.0, x - 1.5 - 0.25 * y + 1.6 * patches(x, y, 26, 6))
    right = right * smooth(150, 60, y)  # further out the bay lies open to the sea
    far = smooth(-0.04, -0.12, x / np.maximum(y, 1) + 0.03 * patches(x, y, 300, 32)) * smooth(260, 420, y + 70 * patches(x, y, 260, 7)) * smooth(1230, 940, y)
    humps = 0.62 + 0.30 * patches(x, y, 7.5, 8) + 0.16 * patches(x, y, 2.6, 9)
    return (left * 1.45 + right * 1.25) * np.maximum(humps, 0.05) + far * np.maximum(1.5 + 1.5 * patches(x, y, 75, 10) + 0.8 * patches(x, y, 21, 30), 0.2)


def beach(x, y):
    streak = patches(x * 0.5, y * 1.6, 16, 11) * 0.030 + patches(x, y * 1.3, 90, 12) * 0.045 + patches(x, y, 5.5, 13) * 0.0015 + patches(x, y, 13, 28) * 0.012
    return streak - 0.036 - 0.9 * smooth(140, 420, y + 40 * patches(x, y, 200, 33)) * smooth(-0.16, 0.02, x / np.maximum(y, 1)) + dunes(x, y)


detail = h.relief("damp_beach_sand", 120)
Y, U = np.meshgrid(np.geomspace(2.0, 1250, int(1550 / h.fine)), np.linspace(-1, 1, int(1250 / h.fine)), indexing="ij")
X = U * (Y * 0.60 + 1.5)
Z = beach(X, Y)
k = 2048 / 1.6
lay = lambda what, metres: h.map_coordinates(h.relief(what), np.stack([-Y * 2048 / metres % 2048, X * 2048 / metres % 2048]), order=1, mode="grid-wrap")  # noqa: E731
shingle = smooth(0.1, 0.9, patches(X, Y, 7.5, 42)) * smooth(0.02, 0.08, Z)  # where the wind has left the coarse grains
Z = Z + (0.006 * lay("gravelly_sand", 0.9) + 0.0035 * lay("coast_sand_02", 0.7)) * smooth(30, 6, Y) * smooth(-0.03, 0.01, Z)
Z = Z + (1 - 0.8 * shingle) * smooth(-0.9, 0.6, patches(X, Y, 11, 43)) * 0.012 * h.map_coordinates(detail, np.stack([-Y * k % 2048, X * k % 2048]), order=1, mode="grid-wrap") * smooth(40, 8, Y) * smooth(-0.01, 0.06, Z)
sand = coast.sheet("sand", X, Y, Z, shingle=shingle)
p = coast.Paint("sand", dots=2048)
near, wide = p.scan("damp_beach_sand", "diff", 1.6), p.scan("coast_sand_02", "diff", 15, 0.4)
c = p.mix(0.45, p.tone(near, 0.22, 0.105), p.tone(wide, 0.22, 0.085))
c = p.mix(1.0, c, (0.92, 0.97, 1.06), "MULTIPLY")
c = p.mix(p.number("shingle"), c, p.tone(p.scan("gravelly_sand", "diff", 0.9), 0.30, 0.17))
level = p.sum("ADD", p.height(), p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("coast_sand_02", "disp", 6, 0.9), 0.5), 0.05))
dry = p.ramp(level, 0.02, 0.22)
c = p.mix(dry, p.mix(1.0, c, (0.45, 0.45, 0.46), "MULTIPLY"), c)
p.bump(p.sum("MULTIPLY", p.ramp(level, 0.0, 0.10, 0.22, 1.0), p.sum("ADD", p.scan("damp_beach_sand", "disp", 1.6), p.sum("MULTIPLY", p.scan("coast_sand_02", "disp", 15, 0.4), 1.0))), 0.012, 0.5)
sand.data.materials.append(p.finish(c, p.ramp(level, -0.015, 0.02, 0.38, 1.0)))
p.put(p.ramp(level, -0.015, 0.012, 0.16, 0.06), p.body.inputs["Specular IOR Level"])

# ---- dune grass on the humps, yellow at the end of the year
blades = h.grasses()
tall_ = kit.grab("grass_medium_01", [f"grass_medium_01_tall_{k}_LOD0" for k in "abc"])
young = [o.copy() for o in blades]
for o in young:
    o.data = o.data.copy()
    for k, m in enumerate(o.data.materials):
        o.data.materials[k] = m.copy()
h.recolour(blades + tall_, 0.70, 1.65, (1.15, 0.97, 0.62))
h.recolour(young, 0.65, 1.35, (1.18, 1.0, 0.60))
n = 130000
q = np.stack([rng.uniform(-1, 1, n), np.sqrt(rng.uniform(2.6**2, 75**2, n))], -1)
q[:, 0] *= q[:, 1] * 0.62 + 1.5
top = dunes(q[:, 0], q[:, 1])
tuft = smooth(0.22, 0.55, top + 0.22 * patches(q[:, 0], q[:, 1], 3.0, 14)) * smooth(-0.7, 0.3, patches(q[:, 0], q[:, 1], 5.0, 15)) * (beach(q[:, 0], q[:, 1]) > 0.16)
tuft = np.maximum(tuft, 0.035 * (beach(q[:, 0], q[:, 1]) > 0.07) * smooth(0.0, 1.2, patches(q[:, 0], q[:, 1], 6, 29)))
q = q[rng.uniform(size=n) < tuft * np.clip(q[:, 1] / 22, 0.25, 1)]
size = rng.uniform(1.0, 2.9, len(q))
o = kit.scatter("dune grass", blades + tall_ + young, np.stack([q[:, 0], q[:, 1], beach(q[:, 0], q[:, 1]) - 0.03], -1), size, [1] * len(blades) + [2] * 3 + [0.8] * len(young), 0.16)

# what the last tide left in a line, and what lies about: straws, bits of bark, stones and shell
n = 90000
q = np.stack([rng.uniform(-1, 1, n), np.sqrt(rng.uniform(2.3**2, 26**2, n))], -1)
q[:, 0] *= q[:, 1] * 0.60 + 1.5
z = beach(q[:, 0], q[:, 1])
line = np.exp(-(((z - 0.055 - 0.014 * patches(q[:, 0], q[:, 1], 6, 44)) / 0.010) ** 2)) * smooth(-0.8, 0.8, patches(q[:, 0], q[:, 1], 1.7, 45))
draw = rng.uniform(size=n)
litter = (draw < 0.45 * line + 0.012 * (z > 0.05)) & (z > 0.012)
straws = [o.copy() for o in tall_]
for o in straws:
    o.data = o.data.copy()
    for k, m in enumerate(o.data.materials):
        o.data.materials[k] = m.copy()
h.recolour(straws, 0.5, 0.8, (1.05, 0.9, 0.7))
bark = kit.grab("bark_debris_01", [f"bark_debris_01_{k}_LOD1" for k in "abcd"])
kit.scatter("straws", straws, np.stack([q[litter, 0], q[litter, 1], z[litter] + 0.004], -1), rng.uniform(0.12, 0.42, litter.sum()), [1] * 3, 1.5)
some = litter & (rng.uniform(size=n) < 0.25)
kit.scatter("bark", bark, np.stack([q[some, 0], q[some, 1], z[some]], -1), rng.uniform(0.05, 0.22, some.sum()), [1] * 4, 0.3)
some = (z > 0.004) & (rng.uniform(size=n) < 0.006 + 0.7 * smooth(0.7, 1.9, patches(q[:, 0], q[:, 1], 3.4, 46)) + 0.30 * line * smooth(0, 1, patches(q[:, 0], q[:, 1], 2.1, 47)))
size = 0.010 + 0.014 * rng.pareto(1.8, some.sum()).clip(0, 8)
kit.scatter("pebbles", stones_[0] + stones_[1], np.stack([q[some, 0], q[some, 1], z[some] - size * 0.1], -1), size, [1] * 5 + [0.5] * 5, 0.6)

# and the far shore: rough grass on its low dunes, and stones that rolled down from the mountain
n = 60000
q = np.stack([rng.uniform(-1, 1, n), np.sqrt(rng.uniform(300**2, 1240**2, n))], -1)
q[:, 0] *= q[:, 1] * 0.6
z = beach(q[:, 0], q[:, 1])
q, z = (a[(z > 0.9) & (patches(q[:, 0], q[:, 1], 45, 31) > -0.2)] for a in (q, z))
kit.scatter("far grass", blades + young, np.stack([q[:, 0], q[:, 1], z - 0.05], -1), rng.uniform(2.0, 5.0, len(q)), [1] * (len(blades) + len(young)), 0.1)
n = 2600
q = np.stack([rng.uniform(-1, 1, n), 1250 - np.abs(rng.normal(0, 210, n))], -1)
q[:, 0] *= q[:, 1] * 0.6
z = beach(q[:, 0], q[:, 1])
q, z = (a[z > 0.1] for a in (q, z))
kit.scatter("stones", stones_[0], np.stack([q[:, 0], q[:, 1], z - 0.3], -1), 0.8 + 1.1 * rng.pareto(2.2, len(q)).clip(0, 7), [1] * 5, 0.4)

# ---- the skin of water
r = np.radians
rows, cols = int(1050 / h.fine), int(1000 / h.fine)
ahead = EYE / np.tan(np.concatenate([np.linspace(r(36), r(3), rows * 2 // 3), np.geomspace(r(3), r(0.004), rows // 3 + 1)[1:]]))
Y = np.repeat(ahead[:, None], cols, 1)
X = np.linspace(-1.25, 1.25, cols)[None] * math.tan(r(HALF)) * Y
short = np.maximum(np.abs(np.gradient(ahead))[:, None] * 2.4, Y * 0.003)
waves = sea.waves(((9, 0.0016), (6, 0.0010)), (0.4, -0.9), wind=0.00055, longest=2.5, slow=0.35)
gust = np.clip(0.75 + 0.55 * patches(X, Y / 3, 40, 16) + 0.3 * patches(X, Y / 2, 9, 17), 0.05, 2.2)  # breaths of wind here and there
flat = lambda a: np.ascontiguousarray(a, "f8").ravel()  # noqa: E731
film = sea.surface(flat(X), flat(Y), flat(short), np.ones(X.size), flat(gust), waves, 0.0, 0.5).reshape(*X.shape, 3)
rough = np.clip(sea.unseen(short.ravel(), waves).reshape(X.shape) * np.sqrt(gust) * 0.75, 0.012, 0.2)
water = coast.sheet("water", film[..., 0], film[..., 1], film[..., 2], rough=rough)
water.pass_index = 1
p = coast.Paint("water")
for key, v in (("Transmission Weight", 1.0), ("IOR", 1.333)):
    p.body.inputs[key].default_value = v
water.data.materials.append(p.finish((0.93, 0.97, 1.0, 1), p.number("rough")))
water.visible_shadow = False
bpy.context.scene.view_layers[0].use_pass_object_index = True

deep = kit.mesh("floor", [(-60000, 150, -2.5), (60000, 150, -2.5), (60000, 60000, -3), (-60000, 60000, -3)], [(0, 1, 2, 3)])
p = coast.Paint("floor")
deep.data.materials.append(p.finish((0.012, 0.026, 0.032, 1), 1.0))

del land, X, Y, Z, film, rough, short, gust, ahead, q
h._reliefs.clear()
if h.light == "night":
    coast.stars(64.25, 3, 2.0, left=76, high=21, power=2.0)
else:
    coast.sky("scythian_tombs_puresky", 76, 13, 7.0, (1, 0.77, 0.54), 0.62, 20.0, (0.98, 1.0, 1.05), 1.1, filtered=0.50)
    coast.sun(80, 21)
coast.photograph(h.out, h.width, h.height, h.samples, EYE, PITCH, HALF, h.light == "night")
