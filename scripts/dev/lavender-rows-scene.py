"""Lavender rows at sunset: a field on the plateau of Ferrassieres in Provence, in the second week of July; Mont
Ventoux is only a pale line at the edge. The land's shape and the colours of its fields and woods are the true ones; the lavender is grown in code
(meadows-lavender.py).

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/lavender-rows/CREDITS.md>
    python scripts/dev/places/assets.py 2k dry_ground_rocks red_laterite_soil_stones withered_grass rock_moss_set_01 rock_moss_set_02 castle_wall_slates clay_roof_tiles
    python scripts/dev/places/assets.py 16k qwantani_dusk_2_puresky belfast_sunset_puresky
    python scripts/dev/lavender-rows-scene.py day /tmp/day.exr 2560 1600 128      (then night)
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
lavender = importlib.import_module("meadows-lavender")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 2.0, 1.6, 25.0
kit.start()
land = m.Truth(44.135, 5.475, 262.0, ["31/T/FJ/2025/7/S2A_31TFJ_20250709_0_L2A", "31/T/GJ/2025/7/S2B_31TGJ_20250709_0_L2A"], 24000).unlit(142.1, 64.5)
lump, swell, blot, small = m.soft(12, 3), m.soft(28, 4), m.soft(9, 6), m.soft(5, 7)
ROW, TURN = 1.75, math.radians(8.0)  # metres from row to row, and how far right of the view they run


def ground(x, y):
    """The true plateau; near by, a field's own slow swell, which no satellite sees."""
    r = np.hypot(x, y)
    near = np.exp(-r / 420)
    rise = 7.5 * np.clip((r - 15) / 420, 0, 1) ** 1.25 * np.exp(-((np.clip(r - 435, 0, None) / 500) ** 2))  # it climbs a little, so that the rows lie open to the eye
    return land(x, y) * np.clip((r - 350) / 1200, 0, 1) + rise + near * (m.over(swell, x, y, 420) * 0.45 + m.over(lump, x, y, 30) * 0.03) - BASE


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])


def rows(x, y):
    """Along the rows, and across them, in metres."""
    u, v = y * math.cos(TURN) + x * math.sin(TURN), x * math.cos(TURN) - y * math.sin(TURN)
    return u, v + 0.10 * np.sin(u / 17) + 0.22 * np.sin(u / 61 + 1)


def field(x, y):
    """Above 0: lavender. The first field, then a mown one, then others as far as they can be told apart."""
    u, v = rows(x, y)
    first = np.minimum(330 + 0.10 * v - u, 400)
    second = np.minimum(u - (470 + 0.10 * v), 820 + 0.35 * v - u)
    return np.maximum(first, np.minimum(second, 150 - v))


ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.8, 340, 640), np.geomspace(341, 3000, 420), np.linspace(3010, 23000, 1100)]), np.linspace(-1, 1, 1500), indexing="ij")
side = across * (ahead * 0.52 + 2)
z = ground(side, ahead)
u, v = rows(side, ahead)
bank = 0.5 + 0.5 * np.cos((v / ROW - 0.5) * math.tau)  # the earth is drawn up a little under every row
z += np.where(ahead < 90, 0.07 * bank, 0) * (field(side, ahead) > 0)
turf = m.sheet("land", side, ahead, z, [("near", np.clip(1.25 - ahead / 1500, 0, 1)), ("violet", np.clip(field(side, ahead) / 4, 0, 1)), ("bank", bank), ("far", np.clip(ahead / 300, 0, 1)), ("wood", np.clip((land.leafy(side, ahead) - 0.55) / 0.15, 0, 1)), ("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 900) + 0.16 * m.over(small, side, ahead, 210), 0, 1))])
p = m.Paint("land")
# pale earth, full of limestone
soil = p.mix(p.relief("dry_ground_rocks", 5.1, 1.0), p.tone(p.scan("red_laterite_soil_stones", "diff", 1.9), 0.505, 0.55, 1.15), p.tone(p.scan("dry_ground_rocks", "diff", 2.7, 0.8), 0.5, 0.75, 1.05))
straw = p.mix(0.5, p.scan("withered_grass", "diff", 5), p.scan("withered_grass", "diff", 19, 0.8))
mown = p.mix(1.0, p.mix(0.45, straw, (0.420, 0.310, 0.130, 1)), p.ramp(p.number("blot"), (0.3, 0.78), (0.7, 1.15)), "MULTIPLY")
between = p.mix(p.ramp(p.number("far"), (0.2, 0.0), (0.9, 0.75)), soil, (0.140, 0.095, 0.200, 1))  # far off the rows close up
near = p.mix(p.number("violet"), mown, between)
true = p.tone(p.seen(land), 0.503, 1.15, 1.0)
p.put(p.mix(p.number("near"), true, near), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", p.ramp(p.number("far"), (0.0, 0.9), (0.4, 0.0)))
bump.inputs["Distance"].default_value = 0.04
p.put(p.sum("ADD", p.relief("red_laterite_soil_stones", 1.9), p.relief("dry_ground_rocks", 2.7, 0.8)), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- the lavender, bush by bush, then in lengths of row
colour = lavender.colours(m)
WIDE = math.tan(math.radians(HALF)) * 1.12


def planted(near, far, step):
    """Every plant's place in the rows between two distances, wherever the camera looks."""
    reach = far * WIDE + 4
    k = np.arange(-math.ceil((reach + far * 0.2) / ROW), math.ceil(reach / ROW) + 1) + 0.5
    along = np.arange(0, far * 1.05, step)
    a, b = np.meshgrid(along, k * ROW, indexing="ij")
    a, b = a.ravel(), b.ravel()
    a = a + rng.uniform(-0.22, 0.22, len(a)) * min(step, 0.5)
    b = b - 0.10 * np.sin(a / 17) - 0.22 * np.sin(a / 61 + 1) + rng.normal(0, 0.035, len(a))
    x, y = b * math.cos(TURN) + a * math.sin(TURN), a * math.cos(TURN) - b * math.sin(TURN)
    ok = (y > near) & (y <= far) & (np.abs(x) < y * WIDE + 3) & (field(x, y) > 0)
    return x[ok], y[ok]


for close, near, far, along in ((0, 1.6, 11, 1), (1, 11, 60, 1), (2, 60, 260, 3), (2, 260, 900, 6)):
    x, y = planted(near, far, 0.42 * along)
    vigour = 1.1 * np.clip(1 + 0.10 * m.over(blot, x, y, 70) + 0.07 * m.over(small, x, y, 19) + rng.normal(0, 0.07, len(x)), 0.62, 1.25)
    ok = (rng.uniform(size=len(x)) > 0.018) & m.seen(x, y, ground, EYE, 0.7, 0.3)  # here and there one has died
    x, y, vigour = x[ok], y[ok], vigour[ok]
    print("rows", near, len(x), flush=True)
    at = m.spread(f"lavender {near}", lavender.bushes(m, close, colour, 6 if close < 2 else 4, along), x, y, ground, vigour * (1.0 if along == 1 else 1.06), None, 0.02, 0.0, 0.04)
    if along > 1:
        turn = np.zeros((len(x), 3), "f4")
        turn[:, 2] = math.pi / 2 - TURN + math.pi * rng.integers(0, 2, len(x))
        turn[:, 1] = -np.arctan((ground(x + math.sin(TURN), y + math.cos(TURN)) - ground(x - math.sin(TURN), y - math.cos(TURN))) / 2) * np.where(turn[:, 2] > 3, -1, 1)
        at.data.attributes["turn"].data.foreach_set("vector", turn.ravel())

# ---- weeds and stones between the rows, a rough edge, a mown field
gold = dict(hue=0.495, sat=0.75, value=1.1, through=0.45, straw=(0.44, 0.32, 0.14))
blade, tuft = m.leaves("grass_medium_01", dry=0.55, **gold), m.leaves("grass_medium_02", dry=0.75, **gold)
flat = m.leaves("grass_medium_01", dry=0.85, cut="flat", **gold)
weeds = lambda lod: lambda: [(m.plants("grass_medium_01", rf"01_(large|mid|tall)_._LOD{lod}"), blade, 16, 0.4, 1.2, 0.95), (m.plants("grass_medium_02", r"02_[bcd]$"), tuft, 4, 0.4, 1.0, 0.95), (m.plants("weed_plant_02", "_LOD1"), m.leaves("weed_plant_02", hue=0.49, value=1.2), 1.0, 0.8, 1.9, 0.9)]  # noqa: E731
m.carpet("weeds", [(1.4, 10, 0.5, 4, weeds(0)), (10, 60, 1.2, 4, weeds(1))], ground, EYE, HALF, lambda x, y: (field(x, y) > 0) & (rng.uniform(size=len(x)) < 0.20 + 0.22 * m.over(small, x, y, 23)), vary=0.4)
edge = lambda: [(m.plants("grass_medium_01", r"01_(large|tall)_._LOD2"), flat, 34, 1.0, 2.2, 0.6), (m.plants("grass_medium_02", r"02_[cde]$"), tuft, 10, 1.0, 2.0, 0.7)]  # noqa: E731
m.carpet("mown", [(300, 900, 4.5, 4, edge)], ground, EYE, HALF, lambda x, y: (field(x, y) < 0) & (rng.uniform(size=len(x)) < np.where(field(x, y) > -9, 0.9, 0.25)), vary=0.5)
pebbles = m.stones("rock_moss_set_01") + m.stones("rock_moss_set_02")
x, y = m.places(1.4, 45, 0.26, HALF, 1)
ok = rng.uniform(size=len(x)) < 0.32
m.spread("pebbles", pebbles, x[ok], y[ok], ground, 0.012 + 0.10 * rng.uniform(size=ok.sum()) ** 4, None, 0.2, 0.8, 0.4)

# ---- woods where they truly stand; hedges and a few single trees between the fields
trees = kit.grab("island_tree_01", ["island_tree_01_LOD1"]) + kit.grab("island_tree_02", ["island_tree_02_LOD1"]) + kit.grab("tree_small_02", ["tree_small_02_LOD1"])
m.freshen(trees, 0.497, 0.8, 1.0)
m.woods("woods", trees, land, ground, EYE, HALF, 900, 9000, 9, (6, 13), least=0.60, dark=0.10, most=90000)
x, y = m.places(330, 1500, 9, HALF, 10)
f = field(x, y)
ok = (f < -3) & (f > -14) & (rng.uniform(size=len(x)) < np.clip(0.10 + 0.4 * m.over(small, x, y, 260), 0.02, 0.6))
m.spread("hedge", trees, x[ok], y[ok], ground, rng.uniform(2.5, 7.5, ok.sum()) / 4.6, None, 0.3, 0.0, 0.06)


def cabin(x0, y0, turn, long=6.2, deep=4.6, wall=2.9, roof=1.35):
    """A small stone hut of the fields, as they stand all over this plateau: dry walls, a tiled roof, one door, one window."""
    lift = float(ground(np.array([x0]), np.array([y0]))[0]) - 0.15
    a, b = long / 2, deep / 2

    def body(name, faces, asset, metres, sat, value):
        points = np.array([q for f in faces for q in f], "f8")
        mesh = bpy.data.meshes.new(name)
        m.fill(mesh, points, np.arange(len(points)), np.arange(0, len(points), 4))
        mesh.update(calc_edges=True)
        mesh.polygons.foreach_set("use_smooth", np.zeros(len(mesh.polygons), bool))
        q = m.Paint(name)
        if asset:
            q.put(q.tone(q.scan(asset, "diff", metres), 0.5, sat, value), q.body.inputs["Base Color"])
            rough = q.node("ShaderNodeBump", 0.8)
            rough.inputs["Distance"].default_value = 0.05
            q.put(q.relief(asset, metres), rough.inputs["Height"])
            q.put(rough.outputs[0], q.body.inputs["Normal"])
        else:
            q.body.inputs["Base Color"].default_value = (0.02, 0.016, 0.012, 1)
            if value and light == "night":  # someone is in
                q.body.inputs["Emission Color"].default_value, q.body.inputs["Emission Strength"].default_value = (1, 0.52, 0.18, 1), value
        q.body.inputs["Roughness"].default_value = 0.95
        mesh.materials.append(q.m)
        o = bpy.data.objects.new(name, mesh)
        o.location, o.rotation_euler = (x0, y0, lift), (0, 0, turn)
        bpy.context.scene.collection.objects.link(o)

    h, t = wall, wall + roof
    walls = [[(-a, -b, 0), (a, -b, 0), (a, -b, h), (-a, -b, h)], [(a, b, 0), (-a, b, 0), (-a, b, h), (a, b, h)], [(a, -b, 0), (a, b, 0), (a, b, h), (a, -b, h)], [(-a, b, 0), (-a, -b, 0), (-a, -b, h), (-a, b, h)]]
    walls += [[(a, -b, h), (a, b, h), (a, 0.02, t), (a, -0.02, t)], [(-a, b, h), (-a, -b, h), (-a, -0.02, t), (-a, 0.02, t)]]
    e, s = 0.32, 0.32 * roof / b
    tiles = [[(-a - e, -b - e, h - s), (a + e, -b - e, h - s), (a + e, 0, t + 0.10), (-a - e, 0, t + 0.10)], [(a + e, b + e, h - s), (-a - e, b + e, h - s), (-a - e, 0, t + 0.10), (a + e, 0, t + 0.10)]]
    body("walls", walls, "castle_wall_slates", 3.0, 0.7, 1.25)
    body("tiles", tiles, "clay_roof_tiles", 2.6, 0.75, 0.95)
    body("door", [[(0.7, -b - 0.02, 0), (1.7, -b - 0.02, 0), (1.7, -b - 0.02, 2.0), (0.7, -b - 0.02, 2.0)]], None, 1, 1, 0)
    body("window", [[(-1.7, -b - 0.02, 1.1), (-0.95, -b - 0.02, 1.1), (-0.95, -b - 0.02, 1.95), (-1.7, -b - 0.02, 1.95)]], None, 1, 1, 6.0)


cabin(-52.0, 246.0, 0.5)
for x0, y0, size, turn, which in ((-44.5, 251.0, 1.75, 0.4, 0), (-61.0, 256.0, 1.1, 2.2, 2)):
    o = trees[which].copy()
    o.location, o.scale, o.rotation_euler = (x0, y0, float(ground(np.array([x0]), np.array([y0]))[0]) - 0.2), (size,) * 3, (0, 0, turn)
    bpy.context.scene.collection.objects.link(o)

if light == "night":  # violet dusk, one lit window far off
    m.photographed("qwantani_dusk_2_puresky", -60, 8, 0.4, (1, 0.50, 0.50), 0.62, face=0.42, shown=1.0, angle=20)
else:
    m.photographed("belfast_sunset_puresky", -58, 8, 7.5, (1, 0.60, 0.34), 0.42, face=0.505, shown=0.95)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
