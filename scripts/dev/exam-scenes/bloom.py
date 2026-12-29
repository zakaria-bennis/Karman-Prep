"""Works out how light falls into the lotus of the exam scene "bloom", for some moments between bud and flower.

The flower itself is drawn live (exam-scenes/bloom/shape.ts); this lets Blender's path tracer shine through its
petals and writes what each point of them gives back, front and back, as one small picture. Needs bpy (Blender as a
Python module), numpy and pillow. From the repository:
  python scripts/dev/exam-scenes/bloom.py <work folder> look|bake <night|day>
"""
import json
import subprocess
import sys
from math import radians
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image

STATES = 8
WIDE, TALL = 384, 640
work, what, light = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
subprocess.run(["node", "scripts/dev/exam-scenes/bloom-shape.mjs", str(work), str(STATES)], check=True)

local = np.fromfile(work / "local.bin", np.float32).reshape(-1, 4)
atlas = np.fromfile(work / "atlas.bin", np.float32).reshape(-1, 2)
faces = np.fromfile(work / "faces.bin", np.uint32).reshape(-1, 3)
layers = np.array(json.loads((work / "layers.json").read_text()))
points = [np.fromfile(work / f"points-{i}.bin", np.float32).reshape(-1, 3) for i in range(STATES)]


def ease(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def blend(a, b, k):
    return np.asarray(a) * (1 - k[:, None]) + np.asarray(b) * k[:, None]


def colors():
    """How much of each color a point gives back: petals cream at the foot and pink to the tip."""
    u, v, part, which = local.T
    layer = np.where(part == 0, layers[np.minimum(which, len(layers) - 1).astype(int)], 0)
    pink = ease(0.12, 1.0, v + 0.10 * np.abs(u) ** 2)
    deep = np.array([[0.84, 0.32, 0.47]]) if light == "day" else np.array([[0.84, 0.36, 0.52]])
    petal = blend([[0.90, 0.80, 0.66]], [[0.94, 0.70, 0.75]], ease(0.05, 0.45, pink))
    petal = petal * (1 - ease(0.35, 1, pink)[:, None]) + deep * ease(0.35, 1, pink)[:, None]
    # the outermost are still a little green at the foot
    green = (layer == 0) * ease(0.75, 0.1, v) * 0.55
    petal = petal * (1 - green[:, None]) + np.array([[0.50, 0.62, 0.30]]) * green[:, None]
    stamen = blend([[0.88, 0.74, 0.36]], [[0.93, 0.56, 0.08]], ease(0.45, 0.62, v))
    stamen = stamen * (1 - ease(0.88, 1, v)[:, None]) + np.array([[0.95, 0.9, 0.72]]) * ease(0.88, 1, v)[:, None]
    pod = blend([[0.55, 0.60, 0.16]], [[0.80, 0.70, 0.16]], ease(0.3, 0.7, v))
    stem = np.tile([[0.26, 0.40, 0.14]], (len(v), 1))
    parts = [petal, stamen, pod, stem]
    return sum(c * (part == i)[:, None] for i, c in enumerate(parts))


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.render.threads_mode, s.render.threads = "FIXED", 2
    s.view_settings.view_transform = "Standard"
    s.cycles.max_bounces, s.cycles.diffuse_bounces, s.cycles.transmission_bounces = 5, 5, 5
    s.cycles.sample_clamp_indirect = 6
    return s


def material():
    m = bpy.data.materials.new("flower")
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    color = t.nodes.new("ShaderNodeVertexColor")
    color.layer_name = "color"
    through = t.nodes.new("ShaderNodeVertexColor")
    through.layer_name = "through"
    back, front, both, end = (t.nodes.new(f"ShaderNode{n}") for n in ("BsdfTranslucent", "BsdfDiffuse", "MixShader", "OutputMaterial"))
    t.links.new(color.outputs[0], front.inputs[0])
    t.links.new(through.outputs[0], back.inputs[0])
    t.links.new(through.outputs[1], both.inputs[0])
    t.links.new(front.outputs[0], both.inputs[1])
    t.links.new(back.outputs[0], both.inputs[2])
    t.links.new(both.outputs[0], end.inputs[0])
    return m


def model(i, mat):
    # Blender's up is z
    p = points[i][:, [0, 2, 1]] * [1, -1, 1]
    mesh = bpy.data.meshes.new("flower")
    mesh.from_pydata(p.tolist(), [], faces.tolist())
    c = colors()
    part = local[:, 2]
    # light that has gone through a petal has more of its color in it
    deep = c ** 1.45
    share = np.choose(part.astype(int), [0.46, 0.3, 0.12, 0.0])
    for name, rgb, a in (("color", c, np.ones(len(c))), ("through", deep, share)):
        layer = mesh.color_attributes.new(name, "FLOAT_COLOR", "POINT")
        layer.data.foreach_set("color", np.column_stack([rgb, a]).astype(np.float32).ravel())
    uv = mesh.uv_layers.new(name="atlas")
    uv.data.foreach_set("uv", atlas[faces.ravel()].astype(np.float32).ravel())
    mesh.materials.append(mat)
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    thing = bpy.data.objects.new("flower", mesh)
    bpy.context.collection.objects.link(thing)
    return thing


def lamp(kind, at, to, power, color, size):
    data = bpy.data.lights.new(kind, kind)
    data.energy, data.color = power, color
    if kind == "SUN":
        data.angle = size
    elif kind == "POINT":
        data.shadow_soft_size = size
    else:
        data.size = size
    thing = bpy.data.objects.new(kind, data)
    thing.location = at
    thing.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(thing)


def world(s, up, down):
    w = bpy.data.worlds.new("w")
    s.world = w
    w.use_nodes = True
    t = w.node_tree
    t.nodes.clear()
    where, split, ramp, sky, end = (t.nodes.new(f"ShaderNode{n}") for n in ("NewGeometry", "SeparateXYZ", "ValToRGB", "Background", "OutputWorld"))
    coord = t.nodes.new("ShaderNodeTexCoord")
    t.links.new(coord.outputs["Generated"], split.inputs[0])
    fit = t.nodes.new("ShaderNodeMapRange")
    fit.inputs[1].default_value, fit.inputs[2].default_value = -1, 1
    t.links.new(split.outputs[2], fit.inputs[0])
    t.links.new(fit.outputs[0], ramp.inputs[0])
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*down, 1), (*up, 1)
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.35, 0.65
    t.links.new(ramp.outputs[0], sky.inputs[0])
    t.links.new(sky.outputs[0], end.inputs[0])
    t.nodes.remove(where)


# the camera looks along +y in Blender (from in front, -y); the sun or moon stands behind the flower
def lights(s, near):
    if light == "day":
        world(s, (0.62, 0.74, 0.92), (0.34, 0.42, 0.26))
        lamp("SUN", (1.6, 2.6, 2.3), (0, 0, 0.3), 5.2, (1.0, 0.93, 0.80), radians(3))
        lamp("AREA", (-3, -3, 2.5), (0, 0, 0.4), 60, (0.95, 0.97, 1.0), 3)
    else:
        world(s, (0.035, 0.055, 0.12), (0.008, 0.014, 0.025))
        lamp("SUN", (-1.8, 2.4, 2.2), (0, 0, 0.3), 2.2, (0.62, 0.76, 1.0), radians(4))
        # the glow in its heart
        lamp("POINT", (0, 0, 0.27), (0, 0, 0), 3.0, (1.0, 0.62, 0.30), 0.05)


if what == "look":
    row = []
    for i in range(STATES):
        s = fresh()
        model(i, material())
        lights(s, i / (STATES - 1))
        cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
        cam.data.lens = 90
        cam.location = Vector((0, -5 * np.cos(radians(28)), 0.4 + 5 * np.sin(radians(28))))
        cam.rotation_euler = (Vector((0, 0, 0.4)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        bpy.context.collection.objects.link(cam)
        s.camera = cam
        s.render.resolution_x, s.render.resolution_y = 520, 360
        s.cycles.samples, s.cycles.use_denoising = 32, True
        s.render.filepath = str(work / f"look-{i}.png")
        bpy.ops.render.render(write_still=True)
    pics = [Image.open(work / f"look-{i}.png").convert("RGB") for i in range(STATES)]
    sheet = Image.new("RGB", (520 * 4, 360 * 2))
    for i, p in enumerate(pics):
        sheet.paste(p, (520 * (i % 4), 360 * (i // 4)))
    sheet.save(work / f"look-{light}.png")


def bake(i, side):
    s = fresh()
    thing = model(i, material())
    if side == "back":
        thing.data.flip_normals()
    lights(s, i / (STATES - 1))
    image = bpy.data.images.new("light", WIDE, TALL, float_buffer=True)
    t = thing.data.materials[0].node_tree
    node = t.nodes.new("ShaderNodeTexImage")
    node.image = image
    t.nodes.active = node
    bpy.context.view_layer.objects.active = thing
    thing.select_set(True)
    s.cycles.samples = 24
    s.render.bake.margin = 3
    s.render.bake.margin_type = "EXTEND"
    bpy.ops.object.bake(type="COMBINED")
    rgb = np.empty(WIDE * TALL * 4, np.float32)
    image.pixels.foreach_get(rgb)
    return rgb.reshape(TALL, WIDE, 4)[..., :3]


if what == "bake":
    first = int(sys.argv[4]) if len(sys.argv) > 4 else 0
    for i in range(first, STATES):
        for side in ("front", "back"):
            np.save(work / f"{light}-{side}-{i}.npy", bake(i, side).astype(np.float16))
            print("baked", i, side, flush=True)
