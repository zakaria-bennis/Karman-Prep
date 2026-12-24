"""Looks at the spacing sculpture, or bakes what its turning parts need: the light round them and their own shade.

    ... blender -b -P scripts/dev/gallery/sculpture.py -- look <file> <day|dusk> <samples> <seconds> ...
    ... -- bake <samples>
Needs tops.npz (tops.py) and the skins (tops_skin.py) in $GALLERY_OUT.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import tops
import tops_parts
from hall import bay, copies
from kit import *
from mathutils import Matrix, Vector
from pieces import make

T = np.load(os.path.join(OUT, "tops.npz"))


def dress(o, side):
    """A copy of the top in its own colors."""
    m = bpy.data.materials.new("skin-" + side)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.32
    uv, img, sq = t.nodes.new("ShaderNodeUVMap"), t.nodes.new("ShaderNodeTexImage"), t.nodes.new("ShaderNodeVectorMath")
    uv.uv_map = "grain"
    img.image = bpy.data.images.load(os.path.join(OUT, f"spacing-skin-{side}.png"))
    img.image.colorspace_settings.name = "Non-Color"
    # row 0 of the picture is the tip
    flip = t.nodes.new("ShaderNodeMapping")
    flip.inputs["Scale"].default_value = (1, -1, 1)
    sq.operation = "MULTIPLY"
    t.links.new(uv.outputs[0], flip.inputs[0])
    t.links.new(flip.outputs[0], img.inputs[0])
    t.links.new(img.outputs[0], sq.inputs[0])
    t.links.new(img.outputs[0], sq.inputs[1])
    t.links.new(sq.outputs[0], b.inputs["Base Color"])
    o.data = o.data.copy()
    for k, was in enumerate(o.data.materials):
        if was.name == "plain":
            o.data.materials[k] = m


def pose(parts, where, sec):
    i = min(int(sec * tops.FPS), len(T["wheel"]) - 1)
    move = Matrix.Translation
    out = {}
    out["wheel"] = move(where["wheel"]) @ Matrix.Rotation(-T["wheel"][i], 4, "Y")
    for side in ("left", "right"):
        a = move(where["arm-" + side]) @ Matrix.Rotation(T[side + "_arm"][i], 4, "Y")
        out["arm-" + side] = a
        out["tassel-" + side] = (a @ move(where["wrist-" + side])
                                 @ Matrix.Rotation(T[side + "_tassel"][i] - T[side + "_arm"][i], 4, "Y"))
        u = Vector(T[side + "_axis"][i])
        out["top-" + side] = (move(where["top-" + side]) @ Vector((0, 0, 1)).rotation_difference(u).to_matrix().to_4x4()
                              @ Matrix.Rotation(T[side + "_spin"][i], 4, "Z"))
    x, y, z = where["stone"]
    z += where["hub"] * (T["wheel"][-1] - T["wheel"][i])
    out["stone"] = move((x, y, z))
    out["cord"] = move((x, y, where["drum"])) @ Matrix.Diagonal((1, 1, where["drum"] - z - where["tied"], 1))
    for k, m in out.items():
        parts[k].matrix_world = m


def build():
    shapes, where = tops_parts.moving(T)
    o = {s.name.removeprefix("spacing-"): s.build() for s in shapes}
    return o, where


def twins(o):
    for name in ("top", "tassel"):
        one = o.pop(name)
        for side in ("left", "right"):
            c = one.copy()
            bpy.context.scene.collection.objects.link(c)
            o[f"{name}-{side}"] = c
            if name == "top":
                dress(c, side)
            else:
                c.data = c.data.copy()
                ink = c.data.color_attributes["paint"]
                a = np.empty(len(ink.data) * 4, np.float32)
                ink.data.foreach_get("color", a)
                a = a.reshape(-1, 4) * [*((0.36, 0.05, 0.035) if side == "left" else (0.02, 0.13, 0.2)), 1]
                ink.data.foreach_set("color", a.astype(np.float32).ravel())
        bpy.data.objects.remove(one)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    clear()
    copies(bay(), (-1, 1))
    w, fixed = make("spacing")
    if args[0] == "look":
        _, name, which, n, *secs = args
        hour(which, (-1, 0, 1))
        o, where = build()
        twins(o)
        eye = os.environ.get("EYE", "far")
        if eye == "far":
            camera((-1.35, -4.6, 1.75), (-1.35, 0, 1.8), 27, 960, 800)
        else:
            camera((-1.3, -2.5, 1.95), (-1.25, -0.2, 1.7), 34, 1200, 900)
        for sec in secs:
            pose(o, where, float(sec))
            picture(os.path.join(OUT, f"{name}-{which}-{sec}.jpg"), int(n))
    else:
        n = int(args[1])
        shapes, where = tops_parts.moving(T)
        # the light that comes to each part from all round, without the parts themselves
        spots = {"wheel": where["wheel"], "left": where["top-left"], "right": where["top-right"]}
        for which in ("day", "dusk"):
            hour(which, (-1, 0, 1))
            for name, (x, y, z) in spots.items():
                at = (x, y - (0.2 if name == "wheel" else 0.06), z + (0 if name == "wheel" else 0.14))
                c = camera(at, (at[0], 0, at[2]), 40, 128, 64)
                c.data.type = "PANO"
                c.data.panorama_type = "EQUIRECTANGULAR"
                engine(n * 4)
                s = bpy.context.scene
                s.render.image_settings.file_format = "OPEN_EXR"
                s.render.filepath = os.path.join(OUT, f"spacing-probe-{name}-{which}.exr")
                bpy.ops.render.render(write_still=True)
        # and how much of it each corner sees past its own part
        clear()
        w = bpy.data.worlds.new("white")
        bpy.context.scene.world = w
        w.use_nodes = True
        w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
        for shape in tops_parts.moving(T)[0]:
            o = shape.build()
            bake_points(o, n, "ao")
            save_mesh(o, o.name, ("ao",))
            bpy.data.objects.remove(o)
        with open(os.path.join(OUT, "spacing-where.json"), "w") as f:
            json.dump(where, f)
