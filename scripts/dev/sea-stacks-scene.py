"""The sea stacks: tall rocks standing in the sea off a wild beach, seen from the wet sand. The stacks are real ones from
Washington's Olympic coast at their true size (sea-stacks-rock.py), gathered closer together than they stand; sand, rock
and trees are scanned. public/places/sea-stacks/CREDITS.md names it all.

    A=scripts/dev/places/assets.py
    python scripts/dev/sea-stacks-rock.py
    python scripts/dev/deserts-kit.py scans 4K Rock026
    python $A 8k aristea_wreck_puresky
    python $A 4k aarfontein_night    (and once more at 16k, as aarfontein_night_16k.hdr, for plate.py)
    python $A 4k marble_cliff_02 marble_cliff_03 marble_cliff_05 rock_face_03 damp_beach_sand coast_sand_02 aerial_grass_rock
    python $A 1k fir_tree_01
    python $A 2k namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    for l in day night; do python scripts/dev/sea-stacks-scene.py $l /tmp/stacks/sea-stacks-$l.exr 2560 1600 192; done
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import coasts_land as land  # noqa: E402
import coasts_sea as sea  # noqa: E402
import scene_kit as kit  # noqa: E402
from coasts_water import Water  # noqa: E402

rock = importlib.import_module("sea-stacks-rock")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.9, 3.2, 27.0
scene = kit.start()
rng = land.rng
fine = width > 1200

# ---- the stacks: which, where, turned how far, and how fine they must be
STAND = (("needle", 66, 205, 200, 0.20), ("twin", -128, 330, 150, 0.36), ("spike", 158, 415, 20, 0.36), ("haystack", 22, 600, 60, 0.5),
         ("low", -45, 880, 0, 0.7), ("island", -470, 1150, 30, 0.9), ("tooth", -33, 118, 120, 0.16))  # fmt: skip
clouds, tops = [], []


def stone():
    p = land.Paint("stack")
    up = p.node("SeparateXYZ", p.node("NewGeometry").outputs["True Normal"]).outputs[2]
    z = p.height()
    face = p.mix(0.5, p.scan("marble_cliff_02", "diff", 12, 0.0, True), p.scan("marble_cliff_05", "diff", 17, 0.6, True))
    face = p.mix(0.45, p.tone(face, 0.40, 0.25), p.tone(p.scan("rock_face_03", "diff", 9, 0.3, True), 0.50, 0.24))
    big = p.scan("marble_cliff_05", "disp", 26, 0.9, True)
    face = p.mix(0.75, face, p.mix(p.ramp(big, 0.3, 0.62), (0.42, 0.41, 0.40), (1.12, 1.08, 1.03)), "MULTIPLY")
    cracks = p.scan("marble_cliff_02", "disp", 12, 0.0, True)
    face = p.mix(0.85, face, p.mix(p.ramp(cracks, 0.32, 0.58), (0.36, 0.35, 0.35), (1.08, 1.06, 1.03)), "MULTIPLY")
    # grass and low bushes hold on wherever it is not too steep and above the spray
    rough = p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("aerial_grass_rock", "disp", 21, 0.4), 0.5), 0.6)
    green = p.sum("MULTIPLY", p.ramp(p.sum("ADD", up, rough), 0.52, 0.74), p.ramp(p.sum("ADD", z, p.sum("MULTIPLY", rough, 14.0)), 11.0, 19.0))
    turf = p.mix(1.0, p.scan("aerial_grass_rock", "diff", 9, 0.7), (0.42, 0.52, 0.30), "MULTIPLY")
    face = p.mix(green, face, turf)
    # old moss and lichen, gold and olive, on what leans back even a little
    lichen = p.sum("MULTIPLY", p.ramp(p.sum("ADD", up, p.sum("MULTIPLY", rough, 1.5)), 0.12, 0.50), p.ramp(p.sum("ADD", z, p.sum("MULTIPLY", rough, 9.0)), 5.0, 12.0))
    lichen = p.sum("MULTIPLY", lichen, p.ramp(p.scan("rock_face_03", "disp", 7, 1.3, True), 0.40, 0.62))
    face = p.mix(p.sum("MULTIPLY", lichen, 0.75), face, p.mix(1.0, turf, (1.15, 0.95, 0.55), "MULTIPLY"))
    # black and wet where the sea reaches, then a paler band of barnacles above it
    ragged = p.sum("ADD", z, p.sum("MULTIPLY", p.sum("SUBTRACT", big, 0.5), 3.0))
    wet = p.sum("SUBTRACT", 1.0, p.ramp(ragged, 1.6, 3.6))
    face = p.mix(wet, face, p.mix(1.0, face, (0.30, 0.31, 0.29), "MULTIPLY"))
    # the swell washes up its foot in broken white
    wash = p.sum("ADD", z, p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("marble_cliff_05", "disp", 19, 0.2, True), 0.5), 3.4))
    wash = p.sum("ADD", wash, p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("rock_face_03", "disp", 3.1, 0.6, True), 0.5), 1.4))
    face = p.mix(p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, p.ramp(wash, 0.5, 1.1)), 0.55), face, (0.62, 0.66, 0.66))
    p.bump(p.sum("ADD", cracks, p.sum("MULTIPLY", p.scan("rock_face_03", "disp", 2.6, 0.3, True), 0.3)), 0.5, 0.9)
    return p.finish(face, p.sum("SUBTRACT", 0.92, p.sum("MULTIPLY", wet, 0.5)))


skin = stone()
for name, x, y, turn, cell in STAND:
    points, faces = rock.carve(name, cell if fine else cell * 1.8)
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(points))
    m.vertices.foreach_set("co", points.ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 3, dtype="i4"))
    m.update(calc_edges=True)
    m.shade_smooth()
    m.materials.append(skin)
    o = bpy.data.objects.new(name, m)
    o.location, o.rotation_euler = (x, y, 0), (0, 0, math.radians(turn))
    scene.collection.objects.link(o)
    a = math.radians(turn)
    world = points @ np.array([[math.cos(a), math.sin(a), 0], [-math.sin(a), math.cos(a), 0], [0, 0, 1]], "f4") + np.array([x, y, 0], "f4")
    clouds.append(world[(world[:, 2] > -0.6) & (world[:, 2] < 3)])
    # where a tree could stand: the highest point of every few metres, if the ground round it is not too steep
    key = np.floor(world[:, :2] / 1.7).astype(int)
    order = np.lexsort((world[:, 2], key[:, 1], key[:, 0]))
    w, key = world[order], key[order]
    last = np.r_[np.any(key[1:] != key[:-1], 1), True]
    top = w[last]
    grid = {tuple(k): z for k, z in zip(key[last], top[:, 2])}
    flat = np.array([max(abs(grid.get((i + a_, j + b_), -9) - z) for a_, b_ in ((1, 0), (-1, 0), (0, 1), (0, -1))) for (i, j), z in zip(key[last], top[:, 2])])
    tops.append(top[(top[:, 2] > 17) & (flat < 2.6)])
tops = np.concatenate(tops)
patch = land.roll(tops[:, 0], tops[:, 1], 37)
tops = tops[rng.uniform(size=len(tops)) < np.clip(0.55 + 0.6 * patch, 0.05, 0.95)]
near = np.hypot(tops[:, 0], tops[:, 1]) < 480
for part, level in ((tops[near], 1), (tops[~near], 2)):
    if len(part):
        firs = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD{level}" for k in "abc"])
        kit.scatter(f"firs {level}", firs, part - [0, 0, 1.3], rng.uniform(0.22, 0.48, len(part)) * np.clip(1 + 0.25 * land.roll(part[:, 0], part[:, 1], 23), 0.6, 1.5), [1, 1, 1], 0.10)["not_rock"] = True


# ---- the beach: nearly level, so that a film of water lies on it
def out_to(x, y):
    """How far out from the water's edge a place is: below 0 on the sand."""
    return y - (17.5 + 0.10 * x + 1.5 * np.sin(x * 0.11 + 1.0) + 0.7 * land.roll(x, 0 * x, 46) + 0.25 * land.roll(x, 0 * x, 13))


def ground(x, y):
    d = out_to(x, y)
    under = -0.020 * d - 2.6 * (1 - np.exp(-np.maximum(d - 20, 0) / 60))
    over = -0.012 * d + 0.006 * land.roll(x, y, 9) * np.clip(-d / 3, 0, 1) + 0.0012 * land.roll(x, y, 1.1)
    return np.where(d > 0, under, over)


ahead = np.concatenate([np.linspace(2.2, 40, 1100 if fine else 600), np.geomspace(40.2, 420, 260)])
Y = np.repeat(ahead[:, None], 1000, 1)
X = np.linspace(-1, 1, 1000)[None] * (ahead[:, None] * 0.62 + 4)
d = out_to(X, Y)
# how wet: a mirror near the sea, going to damp sand toward the feet, in tongues the last waves left
film = np.clip(1.28 + d / 17 + 0.30 * land.roll(X, Y, 15) + 0.10 * land.roll(X, Y, 3.7), 0, 1)
beach = land.sheet("sand", X, Y, ground(X, Y), film=film)
p = land.Paint("sand")
close, wide = p.scan("damp_beach_sand", "diff", 2.4, 1.0), p.scan("coast_sand_02", "diff", 13, 0.4)
sand = p.mix(0.35, p.tone(close, 0.75, 1.0), p.tone(wide, 0.6, 0.85))
film_ = p.number("film")
grain = p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("damp_beach_sand", "disp", 2.4, 1.0), 0.5), 0.5)
mirror = p.ramp(p.sum("ADD", film_, grain), 0.42, 0.78)
sand = p.mix(1.0, sand, p.mix(mirror, (0.46, 0.45, 0.435), (0.20, 0.20, 0.20)), "MULTIPLY")
p.body.inputs["Specular IOR Level"].default_value = 0.5
relief = p.sum("ADD", p.scan("damp_beach_sand", "disp", 2.4, 1.0), p.sum("MULTIPLY", p.scan("damp_beach_sand", "disp", 0.9, 0.3), 0.3))
n = p.node("Bump")
n.inputs["Distance"].default_value = 0.012
p.put(p.sum("SUBTRACT", 1.0, p.sum("MULTIPLY", mirror, 0.965)), n.inputs["Strength"])
p.put(relief, n.inputs["Height"])
p.put(n.outputs[0], p.body.inputs["Normal"])
beach.data.materials.append(p.finish(sand, p.mix(mirror, (0.62,) * 3, (0.045,) * 3)))
floor = kit.mesh("floor", [(-9000, 200, -7), (9000, 200, -7), (9000, 60000, -12), (-9000, 60000, -12)], [(0, 1, 2, 3)])
floor["not_rock"] = True
floor.data.materials.append(p.m)

# ---- the sea
sea.region(-150, 130, 12, 300, 0.2)
gx, gy = np.meshgrid(np.arange(sea.WEST, sea.EAST, sea.CELL) + sea.CELL / 2, np.arange(sea.SOUTH, sea.NORTH, sea.CELL) + sea.CELL / 2)
shore = np.stack([gx, gy, ground(gx, gy)], -1).reshape(-1, 3).astype("f4")
waves = sea.waves(((64, 0.16), (47, 0.12), (33, 0.08)), (0.10, -1.0), wind=0.012, longest=9.0)
look = dict(shallow=(0.050, 0.095, 0.092), deep=(0.020, 0.052, 0.066), body=0.22, thick=0.5, airy=(0.30, 0.42, 0.42))
water = Water([*clouds, shore], EYE, HALF, [0.0], waves, (-42, 46, 12, 78), kit.ASSETS, not fine, down=22, foam=dict(strong=3.0, reach=3.4, fade=0.24, churn=0.8), fine=(0.014, 0.06), look=look)

# the surf: long low waves that break in lines along the beach, whole here and broken there, each trailing its lace
LINES = ((3.4, 0.03, 4.2, 0.72, 0.035), (17, 0.16, 7.5, 0.46, -0.11), (52, 0.42, 12.0, 0.34, 0.16), (110, 0.60, 14.0, 0.24, -0.2))  # out, tall, trail, how often, how far askew: no two waves come in quite alike


def surf(x, y):
    """How much new foam there is, and how high the water stands, in the breaking lines."""
    d, white, lift = out_to(x, y), 0, 0
    for k, (off, tall, trail, often, askew) in enumerate(LINES):
        line = off + askew * x + 0.34 * off * land.roll(x + 31 * k, 0 * x + 7 * k, 90 + 30 * k) + 0.09 * off * land.roll(x, 0 * x + 3 * k, 19)
        swell = d - line  # the wave itself is smooth; only its foam is ragged
        u = swell + 0.10 * math.sqrt(off) * (land.roll(x, y * 0.6 + 5 * k, 5.3) + 0.6 * land.roll(x, y * 0.6 + 9 * k, 1.9))
        gate = np.clip((land.roll(x * 1.0 + 57 * k, 0 * x + 11 * k, 70 + 34 * k) + (often - 0.5) * 3.4) / 0.55, 0, 1)
        front = np.clip(u / (0.10 + 0.02 * off) + 1, 0, 1)
        # torn into lace: gaps between the pieces of a line, holes and threads inside each piece
        torn = 0.62 + 0.42 * land.roll(x + 13 * k, y, 6.1) + 0.30 * land.roll(x, y * 1.6 + 5 * k, 2.3) + 0.24 * land.roll(x + 3 * k, y * 1.8, 0.8)
        fresh = np.exp(-np.maximum(u, 0) / (trail * 0.15)) + 0.46 * np.exp(-np.maximum(u, 0) / trail)
        white = np.maximum(white, np.minimum(gate * np.clip(torn, 0, 1.1) * front * fresh, 0.86))
        lift = lift + tall * (0.35 + 0.65 * gate) * np.where(swell < 0, np.exp(-((swell / (0.8 + 0.05 * off)) ** 2)), np.exp(-((swell / (1.6 + 0.10 * off)) ** 2)))
    return white, lift


kept = dict(np.load(water.file(0.0)))
kept["much"] = np.maximum(kept["much"].astype("f4"), surf(gx, gy)[0]).astype("f2")
broken = f"{kit.ASSETS}/sea-stacks-surf.npz"
np.savez(broken, **kept)
water.file = lambda when: broken
water.at(0.0)
co = np.empty(len(water.mesh.vertices) * 3, "f4")
water.mesh.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
co[:, 2] += surf(water.x, water.y)[1] * np.clip(1.4 - water.y / 260, 0, 1)
# at its edge the sea thins to nothing on the sand
co[:, 2] = np.minimum(co[:, 2], np.maximum(out_to(water.x, water.y), -3) * 0.035 + 0.012 + surf(water.x, water.y)[1])
water.mesh.vertices.foreach_set("co", co.ravel())
water.mesh.update()

# pebbles and shell the tide has dropped, most of them small
stones = importlib.import_module("heights-kit").boulders(0.35, 0.55, (0.95, 0.97, 1.0))
n = 5200
q = np.stack([rng.uniform(-1, 1, n), rng.uniform(2.4, 24, n)], -1)
q[:, 0] *= q[:, 1] * 0.6 + 1.5
q = q[(out_to(q[:, 0], q[:, 1]) < -0.4) & (rng.uniform(size=n) < np.clip(0.15 + 0.5 * land.roll(q[:, 0], q[:, 1] * 2, 9), 0.02, 0.9))]
size = 0.012 + 0.016 * rng.pareto(1.9, len(q)).clip(0, 9)
kit.scatter("pebbles", stones, np.stack([q[:, 0], q[:, 1], ground(q[:, 0], q[:, 1]) - size * 0.12], -1), size, [1] * 5, 0.5)["not_rock"] = True

if light == "night":
    land.stars("aarfontein_night", 20)
    land.sun(70, 26, 0.9)
else:
    land.sky("aristea_wreck_puresky", 104, 47, 3.0, (1, 0.93, 0.84), 0.62, 9.0, (0.96, 1.0, 1.06), 1.1)
    land.sun(74, 30, 3.4)
scene.view_layers[0].use_pass_object_index = True
land.photograph(out, width, height, samples, EYE, PITCH, HALF, light == "night")
