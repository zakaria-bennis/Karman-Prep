"""Red delta: the Betsiboka in Madagascar, seen from 4000 m: a river red with earth that parts into arms like a tree between
mangrove islands and spreads into a green bay. Every arm, island and shore is the real one, out of a Sentinel-2 picture
from space (contains modified Copernicus Sentinel data 2024); the land's height is the Copernicus DEM. What the
satellite could not see (streaks of the current, creeks, single trees) is our own; the trees are grown in heights_trees.py.

    python scripts/dev/heights-space.py betsiboka 38/L/PH/2024/3/S2A_38LPH_20240318_0_L2A 651000 8240000 16
    python scripts/dev/red-delta-maps.py
    for l in day night; do scripts/dev/places/cloud.sh draw $l delta-$l scripts/dev/red-delta-scene.py 2560 1600 192; done
    for l in day night; do python scripts/dev/red-delta-clouds.py draw $l <clouds> 0,1,2,3,4,5,6,7 32; done
    python scripts/dev/red-delta-clouds.py join <clouds> public/places/red-delta/front.webp
    python scripts/dev/heights-sky.py delta-day.exr d.exr <8k>/kloofendal_48d_partly_cloudy_puresky.hdr -16 28 -74 4 0.5 1,1,1 0.5
    python scripts/dev/heights-sky.py delta-night.exr n.exr <8k>/belfast_sunset_puresky.hdr -16 28 46.7 3 0.3 1,1,1 0.4
    for x in d n; do python scripts/dev/red-delta-pack.py land $x.exr $x.exr; done
    python scripts/dev/red-delta-pack.py maps delta-day.exr mask.png public/places/red-delta/mirror.webp
    PLACE_MASK=mask.png PLACE_DUSK=1 PLACE_QUALITY="93 97" python scripts/dev/places/plate.py red-delta d.exr n.exr 4000 -16 28 1.5 0.52
        (then plate.json gets "mirror": 1 and "front": [0, 0, 1, 1]: scene.ts reads the current and the low clouds from those two files)
    python scripts/dev/places/sky.py red-delta kloofendal_48d_partly_cloudy_puresky --way left --turn -74 --lift 4 --same
    python scripts/dev/places/sky.py red-delta belfast_sunset_puresky night --fine --span 112 --glare 5 --way left --turn 46.7 --lift 3 --same
"""
import importlib
import json
import math
import os
import sys
from types import SimpleNamespace

import bpy
import cv2
import numpy as np
from scipy.ndimage import map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
from heights_above import Above, cloudy, level, smooth  # noqa: E402

kit, patches = h.kit, h.patches
get = lambda key, value: float(os.environ.get(key, value))  # noqa: E731
EYE, PITCH, HALF = get("EYE", 4000), get("PITCH", -16), get("HALF", 28)
EAST, NORTH, FACE = get("EAST", 661000), get("NORTH", 8230500), get("FACE", 302)
FINER = 3 if h.fine < 2 else 2
day = h.light == "day"
kit.start()
root = f"{kit.ASSETS}/betsiboka"


def river(land):
    """The river and the bay alone: a pool on the flats is no arm."""
    _, spots = cv2.connectedComponents(land.water.astype("u1"), connectivity=4)
    size = np.bincount(spots[land.water])
    land.pool = land.water & (size[spots] < 30000)
    land.water &= ~land.pool


near = Above(root, EAST, NORTH, FACE, (639500, 661500, 8228000, 8250500), FINER)
wide = Above(root, EAST, NORTH, FACE)
river(near), river(wide)
RUST, TEAL = np.array((0.244, 0.114, 0.040), "f4"), np.array((0.052, 0.140, 0.082), "f4")


def painted(seen, leaf, water):
    """The satellite's colours as the eye has them in the rains: a river of red earth, a green bay, wet dark flats."""
    c = seen[..., :3]
    light = c.mean(-1)
    red = smooth(0.62, 1.32, c[..., 0] / (c[..., 1] + 0.01))[..., None] ** 1.25
    mean = 0.12 + 0.07 * red[..., 0]
    run = (TEAL * (1 - red) + RUST * red) * np.clip(light / mean, 0.45, 1.6)[..., None] ** 1.9
    # the flats: red mud, thinly grown over
    grown = smooth(0.10, 0.42, leaf)[..., None]
    grey = light[..., None]
    earth = (grey + (c - grey) * 0.42) * np.array((0.66, 0.64, 0.46), "f4")
    dry = earth * (1 - grown) + grown * grey * np.array((0.44, 0.52, 0.26), "f4")
    return np.maximum(dry, 0.004), np.maximum(run, 0.004)


# ---- the current: which way it runs, and the long veils it draws the earth out into
flow, FLOW = np.load(f"{root}/flow.npy"), json.load(open(f"{root}/space.json"))


def current(land, shape, step):
    """The flow on a map's own dots."""
    r, c = np.mgrid[0 : shape[0] : 4, 0 : shape[1] : 4].astype("f4")
    e, n = land.box["west"] + (c + 0.5) * step, land.box["north"] - (r + 0.5) * step
    at = [(FLOW["north"] + FLOW["half"] - n) / 40 - 0.5, (e - FLOW["east"] + FLOW["half"]) / 40 - 0.5]
    q = [map_coordinates(flow[..., k], at, order=1, mode="nearest").astype("f4") for k in range(3)]
    return [cv2.resize(a, shape[::-1], interpolation=cv2.INTER_LINEAR) for a in q]


def drawn(field, fe, fn, steps, long_):
    """A field smeared along the current, `steps` times `long_` dots each way."""
    r, c = np.mgrid[0 : field.shape[0], 0 : field.shape[1]].astype("f4")
    total = field.copy()
    for sign in (1, -1):
        y, x = r.copy(), c.copy()
        for _ in range(steps):
            ex, no = (cv2.remap(f, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for f in (fe, fn))
            size = np.hypot(ex, no) + 1e-3
            x, y = x + sign * long_ * ex / size, y - sign * long_ * no / size
            total += cv2.remap(field, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return total / total.std()


# where the river turns and arms meet, thick water folds into clear in slow curls
curl = cloudy((near.seen.shape[0] * 2, near.seen.shape[1] * 2), 150, 2, 0.5)
half = (near.seen.shape[0] * 2, near.seen.shape[1] * 2)  # 5 m
fe, fn, _ = current(near, half, 5)
gy, gx = np.gradient(cv2.GaussianBlur(curl, (0, 0), 12))
fe, fn = fe + 0.9 * gy / gy.std() * 0.22, fn + 0.9 * gx / gx.std() * 0.22
veils = 0.62 * drawn(cloudy(half, 26, 4, 0.7), fe, fn, 22, 6.0) + 0.38 * drawn(cloudy(half, 7, 3, 0.8), fe, fn, 14, 3.0)
veils *= np.clip(0.55 + 0.55 * cloudy(half, 260, 3, 0.6), 0, 1.6)  # strong here, gone there
full = (near.seen.shape[0] * FINER, near.seen.shape[1] * FINER)
veils = cv2.resize(veils.astype("f4"), full[::-1], interpolation=cv2.INTER_CUBIC)

# ---- its colours
shore = near.edge(near.water)
wet = smooth(-5, 5, near.larger(shore))
leaf = near.larger(near.leaf)
dry, run = painted(near.seen, near.leaf, near.water)
under = smooth(0.38, 0.55, near.leaf)[..., None]
dry *= 1 - 0.38 * under  # the floor under the trees, in their shade
dry = near.grained(np.stack([near.larger(dry[..., k]) for k in range(3)], -1), 24, 0.8, 0.07)
run = np.stack([near.larger(cv2.GaussianBlur(run[..., k], (0, 0), 0.9)) for k in range(3)], -1)
# the creeks of a falling tide are finer than the satellite saw: dark threads, one feeding the next
for size, much in ((120, 0.50), (46, 0.42), (19, 0.26)):
    creeks = np.abs(cloudy(wet.shape, size, 3, 0.55))
    dry *= (1 - much * smooth(0.09 * min(1, 60 / size), 0.015 * min(1, 60 / size), creeks) * smooth(0.62, 0.30, leaf))[..., None]
# where the tide has just been the mud is dark and wet
dry *= (1 - 0.45 * np.exp(-np.maximum(-near.larger(shore), 0) / 14))[..., None]
run *= np.exp(np.clip(0.17 * veils, -0.5, 0.5))[..., None] * (1 + 0.07 * np.clip(veils, -2, 2)[..., None] * np.array((-0.2, 0.5, 1), "f4"))  # clearer water beside thicker
near.lay(np.maximum(dry, 0.003) * (1 - wet[..., None]) + np.maximum(run, 0.003) * wet[..., None], wet)
dry = run = creeks = veils = None
d, r = painted(wide.seen, wide.leaf, wide.water)
w_ = smooth(-6, 6, wide.edge(wide.water))[..., None]
wide.lay(wide.grained(d, 24, 0.6, 0.06) * (1 - w_) + r * w_, w_[..., 0], "wide")

seen, at = np.load(f"{root}/far.npy"), json.load(open(f"{root}/far.json"))
known = cv2.erode((seen[..., 1] > 0).astype("f4"), np.ones((9, 9)))
g, s = seen[..., 1], seen[..., 4]
cloud = cv2.dilate((seen[..., 4] > 0.02).astype("f4") * (seen[..., 2] > 0.06), np.ones((5, 5))) * ((g - s) / (g + s + 1e-3) > 0) * (np.arange(seen.shape[1]) < 2150)
seen[(cloud > 0) & (np.arange(seen.shape[0])[:, None] < 1000)] = (0.012, 0.045, 0.055, 0.004, 0.002)
g, s = seen[..., 1], seen[..., 4]
sea = cv2.GaussianBlur(((g - s) / (g + s + 1e-3) > 0).astype("f4"), (0, 0), 0.7)[..., None]
d, r = painted(seen, (seen[..., 3] - seen[..., 0]) / (seen[..., 3] + seen[..., 0] + 1e-3), None)
far = SimpleNamespace(b=near.b, east=EAST, north=NORTH, even=f"{root}/far.exr", folder=root)
far.box = {"west": at["west"], "north": at["north"], "east": at["west"] + seen.shape[1] * 40, "south": at["north"] - seen.shape[0] * 40}
Above.lay(far, d * (1 - sea) + r * sea, sea[..., 0], "far")

p = h.Paint("delta")
c1, w1 = p.above(near)
c2, w2 = p.above(wide)
c3, w3 = p.above(far)
inside, middle, known_ = p.number("inside"), p.number("middle"), p.number("known")
c = p.mix(inside, p.mix(middle, p.mix(known_, (0.018, 0.075, 0.085), c3), c2), c1)
w = p.blend(inside, p.blend(middle, p.blend(known_, 1.0, w3), w2), w1)
wind = p.ramp(p.noise((1300, 1000, 300), 6, 0.66, 13, 1.4), 0.36, 0.64)  # ruffled here, smooth there
tuft = p.sum("ADD", p.sum("MULTIPLY", 3.0, p.noise(32, 6, 0.68, 5)), p.sum("MULTIPLY", 1.5, p.noise(9, 4, 0.65, 6)))
c = p.mix(p.sum("SUBTRACT", 1.0, w), c, p.mix(1.0, c, p.ramp(p.noise(16, 6, 0.75, 8), 0.28, 0.72, 0.62, 1.34), "MULTIPLY"))
p.finish(c, p.blend(w, tuft, 0.0), p.blend(w, 0.95, p.blend(wind, 0.20, 0.34)), 0.6, 1.0)
p.set(IOR=1.33)
p.set(Specular_IOR_Level=p.blend(w, 0.1, 0.5))

HIGH, HAT = np.load(f"{root}/high.npy"), json.load(open(f"{root}/high.json"))
HIGH = np.where(HIGH < 2, 0, HIGH)


def hills(x, y):
    """The land behind the delta, 50 to 150 m high; the delta itself is flat."""
    e = EAST + y * math.sin(near.b) + x * math.cos(near.b)
    n = NORTH + y * math.cos(near.b) - x * math.sin(near.b)
    up = map_coordinates(HIGH, [(HAT["north"] - n) / 30 - 0.5, (e - HAT["west"]) / 30 - 0.5], order=1, mode="constant")
    return up * smooth(9, 22, up)


t = np.linspace(-1, 1, int(1700 / h.fine)) * 1.14 * math.tan(math.radians(HALF))
Y, U = np.meshgrid(np.geomspace(4300, 190000, int(2300 / h.fine)), t, indexing="ij")
X = U * Y
b = near.b
E, N = EAST + Y * math.sin(b) + X * math.cos(b), NORTH + Y * math.cos(b) - X * math.sin(b)
rim = np.minimum(np.minimum(E - far.box["west"], far.box["east"] - E), np.minimum(N - far.box["south"], far.box["north"] - N))
there = map_coordinates(known, [(far.box["north"] - N) / 40 - 0.5, (E - far.box["west"]) / 40 - 0.5], order=1, mode="constant")
o = h.sheet("ground", np.stack([X, Y, level(X, Y) + hills(X, Y)], -1), [
    ("inside", smooth(60, 700, near.rim(X, Y))), ("middle", smooth(60, 900, wide.rim(X, Y))), ("known", there * smooth(100, 4000, rim)),
])  # fmt: skip
o.data.materials.append(p.m)

near.at = lambda x, y, order=1: level(x, y) + hills(x, y)
if h.ONLY != "land":

    def wood(x, y):
        """Mangroves: where the satellite saw leaves, and a hem of them along every bank."""
        d = -near.look(shore, x, y)
        hem = 0.16 * smooth(150, 30, d) * smooth(-1.2, 0.4, patches(x, y, 420, 21))
        on = smooth(0.36, 0.52, near.look(near.leaf, x, y, 1) + hem + 0.07 * patches(x, y, 70, 5) + 0.05 * patches(x, y, 240, 6))
        return on * smooth(2, 16, d) * smooth(25000, 14000, y)

    greens = ((0.042, 0.061, 0.020), (0.069, 0.089, 0.028), (0.035, 0.051, 0.019), (0.088, 0.104, 0.034))
    dark = ((0.024, 0.037, 0.015), (0.037, 0.053, 0.018), (0.030, 0.043, 0.019))
    old = h.canopy("old mangrove", dark, tall=14, wide=0.46, each=16, leaves=900, leaf=1.0, deep=2.2, flat=1.0)
    young = h.canopy("mangrove", greens, tall=9, wide=0.62, each=16, leaves=700, leaf=0.85, deep=2.2, flat=0.95)
    stand = lambda x, y: smooth(-0.5, 0.7, patches(x, y, 330, 9) + 0.5 * patches(x, y, 90, 10))  # noqa: E731
    swell = lambda x, y: np.clip(1 + 0.30 * patches(x, y, 130, 8) + 0.18 * patches(x, y, 30, 7), 0.4, 1.8)  # noqa: E731
    wide_ = 1.04 * math.tan(math.radians(HALF)) + 0.01
    for name, start, end, apart in (("near", 5300, 8500, 9.0), ("mid", 8500, 13500, 13.0), ("far", 13500, 25000, 21.0)):
        big = apart / 9
        for kinds, share in ((old, lambda x, y, z: wood(x, y) * stand(x, y)), (young, lambda x, y, z: wood(x, y) * (1 - stand(x, y)))):
            got = h.grow(near, name + kinds[0].name, kinds, [1] * len(kinds), start, end, apart, 0.55 * big, 1.35 * big, HALF, EYE, share, 14, 0.8, 0.06, wide_)
            if got:
                h.slim(got, 0.75, 1.4, swell)
        # single bushes out on the mud, along its creeks
        some = lambda x, y, z: 0.22 * smooth(0.16, 0.40, near.look(near.leaf, x, y) + 0.08 * patches(x, y, 60, 7)) * smooth(0, 30, -near.look(shore, x, y))  # noqa: E731
        h.grow(near, name + " bushes", young, [1] * len(young), start, end, apart, 0.25 * big, 0.65 * big, HALF, EYE, some, 14, 0.5, 0.06, wide_)

if day:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -108, 40, 4.6, (1, 0.93, 0.82), 0.75)
else:
    # the river mirrors the evening's colours, but none of its clouds: they would lie in it for ever while the real ones sail
    sky, plain = os.environ.get("DUSK", "belfast_sunset_puresky"), "red-delta-dusk"
    os.makedirs(f"{kit.ASSETS}/{plain}", exist_ok=True)
    photo = cv2.resize(cv2.imread(f"{kit.ASSETS}/{sky}/{sky}.hdr", cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR), (1024, 512), interpolation=cv2.INTER_AREA)
    photo = cv2.GaussianBlur(np.hstack([photo] * 3), (0, 0), 26, sigmaY=11)[:, 1024:2048]
    cv2.imwrite(f"{kit.ASSETS}/{plain}/{plain}.hdr", photo)
    kit.sky(plain, 9, get("SUN", 4), get("LAMP", 0.35), (1, 0.42, 0.16), get("GLOW", 0.8))


@bpy.app.handlers.persistent
def farther(scene, *_):
    """From this high one sees 226 km; scene_kit's lens ends at 60."""
    scene.camera.data.clip_end = 400000


bpy.app.handlers.render_init.append(farther)
h.shoot(EYE, PITCH, HALF, clear=True)
