"""Stone cones: Cappadocia, Turkey, in the middle of April, seen east over the valley of Goreme."""
import importlib
import math
import os
import sys
import time

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
h = importlib.import_module("heights-kit")
import red_tundra_plants as shrubs  # noqa: E402
import stone_cones_land as tuff  # noqa: E402
import stone_cones_plants as orchard  # noqa: E402

kit, rng, smooth, patches = m.kit, m.rng, h.smooth, h.patches
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = float(os.environ.get("EYE", 92)), -8.0, 27.0
HERE = (float(os.environ.get("EAST", -500)), float(os.environ.get("NORTH", -900)))
FACE = float(os.environ.get("FACE", 70))
kit.start()
land = m.Truth(38.655, 34.845, FACE, ["36/S/XH/2025/4/S2B_36SXH_20250417_1_L2A"], 30000, soft=0.8)
land.rgb = np.clip(land.rgb - 0.095, 0.004, 1)  # the file keeps a tenth on top of what the ground throws back
turn_s, turn_c = math.sin(land.turn), math.cos(land.turn)
SHIFT = (HERE[0] * turn_c - HERE[1] * turn_s, HERE[0] * turn_s + HERE[1] * turn_c)  # where we stand, in the view's own right and ahead
fine = float(os.environ.get("FINE", 1.0 if width > 2000 else 0.6 if width > 1200 else 0.42))
WIDE = math.tan(math.radians(HALF)) * 1.10
NEAR, FAR = 125.0, 7000.0
begun = time.time()


def true(x, y, order=1):
    return land(np.asarray(x) + SHIFT[0], np.asarray(y) + SHIFT[1], order) - FOOT


FOOT = 0.0
FOOT = float(true(np.zeros(1), np.zeros(1))[0])


def seen(x, y):
    return land.colour(np.asarray(x) + SHIFT[0], np.asarray(y) + SHIFT[1])


def leafy(x, y):
    return land.leafy(np.asarray(x) + SHIFT[0], np.asarray(y) + SHIFT[1])


def rough(x, y, metres, seed, times=4, fall=0.55):
    """Unevenness around 0 with a spread of about 1: lumps `metres` across, and smaller ones in them."""
    total, much = 0.0, 1.0
    for k in range(times):
        c, s = math.cos(0.9 * k + seed), math.sin(0.9 * k + seed)
        total = total + much * patches(c * x - s * y + 977 * k, s * x + c * y + 533 * k, metres, seed + k)
        metres, much = metres / 2.7, much * fall
    return total / 1.2


# ---- the ground before the rain
lines = np.geomspace(NEAR, FAR, int(4700 * fine)).astype("f8")
u = np.linspace(-1, 1, int(1500 * fine)) * WIDE
Y = np.repeat(lines[:, None], len(u), 1)
X = u[None] * Y
gone = (X**2 + Y**2) / 14.9e6  # the earth is round
real = true(X, Y)
ours = smooth(1700, 1250, Y + 90 * rough(X, Y, 400, 3, 2))  # how much of the ground is finer than a satellite sees, by our making
tilt = np.hypot(np.gradient(real, axis=0) / np.gradient(Y, axis=0), np.gradient(real, axis=1) / np.gradient(X, axis=1))
broken = smooth(0.05, 0.24, tilt)  # where the ground is steep in the large, it is a wall of folds in the small
spur = 1 - np.abs(np.clip(0.75 * rough(X, Y, 75, 6, 3), -2, 2))
z = real + broken * (7.5 * spur + 4.0 * rough(X, Y, 34, 9, 3)) + (1 - broken) * 0.9 * rough(X, Y, 120, 12, 4)
contact = gaussian_filter(real, (30 * fine, 30 * fine)) + 12 + 7 * rough(X, Y, 330, 21, 2) + 0.6 * rough(X, Y, 30, 27, 2)

# ---- the cones: in crowds before the tables' edges, in rows along spurs, a few alone in the fields
crowd = tuff.Cones(8)
spots, taken = [], []
gx, gy = m.places(150, 1700, 5.0, HALF, 10)
row, col = np.searchsorted(lines, gy), np.clip(np.searchsorted(u, gx / gy), 0, len(u) - 1)
foot = smooth(0.03, 0.12, tilt[row, col]) * smooth(0.42, 0.20, tilt[row, col])
herd = rough(gx, gy, 130, 31, 3)  # they stand in herds, with open ground between
close = 0.9 * foot * smooth(-0.1, 0.9, herd) + 0.6 * smooth(0.85, 1.6, herd) + 0.008
def stand(cx, cy, tall, wide):
    r, c = np.searchsorted(lines, cy), int(np.clip(np.searchsorted(u, cx / cy), 0, len(u) - 1))
    begins = np.clip((contact[min(r, len(lines) - 1), c] - z[min(r, len(lines) - 1), c]) / tall, 0.05, 0.9)
    spots.append((cx, cy, tall, wide, float(begins), rng.uniform() < 0.55))


for i in rng.permutation(len(gx)):
    if rng.uniform() > close[i] * 0.16:
        continue
    tall = float(np.clip(rng.lognormal(math.log(16.0), 0.42), 5, 33)) * (0.72 + 0.4 * float(np.clip(herd[i], 0, 1.3)))
    wide = tall * float(rng.uniform(0.24, 0.44))
    if any((gx[i] - a) ** 2 + (gy[i] - b) ** 2 < (1.25 * (wide + w)) ** 2 for a, b, w in taken):
        continue
    taken.append((gx[i], gy[i], wide))
    stand(gx[i], gy[i], tall, wide)
    # one is seldom alone: others lean on it, in a row along the rib they were all cut from
    row_way = 1.4 * patches(np.array([gx[i]]), np.array([gy[i]]), 220, 35)[0] + rng.normal(0, 0.5)
    for k in range(int(rng.choice([0, 1, 2, 3, 5], p=[0.30, 0.28, 0.21, 0.14, 0.07]))):
        away = wide * rng.uniform(0.7, 1.5) * (1 + 0.45 * k) * rng.choice([-1, 1])
        less = float(rng.uniform(0.38, 0.95))
        stand(gx[i] + away * math.cos(row_way) + rng.normal(0, 0.25) * wide, gy[i] + away * math.sin(row_way) + rng.normal(0, 0.25) * wide, tall * less, wide * less ** 0.6 * float(rng.uniform(0.7, 1.15)))
print("cones", len(spots), flush=True)
z = crowd.crowd(z.astype("f4"), X, Y, u, lines, spots)
gx, gy = m.places(1600, 4200, 17.0, HALF, 10)  # and along the true ravines, farther off
row, col = np.searchsorted(lines, gy), np.clip(np.searchsorted(u, gx / gy), 0, len(u) - 1)
ok = (rng.uniform(size=len(gx)) < 0.30 * smooth(0.10, 0.30, tilt[row, col]) * smooth(0.0, 1.0, rough(gx, gy, 260, 41, 2))) & (real[row, col] < 130)
far_cones = [(a, b, t := float(np.clip(rng.lognormal(math.log(14), 0.4), 6, 30)), t * float(rng.uniform(0.28, 0.5)), float(rng.uniform(0.05, 0.7)), True) for a, b in zip(gx[ok], gy[ok])]
print("far cones", len(far_cones), flush=True)
z = crowd.crowd(z, X, Y, u, lines, far_cones)

# ---- the rain
fixed = np.zeros(z.shape, bool)
stands = crowd.stands  # 1 on a cone: its own rock holds it steep
area = np.gradient(X, axis=1) * np.gradient(Y, axis=0)
soft_slope = 1.35 + 0.45 * np.clip(rough(X, Y, 110, 51, 2), -1.1, 2) + 2.2 * stands
wear = 0.045 * np.clip(1 + 0.35 * rough(X, Y, 40, 54, 2), 0.3, 2)
wear = wear * (0.35 + 1.05 * broken) * (1 - 0.6 * stands) * (1 + 0.5 * smooth(1500, 3000, Y))
z = z + 0.35 * rough(X, Y, 14, 57, 3) * ~fixed + 0.02 * rng.normal(size=z.shape) * lines[:, None] / 400
start = z.copy()
z, flow = tuff.carve(z, X, Y, area.astype("f4"), fixed, lambda v: smooth(-0.5, 0.5, v - contact), soft_slope, 3.6, wear, 16, 1.0, 0.30 * (1 - 0.8 * stands))
cutaway = start - z
print("land ready", round(time.time() - begun), "s", flush=True)

# ---- as the camera sees it
at = tuff.stretched(z, lines, u, EYE, int(5200 * fine), int(2300 * fine))
rd = lambda f, o=1: tuff.read(np.asarray(f, "f4"), at, o)  # noqa: E731
x, y, zz = rd(X), rd(Y), rd(z, 3)
smoothed = gaussian_filter(z, 1.2 * fine + 0.4)
slope = rd(np.hypot(np.gradient(smoothed, axis=0) / np.gradient(Y, axis=0), np.gradient(smoothed, axis=1) / np.gradient(X, axis=1)))
top = rd(smooth(-0.6, 0.6, z - contact))
lay = zz - rd(contact) + rd(gone) * 0
wet = rd(np.log10(np.maximum(flow, 1)))
stand = rd(stands)
flat = smooth(0.62, 0.34, slope) * (1 - 0.8 * stand)
# what grows: grass on what is level and gentle, never on the pale rock itself; paths and the stream bed stay bare
lush = flat * smooth(-0.75, 0.15, rough(x, y, 55, 71, 4, 0.7) + 0.5 * smooth(1.5, 3.5, wet))
c_true = seen(x, y).astype("f4")
p = np.stack([x, y, zz], -1)
n = h.facing(p)
n[np.linalg.norm(n, axis=-1) < 0.5] = (0, 0, 1)  # two points on one spot face nowhere
# scanned rock stands out of it: the harder rock is pitted and broken, the soft one hardly
hold = np.clip(smooth(0.5, 1.3, slope) + stand, 0, 1)
size = np.clip(y / 420, 0.7, 3.0)  # a far cone shows only its larger pieces
crag = (h.laid(h.relief("rock_face_03"), p, n, 31.0) * 1.5 + h.laid(h.relief("rock_boulder_dry"), p, n, 11.0) * 0.55) * (0.25 + 0.75 * top) * hold * size
ledge = np.interp((zz - rd(contact) + 0.8 * rough(x, y, 40, 75, 2)) % 37, np.arange(0, 37.5, 0.75), gaussian_filter(np.random.default_rng(11).normal(size=50), 0.7, mode="wrap"))
crag = crag + 0.34 * ledge * hold * smooth(0.0, 1.0, rough(x, y, 80, 77, 2)) * size  # beds that stand out or back
p = p + n * (crag * smooth(5200, 2600, y))[..., None].astype("f4")

CREAM, ROSE, HONEY, WHITE, BROWN = (np.array(v, "f4") for v in ((0.60, 0.525, 0.468), (0.57, 0.455, 0.408), (0.57, 0.475, 0.375), (0.67, 0.62, 0.58), (0.36, 0.295, 0.255)))
bands = np.interp((lay + 1.6 * rough(x, y, 70, 81, 2)) % 40, np.arange(41), gaussian_filter(np.random.default_rng(4).uniform(-1, 1, 41), 0.8, mode="wrap") * 1.6)
area_rose = smooth(-0.6, 0.9, rough(x, y, 380, 84, 2) + 0.6 * bands)[..., None]
low = CREAM + (ROSE - CREAM) * area_rose * 0.75
low = low + (WHITE - low) * smooth(0.2, 1.2, -bands)[..., None] * 0.6
low = low + (HONEY - low) * smooth(0.5, 1.2, rough(x, y, 60, 87, 2) + 0.5 * bands)[..., None] * 0.4
high = ROSE * 0.80 + BROWN * 0.12 + (HONEY * 0.85 - ROSE * 0.80 - BROWN * 0.12) * smooth(-0.3, 1.2, rough(x, y, 45, 91, 2) + 0.7 * rough(x, y, 300, 92, 2))[..., None] * 0.7
rock = low + (high - low) * top[..., None]
soil = np.array((0.37, 0.30, 0.235), "f4") * (1 + 0.15 * rough(x, y, 20, 94, 3))[..., None]
grass = np.array((0.086, 0.098, 0.052), "f4") * (1 + 0.28 * rough(x, y, 28, 97, 4, 0.7))[..., None] + np.array((0.075, 0.052, 0.024), "f4") * smooth(0.0, 1.3, rough(x, y, 90, 101, 3))[..., None]
bare = (soil * 0.6 + rock * 0.4) * flat[..., None] + rock * (1 - flat[..., None])
colour = bare + (grass - bare) * (lush * 0.9)[..., None]
far = smooth(1200, 2200, y)[..., None]
shade = np.maximum(c_true.mean(-1, keepdims=True), 0.02)
colour = colour * (1 - 0.65 * far) + 0.65 * far * np.clip((c_true / shade) ** 0.40 * (0.35 * shade + 0.65 * colour.mean(-1, keepdims=True)) * 1.15, 0, 0.9)
# the harder rock goes dark with lichen where the rain falls on it, on tips and shoulders, and in streaks below
old = top * smooth(-0.5, 0.9, rough(x, y, 24, 105, 3, 0.7) + 1.3 * smooth(2.2, 0.6, slope))
colour = colour * (1 - 0.30 * old * (1 - lush))[..., None]
rill = smooth(1.6, 3.2, wet) * smooth(0.3, 0.8, slope)
colour = colour * (1 - 0.20 * rill)[..., None]
bed = smooth(3.2, 4.3, wet) * flat  # where water runs after rain, the ground is pale and bare
colour = colour + (np.array((0.52, 0.45, 0.37), "f4") - colour) * (0.75 * bed)[..., None]
fields = [("red", colour[..., 0]), ("green", colour[..., 1]), ("blue", colour[..., 2]), ("top", top * hold), ("hold", hold), ("grown", lush), ("far", smooth(500, 2200, y))]
ground = h.sheet("ground", p, fields)
q = h.Paint("ground")
tint = q.node("ShaderNodeCombineColor", q.number("red"), q.number("green"), q.number("blue")).outputs[0]


def skin(asset, metres, turn=0.0):
    """A scan's light and dark, and a little of its colour, around 1."""
    img = q.scan(asset, "diff", metres, turn)
    mean = np.asarray(h.bpy.data.images.load(h.file_of(asset, "diff"), check_existing=True).pixels[:4000000], "f4").reshape(-1, 4)[::37, :3]
    mean = np.where(mean <= 0.04045, mean / 12.92, ((mean + 0.055) / 1.055) ** 2.4).mean(0)
    even = q.mix(1.0, img, tuple(float(1 / v) for v in mean), "MULTIPLY")
    return q.tone(even, 0.35, 1.0)


hard = q.mix(0.5, skin("rock_pitted_mossy", 7.0, 0.4), skin("rock_face_03", 19.0))
hard = q.mix(q.sum("MULTIPLY", 0.55, q.number("far")), hard, skin("rock_boulder_dry", 46.0, 0.8))
soft = q.mix(0.45, skin("worn_rock_natural_01", 9.0), skin("rock_boulder_dry", 33.0, 0.5))
loose = q.mix(0.5, skin("dry_ground_rocks", 8.0), skin("aerial_grass_rock", 60.0, 0.3))
look = q.mix(q.number("hold"), loose, q.mix(q.number("top"), q.mix(0.6, (1, 1, 1), soft), hard))
body = q.mix(1.0, tint, look, "MULTIPLY")
# thin beds, straight through everything, faint
beds = q.ramp(q.noise((60, 60, 3.4), 6, 0.62, 5, 0.5), 0.34, 0.66, 0.88, 1.10)
body = q.mix(q.number("hold"), body, q.mix(1.0, body, beds, "MULTIPLY"))
drip = q.ramp(q.noise((1.6, 1.6, 26), 4, 0.65, 7), 0.42, 0.66, 1.06, 0.74)
body = q.mix(q.sum("MULTIPLY", 0.7, q.number("top")), body, q.mix(1.0, body, drip, "MULTIPLY"))
turf = q.ramp(q.noise(1.1, 5, 0.8, 9), 0.30, 0.70, 0.62, 1.42)
body = q.mix(q.number("grown"), body, q.mix(1.0, body, turf, "MULTIPLY"))
pits = q.sum("MULTIPLY", q.number("top"), q.sum("ADD", q.sum("MULTIPLY", 0.9, q.scan("rock_pitted_mossy", "disp", 7.0, 0.4)), q.sum("MULTIPLY", 2.2, q.scan("rock_face_03", "disp", 19.0))))
fine_ = q.sum("ADD", q.sum("MULTIPLY", 0.5, q.noise(0.9, 5, 0.75, 3)), q.sum("MULTIPLY", 0.35, q.noise((30, 30, 2.4), 5, 0.6, 5, 0.5)))
q.finish(body, q.sum("ADD", pits, fine_), 0.95, 0.9, 1.0)
ground.data.materials.append(q.m)


# ---- what grows
def field(f):
    f = np.asarray(f, "f4")
    return lambda a, b: tuff.read(f, [np.log(np.asarray(b) / NEAR) / math.log(FAR / NEAR) * (len(lines) - 1), (np.asarray(a) / np.asarray(b) / WIDE + 1) / 2 * (len(u) - 1)])


stands_at, tilt_at, cone_at, wet_at = field(z), field(np.hypot(np.gradient(smoothed, axis=0) / np.gradient(Y, axis=0), np.gradient(smoothed, axis=1) / np.gradient(X, axis=1))), field(stands), field(np.log10(np.maximum(flow, 1)))


def planted(name, kinds, a, b, size, tones, wide=(0.8, 1.25), sink=0.03, lean=0.05, tall=1.0):
    ok = (b > NEAR + 3) & (np.abs(a / b) < WIDE * 0.99)
    a, b, size, tones = a[ok], b[ok], size[ok], tones[ok]
    high = stands_at(a, b)
    ok = np.ones(len(a), bool)
    for part in np.linspace(0.25, 0.985, 26):
        k = b * part > NEAR
        ok &= ~k | (EYE + (high + size * tall - EYE) * part > stands_at(a * part, np.maximum(b * part, NEAR)) - 0.5)
    a, b, size, tones, high = a[ok], b[ok], size[ok], tones[ok], high[ok]
    print(name, len(a), flush=True)
    if not len(a):
        return
    o = kit.scatter(name, kinds, np.stack([a, b, high - sink * size], -1), size, [1] * len(kinds), lean)
    grown = np.stack([size * rng.uniform(*wide, len(a)), size * rng.uniform(*wide, len(a)), size], -1)
    o.data.attributes["size"].data.foreach_set("vector", grown.astype("f4").ravel())
    o.data.attributes.new("tone", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", tones.astype("f4").ravel())


def tints(n, *colours, stray=0.16):
    pick = np.array(colours, "f4")[rng.integers(0, len(colours), n)]
    return pick * np.exp(rng.normal(0, stray, n))[:, None]


if h.ONLY != "land":
    woods = orchard.trees()
    # apricots: in small gardens on level ground, in crooked rows, no two the same age; some stand alone among the cones
    a, b = m.places(150, 2600, 5.6, HALF, 10)
    level = smooth(0.30, 0.14, tilt_at(a, b)) * (cone_at(a, b) < 0.1)
    garden = smooth(0.35, 0.8, rough(a, b, 150, 131, 2)) * 0.62 + 0.035
    ok = rng.uniform(size=len(a)) < garden * level * (stands_at(a, b) < 60)
    a, b = a[ok], b[ok]
    kind = rng.uniform(size=len(a)) + 0.12 * rough(a, b, 60, 133, 2)
    size = np.clip(rng.lognormal(math.log(3.9), 0.30, len(a)), 1.7, 6.2)
    for name, low_, high_, tone in (("blossom", -9, 0.70, ((0.82, 0.76, 0.745), (0.82, 0.715, 0.715), (0.84, 0.80, 0.78), (0.78, 0.62, 0.635))),
                                    ("leafed", 0.70, 0.86, ((0.16, 0.21, 0.06), (0.21, 0.24, 0.08), (0.13, 0.16, 0.07))), ("bare", 0.86, 9, ((0.16, 0.13, 0.08),))):
        k = (kind >= low_) & (kind < high_)
        planted(name, woods[name], a[k], b[k], size[k], tints(k.sum(), *tone), (0.85, 1.35), 0.03, 0.07)
    # poplars where water is near: a few together, never a fence
    a, b = m.places(260, 2600, 6.5, HALF, 10)
    ok = rng.uniform(size=len(a)) < 0.45 * smooth(1.25, 1.9, rough(a, b, 80, 137, 2)) * (stands_at(a, b) < 45) * smooth(0.35, 0.15, tilt_at(a, b)) * (cone_at(a, b) < 0.1)
    a, b = a[ok], b[ok]
    planted("poplars", woods["poplar"], a, b, np.clip(rng.lognormal(math.log(7.5), 0.28, len(a)), 3.5, 11.5), tints(len(a), (0.22, 0.25, 0.10), (0.26, 0.26, 0.12), (0.18, 0.21, 0.09)), (0.8, 1.4), 0.02, 0.03)
    # bushes: in the gullies, at the foot of the cones, on every ledge that holds a little soil
    low_ones = shrubs.shrubs("bush", 14, 420, 0.16)
    for start_, end_, apart, big in ((150, 700, 2.6, 0.8), (700, 1900, 5.2, 1.25), (1900, 4200, 12.0, 2.4)):
        a, b = m.places(start_, end_, apart, HALF, 6)
        thick = 0.30 * smooth(-0.3, 1.4, rough(a, b, 45, 141, 4, 0.75)) + 0.25 * smooth(2.2, 3.4, wet_at(a, b))
        ok = rng.uniform(size=len(a)) < thick * smooth(0.95, 0.45, tilt_at(a, b)) * (cone_at(a, b) < 0.3)
        a, b = a[ok], b[ok]
        planted(f"bushes {start_}", low_ones, a, b, np.clip(rng.lognormal(math.log(0.75), 0.45, len(a)), 0.25, 2.4) * big, tints(len(a), (0.115, 0.125, 0.055), (0.150, 0.130, 0.070), (0.085, 0.105, 0.045), (0.19, 0.16, 0.10), (0.17, 0.115, 0.075), stray=0.25), (0.9, 1.6), 0.08)

SKY = os.environ.get("SKY", {"day": "farm_field_turned", "night": "citrus_orchard_puresky"}[light])
if light == "night":
    m.photographed(SKY, -120, 6, 1.0, (1, 0.50, 0.30), 0.5, angle=6)
else:
    m.photographed(SKY, -62, 40, 4.6, (1, 0.92, 0.79), float(os.environ.get("AIR", 0.42)), angle=0.6)
print("ready", round(time.time() - begun), "s", flush=True)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
