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
close = 0.9 * foot * smooth(0.25, 1.1, herd) + 0.45 * smooth(1.0, 1.7, herd) + 0.003
def stand(cx, cy, tall, wide):
    r, c = np.searchsorted(lines, cy), int(np.clip(np.searchsorted(u, cx / cy), 0, len(u) - 1))
    begins = np.clip((contact[min(r, len(lines) - 1), c] - z[min(r, len(lines) - 1), c]) / tall, 0.05, 0.9)
    spots.append((cx, cy, tall, wide, float(begins), rng.uniform() < 0.40))


# a few great ones in the middle distance: what the eye goes to first
for a, b, t, wd in ((38, 392, 41, 14.5), (64, 408, 31, 10.5), (17, 412, 27, 9.0), (84, 396, 20, 8.5), (50, 372, 15, 6.5), (-6, 398, 14, 6.5)):
    taken.append((a, b, wd))
    stand(a, b, t, wd)
order, luck = rng.permutation(len(gx)), rng.uniform(size=len(gx))
steady = rng
for i in order:
    rng = np.random.default_rng([12, int(i)])  # each spot has its own luck, however fine the drawing
    if luck[i] > close[i] * 0.23:
        continue
    tall = float(np.clip(rng.lognormal(math.log(15.0), 0.60), 6, 38)) * (0.72 + 0.4 * float(np.clip(herd[i], 0, 1.3)))
    wide = tall * float(rng.uniform(0.30, 0.58))
    if (z[row[i], col[i]] + tall - EYE) / gy[i] > -0.034 and luck[i] > 0.02 * close[i]:
        continue  # the skyline stays calm
    if any((gx[i] - a) ** 2 + (gy[i] - b) ** 2 < (1.25 * (wide + w)) ** 2 for a, b, w in taken):
        continue
    taken.append((gx[i], gy[i], wide))
    stand(gx[i], gy[i], tall, wide)
    # one is seldom alone: others lean on it, in a row along the rib they were all cut from
    row_way = 1.4 * patches(np.array([gx[i]]), np.array([gy[i]]), 220, 35)[0] + rng.normal(0, 0.5)
    for k in range(int(rng.choice([0, 1, 2, 3, 5], p=[0.30, 0.28, 0.21, 0.14, 0.07]))):
        away = wide * rng.uniform(0.7, 1.5) * (1 + 0.45 * k) * rng.choice([-1, 1])
        less = float(rng.uniform(0.38, 0.95))
        if tall * less < 5:
            continue
        stand(gx[i] + away * math.cos(row_way) + rng.normal(0, 0.25) * wide, gy[i] + away * math.sin(row_way) + rng.normal(0, 0.25) * wide, tall * less, wide * less ** 0.6 * float(rng.uniform(0.7, 1.15)))
rng = steady
print("cones", len(spots), flush=True)
z = crowd.crowd(z.astype("f4"), X, Y, u, lines, spots)
gx, gy = m.places(1600, 4200, 17.0, HALF, 10)  # and along the true ravines, farther off
row, col = np.searchsorted(lines, gy), np.clip(np.searchsorted(u, gx / gy), 0, len(u) - 1)
ok = (rng.uniform(size=len(gx)) < 0.20 * smooth(0.10, 0.30, tilt[row, col]) * smooth(0.4, 1.3, rough(gx, gy, 260, 41, 2))) & (real[row, col] < 130) & ((real[row, col] + 16 - EYE) / gy < -0.026)
far_cones = [(a, b, t := float(np.clip(rng.lognormal(math.log(14), 0.4), 6, 30)), t * float(rng.uniform(0.40, 0.70)), float(rng.uniform(0.05, 0.7)), rng.uniform() < 0.4) for a, b in zip(gx[ok], gy[ok])]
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
z = z + (gaussian_filter(z, 0.85) - z) * smooth(0.8, 1.8, np.hypot(np.gradient(z, axis=0) / np.gradient(Y, axis=0), np.gradient(z, axis=1) / np.gradient(X, axis=1)))  # no saw teeth where a face steps from one line of sight to the next
at = tuff.stretched(z, lines, u, EYE, int(6600 * fine), int(2300 * fine))
rd = lambda f, o=1: tuff.read(np.asarray(f, "f4"), at, o)  # noqa: E731
x, y, zz = rd(X), rd(Y), rd(z)
smoothed = gaussian_filter(z, 1.2 * fine + 0.4)
slope = rd(np.hypot(np.gradient(smoothed, axis=0) / np.gradient(Y, axis=0), np.gradient(smoothed, axis=1) / np.gradient(X, axis=1)))
top = smooth(-0.7, 0.7, zz - rd(contact) + 0.9 * rough(x, y, 7, 73, 3, 0.7))  # read here, on the fine points: from the coarse ones the border came out as a comb
lay = zz - rd(contact) + rd(gone) * 0
wet = rd(np.log10(np.maximum(flow, 1)))
stand = rd(stands)
flat = smooth(0.62, 0.34, slope) * (1 - 0.8 * stand)
# what grows: grass on what is level and gentle, never on the pale rock itself; paths and the stream bed stay bare
lush = flat * smooth(-0.45, 0.75, rough(x, y, 55, 71, 4, 0.7) + 0.5 * smooth(1.5, 3.5, wet))
c_true = seen(x, y).astype("f4")
p = np.stack([x, y, zz - rd(gone)], -1)
n = h.facing(p)
n[np.linalg.norm(n, axis=-1) < 0.5] = (0, 0, 1)  # two points on one spot face nowhere
# scanned rock stands out of it: the harder rock is pitted and broken, the soft one hardly
hold = np.clip(smooth(0.5, 1.3, slope) + stand, 0, 1)
size = np.clip(y / 420, 0.7, 3.0)  # a far cone shows only its larger pieces
crag = (h.laid(h.relief("rock_face_03"), p, n, 31.0) * 1.5 + h.laid(h.relief("rock_boulder_dry"), p, n, 11.0) * 0.55) * (0.45 + 0.55 * top) * hold * size
ledge = np.interp((zz - rd(contact) + 0.8 * rough(x, y, 40, 75, 2)) % 37, np.arange(0, 37.5, 0.75), gaussian_filter(np.random.default_rng(11).normal(size=50), 0.7, mode="wrap"))
crag = crag + 0.34 * ledge * hold * smooth(0.0, 1.0, rough(x, y, 80, 77, 2)) * size  # beds that stand out or back
p = p + n * (crag * smooth(5200, 2600, y))[..., None].astype("f4")

# people have lived in these cones: a few doors and windows, cut into the rock long ago, a dovecote's row under a tip
hole, warm, lamps = np.zeros(x.shape, "f4"), np.zeros(x.shape, "f4"), []
fit = np.argwhere((stand > 0.95) & (slope > 1.9) & (y > 260) & (y < 1500) & (n[..., 1] < -0.45) & (zz - rd(real) > 3))
dice = np.random.default_rng(77)
homes = []
for r, c in fit[dice.permutation(len(fit))][:4000]:
    here = p[r, c]
    if len(homes) >= 46 or any(np.hypot(*(here - o)[:2]) < 24 + 0.03 * here[1] for o in homes):
        continue
    homes.append(here.copy())
    side = np.array((-n[r, c, 1], n[r, c, 0], 0)) / np.hypot(n[r, c, 0], n[r, c, 1])
    reach = int(60 * fine) + 6
    near_ = (slice(max(r - reach, 0), r + reach), slice(max(c - reach, 0), c + reach))
    for k in range(int(dice.integers(1, 5))):
        to = here + side * dice.normal(0, 2.0) * (k > 0) + np.array((0, 0, dice.choice([-2.6, 0, 2.4, 2.6]) * (k > 0)))
        d = p[near_] - to
        wide_, high_ = dice.uniform(0.35, 0.75), dice.uniform(0.40, 1.05)
        across, up = d @ side, d[..., 2]
        cut = (np.abs(across / wide_) ** 3 + np.abs(up / high_) ** 3 < 1) & (np.abs(d @ n[r, c]) < 2.5)
        hole[near_] = np.maximum(hole[near_], cut)
        if here[1] > 480 and len(homes) % 2 == 0 and k < 2:
            warm[near_] = np.maximum(warm[near_], cut)
            if k == 0:
                lamps.append(to + n[r, c] * 1.2)
p = p - n * (1.1 * hole)[..., None]

CREAM, ROSE, HONEY, WHITE, BROWN = (np.array(v, "f4") for v in ((0.60, 0.525, 0.468), (0.578, 0.455, 0.411), (0.57, 0.475, 0.375), (0.67, 0.62, 0.58), (0.36, 0.295, 0.255)))
bands = np.interp((lay + 1.6 * rough(x, y, 70, 81, 2)) % 40, np.arange(41), gaussian_filter(np.random.default_rng(4).uniform(-1, 1, 41), 0.8, mode="wrap") * 1.6)
area_rose = smooth(-0.6, 0.9, rough(x, y, 380, 84, 2) + 0.6 * bands)[..., None]
low = CREAM + (ROSE - CREAM) * area_rose * 0.75
low = low + (WHITE - low) * smooth(0.2, 1.2, -bands)[..., None] * 0.6
low = low + (HONEY - low) * smooth(0.5, 1.2, rough(x, y, 60, 87, 2) + 0.5 * bands)[..., None] * 0.4
high = ROSE * 0.80 + BROWN * 0.12 + (HONEY * 0.85 - ROSE * 0.80 - BROWN * 0.12) * smooth(-0.3, 1.2, rough(x, y, 45, 91, 2) + 0.7 * rough(x, y, 300, 92, 2))[..., None] * 0.7
rock = low + (high - low) * top[..., None]
soil = np.array((0.355, 0.285, 0.232), "f4") * (1 + 0.15 * rough(x, y, 20, 94, 3))[..., None]
grass = np.array((0.104, 0.122, 0.060), "f4") * (1 + 0.28 * rough(x, y, 28, 97, 4, 0.7))[..., None] + np.array((0.085, 0.060, 0.034), "f4") * smooth(0.0, 1.3, rough(x, y, 90, 101, 3))[..., None]
bare = (soil * (1 + 0.16 * rough(x, y, 9, 95, 4, 0.8))[..., None] * 0.6 + rock * 0.4) * flat[..., None] + rock * (1 - flat[..., None])
colour = bare + (grass - bare) * (lush * 0.82)[..., None]
far = smooth(1200, 2200, y)[..., None]
shade = np.maximum(c_true.mean(-1, keepdims=True), 0.02)
colour = colour * (1 - 0.65 * far) + 0.65 * far * np.clip((c_true / shade) ** 0.22 * (0.35 * shade + 0.65 * colour.mean(-1, keepdims=True)) * 1.15, 0, 0.9)
# the harder rock goes dark with lichen where the rain falls on it, on tips and shoulders, and in streaks below
old = top * smooth(-0.5, 0.9, rough(x, y, 24, 105, 3, 0.7) + 1.3 * smooth(2.2, 0.6, slope))
colour = colour * (1 - 0.30 * old * (1 - lush))[..., None]
weather = smooth(-0.2, 1.4, rough(x, y, 17, 107, 4, 0.75) + 0.6 * rough(x, zz, 9, 108, 3)) * hold * (1 - top)
colour = colour * (1 - 0.26 * weather)[..., None]  # gray crusts on the pale rock too
rill = smooth(1.2, 3.0, wet) * smooth(0.3, 0.8, slope)
colour = colour * (1 - 0.32 * rill)[..., None]
bed = smooth(2.7, 3.7, wet) * flat  # where water runs after rain, the ground is pale and bare
colour = colour + (np.array((0.46, 0.385, 0.32), "f4") - colour) * (0.75 * bed)[..., None]
colour = colour * (1 - 0.93 * hole)[..., None]
fields = [("hole", hole), ("warm", warm), ("red", colour[..., 0]), ("green", colour[..., 1]), ("blue", colour[..., 2]), ("top", top * hold), ("hold", hold), ("grown", lush), ("far", smooth(500, 2200, y))]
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
loose = q.mix(0.4, skin("gravelly_sand", 6.0), skin("aerial_grass_rock", 60.0, 0.3))
look = q.mix(q.number("hold"), q.mix(0.55, (1, 1, 1), loose), q.mix(q.number("top"), soft, hard))
body = q.mix(1.0, tint, look, "MULTIPLY")
# thin beds, straight through everything, faint
beds = q.ramp(q.noise((60, 60, 3.4), 6, 0.62, 5, 0.5), 0.34, 0.66, 0.88, 1.10)
body = q.mix(q.number("hold"), body, q.mix(1.0, body, beds, "MULTIPLY"))
drip = q.ramp(q.noise((1.6, 1.6, 26), 4, 0.65, 7), 0.42, 0.66, 1.06, 0.74)
body = q.mix(q.sum("MULTIPLY", 0.8, q.number("hold")), body, q.mix(1.0, body, drip, "MULTIPLY"))
turf = q.ramp(q.noise(1.1, 5, 0.8, 9), 0.30, 0.70, 0.62, 1.42)
body = q.mix(q.number("grown"), body, q.mix(1.0, body, turf, "MULTIPLY"))
pits = q.sum("MULTIPLY", q.number("top"), q.sum("ADD", q.sum("MULTIPLY", 0.9, q.scan("rock_pitted_mossy", "disp", 7.0, 0.4)), q.sum("MULTIPLY", 2.2, q.scan("rock_face_03", "disp", 19.0))))
fine_ = q.sum("ADD", q.sum("MULTIPLY", 0.5, q.noise(0.9, 5, 0.75, 3)), q.sum("MULTIPLY", 0.35, q.noise((30, 30, 2.4), 5, 0.6, 5, 0.5)))
q.finish(body, q.sum("ADD", pits, fine_), 0.95, 0.9, 1.0)
ground.data.materials.append(q.m)
if light == "night":  # lamps in some of them
    q.set(Emission_Color=(1.0, 0.50, 0.16, 1), Emission_Strength=q.sum("MULTIPLY", q.number("warm"), 7.0))
    q.m.cycles.emission_sampling = "NONE"
    for k, spot in enumerate(lamps):
        glow = bpy.data.lights.new(f"lamp {k}", "POINT")
        glow.energy, glow.color, glow.shadow_soft_size = 400, (1, 0.55, 0.22), 0.4
        o = bpy.data.objects.new(glow.name, glow)
        o.location = [float(v) for v in spot]
        bpy.context.scene.collection.objects.link(o)

# ---- beyond: the plain and the ridges to the horizon, as measured
b = np.concatenate([np.geomspace(FAR * 0.985, 12000, int(420 * fine)), np.geomspace(12050, 29000, int(420 * fine))])
b, a = np.meshgrid(b, np.linspace(-1, 1, int(1300 * fine)) * WIDE, indexing="ij")
a = a * b
c = seen(a, b)
c = np.clip((np.maximum(c, 0.02) / np.maximum(c.mean(-1, keepdims=True), 0.03)) ** 0.15 * (0.5 * c.mean(-1, keepdims=True) + 0.13), 0.02, 0.8)
beyond = h.sheet("beyond", np.stack([a, b, true(a, b) - (a * a + b * b) / 14.9e6 + 4 * rough(a, b, 300, 171, 3) - 5 * smooth(FAR * 1.05, FAR, b)], -1), [(k, c[..., i]) for i, k in enumerate(("red", "green", "blue"))])
w = h.Paint("beyond")
w.finish(w.node("ShaderNodeCombineColor", w.number("red"), w.number("green"), w.number("blue")).outputs[0], w.noise(60, 4, 0.7, 2), 0.95, 0.5, 8.0)
beyond.data.materials.append(w.m)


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
    for way_, off_, from_, to_ in ((0.0936, 0.007, 410, 760), (0.1842, 0.005, 330, 520)):  # these stood just behind a tip and seemed to grow on it
        size = np.where((np.abs(a / b - way_) < off_) & (b > from_) & (b < to_), 0.01, size)
    print(name, len(a), flush=True)
    if not len(a):
        return
    o = kit.scatter(name, kinds, np.stack([a, b, high - sink * size - (a * a + b * b) / 14.9e6], -1), size, [1] * len(kinds), lean)
    grown = np.stack([size * rng.uniform(*wide, len(a)), size * rng.uniform(*wide, len(a)), size], -1)
    o.data.attributes["size"].data.foreach_set("vector", grown.astype("f4").ravel())
    o.data.attributes.new("tone", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", tones.astype("f4").ravel())


def tints(n, *colours, stray=0.16):
    pick = np.array(colours, "f4")[rng.integers(0, len(colours), n)]
    return pick * np.exp(rng.normal(0, stray, n))[:, None]


# ---- stones: blocks fallen from the cones, lying at their feet; and here and there a dark slab of the old lava that still caps one
pieces = [o for k in (2, 3, 4, 5, 6) for o in m.stones(f"namaqualand_boulder_0{k}")]
dark = [o for k in (2, 4, 5) for o in m.stones(f"namaqualand_boulder_0{k}")]
for stones_, body_ in ((pieces, (0.44, 0.36, 0.315)), (dark, (0.125, 0.108, 0.098))):
    for mat in {k for o in stones_ for k in o.data.materials}:
        v = h.Paint("", mat)
        old_ = v.body.inputs["Base Color"].links[0].from_socket
        gray = v.node("ShaderNodeRGBToBW", old_).outputs[0]
        own_ = v.node("ShaderNodeObjectInfo").outputs["Random"]
        v.set(Base_Color=v.mix(1.0, v.sum("MULTIPLY", v.sum("ADD", 0.45, v.sum("MULTIPLY", gray, 2.6)), v.sum("ADD", 0.75, v.sum("MULTIPLY", own_, 0.5))), body_, "MULTIPLY"))


def lay_down(name, kinds, a, b, size, sink, flat_=0.8, lean=0.25, look=None):
    high = stands_at(a, b) if look is None else look
    o = kit.scatter(name, kinds, np.stack([a, b, high - sink * size - (a * a + b * b) / 14.9e6], -1), size, [1] * len(kinds), lean)
    o.data.attributes["size"].data.foreach_set("vector", np.stack([size * rng.uniform(0.8, 1.2, len(a)), size * rng.uniform(0.7, 1.1, len(a)), size * flat_], -1).astype("f4").ravel())


around = field(gaussian_filter(stands, 9 * fine))
a, b = m.places(150, 1100, 2.1, HALF, 5)
ok = rng.uniform(size=len(a)) < 0.62 * smooth(0.02, 0.30, around(a, b)) * smooth(1.0, 0.55, tilt_at(a, b)) * (cone_at(a, b) < 0.4) * smooth(-0.6, 1.2, rough(a, b, 30, 151, 3)) + 0.012 * smooth(-0.3, 1.5, rough(a, b, 40, 153, 3))
a, b = a[ok], b[ok]
lay_down("rubble", pieces, a, b, np.clip(rng.lognormal(math.log(0.55), 0.62, len(a)), 0.2, 4.0), 0.22)
caps = [(a, b, t) for a, b, t, wd, k, sharp in spots if not sharp and t > 9 and np.random.default_rng(int(a * 7) % 9973).uniform() < 0.30]
a, b, t = np.array(caps).T
tops = np.max([stands_at(a + dx, b + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)], 0)
lay_down("caps", dark, a, b, np.clip(t * 0.26, 2.2, 6.5), 0.25, 0.55, 0.12, tops)

if h.ONLY != "land":
    woods = orchard.trees()
    # apricots: in small gardens on level ground, in crooked rows, no two the same age; some stand alone among the cones
    gx, gy = m.places(170, 1500, 42.0, HALF, 10)
    keep = 0.60 * np.exp(-(((gy - 500) / 210) ** 2)) + 0.17 > rng.uniform(size=len(gx))
    plots = [m.places(150, 2600, 6.0, HALF, 10)]
    lone = rng.uniform(size=len(plots[0][0])) < 0.030
    plots = [(plots[0][0][lone], plots[0][1][lone])]
    for cx, cy in zip(gx[keep], gy[keep]):  # each garden has its own rows, set by eye two generations ago; trees have died since
        turn_, long_, wide_, step_ = rng.uniform(0, math.pi), rng.uniform(16, 34), rng.uniform(12, 26), rng.uniform(5.6, 7.6)
        p_, q_ = np.meshgrid(np.arange(-long_, long_, step_), np.arange(-wide_, wide_, step_ * rng.uniform(0.9, 1.2)))
        p_, q_ = p_.ravel(), q_.ravel()
        p_, q_ = p_ + rng.normal(0, 0.55, len(p_)), q_ + rng.normal(0, 0.55, len(q_)) + 1.6 * np.sin(p_ / 13 + turn_)
        alive = (rng.uniform(size=len(p_)) < 0.80) & ((p_ / long_) ** 4 + (q_ / wide_) ** 4 < rng.uniform(0.5, 1.2, len(p_)))
        plots.append((cx + p_[alive] * math.cos(turn_) - q_[alive] * math.sin(turn_), cy + p_[alive] * math.sin(turn_) + q_[alive] * math.cos(turn_)))
    a, b = (np.concatenate(v) for v in zip(*plots))
    ok = (b > 150) & (np.abs(a / b) < WIDE)
    a, b = a[ok], b[ok]
    ok = rng.uniform(size=len(a)) < smooth(0.40, 0.22, tilt_at(a, b)) * (cone_at(a, b) < 0.08) * (stands_at(a, b) < 45)
    a, b = a[ok], b[ok]
    kind = rng.uniform(size=len(a)) + 0.12 * rough(a, b, 60, 133, 2)
    size = np.clip(rng.lognormal(math.log(4.3), 0.26, len(a)), 1.8, 6.4)
    for name, low_, high_, tone in (("blossom", -9, 0.70, ((0.83, 0.785, 0.77), (0.82, 0.735, 0.735), (0.85, 0.82, 0.80), (0.79, 0.66, 0.67))),
                                    ("leafed", 0.70, 0.86, ((0.16, 0.21, 0.06), (0.21, 0.24, 0.08), (0.13, 0.16, 0.07))), ("bare", 0.86, 9, ((0.16, 0.13, 0.08),))):
        k = (kind >= low_) & (kind < high_)
        planted(name, woods[name], a[k], b[k], size[k], tints(k.sum(), *tone), (0.85, 1.35), 0.03, 0.07)
    # poplars where water is near: a few together, never a fence
    a, b = m.places(390, 2600, 6.5, HALF, 10)
    ok = rng.uniform(size=len(a)) < 0.45 * smooth(1.25, 1.9, rough(a, b, 80, 137, 2)) * (stands_at(a, b) < 45) * smooth(0.35, 0.15, tilt_at(a, b)) * (cone_at(a, b) < 0.1)
    a, b = a[ok], b[ok]
    planted("poplars", woods["poplar"], a, b, np.clip(rng.lognormal(math.log(7.5), 0.28, len(a)), 3.5, 11.5), tints(len(a), (0.22, 0.25, 0.10), (0.26, 0.26, 0.12), (0.18, 0.21, 0.09)), (0.8, 1.4), 0.02, 0.03)
    # bushes: in the gullies, at the foot of the cones, on every ledge that holds a little soil
    low_ones = shrubs.shrubs("bush", 14, 420, 0.16)
    for start_, end_, apart, big in ((150, 420, 1.5, 0.45), (150, 700, 2.4, 0.8), (700, 1900, 4.6, 1.2), (1900, 4200, 12.0, 2.4)):
        a, b = m.places(start_, end_, apart, HALF, 6)
        thick = 0.42 * smooth(-0.5, 1.3, rough(a, b, 45, 141, 4, 0.75)) + 0.25 * smooth(2.2, 3.4, wet_at(a, b))
        ok = rng.uniform(size=len(a)) < thick * smooth(0.95, 0.45, tilt_at(a, b)) * (cone_at(a, b) < 0.3)
        a, b = a[ok], b[ok]
        planted(f"bushes {start_}", low_ones, a, b, np.clip(rng.lognormal(math.log(0.75), 0.45, len(a)), 0.25, 2.4) * big, tints(len(a), (0.115, 0.125, 0.055), (0.150, 0.130, 0.070), (0.085, 0.105, 0.045), (0.19, 0.16, 0.10), (0.17, 0.115, 0.075), stray=0.25), (0.9, 1.6), 0.08)

if light == "mask":  # what grows, white, everything else black: for plate.py's $PLACE_MASK (only plants sway)
    green = {mat for o in bpy.data.objects if o.type == "MESH" and o.name.split()[0] in ("apricot", "leafed", "bare", "poplar", "bush") for mat in o.data.materials if mat}
    for mat in bpy.data.materials:
        if not mat.node_tree:
            continue
        new = mat.node_tree.nodes.new("ShaderNodeEmission")
        new.inputs[0].default_value = (1, 1, 1, 1) if mat in green else (0, 0, 0, 1)
        end = next(k for k in mat.node_tree.nodes if k.type == "OUTPUT_MATERIAL")
        mat.node_tree.links.new(new.outputs[0], end.inputs[0])
        mat.cycles.emission_sampling = "NONE"
    bpy.context.scene.world = bpy.data.worlds.new("dark")
    bpy.context.scene.world.color = (0, 0, 0)
    m.shoot(out, width, height, samples, EYE, PITCH, HALF)
    sys.exit()

SKY = os.environ.get("SKY", {"day": "farm_field_turned", "night": "belfast_sunset_puresky"}[light])
if light == "night":
    m.photographed(SKY, 122, 5, 0.9, (1, 0.50, 0.33), float(os.environ.get("AIR", 0.5)), shown=0.8, angle=7)
else:
    m.photographed(SKY, -76, 33, 4.8, (1, 0.925, 0.82), float(os.environ.get("AIR", 0.36)), clouds=-88, angle=0.6)
print("ready", round(time.time() - begun), "s", flush=True)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
