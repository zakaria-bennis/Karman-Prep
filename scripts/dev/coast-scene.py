"""The coast: scanned sea cliffs and shore rocks (Poly Haven, CC0) at the water's edge, the open sea beside them.

    A=scripts/dev/places/assets.py
    python $A 8k coastal_cliff_02 coastal_cliff_04
    python $A 4k coastal_cliff_01 coast_rocks_05 coast_land_rocks_02 coast_land_rocks_03 belfast_sunset_puresky table_mountain_1_puresky
    python scripts/dev/coast-scene.py day /tmp/day.exr 1920 1200 64
    python scripts/dev/coast-scene.py day /tmp/film-day 1280 800 16 <first> <last>    the moving water, FPS a second
Then scripts/dev/coast-film.py. The first run works out the foam for the whole loop, which takes a few minutes.
"""
import math
import os
import sys
import time

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import coast_sea as sea  # noqa: E402
import scene_kit as kit  # noqa: E402
from coast_water import Water, wet  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
frames = range(int(sys.argv[6]), int(sys.argv[7])) if len(sys.argv) > 6 else None
EYE, PITCH, HALF = 3.4, 2.0, 27.0
FPS, BAND = 15, 0.52  # the moving water: pictures a second, and where its band starts (0 is the top)
scene = kit.start()
D = math.radians

SCANS = {}


def put(asset, x, y, turn, size=1.0, z=0.0, flip=False, lean=0.0, tall=1.0):
    """A scan, its foot at the water. `turn`: 0 faces the camera, positive turns it to face right."""
    if asset not in SCANS:
        SCANS[asset] = kit.grab(asset, [f"{asset}_LOD0"])[0]
    o = SCANS[asset].copy()
    o.location = (x, y, z)
    o.rotation_mode = "XYZ"
    o.rotation_euler = (lean, 0, D(turn))
    o.scale = (-size if flip else size, size, size * tall)
    scene.collection.objects.link(o)
    return o


# the cliffs: near on the right, then stepping away along the shore to a headland that closes the view
put("coastal_cliff_02", 23, 27, -66, 1.6, -0.5)
put("coastal_cliff_04", 35, 96, -50, 1.8, -0.5)
put("coastal_cliff_01", 35, 175, -28, 2.1, -0.5)
put("coastal_cliff_02", 26, 262, -10, 2.5, -0.8, flip=True)
put("coastal_cliff_04", 30, 440, -8, 2.8, -1.0, flip=True)
# rocks in the water
put("coast_land_rocks_03", -10.5, 17, 30, 1.7, -1.15)
put("coast_land_rocks_02", 12.5, 21, -50, 1.7, -1.1)
put("coast_rocks_05", 6.2, 12.5, 60, 1.6, -0.75)
put("coast_land_rocks_02", -30, 62, 10, 2.6, -1.7)
put("coast_rocks_05", -20, 40, 200, 3.5, -1.5)
put("coast_rocks_05", 8.5, 44, 130, 4.0, -1.6)
put("coast_rocks_05", -80, 330, 155, 11, -5.5, tall=1.6, lean=0.22)
put("coast_rocks_05", -118, 345, 130, 6, -2.5)

clouds = []
for o in scene.objects:
    p = np.empty(len(o.data.vertices) * 3, "f4")
    o.data.vertices.foreach_get("co", p)
    p = p.reshape(-1, 3) * np.array(o.scale) @ np.array(o.rotation_euler.to_matrix()).T + np.array(o.location)
    clouds.append(p[p[:, 2] > -0.6].astype("f4"))
moments = [n / FPS for n in range(int(sea.LOOP * FPS))]
water = Water(clouds, EYE, HALF, moments if frames else moments[:1], kit.ASSETS, bool(frames))

for o in SCANS.values():
    for skin_ in o.data.materials:
        wet(skin_)

bed = kit.mesh("bed", [(-9000, -50, -5), (9000, -50, -5), (9000, 40000, -9), (-9000, 40000, -9)], [(0, 1, 2, 3)])
sand = bpy.data.materials.new("bed")
sand.use_nodes = True
sand.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.16, 0.20, 0.17, 1)
bed.data.materials.append(sand)

if light == "night":
    kit.sky("belfast_sunset_puresky", 12, 2.5, 0.35, (1, 0.45, 0.2), 0.20)
else:
    kit.sky("table_mountain_1_puresky", 46, 28, 7.5, (1, 0.9, 0.76), 1.1)
    bpy.data.objects["sun"].rotation_euler[2] = D(66) + math.pi  # a little further round, onto the cliffs
photo = next(i for i in bpy.data.images if i.filepath.endswith(".hdr"))
pix = np.array(photo.pixels[:], "f4")
pix = np.minimum(pix, 30.0 if light == "day" else 9.0).reshape(-1, 4)  # the lamp is the sun
if light == "night":  # the photographed dusk, a few minutes later: deeper and more violet
    grey = pix[:, :3].mean(1, keepdims=True)
    pix[:, :3] = np.clip(grey + (pix[:, :3] - grey) * 1.02, 0, None) * np.array([1.0, 0.89, 1.12], "f4")
    bpy.data.objects["sun"].visible_transmission = False
photo.pixels.foreach_set(pix.ravel())
scene.world.cycles_visibility.transmission = False  # no sky seen through a wave from behind
scene.cycles.sample_clamp_indirect = 4
scene.render.use_persistent_data = True
scene.view_layers[0].use_pass_object_index = True
if frames:
    os.makedirs(out, exist_ok=True)
    r = scene.render
    r.use_border = r.use_crop_to_border = True
    r.border_min_y, r.border_max_y = 0, 1 - BAND
    ready = False
    for n in frames:
        path = f"{out}/{n:04d}.exr"
        if os.path.exists(path):
            continue
        began = time.time()
        water.at(moments[n % len(moments)])
        if ready:
            r.filepath = path
            bpy.ops.render.render(write_still=True)
        else:
            kit.render(path, width, height, samples, EYE, PITCH, HALF)
            ready = True
        print("frame", n, round(time.time() - began, 1), "s", flush=True)
else:
    kit.render(out, width, height, samples, EYE, PITCH, HALF)
