"""Renders the table and the glass of the prism scene with Blender's Cycles. Run from the repository with a Python that
has bpy, numpy and pillow:
   python scripts/dev/exam-scenes/prism.py <folder with the Poly Haven files> <work folder> <night|day> <wide|small>
Three pictures: the table and the glass in the room's own light; the table in low sun alone (what a beam shows of the
threads or the grain); and what the glass shows of a table that is all colors."""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

FROM, WORK, LIGHT, CARD = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3], sys.argv[4]
NIGHT, WIDE = LIGHT == "night", CARD == "wide"
FINE = 0.5 if "--fast" in sys.argv else 1.0
# one unit is the card's height; the eye looks down at the table at this angle (prism.ts knows the same numbers)
EYE = math.radians(52)
AT, SIZE, TALL = (3.95, -0.16), 0.40, 0.42
TURN = 8.0
TABLE = ("rough_linen", 5.2) if NIGHT else ("washed_grey_oak_veneer", 6.5)


def picture(nodes: bpy.types.Nodes, name: str, plain: bool) -> bpy.types.Node:
    n = nodes.new("ShaderNodeTexImage")
    n.image = bpy.data.images.load(str(FROM / f"{TABLE[0]}-{name}.jpg"))
    if plain:
        n.image.colorspace_settings.name = "Non-Color"
    return n


def table() -> bpy.types.Object:
    bpy.ops.mesh.primitive_plane_add(size=24, location=(4.5, 0, 0))
    ob = bpy.context.object
    m = bpy.data.materials.new("table")
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    b = nodes["Principled BSDF"]
    place, scale = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeMapping")
    links.new(place.outputs["Object"], scale.inputs["Vector"])
    scale.inputs["Scale"].default_value = (1 / TABLE[1],) * 3
    scale.inputs["Location"].default_value = (0.13, 0.31, 0)
    color, rough, way = picture(nodes, "diff", False), picture(nodes, "rough", True), picture(nodes, "nor", True)
    for n in (color, rough, way):
        links.new(scale.outputs[0], n.inputs["Vector"])
    hue = nodes.new("ShaderNodeHueSaturation")
    # undyed linen; oak as pale as driftwood
    hue.inputs["Saturation"].default_value = 0.10 if NIGHT else 0.42
    hue.inputs["Value"].default_value = 1.45 if NIGHT else 1.4
    links.new(color.outputs[0], hue.inputs["Color"])
    links.new(hue.outputs[0], b.inputs["Base Color"])
    links.new(rough.outputs[0], b.inputs["Roughness"])
    bump = nodes.new("ShaderNodeNormalMap")
    bump.inputs["Strength"].default_value = 1.5 if NIGHT else 1.2
    links.new(way.outputs[0], bump.inputs["Color"])
    links.new(bump.outputs[0], b.inputs["Normal"])
    # for the third picture: every color at once, as the fan of light lays them on the table
    where = nodes.new("ShaderNodeSeparateXYZ")
    links.new(place.outputs["Object"], where.inputs[0])
    turn = nodes.new("ShaderNodeMath")
    turn.operation = "MULTIPLY_ADD"
    links.new(where.outputs["Y"], turn.inputs[0])
    turn.inputs[1].default_value, turn.inputs[2].default_value = 1.1, 0.55
    ramp = nodes.new("ShaderNodeValToRGB")
    links.new(turn.outputs[0], ramp.inputs[0])
    stops = [(0.0, (0, 0, 0, 1)), (0.18, (1, 0.05, 0, 1)), (0.34, (1, 0.45, 0, 1)), (0.46, (0.5, 0.9, 0.05, 1)), (0.6, (0, 0.6, 0.6, 1)), (0.76, (0.05, 0.12, 1, 1)), (0.9, (0.3, 0, 0.8, 1)), (1.0, (0, 0, 0, 1))]
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = stops[0]
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = stops[-1]
    for at, c in stops[1:-1]:
        ramp.color_ramp.elements.new(at).color = c
    links.new(ramp.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 0
    ob.data.materials.append(m)
    return ob


def prism() -> bpy.types.Object:
    points = [(SIZE * math.cos(math.radians(a + TURN)), SIZE * math.sin(math.radians(a + TURN))) for a in (-117, 3, 123)]
    me = bpy.data.meshes.new("prism")
    me.from_pydata([(x, y, 0.004) for x, y in points] + [(x, y, TALL) for x, y in points], [], [(2, 1, 0), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)])
    ob = bpy.data.objects.new("prism", me)
    ob.location = (*AT, 0)
    bpy.context.collection.objects.link(ob)
    cut = ob.modifiers.new("cut", "BEVEL")
    cut.width, cut.segments = 0.018, 1
    m = bpy.data.materials.new("glass")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Transmission Weight"].default_value = 1
    b.inputs["Roughness"].default_value = 0.0
    b.inputs["IOR"].default_value = 1.60
    b.inputs["Base Color"].default_value = (0.96, 0.985, 0.98, 1)
    me.materials.append(m)
    return ob


def main() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.render.threads_mode, scene.render.threads = "FIXED", 2
    c = scene.cycles
    c.device, c.samples, c.use_denoising, c.max_bounces, c.transmission_bounces = "CPU", 32, True, 12, 10
    top, glass = table(), prism()
    world = bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    air = nodes["Background"]
    sky = nodes.new("ShaderNodeTexEnvironment")
    sky.image = bpy.data.images.load(str(FROM / "small_empty_room_1_2k.hdr"))
    turn, place = nodes.new("ShaderNodeMapping"), nodes.new("ShaderNodeTexCoord")
    turn.inputs["Rotation"].default_value = (0, 0, math.radians(200))
    links.new(place.outputs["Generated"], turn.inputs[0])
    links.new(turn.outputs[0], sky.inputs[0])
    links.new(sky.outputs[0], air.inputs[0])
    sun = bpy.data.lights.new("sun", "SUN")
    sun.angle = 0.02
    ray = bpy.data.objects.new("sun", sun)
    a = math.radians(-50 + TURN)
    ray.rotation_euler = Vector((math.cos(a), math.sin(a), -0.42)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(ray)
    eye = bpy.data.cameras.new("eye")
    see = bpy.data.objects.new("eye", eye)
    bpy.context.collection.objects.link(see)
    scene.camera = see
    eye.type = "ORTHO"
    across, x = (9.0, 4.5) if WIDE else (3.52, 4.13)
    eye.ortho_scale = across
    see.location = (x, -10 * math.cos(EYE), 10 * math.sin(EYE))
    see.rotation_euler = (math.pi / 2 - EYE, 0, 0)
    size = (2648, 296) if WIDE else (732, 208)
    scene.render.resolution_x, scene.render.resolution_y = (int(v * FINE) for v in size)
    scene.render.image_settings.media_type = "IMAGE"
    scene.render.image_settings.file_format = "OPEN_EXR"
    shine = top.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
    for kind, sky_, sun_, colors in (("room", 1.0, 0.0, 0.0), ("sun", 0.0, 4.0, 0.0), ("colors", 0.0, 0.0, 1.0)):
        glass.hide_render = kind == "sun"
        air.inputs[1].default_value, sun.energy, shine.default_value = sky_, sun_, colors
        scene.render.filepath = str(WORK / f"{LIGHT}-{CARD}-{kind}.exr")
        bpy.ops.render.render(write_still=True)


main()
