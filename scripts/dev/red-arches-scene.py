"""The red arches: looking out through an arch of red rock over a canyon at sunrise. The canyon and the mountains are
measured (Canyonlands, Utah: one metre and ten metre surveys), their colours are the satellite's, and the walls are
carved out as solid rock (deserts-rock.py); the rock is scanned. The arch's plan is ours (red-arches-rock.py), for no
survey sees the underside of one. public/places/red-arches/CREDITS.md names it all.

    python scripts/dev/deserts-kit.py land red-arches red-arches-near red-arches-wide
    python scripts/dev/deserts-kit.py scans 4K Rock056 Rock026
    python scripts/dev/places/assets.py 4k marble_cliff_02 marble_cliff_03 marble_cliff_04 rock_face rock_face_03 cliff_side \
        red_sand red_laterite_soil_stones
    python scripts/dev/places/assets.py 2k kloppenheim_05_puresky rogland_moonlit_night
    for l in day night; do python scripts/dev/red-arches-scene.py $l /tmp/arches/red-arches-$l.exr 2560 1600 192; done
    PLACE_SKY=<16k kloppenheim_05_puresky.hdr>:218:0:0.5 PLACE_STARS=38.37:60:21:0.045:68 \
        python scripts/dev/deserts-plate.py red-arches /tmp/arches 12 0 31 1.4 1.0 0.3
"""
import importlib
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert = importlib.import_module("deserts-kit")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 12.0, 0.0, 31.0
kit.start()
land = desert.Land("red-arches", 599360, 4247925, 60)

# ---- the canyon's walls and towers, as solid rock: x and y from the eye, lowest height, size of a cube
cliffs = importlib.import_module("deserts-rock")
seen = importlib.import_module("deserts-truth").Seen("red-arches")
round_ = lambda x, y: land.at(x, y) - (y / 1000) ** 2 * 0.067  # the Earth is round
skin = desert.red_rock("canyon")
BLOCKS = {
    "spires": (-1050, -80, 2520, 2980, -430, 1.5, -190, (30, 11)), "wall": (-1450, -740, 2040, 2640, -350, 1.8, -190, (48, 17)),
    "headland": (-1000, 40, 3820, 4460, -330, 2.4, -200, (55, 20)), "tower": (130, 700, 4930, 5390, -330, 2.4, -190, (50, 18)),
}  # fmt: skip
for name, (x0, x1, y0, y1, low, cell, split, joints) in BLOCKS.items():
    points, faces = cliffs.carve("arches-" + name, round_, x0, x1, y0, y1, low, cell, split, joints=joints)
    px, py, pz = points.T
    fields = [("steep", land.slope(px, py, 4) / 90), ("patch", np.full(len(px), 0.4)), ("close", np.zeros(len(px))), ("true", seen.colour(land, px, py))]
    cliffs.solid(name, points, faces, fields).data.materials.append(skin)


def under(x, y):
    """How far the plain sheet of land sinks below the carved rock."""
    deep = 0
    for x0, x1, y0, y1, low, *_ in BLOCKS.values():
        deep = np.maximum(deep, np.clip(np.minimum.reduce([x - x0, x1 - x, y - y0, y1 - y, round_(x, y) - low - 3]) / 18, 0, 1))
    return deep * np.clip((land.slope(x, y, 5) - 12) / 14, 0.12, 1) * 11


fine = 1.2 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(60, 900, int(500 * fine)), np.arange(901, 6500, 3.2 / fine), np.geomspace(6500, 60000, int(700 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
x = across * (y * 0.66 + 5)
z = round_(x, y) - under(x, y)
z = np.where(y < 300, np.minimum(z, EYE - 8 - (y - 60) * 0.3), z)
# a headland on the right stands square across the edge of the view: it goes down to the canyon floor
z = np.where((y < 990) & (x > 0.3 * y), np.minimum(z, EYE - 0.21 * y), z)
steep = land.slope(x, y, 4)
# slopes step down in their own beds, and scanned rock breaks their edges
step, tone = cliffs.beds(low=-700, high=260, thin=1.0, thick=16)
wander = desert.soft((512, 512), 8, 71)
shift = 4.0 * desert.map_coordinates(wander, [y / 9 % 512, x / 9 % 512], order=1, mode="grid-wrap")
z = z + np.clip((steep - 10) / 10, 0, 1) * np.clip((6500 - y) / 1500, 0, 1) * 0.6 * (step(z + shift) - z - shift)
fields = [("steep", steep / 90), ("patch", 0.3 + 0.0 * z), ("close", 0 * z), ("bed", tone(z + shift)), ("true", seen.colour(land, x, y))]
desert.sheet("canyon", x, y, z, fields).data.materials.append(skin)

# ---- the arch
points, faces = importlib.import_module("red-arches-rock").build(0.03 if width > 1200 else 0.045)
m = bpy.data.meshes.new("arch")
m.vertices.add(len(points))
m.vertices.foreach_set("co", (points + [0, 0, EYE]).astype("f4").ravel())
m.loops.add(faces.size)
m.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
m.polygons.add(len(faces))
m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 3, dtype="i4"))
m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
m.update(calc_edges=True)
arch = bpy.data.objects.new("arch", m)
bpy.context.scene.collection.objects.link(arch)

p = desert.Paint("arch")
stone = p.mix(0.5, p.scan("rock_face", "diff", 2.9, 0.2, True), p.shade(p.scan("rock_face_03", "diff", 2.1, 0.7, True), 0.485, 1.35, 1.3))
stone = p.mix(0.45, stone, p.shade(p.scan("Rock056", "diff", 6.4, 0.0, True), 0.485, 0.85, 1.0))
stone = p.mix(0.5, stone, (0.42, 0.17, 0.08))
stain = p.scan("cliff_side", "disp", 4.6, 0.0, True)
stone = p.mix(0.7, stone, p.ramp(stain, (0.2, 0.55), (0.6, 1.05)), "MULTIPLY")
p.put(stone, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.9
p.body.inputs["Specular IOR Level"].default_value = 0.25
grain = p.bump(p.scan("rock_face_03", "disp", 0.9, 0.5, True), 0.032)
p.put(p.bump(p.scan("rock_face", "disp", 1.3, 1.0, True), 0.03, 1.0, grain), p.body.inputs["Normal"])
m.materials.append(p.m)

if light == "night":
    desert.sky("rogland_moonlit_night", -68, 26, 3.2, (1, 1, 1), 0.34, soft=0.008)
else:
    desert.sky("kloppenheim_05_puresky", -62, 15, 7.5, (1, 0.76, 0.51), 0.62, soft=0.0093)


@bpy.app.handlers.persistent
def more_light(scene, *_):  # the shaded side is lit only by what the sunlit rock throws back
    scene.cycles.max_bounces = scene.cycles.diffuse_bounces = 7


bpy.app.handlers.render_pre.append(more_light)
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
