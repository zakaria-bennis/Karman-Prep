"""The firefly meadow's own ground: a few crisp flowers against a soft June meadow and an open sky, through a fast long
lens. The flowers are grown in code (firefly-meadow-flowers.py, scripts/dev/meadows-lupine.py), the grass is scanned (Poly
Haven, CC0). No sky behind them.

    python scripts/dev/places/assets.py 1k grass_medium_01 grass_medium_02 leafy_grass
    python scripts/dev/exam-scenes/firefly-meadow.py <day|night> <out.exr> [width] [height] [samples]

With Blender as a Python module, scipy and the assets in $PLACE_ASSETS. Day: the sun behind the flowers. Night: the even
light of a sky without a sun and a last glow behind, which the scene darkens and lights again with its fireflies.
Then firefly-meadow-plates.py makes the pictures the scene loads.
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.dirname(HERE), HERE]
m = importlib.import_module("meadows-kit")
lupine = importlib.import_module("meadows-lupine")
grown = importlib.import_module("firefly-meadow-flowers")
rng = m.rng

light, out = sys.argv[1:3]
width, height, samples = (int(v) for v in (sys.argv[3:6] + ["2048", "460", "96"][len(sys.argv[3:6]):]))
EYE, PITCH, HALF, SHARP = 0.42, -1.2, 23.0, 1.7
m.kit.start()
swell, hump = m.soft(30, 4), m.soft(12, 9)


def ground(x, y):
    far = np.clip((np.hypot(x, y) - 1.0) / 6, 0, 1)
    return far * (m.over(swell, x, y, 60) * 0.10 + m.over(hump, x, y, 14) * 0.035) - 0.002 * np.maximum(np.asarray(y) - 25, 0) ** 1.15


ahead, across = np.meshgrid(np.geomspace(0.2, 140, 160), np.linspace(-1, 1, 160), indexing="ij")
turf = m.sheet("turf", across * (ahead * 0.6 + 1), ahead, ground(across * (ahead * 0.6 + 1), ahead))
p = m.Paint("turf")
p.put(p.tone(p.scan("leafy_grass", "diff", 1.6), 0.5, 0.8, 0.5), p.body.inputs["Base Color"])
turf.data.materials.append(p.m)

# behind the flowers the meadow is short grass, far out of focus; it starts where the card's foot looks
green = dict(hue=0.512, sat=1.0, value=1.8, through=0.5, patches=False)
blade, tuft = m.leaves("grass_medium_01", dry=0.03, **green), m.leaves("grass_medium_02", dry=0.05, **green)
for start, end, wide, lod, thin, big in ((3.6, 9, 0.9, 1, 0.8, 0.62), (9, 30, 1.6, 2, 0.6, 0.8), (30, 110, 4.0, 2, 0.35, 1.2)):
    grass = [
        (m.plants("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), blade, 70 * thin, 0.7 * big, 1.3 * big),
        (m.plants("grass_medium_01", rf"01_tall_._LOD{lod}"), blade, 40 * thin, 0.5 * big, 0.9 * big),
        (m.plants("grass_medium_02", r"02_[cde]$"), tuft, 8 * thin, 0.7 * big, 1.1 * big, 0.5),
    ]
    x, y = m.places(start, end, wide * 1.2, HALF, wide)
    m.spread(f"grass {lod} {start}", [m.patch("grass", grass, wide, seed=k) for k in range(2)], x, y, ground, 1.0, None, 0.01, wide=wide * 0.7)

skin = grown.material()


def stand(mesh, slope, far, turn=0.0, foot=None):
    """Puts a plant where the card shows it: `slope` to the side, `far` meters off."""
    if not mesh.materials:
        mesh.materials.append(skin)
    o = bpy.data.objects.new(mesh.name, mesh)
    x = slope * far
    o.location, o.rotation_euler = (x, far, float(ground(np.array([x]), np.array([far]))[0]) if foot is None else foot), (0, 0, turn)
    bpy.context.scene.collection.objects.link(o)


# The ones in focus, by hand: across the view, how high the flower stands in it (both as slopes, the horizon at 0), which
# way it looks (sideways, up; the rest toward us), how wide it is in meters and its color. Few, with air between them.
HEROES = (
    (-0.372, -0.016, 0.3, 0.8, 0.056, "blush"), (-0.330, -0.034, -0.4, 0.9, 0.050, "white"), (-0.215, -0.028, 0.5, 0.7, 0.054, "rose"),
    (-0.128, 0.010, -0.35, 0.55, 0.062, "white"), (-0.100, -0.020, 0.45, 0.7, 0.056, "blush"), (-0.146, -0.036, 0.1, 0.9, 0.050, "lilac"),
    (-0.010, -0.027, 0.1, 0.75, 0.058, "rose"), (0.060, 0.015, 0.55, 0.5, 0.062, "blush"), (0.090, -0.013, -0.3, 0.8, 0.056, "white"),
    (0.036, -0.034, -0.5, 0.8, 0.052, "white"), (0.178, 0.001, -0.6, 0.55, 0.060, "lilac"), (0.206, -0.026, 0.2, 0.9, 0.054, "rose"),
    (0.300, 0.004, -0.3, 0.6, 0.058, "white"), (0.338, -0.022, 0.35, 0.8, 0.054, "blush"), (0.400, -0.012, -0.2, 0.7, 0.056, "rose"),
)  # fmt: skip
for i, (slope, high, side, up, wide, shade) in enumerate(HEROES):
    far = SHARP + rng.uniform(-0.05, 0.07)
    stand(grown.cosmos(EYE + high * far, (side, -0.85, up), wide, shade, 100 + i, rng.uniform(0.8, 1.05), 3, i % 3 != 1), slope, far, 0, 0)
for i, (slope, high, wide) in enumerate(((-0.268, 0.000, 0.080), (-0.058, -0.012, 0.072), (0.128, -0.030, 0.076), (0.250, -0.012, 0.084), (0.368, 0.008, 0.068))):
    stand(grown.carrot(EYE + (high - 0.012) * SHARP, wide, 200 + i), slope, SHARP + rng.uniform(-0.06, 0.08), rng.uniform(0, 6), 0)
for i in range(30):
    stand(grown.stalk(EYE + rng.uniform(-0.05, 0.035) * SHARP, 300 + i), rng.uniform(-0.44, 0.44), SHARP + rng.uniform(-0.16, 0.22), rng.uniform(0, 6), 0)

# the same flowers out of focus: two or three close by, low in the corners, then more and more toward the far woods
few = [grown.cosmos(t, (rng.normal(0, 0.5), -0.5, 0.9), 0.05, s, 400 + i, 0.95, 2) for i, (s, t) in enumerate((s, t) for s in ("rose", "blush", "white", "lilac") for t in (0.30, 0.36))]
few += [grown.carrot(t, 0.075, 420 + i, 18) for i, t in enumerate((0.29, 0.35))]
for slope, far, which, drop in ((-0.44, 0.95, 2, -0.03), (0.31, 0.85, 1, -0.06), (-0.17, 0.80, 0, -0.045), (0.46, 1.05, 9, 0.0)):
    stand(few[which], slope, far, rng.uniform(0, 6), drop + EYE - 0.40)
where = m.soft(26, 60)
for near_, end, apart, much, size in ((2.7, 4.5, 0.42, 0.42, 1.0), (4.5, 14, 0.36, 0.40, 1.0), (14, 40, 0.9, 0.42, 1.5), (40, 90, 2.4, 0.4, 2.6)):
    x, y = m.places(near_, end, apart, HALF, 0.5)
    thick = m.over(where, x, y, 17)
    which = m.over(where, x + 40, y, 30)
    for a, b, c, w in zip(x, y, thick, which):
        if rng.uniform() < much * (0.35 + 1.1 * max(c, 0)):
            kind = few[int(np.clip(rng.normal(w * 4 + 4, 2.4), 0, 9))]
            stand(kind, a / b, b, rng.normal(0, 0.7))
            bpy.context.scene.collection.objects[-1].scale = (size,) * 3
            bpy.context.scene.collection.objects[-1].location.z -= 0.36 * (size - 1) * 0.8 + (0.05 if b > 4.5 else 0)
blue = m.patch("lupine", [(lupine.plants(m, True), lupine.colours(m), 9, 0.55, 0.85, 0.6)], 0.8, 0.12, 3, True)
x, y = m.places(6, 40, 2.2, HALF, 0.8)
ok = m.over(where, x + 70, y, 23) > 0.18
if ok.any():
    m.spread("lupines", [blue], x[ok], y[ok], ground, 1.0, wide=0.6)

scene = bpy.context.scene
world = scene.world = bpy.data.worlds.new("sky")
world.use_nodes = True
back = world.node_tree.nodes["Background"].inputs
if light == "day":
    back[0].default_value, back[1].default_value = (0.62, 0.78, 1.0, 1), 0.75
    lamp = bpy.data.lights.new("sun", "SUN")
    lamp.energy, lamp.angle, lamp.color = 7.0, 0.012, (1, 0.90, 0.72)
    sun = bpy.data.objects.new("sun", lamp)
    sun.rotation_euler = (math.radians(90 - 38), 0, math.radians(-38) + math.pi)
    scene.collection.objects.link(sun)
else:
    # even light, and more of it from the last glow behind the meadow, which draws a bright line round what stands before it
    back[0].default_value, back[1].default_value = (1, 1, 1, 1), 0.72
    lamp = bpy.data.lights.new("glow", "SUN")
    lamp.energy, lamp.angle = 2.6, 0.9
    sun = bpy.data.objects.new("glow", lamp)
    sun.rotation_euler = (math.radians(90 - 14), 0, math.radians(12) + math.pi)
    scene.collection.objects.link(sun)

lens = bpy.data.cameras.new("camera")
cam = scene.camera = bpy.data.objects.new("camera", lens)
scene.collection.objects.link(cam)
cam.location, cam.rotation_euler = (0, 0, EYE), (math.radians(90 + PITCH), 0, 0)
lens.sensor_fit, lens.angle, lens.clip_start, lens.clip_end = "HORIZONTAL", math.radians(2 * HALF), 0.05, 1000
lens.dof.use_dof, lens.dof.focus_distance, lens.dof.aperture_fstop = True, SHARP, 1.75
scene.render.engine = "CYCLES"
c = scene.cycles
c.samples, c.use_adaptive_sampling, c.adaptive_threshold, c.use_denoising = samples, True, 0.02, True
c.filter_width, c.max_bounces, c.diffuse_bounces, c.transmission_bounces, c.transparent_max_bounces = 1.2, 5, 2, 3, 12
c.caustics_reflective = c.caustics_refractive = False
scene.render.film_transparent = True
scene.render.threads_mode, scene.render.threads = "FIXED", 2
scene.render.resolution_x, scene.render.resolution_y = width, height
scene.view_layers[0].use_pass_position = scene.view_layers[0].use_pass_normal = True
s = scene.render.image_settings
s.media_type, s.file_format, s.color_depth = "MULTI_LAYER_IMAGE", "OPEN_EXR_MULTILAYER", "16"
scene.render.filepath = os.path.abspath(out)
bpy.ops.render.render(write_still=True)
