"""The white desert of western Egypt from a rise of chalk: a wide white pavement with ochre sand blown between, tall chalk rocks
standing free on it out to the horizon, the pale edge of the depression behind. Day: a low sun under high cirrus. Evening:
the last apricot light on the tips, blue shade below. Rocks and floor are shaped here (deserts-chalk.py) with the relief
of scanned cliffs and ground (Poly Haven, CC0); public/places/chalk-desert/CREDITS.md names them all.

    scripts/dev/places/cloud.sh draw <day|night> <name> scripts/dev/chalk-desert-scene.py 2560 1600 192
"""
import importlib
import math
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert, chalky = importlib.import_module("deserts-kit"), importlib.import_module("deserts-chalk")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = map(float, os.environ.get("VIEW", "17:-6.6:26").split(":"))
SPREAD = math.tan(math.radians(HALF)) * 1.10
kit.start()
r = np.random.default_rng(71)
slow = desert.soft((1024, 1024), 11, 3)
take = lambda f, m, x, y, k=0: desert.map_coordinates(f, [np.asarray(y) / m % len(f) + k, np.asarray(x) / m % len(f)], order=1, mode="grid-wrap")
WIND = 0.35  # radians: the sand runs to the right and a little away
# x, y, kind, seed, tall, turn: no two alike
STAND = [
    (-29, 74, "mushroom", 3, 9.0, 0.3), (39, 92, "leaning", 5, 11.0, 0.0), (10, 138, "column", 11, 13.0, 1.0), (-68, 146, "lump", 14, 8.5, 2.0),
    (-24, 196, "mushroom", 21, 10.0, 4.0), (48, 188, "tent", 8, 9.0, 2.2), (84, 238, "column", 62, 25.0, 0.8), (27, 262, "table", 31, 9.0, 0.5),
    (-104, 238, "mushroom", 17, 26.0, 5.0), (-52, 292, "tent", 25, 20.0, 1.0), (4, 352, "mushroom", 45, 29.0, 3.0), (-148, 372, "table", 47, 19.0, 2.6),
    (92, 412, "mushroom", 52, 31.0, 1.9), (-62, 455, "column", 57, 30.0, 0.4), (206, 430, "lump", 41, 26.0, 0.2),
]


def tile(scan, metres, turn, x, y, size=2048, shift=0.0):
    if scan not in FLOORS:  # flying sand has rubbed the finest edges off
        FLOORS[scan] = gaussian_filter(desert.relief(scan, size), 4, mode="wrap").astype("f4")
    a = FLOORS[scan]
    c, s = math.cos(turn), math.sin(turn)
    k = len(a) / metres
    return desert.map_coordinates(a, [((-x * s + y * c) + shift) * k, ((x * c + y * s) + 1.7 * shift) * k], order=1, mode="grid-wrap")


FLOORS = {}


class Floor:
    """Chalk worn to a ragged pavement (its relief is that of scanned shore rock) and sand that has filled its hollows to one level."""

    def broad(self, x, y):
        far = np.hypot(x, y)
        return 1.5 * take(slow, 5.5, x, y, 200) * np.clip(far / 90, 0.1, 1) + 0.5 * take(slow, 1.4, x, y, 40)

    def chalk(self, x, y):
        wx, wy = x + 2.4 * take(slow, 0.7, x, y, 77), y + 2.4 * take(slow, 0.7, x, y, 555)
        z = 0.70 * tile("coast_land_rocks_01", 61, 0.5, wx, wy) + 0.17 * tile("coast_land_rocks_01", 23.3, 2.1, wx, wy, shift=5) + 0.07 * tile("rock_face_03", 9.1, 1.2, wx, wy)
        top = 0.16 + 0.10 * take(slow, 1.1, x, y, 820)  # planed off by the sand: what stood higher is nearly level now
        z = np.where(z > top, top + (z - top) * 0.15, z)
        for tx, ty, _, _, tall, _ in STAND:  # a low plinth of the same rock below every one of them
            z = z + 0.055 * tall * np.exp(-(((x - tx) ** 2 + (y - ty) ** 2) / (0.75 * tall) ** 2))
        return z

    def level(self, x, y):
        c, s = math.cos(WIND), math.sin(WIND)
        u, v = x * c + y * s, y * c - x * s
        streak = desert.map_coordinates(slow, [v / 0.55 % 1024, u / 2.6 % 1024], order=1, mode="grid-wrap")
        fill = -0.05 + 0.22 * streak + 0.20 * take(slow, 2.9, x, y, 300)
        for tx, ty, _, _, tall, _ in STAND:  # scoured before a rock, a long tail behind it
            du, dv = ((x - tx) * c + (y - ty) * s) / tall, ((y - ty) * c - (x - tx) * s) / tall
            fill = fill + tall * (0.075 * np.exp(-((dv / 0.42) ** 2)) * np.exp(-np.maximum(du - 0.4, 0) / 1.6) * np.clip(0.3 + du, 0, 1) ** 2 - 0.045 * np.exp(-(((du + 0.75) / 0.5) ** 2) - (dv / 0.8) ** 2))
        return fill

    def at(self, x, y):
        x, y = np.atleast_1d(np.asarray(x, "f8")), np.atleast_1d(np.asarray(y, "f8"))
        return self.broad(x, y) + np.maximum(self.chalk(x, y), self.level(x, y)) - (np.hypot(x, y) / 1000) ** 2 * 0.067


land = Floor()
fine = 1.0 if width > 2000 else 0.7 if width > 1200 else 0.5
rows = np.concatenate([np.geomspace(1.75 * EYE, 700, int(2500 * fine)), np.geomspace(703, 6000, int(500 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(2500 * fine)), indexing="ij")
x = across * (y * SPREAD + 4)
broad, chalk, sand = land.broad(x, y), land.chalk(x, y), land.level(x, y)
over = np.clip((sand - chalk) / 0.05, 0, 1)
z = broad + np.maximum(chalk, sand) - (np.hypot(x, y) / 1000) ** 2 * 0.067
ground = desert.sheet("ground", x, y, z, [("sand", over), ("deep", np.clip((sand - chalk) / 0.5, 0, 1)), ("low", np.clip(0.5 + 0.5 * chalk, 0, 1))])
p = desert.Paint("floor", chalky.skin("floor", ground=True))
color = next(l.from_socket for l in p.t.links if l.to_socket == p.body.inputs["Base Color"])
relief = next(l.from_socket for l in p.t.links if l.to_socket == p.body.inputs["Normal"])
color = p.mix(1.0, color, p.ramp(p.number("low"), (0.25, (0.80, 0.71, 0.60)), (0.55, (1.0, 0.99, 0.97))), "MULTIPLY")
drift = p.mix(0.7, p.shade(p.scan("aerial_beach_01", "diff", 9, WIND), 0.5, 0.4, 1.0), (0.60, 0.455, 0.305))
drift = p.mix(1.0, drift, (1.16, 1.17, 1.20), "MULTIPLY")
thin = p.ramp(p.number("deep"), (0.0, 0.72), (0.35, 1.0))  # where it lies thin the chalk shows through
p.put(p.mix(p.sum("MULTIPLY", p.number("sand"), thin), color, drift), p.body.inputs["Base Color"])
# ripples a hand apart, tall in one place, wiped out by a gust in the next
patch = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
patch.inputs["Scale"].default_value, patch.inputs["Detail"].default_value = 0.11, 3.0
strong = p.sum("MULTIPLY", p.number("sand"), p.ramp(patch.outputs[0], (0.38, 0.10), (0.62, 0.95)))
rippled = p.bump(p.ripples("plain", WIND, times=1.25), 0.012, strong, relief)
p.put(p.bump(p.scan("aerial_beach_01", "disp", 23, WIND + 1.5), 0.05, p.number("sand"), rippled), p.body.inputs["Normal"])
ground.data.materials.append(p.m)

# the true edge of the Farafra depression, eight to fifteen kilometres to the north (NASA SRTM), two hundred metres high
measured = desert.Land("chalk-desert", 650400, 3012400, 5)
ridge, across = np.meshgrid(np.concatenate([np.linspace(4200, 18000, int(1500 * fine)), np.linspace(18050, 38000, int(160 * fine))]), np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
fx = across * ridge * SPREAD * 1.04
stands = measured.at(fx, ridge)
steep = np.clip(measured.slope(fx, ridge, 60) / 14, 0, 1)
stands = stands - np.percentile(stands[ridge < 6500], 60) - 2
# thirty metres apart is too coarse for a cliff: gullies and buttresses down its face
gully = lambda m, k: take(slow, m, fx, ridge * 0.35, k)
stands = stands + steep * (16 * gully(26, 90) + 9 * gully(9, 400)) + 1.5 * gully(20, 10)
cliff = desert.sheet("the depression's edge", fx, ridge, stands - (np.hypot(fx, ridge) / 1000) ** 2 * 0.067, [("steep", steep)])
p = desert.Paint("edge")
rock = p.mix(0.55, p.shade(p.scan("marble_cliff_01", "diff", 170, 0.3, True), 0.5, 0.35, 1.3), (0.64, 0.54, 0.42))
p.put(p.mix(p.number("steep"), p.mix(0.5, (0.66, 0.53, 0.39), rock), rock), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 1.0
cliff.data.materials.append(p.m)

cell = lambda far: max(0.030, far * (0.00055 if width > 2000 else 0.0009 if width > 1200 else 0.0012))
for tx, ty, kind, seed, tall, turn in STAND:
    o = chalky.rock(kind, seed, tall, cell(ty), base=-0.4)
    o.location, o.rotation_euler = (tx, ty, float(land.at(tx, ty)[0]) - 0.03 * tall), (0, 0, turn)
    kit.bpy.context.scene.collection.objects.link(o)
KINDS = ["mushroom", "lump", "tent", "column", "table", "lump", "mushroom", "leaning", "tent", "table", "lump", "mushroom", "column", "lump", "table", "tent", "lump", "mushroom"]
sorts = [chalky.rock(k, 100 + i, 8.0, 0.11, base=i % 3) for i, k in enumerate(KINDS)]
n = 15000
ty = np.sqrt(r.uniform(290**2, 5200**2, n))
tx = r.uniform(-1, 1, n) * ty * SPREAD
crowd = np.clip(0.9 * take(slow, 21, tx, ty) - 0.02, 0.03, 1) * np.clip(ty / 1500, 0.35, 1)
away = np.min(np.hypot(tx[:, None] - [s[0] for s in STAND], ty[:, None] - [s[1] for s in STAND]), 1)
ok = (r.uniform(size=n) < crowd) & (away > 26)
size = 0.25 + 1.7 * r.uniform(size=n) ** 2.4 + np.where(r.uniform(size=n) < 0.05, r.uniform(0.8, 2.2, n), 0) * np.clip(ty / 2500, 0, 1)
kit.scatter("rocks far", sorts, np.stack([tx, ty, land.at(tx, ty) - 0.35 * size], -1)[ok], size[ok], [1] * len(sorts), 0.03)

# what has fallen: slabs and blocks at their feet, crumbs over the pavement, iron stones that the wind has left
white = chalky.skin("loose", ground=True)
blocks = [chalky.rock("lump", 200 + k, 1.0, 0.02, base=3 * k) for k in range(3)] + [desert.clod(70 + k, white, 0.35) for k in range(2)]
clods = [desert.clod(50 + k, white, 0.5 + 0.08 * (k % 4)) for k in range(9)]
feet = np.array([[s[0], s[1]] for s in STAND], float)
for (tx, ty), s in zip(feet, STAND):
    desert.feet(f"blocks {s[3]}", blocks + clods, [(tx, ty)], land, 34, 0.34 * s[4], 0.3, 0.20 * s[4], 0.20 * s[4], seed=s[3], lean=0.5)
    desert.feet(f"rubble {s[3]}", clods, [(tx, ty)], land, 900, 0.36 * s[4], 0.04, 0.60, 0.16 * s[4], seed=s[3] + 1, lean=0.6)
bare = lambda x, y: np.clip(3 * (land.chalk(x, y) - land.level(x, y)) + 0.1, 0, 1)
desert.strew("crumbs", clods, land, 420, 26, 220, SPREAD, 0.03, 0.36, 4.0, 0.2, where=bare, seed=1, lean=0.5)
desert.strew("loose blocks", blocks + clods, land, 1.1, 30, 900, SPREAD, 0.3, 1.5, 4.0, 0.25, where=lambda x, y: np.clip(0.3 + 0.6 * take(slow, 1.9, x, y, 700), 0, 1), seed=2, lean=0.35)
dark = desert.Paint("iron")
dark.put((0.060, 0.040, 0.030, 1), dark.body.inputs["Base Color"])
desert.strew("iron stones", [desert.clod(20 + k, dark.m, 0.8) for k in range(4)], land, 160, 26, 130, SPREAD, 0.02, 0.13, 3.0, 0.2, where=lambda x, y: np.clip(0.8 * take(slow, 0.9, x, y, 800) - 0.1, 0, 1), seed=3)

meadow = importlib.import_module("meadows-kit")
if light == "night":
    left, high = 118, 1.3
    meadow.photographed("evening_road_01_puresky", left, high, 4.6, (1, 0.50, 0.27), 0.42, face=float(os.environ.get("FACE", ".97")), shown=0.9, angle=0.6)
    # opposite the sunset: the photograph's white clouds have caught the rose of the last light, the open sky is a deeper blue
    world = kit.bpy.context.scene.world
    p, back = desert.Paint("", world), world.node_tree.nodes["Background"]
    seen = back.inputs[0].links[0].from_socket
    red, _, blue = p.node("SeparateColor", seen).outputs
    p.put(p.mix(1.0, seen, p.ramp(p.sum("DIVIDE", red, blue), (0.50, (0.70, 0.84, 1.10)), (0.72, (1.02, 0.84, 1.00)), (0.95, (1.30, 0.86, 0.86))), "MULTIPLY"), back.inputs[0])
    # what falls into the shade comes from the whole blue dome overhead, not from those clouds
    shown = p.mix(p.node("LightPath").outputs[0], p.mix(1.0, seen, (0.94, 0.94, 1.02), "MULTIPLY"), back.inputs[0].links[0].from_socket)
    p.put(shown, back.inputs[0])
    # the ground has lost the sun: the low land behind us throws its shadow up to the shoulders of the rocks
    a = math.radians(left)
    way, side = np.array([-math.sin(a), math.cos(a)]), np.array([math.cos(a), math.sin(a)])
    u = np.linspace(-4500, 4500, 400)
    crest = 5.0 + 700 * math.tan(math.radians(high)) + 0.8 * np.interp(u, np.linspace(-4500, 4500, 90), desert.soft((90,), 1.0, 4))
    foot = way * 700 + side * u[:, None]
    wall = desert.sheet("behind us", np.stack([foot[:, 0]] * 2), np.stack([foot[:, 1]] * 2), np.stack([crest * 0 - 40, crest]), [])
    wall.visible_camera = wall.visible_diffuse = False
else:
    meadow.photographed(os.environ.get("SKY", "rocky_ridge_puresky"), 78, 16, 7.5, (1, 0.86, 0.70), 0.52, face=float(os.environ.get("FACE", ".80")), shown=1.0, angle=0.5)
desert.forget(globals())
meadow.shoot(out, width, height, samples, EYE, PITCH, HALF)
