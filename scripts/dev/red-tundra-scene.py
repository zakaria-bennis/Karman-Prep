"""Red tundra: the Wind River in the north of the Yukon in September, from 280 metres above its last bend before the plain, where it
comes apart into many strands. The shape of the land, every arm of the river, every bank of gravel and every wood stand where
they truly stand (Copernicus GLO-30 and a Sentinel-2 picture of September 3, 2025); the height of autumn, which came a few days
later, and everything finer than ten metres is ours. Shrubs and spruces are grown here (red_tundra_plants.py).

    python scripts/dev/places/assets.py 16k kloppenheim_06_puresky belfast_sunset_puresky
    (the evening's sky is turned round, left for right, by cv2, photo[:, ::-1], and kept as belfast_sunset_turned)
    for l in day night; do python scripts/dev/red-tundra-scene.py $l /tmp/$l.exr 2560 1600 192; done
    python scripts/dev/red-tundra-scene.py mask /tmp/day.exr 2560 1600 1
    python scripts/dev/red-tundra-mend.py /tmp/day.exr /tmp/d.exr; python scripts/dev/red-tundra-mend.py /tmp/night.exr /tmp/n.exr evening
    PLACE_DUSK=1 PLACE_QUALITY="86 90" PLACE_MASK=/tmp/day-mask.png python scripts/dev/places/plate.py red-tundra /tmp/d.exr /tmp/n.exr 280 -8.2 27 1 1
    python scripts/dev/places/sky.py red-tundra kloppenheim_06_puresky day --fine --span 128 --way right --glare 5
    python scripts/dev/places/sky.py red-tundra belfast_sunset_turned night --fine --span 128 --way right --glare 5
    python scripts/dev/places/mirror.py red-tundra kloppenheim_06_puresky belfast_sunset_turned --drawn-calm
"""
import importlib
import math
import os
import sys

import bpy
import cv2
import numpy as np
import OpenEXR
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
h = importlib.import_module("heights-kit")
import red_tundra_plants as plants  # noqa: E402

kit, rng, smooth, patches = m.kit, m.rng, h.smooth, h.patches
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 280.0, -8.2, 27.0
SCENE = "8/W/MT/2025/9/S2B_8WMT_20250903_0_L2A"
kit.start()
land = m.Truth(65.3865, -135.4078, float(os.environ.get("FACE", 338)), [SCENE], 30000, soft=1.0)
fine = 1.0 if width > 2000 else 0.62 if width > 1200 else 0.45
WIDE = math.tan(math.radians(HALF)) * 1.10


def rough(x, y, metres, seed, times=4, fall=0.55):
    """Unevenness around 0 with a spread of about 1: lumps `metres` across, and smaller ones in them."""
    total, much = 0.0, 1.0
    for k in range(times):
        c, s = math.cos(0.9 * k + seed), math.sin(0.9 * k + seed)
        total = total + much * patches(c * x - s * y + 977 * k, s * x + c * y + 533 * k, metres, seed + k)
        metres, much = metres / 2.7, much * fall
    return total / 1.2


# ---- the river, on a map of ten metres to a dot: x right, y ahead
STEP, X0, Y0 = 10.0, -9000.0, -400.0
gx, gy = np.meshgrid(np.arange(X0, 9000, STEP), np.arange(Y0, 17500, STEP))
seen = land.colour(gx, gy)
warm = seen[..., 0] * (1 + land.leafy(gx, gy)) / np.maximum(1 - land.leafy(gx, gy), 0.05)  # infrared, out of the green it was kept as
wetness = (seen[..., 1] - warm) / np.maximum(seen[..., 1] + warm, 0.02)
bright = seen.mean(-1)
water = wetness > -0.06
belt = water | ((land.leafy(gx, gy) < 0.54) & (bright > 0.042))
label, count = importlib.import_module("scipy.ndimage").label(cv2.dilate(belt.astype("u1"), np.ones((5, 5), "u1")))
sizes = np.bincount(label.ravel())
sizes[0] = 0
belt &= label == sizes.argmax()  # the river's own gravel: no bare hill top, no pond
stream = water & belt
raw = land(gx, gy, 1)
w = gaussian_filter(stream.astype("f8"), 22) + 1e-9
level = gaussian_filter(np.where(stream, raw, 0), 22) / w  # how high the river stands, there and beside it
level = np.where(w > 2e-4, level, raw)
print("river", stream.mean().round(4), "gravel", belt.mean().round(4), "falls from", level[60, 850].round(1), flush=True)
to_water = gaussian_filter((distance_transform_edt(water) - distance_transform_edt(~water)).astype("f4"), 0.7) * STEP
soft_wet = cv2.GaussianBlur(wetness.astype("f4"), (0, 0), 0.6)
to_belt = (distance_transform_edt(belt) - distance_transform_edt(~belt)).astype("f4") * STEP
to_belt = gaussian_filter(to_belt, 0.8)


def chart(field, x, y, order=1, prefilter=True):
    return map_coordinates(field, [(np.asarray(y) - Y0) / STEP, (np.asarray(x) - X0) / STEP], order=order, mode="nearest", prefilter=prefilter)


run_y, run_x = np.gradient(-gaussian_filter(level, 12))
long = np.hypot(run_x, run_y) + 1e-9
run_x, run_y = run_x / long, run_y / long  # which way the river flows


def combed(x, y, metres, seed, times=3, reach=5):
    """Unevenness drawn out along the current, as it leaves its bars, its silt and its dry channels."""
    x, y, total = np.asarray(x, "f8"), np.asarray(y, "f8"), 0.0
    for way in (-1, 1):
        a, b = x.copy(), y.copy()
        for k in range(reach):
            total = total + rough(a, b, metres, seed, times) * (0.5 if k == 0 else 1.0)
            a, b = a + way * 0.45 * metres * chart(run_x, a, b), b + way * 0.45 * metres * chart(run_y, a, b)
    return total / math.sqrt(2 * reach) / 1.25


def shape(x, y):
    """Everything the ground is: its height, the river's level, and what lies there."""
    x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
    far = np.hypot(x, y)
    near = smooth(15500, 11500, far)
    # a bank is ragged at every size, which ten metres to a dot cannot show
    u = x + (3.4 * rough(x, y, 42, 11, 3) + 1.6 * rough(x, y, 9, 14, 2)) * near
    v = y + (3.4 * rough(x, y, 42, 17, 3) + 1.6 * rough(x, y, 9, 20, 2)) * near
    inside = chart(to_belt, u, v)
    wet = chart(to_water, u, v)
    river = chart(level, x, y)
    true = land(x, y)
    # the bed: deep in the arms, bars of gravel between, with threads and pools where a bar lies lower than the water
    bars = 0.26 * combed(x, y, 46, 23) + 0.13 * combed(x, y, 15, 26, 2) + 0.07 * rough(x, y, 9, 28, 2)
    bed = np.where(wet > 0, -0.12 - 1.5 * smooth(0, 22, wet), 0.16 + 0.42 * smooth(0, 45, -wet)) + bars * (0.55 + 0.45 * smooth(6, -10, wet))
    # what grows stands on a bank over it, and farther off on its own true height
    grown = smooth(2.0, -5.0, inside)
    bank = 1.1 + 0.8 * smooth(0, 60, -inside) + 0.35 * rough(x, y, 60, 31, 3)
    hill = np.maximum(true, river + bank)
    away = smooth(20, 260, -inside)
    hummock = 0.55 * rough(x, y, 130, 35, 3) + 0.28 * rough(x, y, 14, 38, 3)
    dry = river + bank + (hill - river - bank) * away + hummock * smooth(3, 30, -inside)
    z = (river + bed) * (1 - grown) + dry * grown
    known = near * smooth(17000, 15000, y)
    return true + (z - true) * known - far**2 / 14.9e6, river - far**2 / 14.9e6, inside, wet, known


if light == "mask":  # <finished day.exr>: for plate.py's $PLACE_MASK, gray where plants grow, black on gravel and rock; where the river shows, .7 to 1: which way it runs there (scene.ts, runs())
    # the water finds its way through the true channel as a current through a wire: round every bend, past every bar, still in a dead end
    from scipy.sparse import coo_matrix, diags
    from scipy.sparse.linalg import cg

    ease = 0.0005 + np.clip(to_water / 25 + 0.45, 0, 1.6)
    n, cell = ease.size, np.arange(ease.size).reshape(ease.shape)
    pairs = []
    for a, b in ((cell[:-1], cell[1:]), (cell[:, :-1], cell[:, 1:])):
        k = 2 / (1 / ease.ravel()[a.ravel()] + 1 / ease.ravel()[b.ravel()])
        pairs += [(a.ravel(), b.ravel(), k), (b.ravel(), a.ravel(), k)]
    row, col, k = (np.concatenate(v) for v in zip(*pairs))
    links = coo_matrix((k, (row, col)), shape=(n, n)).tocsr()
    ends = np.zeros(ease.shape)
    ends[:8], ends[-8:] = 50, 50
    head = np.where(gy < Y0 + 80, 1.0, 0.0)
    total = np.asarray(links.sum(1)).ravel() + ends.ravel()
    start = 1 - (gy - Y0) / (gy.max() - Y0)
    head, told = cg(diags(total) - links, (ends * head).ravel(), x0=start.ravel(), rtol=1e-7, maxiter=6000, M=diags(1 / total))
    down_y, down_x = np.gradient(-head.reshape(ease.shape))
    share = np.clip(to_water / 10 + 0.5, 0, 1) + 1e-6
    down_x, down_y = (gaussian_filter(v * ease * share, 1.2) for v in (down_x, down_y))
    print("current found" if told == 0 else f"current not settled: {told}")
    at = {}
    for part in OpenEXR.File(out).parts:
        for key, channel in part.channels.items():
            if "Position" in f"{part.name() or ''}.{key}":
                at[key[-1]] = channel.pixels.astype("f8")
    x, y, z = (at[k] for k in "XYZ") if "X" in at else np.moveaxis(channel.pixels.astype("f8"), -1, 0)
    land_ = np.abs(x) + np.abs(y) > 1
    bed, river, inside = (np.zeros(x.shape) for _ in range(3))
    bed[land_], river[land_], inside[land_] = shape(x[land_], y[land_])[:3]
    flowing = land_ & (np.abs(z - river) < 0.35 + np.hypot(x, y) / 9000) & (bed < river - 0.01) & (inside > -70)
    grows = land_ & ~flowing & ((inside < -2) | (z > bed + 0.5))
    soft = gaussian_filter(np.where(grows, 0.45, 0.0), 0.7)
    way = np.arctan2(chart(down_x, x[flowing], y[flowing]), chart(down_y, x[flowing], y[flowing]))  # from straight ahead to the right
    soft = np.minimum(soft, 0.45)
    soft[flowing] = 0.70 + 0.30 * np.clip((np.degrees(way) + 60) / 200, 0, 1)
    cv2.imwrite(out[:-4] + "-mask.png", (soft * 255).astype("u1"))
    sys.exit(print("water", flowing.mean().round(3), "plants", grows.mean().round(3)))


# ---- autumn: which plant grows where is read off the true colours, and each has its own September colour
CRIMSON, RUST, OCHRE, GOLD, STRAW, MOSS, LICHEN, DARK = (np.array(c, "f4") for c in ((0.118, 0.038, 0.022), (0.150, 0.070, 0.034), (0.175, 0.105, 0.045), (0.235, 0.155, 0.048), (0.185, 0.146, 0.088), (0.060, 0.062, 0.034), (0.200, 0.185, 0.145), (0.020, 0.024, 0.016)))
gx, gy = m.places(500, 9000, 60, HALF, 50)
true, green = land.colour(gx, gy), land.leafy(gx, gy)
SHADE, LEAFY = np.percentile(true.mean(-1), (4, 25, 50, 75, 96)), np.percentile(green, (4, 25, 50, 75, 96))
print("shade", SHADE.round(3), "leafy", LEAFY.round(2), flush=True)


def autumn(x, y):
    """The colour of the plants there, and how likely a spruce is."""
    x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
    u, v = x + 7 * rough(x, y, 60, 41, 3) + 3 * rough(x, y, 12, 44, 2), y + 7 * rough(x, y, 60, 47, 3) + 3 * rough(x, y, 12, 50, 2)
    c, leaf = land.colour(u, v), land.leafy(u, v)
    shade = c.mean(-1)
    red = c[..., 0] / np.maximum(c[..., 1], 0.01)
    lush = np.clip((leaf - LEAFY[2]) / (LEAFY[4] - LEAFY[2]), -1, 1.3)
    pale = np.clip((shade - SHADE[2]) / (SHADE[4] - SHADE[2]), -1, 1.5)
    big, mid, small = rough(x, y, 700, 53, 3), rough(x, y, 120, 56, 4, 0.7), rough(x, y, 16, 60, 3, 0.7)
    dim = smooth(4500, 1500, np.hypot(x, y))
    weights = np.stack([
        np.exp(1.5 * (red - 0.95) * 4 - 1.1 * lush + 0.35 * big + 0.8 * mid + 0.55 * small * dim),  # dwarf birch, bearberry: crimson
        np.exp(0.5 - 0.3 * lush - 0.4 * big + 0.5 * rough(x, y, 90, 63, 3)),  # rust
        np.exp(0.15 + 0.6 * lush + 0.8 * rough(x, y, 200, 66, 4)),  # ochre
        np.exp(-1.1 + 1.6 * lush + 1.2 * pale + 1.0 * rough(x, y, 75, 70, 3) + 0.5 * small * dim),  # willows, gold
        np.exp(-1.3 + 1.6 * pale - 0.9 * lush + 1.1 * rough(x, y, 150, 73, 4)),  # sedge, straw
        np.exp(-0.9 - 0.9 * pale + 0.5 * lush + 0.9 * rough(x, y, 45, 77, 3)),  # moss and shade
        np.exp(-3.0 + 1.9 * pale - 1.2 * lush + 1.2 * rough(x, y, 60, 80, 3)),  # lichen
    ], -1) ** 1.7
    weights /= weights.sum(-1, keepdims=True)
    mixed = weights @ np.stack([CRIMSON, RUST, OCHRE, GOLD, STRAW, MOSS, LICHEN])
    mixed = mixed * np.clip(1 + 0.75 * np.clip((shade - SHADE[2]) / SHADE[2], -0.8, 1.2) + 0.10 * mid, 0.40, 1.7)[..., None]
    bare = smooth(0.60, 0.42, leaf)[..., None]  # rock and scree on the hills keep the colours they truly have
    mixed = mixed * (1 - bare) + bare * (0.40 * mixed + 0.60 * np.minimum(0.6 * c + 0.4 * shade[..., None], 0.09))
    wood = smooth(0.45, -0.45, pale) * smooth(-0.6, 0.25, lush + 0.35 * mid)
    return mixed.astype("f4"), wood


y = np.concatenate([np.geomspace(470, 15800, int(2150 * fine)), np.geomspace(15850, 29500, int(170 * fine))])
Y, U = np.meshgrid(y, np.linspace(-1, 1, int(2500 * fine)) * WIDE, indexing="ij")
X = U * Y
Z, R, inside, wet, known = shape(X, Y)
colour, wood = autumn(X, Y)
far = np.hypot(X, Y)
grown = smooth(2.0, -5.0, inside) * known + (1 - known)
above = Z - R  # metres over the water
# gravel: gray stones, silt in the lows, dark where it is wet; a few plants on what the last floods spared
tone = np.clip(1 + 0.17 * combed(X, Y, 30, 83) + 0.13 * combed(X, Y, 9, 86, 2) + 0.10 * rough(X, Y, 4, 88, 2), 0.5, 1.6)[..., None]
stone = np.array((0.130, 0.124, 0.114), "f4") * tone
silt = smooth(0.2, 1.3, combed(X, Y, 60, 90))[..., None]
stone = stone * (1 - 0.5 * silt) + 0.5 * silt * np.array((0.180, 0.168, 0.148), "f4")
stone = stone * (1 - 0.55 * smooth(0.22, 0.02, above))[..., None]
herb = (smooth(0.45, 1.0, above) * smooth(0.1, 1.2, rough(X, Y, 34, 93, 4, 0.7)) * 0.6)[..., None]
stone = stone * (1 - herb) + herb * (0.55 * colour + 0.45 * np.array((0.21, 0.085, 0.035), "f4"))
under = colour * np.array((0.50, 0.50, 0.50), "f4") * np.clip(1 + 0.34 * rough(X, Y, 7, 96, 3, 0.8), 0.35, 1.8)[..., None]
under += (colour - under) * smooth(1200, 3200, far)[..., None]  # far off the ground is what the shrubs on it look like
clumps = np.clip(1 + 0.42 * rough(X, Y, 26, 99, 4, 0.8) * smooth(900, 2600, far), 0.35, 1.8)[..., None]
forest = (wood * smooth(2200, 6000, far) * 0.80)[..., None]
plain = under * clumps * (1 - forest) + forest * DARK
c = stone * (1 - grown[..., None]) + plain * grown[..., None]
fields = [(k, c[..., i]) for i, k in enumerate(("red", "green", "blue"))] + [("grown", grown)]
bump = (0.25 + 0.9 * wood * smooth(3000, 6000, far) * 4) * grown * rough(X, Y, 8, 103, 2) * smooth(500, 1500, far)
ground = h.sheet("ground", np.stack([X, Y, Z + bump], -1), fields)
p = h.Paint("ground")
earth = p.node("ShaderNodeCombineColor", p.number("red"), p.number("green"), p.number("blue")).outputs[0]
grain = p.ramp(p.noise(1.6, 5, 0.8, 1), 0.32, 0.68, 0.45, 1.55)
earth = p.mix(1.0, earth, grain, "MULTIPLY")
p.finish(earth, p.sum("ADD", p.sum("MULTIPLY", 0.45, p.noise(3.0, 4, 0.7, 3)), p.sum("MULTIPLY", p.number("grown"), p.sum("MULTIPLY", 2.4, p.noise(17, 5, 0.7, 5)))), 0.95, 0.75, 1.0)
ground.data.materials.append(p.m)
del U, colour, stone, plain, under, c, bump, tone, silt, herb, clumps, forest, fields

# ---- the water: clear and shallow over its gravel at the edge, gray green with the mountains' flour in the deep arms
k = slice(None, None, 2)
deep = smooth(0.0, 1.25, (R - Z)[k, k])
keep = ((R - Z)[k, k] > -0.6) & (known[k, k] > 0.02) & (inside[k, k] > -70)
flow = h.sheet("river", np.stack([X[k, k], Y[k, k], R[k, k]], -1), [("deep", deep)], keep)
q = h.Paint("river")
body = q.mix(q.ramp(q.number("deep"), 0.02, 0.85), (0.115, 0.115, 0.100), (0.070, 0.092, 0.092))
ripple = q.sum("ADD", q.sum("MULTIPLY", 0.030, q.noise((2.2, 3.4, 9), 4, 0.6, 7)), q.sum("MULTIPLY", 0.05, q.noise((14, 26, 9), 3, 0.5, 9)))
q.finish(body, ripple, 0.10, 0.30, 1.0)
q.set(IOR=1.333, Specular_IOR_Level=0.5)
flow.data.materials.append(q.m)
del X, Y, Z, R, inside, wet, known, wood, far, grown, above, deep, keep


# ---- what grows
def planted(name, kinds, x, y, size, tones, wide=(0.8, 1.25), sink=0.05, lean=0.05, tall=2.0):
    """Things at these spots that the eye can see, each in the colour given for it."""
    z, river = shape(x, y)[:2]
    ok = (z > river + 0.35) | (np.hypot(x, y) > 14000)  # nothing stands in the water
    for part in np.linspace(0.1, 0.97, 16):
        ok &= EYE + base + (z + tall - EYE - base) * part > land(x * part, y * part) - (part * np.hypot(x, y)) ** 2 / 14.9e6 - 1.5
    x, y, z, size, tones = x[ok], y[ok], z[ok], size[ok], tones[ok]
    print(name, len(x), flush=True)
    if not len(x):
        return
    at = kit.scatter(name, kinds, np.stack([x, y, z - sink * size], -1), size, [1] * len(kinds), lean)
    grown = np.stack([size * rng.uniform(*wide, len(x)), size * rng.uniform(*wide, len(x)), size], -1)
    at.data.attributes["size"].data.foreach_set("vector", grown.astype("f4").ravel())
    at.data.attributes.new("tone", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", tones.astype("f4").ravel())


base = float(land(np.array([0.0]), np.array([0.0]))[0])
if h.ONLY != "land":
    shrub, bush = plants.shrubs("low", 12, 260, 0.20), plants.shrubs("willow", 12, 700, 0.14, tall=1.15)
    for name, start, end, apart, big in (("near", 500, 1150, 1.5, 1.0), ("middle", 1150, 2300, 2.6, 1.5), ("far", 2300, 4600, 5.4, 2.7)):
        x, y = m.places(start, end, apart, HALF, 8)
        side = shape(x, y)[2]
        tones, wood = autumn(x, y)
        thick = 0.66 + 0.42 * rough(x, y, 22, 110, 3, 0.7) + 0.34 * rough(x, y, 130, 113, 3)
        ok = (rng.uniform(size=len(x)) < np.clip(thick, 0.05, 0.97)) & (side < -2)
        x, y, tones, side, wood = x[ok], y[ok], tones[ok], side[ok], wood[ok]
        # every bush strays from its neighbours: another plant, another week of autumn
        stray = rng.uniform(size=len(x))[:, None]
        other = np.where(stray < 0.14, CRIMSON, np.where(stray < 0.24, GOLD, np.where(stray < 0.33, RUST, np.where(stray < 0.40, MOSS, tones))))
        tones = (tones * 0.55 + other * 0.45) * np.exp(rng.normal(0, 0.20, len(x)))[:, None] * 1.25
        size = np.clip(rng.lognormal(math.log(0.85), 0.38, len(x)) * (1 + 0.25 * rough(x, y, 45, 116, 2)), 0.35, 2.2) * big
        planted("shrubs " + name, shrub, x, y, size, tones, (0.9, 1.7), 0.10)
    # willows in thickets along the banks, down the seeps, and on the islands
    x, y = m.places(480, 5200, 3.4, HALF, 8)
    keep = rng.uniform(size=len(x)) < np.clip(3200 / np.hypot(x, y), 0.25, 1) ** 1.5
    x, y = x[keep], y[keep]
    side = shape(x, y)[2]
    thick = np.exp(-np.maximum(-side, 0) / 55) * 0.55 + 0.20 * smooth(0.5, 1.4, rough(x, y, 160, 119, 3))
    ok = (rng.uniform(size=len(x)) < thick * smooth(-0.6, 0.7, rough(x, y, 38, 122, 3))) & (side < -1.5)
    x, y = x[ok], y[ok]
    mix = rng.uniform(size=len(x)) + 0.25 * rough(x, y, 90, 125, 2)
    tones = np.where(mix[:, None] < 0.55, GOLD, np.where(mix[:, None] < 0.8, OCHRE, np.where(mix[:, None] < 1.0, np.array((0.150, 0.150, 0.030)), RUST))) * np.exp(rng.normal(0, 0.22, len(x)))[:, None]
    planted("willows", bush, x, y, np.clip(rng.lognormal(math.log(1.9), 0.38, len(x)), 0.8, 4.5) * np.clip(np.hypot(x, y) / 2600, 1, 1.7), tones, (0.7, 1.35), 0.08)
    # spruces: alone, in loose lines, in small dark woods where the satellite saw them; old, young, leaning, dead
    spruce = plants.spruces(26)
    x, y = m.places(520, 8200, 7.0, HALF, 12)
    side = shape(x, y)[2]
    wood = autumn(x, y)[1]
    thick = (0.006 + 0.75 * smooth(0.42, 0.95, wood + 0.30 * rough(x, y, 120, 128, 4, 0.75))) * np.clip(2600 / np.hypot(x, y), 0.45, 1)
    ok = (rng.uniform(size=len(x)) < thick) & (side < -6)
    x, y = x[ok], y[ok]
    size = np.clip(rng.lognormal(math.log(7.6), 0.40, len(x)), 1.6, 14.5) * (1 + 0.15 * rough(x, y, 120, 131, 2))
    tones = np.array((0.026, 0.038, 0.018)) * np.exp(rng.normal(0, 0.25, len(x)))[:, None] * (1 + rng.normal(0, 0.10, (len(x), 3)))
    planted("spruces", spruce, x, y, size, tones, (0.75, 1.35), 0.02, 0.045, 8.0)

SKY = os.environ.get("SKY")
SKIES = {"day": "kloppenheim_06_puresky", "night": "belfast_sunset_turned"}
if light == "night":
    m.photographed(SKY or SKIES[light], 26, 4, 0.5, (1, 0.50, 0.28), float(os.environ.get("AIR", 0.40)), shown=0.8, angle=20)
else:  # four in the afternoon: the sun low in the west south west, at the left
    m.photographed(SKY or SKIES[light], 82, 21, 6.5, (1, 0.90, 0.74), float(os.environ.get("AIR", 1.0)), angle=0.6)


def calm_mirror(asset):
    """The river is drawn with a sky without clouds in it: scene.ts lays them back where they stand by then (places/mirror.py)."""
    kept = f"{kit.ASSETS}/{asset}/{asset}-still-small.exr"
    a = np.array(next(iter(OpenEXR.File(kept).parts[0].channels.values())).pixels[..., :3], "f4")
    dot = a.shape[1] / 360
    top = np.log(np.maximum(a[: len(a) // 2], 1e-4))
    round_ = np.concatenate([top[:, -400:], top, top[:, :400]], 1)
    a[: len(a) // 2] = np.exp(cv2.GaussianBlur(round_, (0, 0), 26 * dot, sigmaY=9 * dot, borderType=cv2.BORDER_REPLICATE))[:, 400:-400]
    file = kept[:-4] + "-calm.exr"
    OpenEXR.File({"type": OpenEXR.scanlineimage}, {"RGB": np.ascontiguousarray(a, "f2")}).write(file)
    tree = bpy.context.scene.world.node_tree
    into = tree.nodes["Background"].inputs[0]
    photo = next(n for n in tree.nodes if n.type == "TEX_ENVIRONMENT")
    calm = tree.nodes.new("ShaderNodeTexEnvironment")
    calm.image = bpy.data.images.load(file)
    calm.image.colorspace_settings.name = "Linear Rec.709"
    mixed, path = tree.nodes.new("ShaderNodeMix"), tree.nodes.new("ShaderNodeLightPath")
    mixed.data_type = "RGBA"
    drawn = into.links[0].from_socket
    tree.links.new(photo.inputs[0].links[0].from_socket, calm.inputs[0])
    tree.links.new(path.outputs["Is Glossy Ray"], mixed.inputs[0])
    tree.links.new(drawn, mixed.inputs[6])
    tree.links.new(calm.outputs[0], mixed.inputs[7])
    tree.links.new(mixed.outputs[2], into)


calm_mirror(SKY or SKIES[light])
m.shoot(out, width, height, samples, EYE + base, PITCH, HALF)
