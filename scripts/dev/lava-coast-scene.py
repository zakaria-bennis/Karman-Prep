"""Lava coast: molten rock running over the black cliffs of Kilauea's shore into the sea, from low over the water, looking
south west along the shore to where the sun goes down in winter. The shore is the real one (US Geological Survey, 1 m;
heights-land.py); the wall is built along it, for a survey from the air knows no wall. The steam is not in this picture: it
is a smoke simulation of its own (lava-coast-steam.py), for it has to rise.

    python scripts/dev/heights-land.py kalapana 19.3097 -155.07383 14 5
    python scripts/dev/heights-land.py kalapana 19.3097 -155.07383 fine HI_Hawaii_Island_Lidar_NOAA_2017_B17/5 -2700 1300 -1700 900
    for l in day night; do scripts/dev/places/cloud.sh draw $l lava-$l scripts/dev/lava-coast-scene.py 2560 1600 192; done
"""
import importlib
import json
import math
import os
import sys

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, gaussian_filter1d, label, maximum_filter
from skimage.measure import find_contours

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
import coasts_sea as sea  # noqa: E402
from coasts_water import Water  # noqa: E402
from heights_sea import lace, lower  # noqa: E402

kit, smooth, patches = h.kit, h.smooth, h.patches
E = lambda key, usual: float(os.environ.get(key, usual))  # noqa: E731
EYE, PITCH, HALF = E("EYE", 18), E("PITCH", 3.0), E("HALF", 25)
EAST, NORTH, FACE = E("EAST", 245), E("NORTH", -78), E("FACE", 250)
TALL, LIFT = 1.3, 6.5  # a wall of 20 m, as high as where it did run in, some kilometres farther on
kit.start()
land = h.Land("kalapana", EAST, NORTH, FACE)
land.finer("kalapana", 1.0)
fine = land.layers[-1][1]
raw = np.load(f"{kit.ASSETS}/kalapana/fine.npy")  # finer() moved it to meet the coarse one, whose sea lies higher
land.layers[-1] = (np.nan_to_num(raw, nan=0.0), fine)
name_, _ = label(np.isnan(raw) | (raw < 1.2))  # where the survey ends, there is sea; a low spot behind the edge is none
open_ = [z < 1.2 for z, _ in land.layers[:-1]] + [name_ == np.bincount(name_.ravel())[1:].argmax() + 1]
for k, (z, at) in enumerate(land.layers[:-1]):  # and the coarser surveys do as the fine one says, or a second shore stands before the first
    r, c = np.meshgrid(at["north"] - np.arange(z.shape[0]) * at["step"], at["east"] + np.arange(z.shape[1]) * at["step"], indexing="ij")
    r, c = (fine["north"] - r) / fine["step"], (c - fine["east"]) / fine["step"]
    inside = (r > 0) & (c > 0) & (r < open_[-1].shape[0] - 1) & (c < open_[-1].shape[1] - 1)
    open_[k] = np.where(inside, open_[-1][r.clip(0, open_[-1].shape[0] - 1).astype(int), c.clip(0, open_[-1].shape[1] - 1).astype(int)], open_[k])


def lipped(z, out, step):
    """From the air a wall comes out as a slope some 15 m wide: the land is as high at its edge as it is behind that."""
    z = np.where(out, 0, z)
    high = gaussian_filter(maximum_filter(z, int(34 / step) | 1), 5 / step)
    return np.where(out, -14.0, np.maximum(np.maximum(z, 1.6), high * smooth(30, 12, distance_transform_edt(~out) * step)) * TALL + LIFT).astype("f4")


land.layers = [(lipped(z, out, at["step"]), at) for (z, at), out in zip(land.layers, open_)]
land.foot = 0.0
inland = land.map(lambda z, step: distance_transform_edt(z > 0) * step, 3)

# ---- the shoreline, as the camera sees it: a point every STEP metres, from near to far
STEP = 0.16 * h.fine
b = math.radians(FACE)
line = max(find_contours(gaussian_filter(open_[-1].astype("f4"), 1.6), 0.5), key=len)
e, n = fine["east"] + line[:, 1] * fine["step"] - EAST, fine["north"] - line[:, 0] * fine["step"] - NORTH
sx, sy = e * math.cos(b) - n * math.sin(b), e * math.sin(b) + n * math.cos(b)
if sy[0] > sy[-1]:
    sx, sy = sx[::-1], sy[::-1]
near = np.flatnonzero((sy > 60) & (sy < 1750) & (np.abs(sx) < sy * math.tan(math.radians(HALF)) * 1.12 + 12))
sx, sy = sx[near[0] : near[-1]], sy[near[0] : near[-1]]
long = np.concatenate([[0], np.cumsum(np.hypot(np.diff(sx), np.diff(sy)))])
S = np.arange(0, long[-1], 0.2)
sx, sy = (gaussian_filter1d(np.interp(S, long, q), 2.5 / 0.2) for q in (sx, sy))
tx, ty = np.gradient(sx, 0.2), np.gradient(sy, 0.2)
ox, oy = ty, -tx  # out to sea
if np.median(inland(sx + 6 * ox, sy + 6 * oy)) > np.median(inland(sx - 6 * ox, sy - 6 * oy)):
    ox, oy = -ox, -oy
top = gaussian_filter1d(land.at(sx - 5 * ox, sy - 5 * oy), 3 / 0.2) + 0.3
pace = np.concatenate([[0], np.cumsum(0.2 / np.maximum(STEP, np.hypot(sx, sy)[:-1] * 0.00075 * h.fine))])  # coarser with distance
pick = np.unique(np.searchsorted(pace, np.arange(0, pace[-1])))
S, sx, sy, ox, oy, top = (q[pick] for q in (S, sx, sy, ox, oy, top))
print("shore", round(S[-1]), "m, wall", [round(float(v), 1) for v in np.percentile(top, [2, 50, 98])], flush=True)
if os.environ.get("MAP"):  # where the shore falls in the picture, to set the streams by
    t = math.tan(math.radians(HALF))
    for k in np.searchsorted(S, np.arange(0, S[-1], 12)):
        print(round(S[k]), "m", round(0.5 + sx[k] / sy[k] / t / 2, 3), "across,", round(sy[k]), "ahead, top", round(top[k], 1), "facing", round(ox[k], 2), round(oy[k], 2))
    if os.environ["MAP"] == "only":
        raise SystemExit

# ---- the lava: (metres along the shore, how wide, where it leaves the wall (1: its edge, .5: half way up), its own number)
STREAMS = [tuple(map(float, q.split(":"))) for q in os.environ["STREAMS"].split()] if os.environ.get("STREAMS") else [
    (158, 0.35, 0.70, 1), (164, 0.9, 1.0, 2), (166.5, 0.3, 0.58, 3), (171, 0.6, 0.86, 4), (173.5, 0.25, 0.48, 5), (181, 0.4, 0.93, 6), (185, 0.25, 0.62, 7),
    (94, 0.4, 0.90, 8), (97, 0.25, 0.55, 9), (211, 0.55, 0.96, 10)]


def bench(s):
    """How far the new land reaches out below the wall: only where lava has come down lately, and never evenly."""
    at = sum(np.exp(-(((s - q[0]) / (9 + 9 * q[1])) ** 2)) for q in STREAMS)
    return np.clip(at, 0, 1) * (8 + 3.5 * patches(s, s * 0, 23, 61) + 2.2 * patches(s, s * 0, 7, 62) + 0.9 * patches(s, s * 0, 2.2, 63))


def lava(s, down, wall):
    """1 in the middle of a stream, 0 beside it; `down`: metres it has run, `wall`: how much of that is the wall's height.
    It sways, parts round what stands out, runs together, and on the flat it spreads into fingers."""
    out = np.zeros(np.shape(s), "f4")
    for at, wide, starts, k in STREAMS:
        seed = int(k)
        run = down - (1 - starts) * wall
        flat = smooth(-1, 4, down - wall)
        for arm in range(1 + (wide > 0.7) + (wide > 1.2)):
            own = seed * 40 + arm * 13
            split_ = arm * smooth(2.5 + 4 * arm, 14, run) * (1.6 * wide + 1.1) * (1 if arm % 2 else -1)
            sway = 0.75 * patches(down, down * 0 + own, 15, seed) + 0.22 * patches(down, down * 0 + own, 4, seed + 9) + split_
            sway = sway + flat * (2.2 * patches(down, down * 0 + own, 9, seed + 60) + 0.8 * patches(s, down, 5, seed + 70))
            half = wide * (0.62 if arm == 0 else 0.30) * np.clip(0.55 + 0.30 * patches(down, down * 0 + own, 7, seed + 30), 0.16, 1.4)
            half = half * smooth(-0.6, 1.2, run) * (1 - 0.35 * flat)
            off = np.abs(s - at - sway) + 0.10 * patches(s, down, 0.9, seed + 20)
            out = np.maximum(out, (1 - smooth(0.25, 1.0, off / np.maximum(half, 0.04))) * smooth(-0.4, 0.6, run))
    return out


# ---- the wall itself, from its lip to below the water
rows = np.linspace(0, 1, int(30 / 0.10 / h.fine))
D, K = np.meshgrid(rows, np.arange(len(S)), indexing="ij")
s, H = S[K], top[K] + 0.35 * patches(S[K], S[K] * 0, 5, 80)
Z = H - D * (H + 2.5)
# great bays and buttresses, then a slope: the foot stands farther out than the lip
out = 2.6 * patches(s, Z * 0.35, 34, 81) + 1.1 * patches(s, Z * 0.6, 12, 82) + (H - Z) * (0.13 + 0.05 * patches(s, s * 0, 60, 83))
tilt = Z + 1.6 * patches(s, s * 0, 70, 84) + 0.5 * patches(s, Z * 0, 14, 85)
sheer = smooth(-0.3, 0.9, patches(s, Z * 0.5, 44, 71))  # one stretch is broken into ledges, the next stands sheer
out = out - 3.6 * smooth(0.35, 1.3, patches(s, s * 0, 17, 72)) * smooth(7.5, 2.0, Z + 2.0 * patches(s, Z, 6, 73))  # and the sea has hollowed its foot
out = out - 3.0 * smooth(0.8, 1.7, patches(s, s * 0, 29, 74)) * smooth(-0.6, 0.6, patches(s, Z, 11, 75) + (Z - 0.55 * H) / 9)  # where a piece of the edge has gone
for apart, deep, seed in ((4.6, 1.25, 86), (1.7, 0.70, 87), (0.62, 0.34, 88), (0.27, 0.15, 77)):  # old flows, one on another, their edges broken off
    which, step = np.floor(tilt / apart), (tilt / apart) % 1
    thick = np.random.default_rng(seed).uniform(0.3, 1.5, 512)[which.astype(int) % 512]
    out = out + deep * thick * (step - smooth(0.90, 1.0, step)) * (1 - 0.65 * sheer) * smooth(-0.7, 0.5, patches(s, which * 37 + Z * 0.4, apart * 9, seed))
over = 7.0 * np.clip(1 - D / 0.045, 0, 1)  # its first rows lie on the land behind, so that the two meet out of sight
out, Z = out - over, Z + 0.10 * over
p = np.stack([sx[K] + ox[K] * out, sy[K] + oy[K] * out, Z], -1).astype("f4")
n_ = np.stack([ox[K], oy[K], 0 * Z + 0.12], -1)
flat_ = np.stack([s, 0 * s, Z], -1).astype("f4")  # as if the shore were straight: nothing smears round a corner
face = np.tile([0.0, 1.0, 0.0], (*s.shape, 1))
stone = sum(tall * h.laid(h.relief(scan), flat_, face, wide) for tall, scan, wide in ((0.9, "marble_cliff_05", 37), (0.55, "marble_cliff_01", 13), (0.30, "marble_cliff_03", 4.5)))
broken = smooth(-0.8, 0.9, patches(s, Z, 26, 89))
stone = stone + h.facets(flat_, 3.6, 1.6, 1, (0, 0, 1.9)) * (0.35 + broken) + h.facets(flat_, 1.2, 0.70, 2, (0, 0, 1.7)) * (0.2 + broken) + h.facets(flat_, 0.45, 0.30, 3, (0, 0, 1.6))
ran = lava(s, H - Z, H)
bed = np.clip(gaussian_filter(ran, (4 / h.fine, 5 / h.fine)) * 2.2, 0, 1)  # it fills what it runs over
p = p + n_ * (stone * (1 - 0.85 * bed) + 0.75 * bed + 0.2 * ran)[..., None]
wetness = lambda x, y, z: 1 - smooth(1.2, 5.0, z + 1.6 * patches(x, y, 9, 8))  # noqa: E731


def rock_paint(name, dark, light, sheen):
    """Lava that has just gone hard: nearly black, glassy where it lies smooth, rust along some of its beds."""
    p = h.true_rock(name, dark, light, (0.050, 0.033, 0.024), sheen, stains=0.25, scale=0.07)
    hot, wet = p.number("lava"), p.number("wet")
    skin = p.sum("ADD", p.sum("MULTIPLY", 0.55, p.noise((0.55, 0.55, 2.4), 6, 0.62, 51, 0.3)), p.sum("MULTIPLY", 0.45, p.noise((0.16, 0.16, 0.5), 4, 0.62, 52)))
    # how hot: pale orange in the middle, deep orange, then dull red under a skin that is already going black
    heat = p.sum("SUBTRACT", p.sum("MULTIPLY", 1.75, hot), p.sum("MULTIPLY", 1.05, p.ramp(skin, 0.42, 0.68)))
    glow = p.mix(p.ramp(heat, 0.02, 0.60), (0.30, 0.010, 0.001), (1.0, 0.105, 0.006))
    glow = p.mix(p.ramp(heat, 0.55, 1.50), glow, (1.0, 0.27, 0.035))
    power = p.sum("MULTIPLY", p.sum("POWER", p.ramp(heat, 0.0, 1.45), 1.35), E("HOT", 4.4 if h.light == "day" else 2.6))
    p.set(Emission_Color=glow, Emission_Strength=power)
    colour = p.mix(wet, p.colour, p.mix(0.72, p.colour, (0.006, 0.006, 0.007)))
    colour = p.mix(1.0, colour, (0.095, 0.090, 0.087), "DARKEN")  # no pale stains: this rock is a few years old
    p.finish(colour, p.height, p.blend(wet, 0.66, 0.30))
    return p


basalt = rock_paint("basalt", (0.011, 0.0108, 0.0118), (0.034, 0.0325, 0.033), (0.070, 0.067, 0.066))
o = h.sheet("wall", p, [("lava", ran), ("wet", wetness(p[..., 0], p[..., 1], p[..., 2]))])
o.data.materials.append(basalt.m)
cloud = [p.reshape(-1, 3)[::3]]

# ---- the bench of new land at its foot
W = np.maximum(bench(S), 0.0)
D, K = np.meshgrid(np.concatenate([np.linspace(-0.25, 0.86, 90), np.linspace(0.87, 1.16, 90)]), np.arange(len(S)), indexing="ij")
s, w = S[K], W[K]
foot = out[int(len(rows) * 0.88)][K]  # where the wall meets it
d = foot + D * w - 1.0
hump = 0.55 * patches(s, d, 6.0, 64) + 0.30 * patches(s, d, 2.2, 65) + 0.12 * patches(s, d, 0.8, 66)
Z = 2.5 + 0.5 * patches(s, s * 0, 19, 67) + hump - 0.9 * np.clip(D, 0, 1)
Z = Z - (Z + 3.0) * smooth(0.90, 1.12, D + 0.05 * patches(s, d, 3, 68))
Z = np.where(w > 2.0, Z, -4.0)
ranb = lava(s, top[K] + np.clip(D, 0, 2) * w, top[K]) * smooth(-0.1, 0.5, Z)
flat_ = np.stack([s, d, Z], -1).astype("f4")
lie = h.facing(flat_)
lie[np.abs(lie).sum(-1) < 0.5] = (0, 0, 1)
rough = h.facets(flat_, 1.5, 0.45, 4, (0, 0, 1)) + 0.5 * h.laid(h.relief("marble_cliff_03"), flat_, lie, 7.0) + 0.3 * h.laid(h.relief("marble_cliff_01"), flat_, lie, 2.6)
d = d + rough * smooth(0.86, 1.0, D) * 0.9
Z = Z + rough * (1 - 0.6 * ranb) + 0.12 * ranb
q = np.stack([sx[K] + ox[K] * d, sy[K] + oy[K] * d, Z], -1)
o = h.sheet("bench", q, [("lava", ranb), ("wet", wetness(q[..., 0], q[..., 1], q[..., 2]))], w > 2.0)
o.data.materials.append(basalt.m)
cloud.append(q.reshape(-1, 3))
assert np.isfinite(q).all() and np.isfinite(p).all()
json.dump({"eye": EYE, "pitch": PITCH, "half": HALF, "entries": [[float(sx[k] + ox[k] * (foot[0][k] + W[k])), float(sy[k] + oy[k] * (foot[0][k] + W[k])), q_[1]] for q_ in STREAMS for k in [min(int(np.searchsorted(S, q_[0])), len(S) - 1)]]}, open(f"{h.out}.json", "w"))

# ---- what has fallen: blocks of every size, thick below the wall, a few out in the surf
gen = np.random.default_rng(31)
count = 11000
size = np.clip(0.32 * gen.pareto(1.55, count) + 0.35, 0.35, 5.2)
k = np.searchsorted(S, gen.uniform(0, min(S[-1], 620), count)).clip(0, len(S) - 1)
some = 1.1 * smooth(-0.2, 1.3, patches(S[k], S[k] * 0, 27, 70)) + 0.10
pick = gen.random(count) < some
k, size = k[pick], size[pick]
away = foot[0][k] + np.abs(gen.normal(0, 2.6 + 0.8 * size)) - 0.8 + np.where(gen.random(len(k)) < 0.06, gen.uniform(3, 12, len(k)), 0)
lies = np.where((W[k] > 2) & (away < foot[0][k] + W[k] * 0.9), 2.2, np.clip(1.5 - 0.62 * (away - foot[0][k]), -1.6, 1.8))
blocks = [q_ for a in ("namaqualand_boulder_02", "namaqualand_boulder_03", "namaqualand_boulder_04", "namaqualand_boulder_06", "boulder_01", "moon_rock_01", "moon_rock_03") for q_ in h.whole(a, unit=True)]
for q_ in blocks:
    q_.modifiers.clear()
h.recolour(blocks, 0.15, 0.10, (1.0, 0.95, 0.95))
at = np.stack([sx[k] + ox[k] * away, sy[k] + oy[k] * away, lies - 0.18 * size], -1)
kit.scatter("blocks", blocks, at, size, [1] * len(blocks), 0.9)
big = size > 0.9
around = gen.normal(size=(60, 3)) * (0.33, 0.33, 0.2)
cloud.append((at[big][:, None] + around[None] * size[big][:, None, None]).reshape(-1, 3))

# ---- the land on top, and the coast farther on
sides = dict(rock=((3.0, "marble_cliff_05", 44), (1.5, "marble_cliff_03", 19), (0.8, "marble_cliff_01", 8)), raw=0.3, face=-0.02, fill=0.01, eye=None)
none = lambda x, y, z, flat: [("lava", 0 * z), ("wet", 1 - smooth(1.5, 6.0, z))]  # noqa: E731
first = lambda x, y, z: inland(x, y) > 5  # noqa: E731
h.mountains(land, "top", 90, 640, HALF, basalt, rows=1500, cols=1500, more=none, keep=first, **sides)
h.mountains(land, "shore", 630, 9000, HALF, basalt, rows=900, cols=1500, more=none, keep=first, **sides)

# ---- the sea
WEST, RIGHT, SOUTH, FAR, CELL = -330.0, 250.0, 24.0, 760.0, E("CELL", 0.45)
sea.region(WEST, RIGHT, SOUTH, FAR, CELL)
X, Y = np.meshgrid(np.arange(WEST, RIGHT, CELL), np.arange(SOUTH, FAR, CELL))
Z = land.at(X, Y)
np.savez(f"{h.out}.land.npz", z=Z.astype("f4"), x=X[0].astype("f4"), y=Y[:, 0].astype("f4"))  # for the steam, which has to climb over it
rocks = np.concatenate([np.stack([X, Y, Z], -1).reshape(-1, 3), *cloud])
waves = sea.waves(((74, 0.40), (47, 0.26), (30, 0.15)), (0.22, 0.95), wind=0.024, longest=16)
water = Water([rocks[rocks[:, 2] > -2].astype("f4")], EYE, HALF, [2.0], waves, (-130, 130, 60, 380), kit.ASSETS, down=24, foam=dict(strong=3.3, reach=9.0, fade=0.10, churn=2.4), fine=(0.10 * h.fine, 0.35 * h.fine),
              look=dict(shallow=(0.014, 0.088, 0.100), deep=(0.004, 0.042, 0.076), airy=(0.085, 0.250, 0.260)))
lace(water, patches, smooth)
floor = h.Paint("deep")
floor.set(Base_Color=(0.004, 0.012, 0.018, 1), Roughness=1.0)
Y, X = np.meshgrid(np.concatenate([[-200.0], np.geomspace(40, 60000, 160)]), np.linspace(-1, 1, 61), indexing="ij")
X = X * (np.abs(Y) * 0.7 + 300)
wide = np.stack([X, Y, -22 - (X**2 + Y**2) / 14.9e6], -1)
h.sheet("deep", wide).data.materials.append(floor.m)  # or the sky would shine through from below
lower(water, 0.0)

if h.light == "night":
    kit.sky("qwantani_dusk_1_puresky", E("SUN", 5), 1.5, 0.04, (1, 0.50, 0.36), E("SKY", 0.17))
else:
    kit.sky("kloofendal_38d_partly_cloudy_puresky", E("SUN", 106), 38, 5.0, (1, 0.93, 0.82), E("SKY", 0.95))
h.shoot(EYE, PITCH, HALF)
