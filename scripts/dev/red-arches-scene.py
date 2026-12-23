"""The red arches: looking out through an arch of red rock over a canyon at sunrise. The canyon and the mountains are
measured (Canyonlands, Utah: one metre and ten metre surveys); the rock is scanned. The arch's plan is ours
(red-arches-rock.py), for no survey sees the underside of one. public/places/red-arches/CREDITS.md names it all.

    python scripts/dev/deserts-kit.py land red-arches red-arches-near red-arches-wide
    python scripts/dev/deserts-kit.py scans 4K Rock056
    python scripts/dev/places/assets.py 4k marble_cliff_02 marble_cliff_03 marble_cliff_04 rock_face rock_face_03 cliff_side \
        red_sand red_laterite_soil_stones
    python scripts/dev/places/assets.py 8k table_mountain_1_puresky qwantani_moonrise_puresky
    for l in day night; do python scripts/dev/red-arches-scene.py $l /tmp/arches/red-arches-$l.exr 1920 1200 72; done
    python scripts/dev/deserts-plate.py red-arches /tmp/arches 12 0 31 1.6 0.95 700 0.5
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

# ---- the canyon
fine = 1.0 if width > 1200 else 0.5
rows = np.concatenate([np.geomspace(60, 900, int(500 * fine)), np.arange(901, 6500, 3.2 / fine), np.geomspace(6500, 60000, int(700 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
x = across * (y * 0.66 + 5)
z = land.at(x, y) - (y / 1000) ** 2 * 0.067
z = np.where(y < 300, np.minimum(z, EYE - 8 - (y - 60) * 0.3), z)
# a headland on the right stands square across the edge of the view: it goes down to the canyon floor
z = np.where((y < 990) & (x > 0.3 * y), np.minimum(z, EYE - 0.21 * y), z)
canyon = desert.sheet("canyon", x, y, z, [("steep", land.slope(x, y, 4) / 90), ("patch", 0.3 + 0.0 * z), ("close", 0 * z)])
canyon.data.materials.append(desert.red_rock("canyon"))

# ---- the arch
points, faces = importlib.import_module("red-arches-rock").build(0.03 if width > 1200 else 0.05)
m = bpy.data.meshes.new("arch")
m.vertices.add(len(points))
m.vertices.foreach_set("co", (points + [0, 0, EYE]).astype("f4").ravel())
m.loops.add(faces.size)
m.loops.foreach_set("vertex_index", faces[:, ::-1].astype("i4").ravel())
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
    desert.sky("qwantani_moonrise_puresky", -68, 26, 2.4, (0.66, 0.78, 1), 0.34)
else:
    desert.sky("table_mountain_1_puresky", -62, 15, 7.5, (1, 0.74, 0.48), 0.8)


@bpy.app.handlers.persistent
def more_light(scene, *_):  # the shaded side is lit only by what the sunlit rock throws back
    scene.cycles.max_bounces = scene.cycles.diffuse_bounces = 7


bpy.app.handlers.render_pre.append(more_light)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
