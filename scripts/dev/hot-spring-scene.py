"""The hot spring: a round blue pool in rings of gold, steaming in the morning, from the hill beside it. All of it is
measured: Grand Prismatic Spring, Yellowstone (one metre survey), with the colours an aeroplane saw at half a metre, and
every tree where it stands. The road and the car park are gone, and the river runs by as it did before them.
public/places/hot-spring/CREDITS.md names what it is made of.

    python scripts/dev/deserts-kit.py land hot-spring hot-spring-near; python scripts/dev/deserts-truth.py hot-spring
    python scripts/dev/places/assets.py 4k aerial_grass_rock sandy_gravel_02 rock_face_03; python scripts/dev/places/assets.py 1k fir_tree_01
    python scripts/dev/places/assets.py 2k kloppenheim_05_puresky rogland_moonlit_night
    for l in day night; do python scripts/dev/hot-spring-scene.py $l /tmp/spring/hot-spring-$l.exr 2560 1600 192; done
"""
import importlib
import os
import sys

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert = importlib.import_module("deserts-kit")
truth = importlib.import_module("deserts-truth")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = map(float, os.environ.get("VIEW", "34:-7.5:20").split(":"))
kit.start()
SPRING = (512858.0, 4930204.0)
land = desert.Land("hot-spring", 512640, 4930025, 51)
r = np.random.default_rng(8)

# ---- the photograph from the air, without the road, and without the trees, which will stand on it instead
WEST, _, _, NORTH, _, DOT = truth.FLOWN["hot-spring"]
air = truth.flown("hot-spring")
side = len(air)
paint = lambda points: (np.array(points, "f4") * side / 1600).round().astype("i4").reshape(-1, 1, 2)
made = np.zeros((side, side), "u1")  # what people built
lines = lambda mask, points, wide: cv2.polylines(mask, [paint(points)], False, 1, int(wide * side / 1600))
lines(made, [(1600, 1225), (1440, 1100), (1340, 1020), (1240, 920), (1150, 800), (1070, 700), (1022, 600), (1006, 500), (1014, 400), (1048, 325), (1098, 260), (1220, 160), (1380, 80), (1560, 5)], 36)
lines(made, [(1050, 300), (1105, 212), (1180, 160)], 44)
cv2.fillPoly(made, [paint([(1100, 220), (985, 220), (925, 300), (900, 400), (900, 480), (945, 510), (990, 495), (985, 400), (1000, 300)])], 1)
lines(made, [(970, 490), (970, 545), (900, 592), (872, 570)], 12)
for walk in ([(703, 726), (731, 811), (771, 826), (800, 851), (829, 877), (851, 874)], [(600, 713), (700, 722), (834, 721), (832, 765), (857, 792), (897, 799)], [(883, 577), (884, 651), (857, 703), (831, 726), (834, 771)]):
    lines(made, walk, 6)
bed = np.zeros((side, side), "u1")
lines(bed, [(640, 0), (620, 100), (650, 190), (700, 270), (780, 340), (850, 400), (880, 480), (940, 570), (1010, 680), (1090, 780), (1130, 860), (1200, 960), (1290, 1050), (1370, 1130), (1440, 1200), (1510, 1270), (1525, 1350), (1560, 1430), (1600, 1470)], 66)
gray = air @ np.array((0.21, 0.72, 0.07), "f4")
lush = (air[..., 1] - 0.5 * (air[..., 0] + air[..., 2])) / (gray + 0.02)
river = cv2.morphologyEx(((gray < 0.10) & (lush < 0.16) & (bed > 0)).astype("u1"), cv2.MORPH_CLOSE, np.ones((15, 15), "u1"))
river = cv2.morphologyEx(river, cv2.MORPH_OPEN, np.ones((9, 9), "u1")) > 0
dark = np.clip((0.135 - gray) / 0.07, 0, 1) * np.clip((lush - 0.05) / 0.12, 0, 1) * ~river
crown = gaussian_filter(dark, 2.0)
# on the white crust what is dark is a mat or a runnel, not a pine, unless it is a pine's own green
white = cv2.GaussianBlur((gray > 0.36).astype("f4"), (0, 0), 14)
crown = crown * np.clip(1.25 - 2.6 * white + 2.0 * np.clip(gaussian_filter(lush, 2.0) - 0.16, 0, 0.4), 0, 1)
tops = (crown == maximum_filter(crown, 7)) & (crown > 0.20) & (white < 0.42) & (made == 0)
rows, cols = np.nonzero(tops)
trees = np.stack([WEST + (cols + 0.5) * DOT, NORTH - (rows + 0.5) * DOT], -1)
spread = gaussian_filter(dark, 5)[rows, cols]
print(len(trees), "trees stand there", flush=True)
hide = ~river * np.maximum(cv2.dilate((dark > 0.12).astype("u1"), np.ones((9, 9), "u1")), made).astype("f4")
keep = (1 - hide)[..., None]
filled, weight = np.zeros_like(air), np.zeros((side, side, 1), "f4") + 1e-6
for wide in (4, 12, 40, 120):  # from what lies nearest round each gap
    part, much = cv2.GaussianBlur(air * keep, (0, 0), wide), cv2.GaussianBlur(keep[..., 0], (0, 0), wide)[..., None]
    share = np.clip(1 - weight, 0, 1) * np.clip(much * 6, 0, 1)
    filled += share * part / np.maximum(much, 1e-4)
    weight += share
soft_hide = cv2.GaussianBlur(hide, (0, 0), 1.2)[..., None]
bare = air * (1 - soft_hide) + filled / weight * soft_hide
bare *= 1 + 0.08 * soft_hide * np.clip(cv2.GaussianBlur(r.normal(size=(side, side)).astype("f4"), (0, 0), 1.3) * 3, -1, 1)[..., None]


wide_blue = cv2.dilate(cv2.GaussianBlur(np.clip((air[..., 2] - air[..., 0]) / (air.sum(-1) + 0.05) * 9 - 0.6, 0, 1), (0, 0), 3), np.ones((9, 9), "u1"))


def dry_land(x, y):
    """Nothing grows in hot water: true where neither a pool nor its rim lies."""
    e, n = land.spot(np.asarray(x, "f8"), np.asarray(y, "f8"))
    return (seen(wide_blue, x, y) < 0.04) & (np.hypot(e - SPRING[0], n - SPRING[1]) > 92)


def seen(field, x, y, order=1):
    e, n = land.spot(np.asarray(x, "f8"), np.asarray(y, "f8"))
    return map_coordinates(field, [(NORTH - n) / DOT - 0.5, (e - WEST) / DOT - 0.5], order=order, mode="constant", cval=0)


# ---- the land
fine = 1.25 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.r_[np.geomspace(4, 120, int(250 * fine))[:-1], np.arange(120, 640, 0.30 / fine), np.geomspace(640, 15000, int(900 * fine))]
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(2200 * fine)), indexing="ij")
x = across * (y * 0.42 + 6)
z = land.at(x, y)
e, n = land.spot(x, y)
from_spring = np.hypot(e - SPRING[0], n - SPRING[1])
turn = np.arctan2(n - SPRING[1], e - SPRING[0])
inside = np.clip(np.minimum.reduce([e - WEST, WEST + side * DOT - e, n - NORTH + side * DOT, NORTH - n]) / 90, 0, 1)
# the photograph is sharp to half a metre; below that its edges fray, as the living mats' edges do
fray = desert.soft((1024, 1024), 1.6, 12)
wobble = lambda k, metres: map_coordinates(fray, [y / metres * 4 % 1024 + k, x / metres * 4 % 1024], order=1, mode="grid-wrap")
close = np.clip((620 - y) / 200, 0, 1)
wet_blue = np.clip((bare[..., 2] - bare[..., 0]) / (bare.sum(-1) + 0.05) * 9 - 0.6, 0, 1)
wet_blue = cv2.GaussianBlur(wet_blue, (0, 0), 1.5)[..., None]
bare = bare * (1 - wet_blue) + cv2.GaussianBlur(bare, (0, 0), 5) * wet_blue  # deep water has no grain
fx_, fy_ = (0.42 * wobble(k, 1.1) + 0.20 * wobble(k + 50, 0.42) for k in (0, 300))
still = np.clip(1 - 1.5 * seen(wet_blue[..., 0], x, y), 0, 1)
fx_, fy_ = fx_ * still, fy_ * still
bare = np.clip(bare + 0.9 * (bare - cv2.GaussianBlur(bare, (0, 0), 2.2)), 0.004, 0.95)
near = np.stack([seen(bare[..., k], x + fx_ * close, y + fy_ * close, 3 if width > 1500 else 1) for k in range(3)], -1)
far = truth.Seen("hot-spring")
colour = far.colour(land, x, y) * (1 - inside[..., None]) + near * inside[..., None]
light_ = colour @ np.array((0.21, 0.72, 0.07))
strong = (colour.max(-1) - colour.min(-1)) / (colour.max(-1) + 0.02)
blue = np.clip((colour[..., 2] - colour[..., 0]) / (light_ + 0.02) * 2.2 - 0.25, 0, 1) * inside
pool = np.clip(blue * 1.6, 0, 1) * (np.hypot(e - 512980, n - 4930360) < 90) + np.clip((58 - from_spring) / 3, 0, 1) * np.clip(blue * 2, 0, 1)
pool = np.clip(pool, 0, 1)
stream = np.clip(seen(gaussian_filter(river.astype("f4"), 2), x, y) * 1.6 - 0.3, 0, 1)
crust = np.clip((light_ - 0.20) / 0.14 + strong * 1.4 - 0.6, 0, 1) * inside  # white sinter and the living mats on it
# the hot water runs out over the crust in threads, finer than any photograph from the air can show
threads = desert.soft((1024, 1024), 2.2, 5)
bend = 0.10 * map_coordinates(threads, [y / 3 % 1024, x / 3 % 1024], order=1, mode="grid-wrap")  # they wander, and never run like combed hair
run = map_coordinates(threads, [(turn + bend) / np.pi * 512 % 1024, from_spring * 1.1 % 1024], order=1, mode="grid-wrap")
veins = map_coordinates(threads, [y * 2.2 % 1024, x * 2.2 % 1024], order=1, mode="grid-wrap") * 0.6 + 0.4 * map_coordinates(threads, [y * 6 % 1024, x * 6 % 1024], order=1, mode="grid-wrap")
mats = crust * (1 - pool) * np.clip(strong * 3 - 0.5, 0, 1) * np.clip((230 - from_spring) / 80, 0, 1)
detail = mats * (0.09 * run + 0.13 * veins) + crust * (1 - mats) * 0.035 * veins
colour = np.clip(colour * (1 + detail)[..., None] * (1 + mats * 0.10 * np.clip(run, -1, 1))[..., None] ** np.array((0.0, 1.0, 2.5)), 0.004, 0.9)
z = z + crust * (1 - pool) * 0.02 * veins - 0.25 * stream
ground = desert.sheet("ground", x, y, z, [("true", colour), ("pool", np.maximum(pool, stream)), ("wet", np.clip(mats * 1.2 + 0.8 * crust * np.clip((330 - from_spring) / 150, 0, 1), 0, 1) * (1 - pool)), ("crust", crust), ("deep", pool)])

p = desert.Paint("ground")
base = p.colour("true")
wall = p.ramp(p.node("SeparateXYZ", p.node("NewGeometry").outputs["Normal"]).outputs[2], (0.72, 1.0), (0.86, 0.0))
stone = p.mix(1.0, p.shade(p.scan("rock_face_03", "diff", 26, 0.3, True), 0.49, 0.6, 1.0), p.mix(0.5, base, (0.50, 0.49, 0.46)), "OVERLAY")
stone = p.shade(stone, 0.5, 0.35, 1.0)
base = p.mix(wall, base, stone)
grass = p.ramp(p.shade(p.scan("aerial_grass_rock", "diff", 24, 0.4), 0.5, 0.0, 1.0), (0.05, 0.45), (0.40, 1.45))
grit = p.ramp(p.shade(p.scan("sandy_gravel_02", "diff", 5, 0.4), 0.5, 0.0, 1.0), (0.10, 0.74), (0.45, 1.14))
plates = p.ramp(p.shade(p.scan("dry_ground_rocks", "diff", 17, 0.9), 0.5, 0.0, 1.0), (0.10, 0.78), (0.50, 1.14))  # the crust lies in broken sheets
grit = p.mix(1.0, grit, plates, "MULTIPLY")
dry = p.mix(1.0, base, p.mix(p.number("crust"), grass, grit), "MULTIPLY")
speck = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])  # tufts, pebbles, cracks: finer than any aeroplane sees
speck.inputs["Scale"].default_value, speck.inputs["Detail"].default_value, speck.inputs["Roughness"].default_value = 0.55, 8.0, 0.86
rubble = p.mix(p.number("crust"), p.ramp(speck.outputs[0], (0.36, 0.45), (0.50, 1.0), (0.64, 1.45)), p.ramp(speck.outputs[0], (0.36, 0.68), (0.50, 1.0), (0.64, 1.22)))
dry = p.mix(1.0, dry, rubble, "MULTIPLY")
p.put(p.mix(p.number("pool"), dry, base), p.body.inputs["Base Color"])
film = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
film.inputs["Scale"].default_value, film.inputs["Detail"].default_value = 0.45, 6.0
damp = p.sum("MULTIPLY", p.number("wet"), p.ramp(film.outputs[0], (0.44, 0.0), (0.58, 0.85)))
p.put(p.mix(p.number("pool"), p.mix(damp, (0.9, 0.9, 0.9), (0.16, 0.16, 0.16)), (0.03, 0.03, 0.03)), p.body.inputs["Roughness"])
p.body.inputs["Specular IOR Level"].default_value = 0.5
wave = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
wave.inputs["Scale"].default_value, wave.inputs["Detail"].default_value = 1.1, 4.0
rough = p.bump(speck.outputs[0], 0.7, p.sum("SUBTRACT", 1.0, p.number("pool")))
rough = p.bump(p.scan("aerial_grass_rock", "disp", 24, 0.4), 0.5, p.sum("SUBTRACT", 1.0, p.sum("MAXIMUM", p.number("crust"), p.number("pool"))), rough)
p.put(p.bump(wave.outputs[0], 0.012, p.number("pool"), rough), p.body.inputs["Normal"])
ground.data.materials.append(p.m)

def log(k):
    """A fallen trunk, ten metres long, with the stubs of its branches."""
    import bpy

    own = np.random.default_rng(k)
    t = np.linspace(0, 1, 9)
    path = np.stack([t * 10 - 5, np.cumsum(own.normal(0, 0.05, 9)), 0.10 + 0.10 * own.uniform(size=9)], -1)
    limb = importlib.import_module("deserts-quiver").limb
    parts = [limb(path, np.linspace(0.16, 0.05, 9))]
    for _ in range(9):
        a = own.integers(2, 8)
        way = own.normal(size=3) * [0.5, 1, 1]
        parts.append(limb(path[a] + np.linspace(0, 1, 3)[:, None] * way * 0.8, np.array([0.03, 0.02, 0.008])))
    base, points, faces = 0, [], []
    for q, f in parts:
        points.append(q), faces.append(f + base)
        base += len(q)
    m = bpy.data.meshes.new(f"log {k}")
    m.from_pydata(np.concatenate(points).tolist(), [], np.concatenate(faces).tolist())
    silver = desert.Paint("log")
    silver.put((0.42, 0.40, 0.37, 1) if k % 2 else (0.33, 0.29, 0.25, 1), silver.body.inputs["Base Color"])
    m.materials.append(silver.m)
    return bpy.data.objects.new(f"log {k}", m)


# ---- the trees: lodgepole pines, each where the photograph has one, and beyond it as thick as the satellite says
firs = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD2" for k in "abc"])
s, c = np.sin(land.turn), np.cos(land.turn)
de, dn = trees[:, 0] - land.e, trees[:, 1] - land.n
tx, ty = de * c - dn * s, de * s + dn * c
ok = (ty > 14) & (np.abs(tx) < ty * 0.55 + 12)
tall = 0.34 + 0.42 * r.uniform(size=len(tx)) ** 1.5 + 0.10 * np.clip(spread * 2, 0, 1)
alone = np.hypot(trees[:, 0] - SPRING[0], trees[:, 1] - SPRING[1])
ok &= (alone > 95) & dry_land(tx, ty)
kit.scatter("pines", firs, np.stack([tx, ty, land.at(tx, ty) - 0.2], -1)[ok], tall[ok], [1, 1, 1], 0.03)
fy = np.sqrt(r.uniform(300**2, 14000**2, 1500000))
fx = r.uniform(-1, 1, len(fy)) * fy * 0.53
e, n = land.spot(fx, fy)
out_ = np.clip(1 - np.minimum.reduce([e - WEST, WEST + side * DOT - e, n - NORTH + side * DOT, NORTH - n]) / 40, 0, 1)
patch = desert.map_coordinates(desert.soft((512, 512), 12, 3), [fy / 7 % 512, fx / 7 % 512], order=1, mode="grid-wrap")
woods = np.clip((far.leafy(land, fx, fy) - 0.42) / 0.22 + 0.2 * patch, 0, 1) * out_ * np.clip(3500 / fy, 0.15, 1)
ok = r.uniform(size=len(fy)) < woods
grown = 0.45 + 0.5 * r.uniform(size=ok.sum())
kit.scatter("woods", firs, np.stack([fx, fy, land.at(fx, fy) - 0.3], -1)[ok], grown * np.clip(fy[ok] / 5000, 1, 1.8), [1, 1, 1], 0.03)
# the fire of 1988 left its trunks lying all over the slopes, silver by now, and young pines among them
i = r.choice(len(trees), 9000)
lx, ly = trees[i, 0] + r.normal(0, 7, len(i)), trees[i, 1] + r.normal(0, 7, len(i))
de, dn = lx - land.e, ly - land.n
lx, ly = de * c - dn * s, de * s + dn * c
ok = (ly > 60) & (ly < 1100) & (seen(white, lx, ly) < 0.25) & dry_land(lx, ly)
kit.scatter("logs", [log(k) for k in range(5)], np.stack([lx, ly, land.at(lx, ly) + 0.12], -1)[ok], 0.6 + 0.7 * r.uniform(size=ok.sum()), [1] * 5, 0.05)
# sage and young growth between the pines
brush = importlib.import_module("deserts-brush")
by = np.sqrt(r.uniform(90**2, 1300**2, 260000))
bx = r.uniform(-1, 1, len(by)) * (by * 0.42 + 4)
thick = desert.map_coordinates(desert.soft((512, 512), 9, 44), [by / 2.4 % 512, bx / 2.4 % 512], order=1, mode="grid-wrap")
ok = dry_land(bx, by) & (seen(white, bx, by) < 0.12) & (seen(river.astype("f4"), bx, by) < 0.05) & (r.uniform(size=len(by)) < np.clip(0.30 + 0.30 * thick, 0.03, 1))
kit.scatter("sage", brush.grow("sage", 5, seed=3) + brush.grow("ricegrass", 4, seed=4) + brush.grow("rabbitbrush", 4, seed=5), np.stack([bx, by, land.at(bx, by) - 0.03], -1)[ok], 0.5 + 1.1 * r.uniform(size=ok.sum()) ** 1.7, [1.2] * 5 + [1.5] * 4 + [0.8] * 4, 0.1)
# where the road was
my, mx = np.nonzero(made)
i = r.choice(len(my), 900)
e, n = WEST + (mx[i] + r.uniform(size=900)) * DOT, NORTH - (my[i] + r.uniform(size=900)) * DOT
de, dn = e - land.e, n - land.n
tx, ty = de * c - dn * s, de * s + dn * c
ok = dry_land(tx, ty) & (seen(white, tx, ty) < 0.25)  # and none on the crust, where only the boardwalk was
kit.scatter("pines on the road", firs, np.stack([tx, ty, land.at(tx, ty) - 0.2], -1)[ok], 0.3 + 0.45 * r.uniform(size=ok.sum()), [1, 1, 1], 0.03)

if light == "night":
    desert.sky("rogland_moonlit_night", 118, 34, 3.2, (0.72, 0.87, 1.0), 0.30, soft=0.008, tint=(0.75, 0.95, 1.2))
else:
    desert.sky("kloppenheim_05_puresky", 118, 38, 7.0, (1, 0.93, 0.83), 0.85, soft=0.0093)
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
