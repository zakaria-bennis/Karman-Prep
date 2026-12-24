"""Looks at a sculpture that moves, or bakes what its moving parts need: the light round them, and their own shade.
Every such sculpture is two files: how it moves (numpy, writes <motion>.npz) and its parts, which say `fixed`,
`moving`, `poses`, `values`, `SPOTS`, `LIT`, `MESH` and `NOTES` (see sand_parts.py). The tops are older: sculpture.py.

    ... blender -b -P scripts/dev/gallery/machines.py -- look <key> <file> <day|dusk> <samples> <seconds> ...
    ... -- bake <samples> <key> ...
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import crows_parts
import hands_parts
import sand_parts
import tortoises_parts
from hall import bay, copies
from kit import *
from mathutils import Matrix
from pieces import make

MACHINES = {"retrieval": (sand_parts, "sand"), "mixed": (crows_parts, "crows"),
            "steps": (tortoises_parts, "tortoises"), "ai": (hands_parts, "hands")}


def motion(key):
    return np.load(os.path.join(OUT, MACHINES[key][1] + ".npz"))


def run(key):
    """What pack.py packs: every part's place and turn at every frame, in Blender's axes."""
    from mathutils import Matrix as M
    parts, T = MACHINES[key][0], motion(key)
    out = {}
    for name, m in parts.poses(T).items():
        one = m.ndim == 2
        rows, last = [], None
        for k in m[None] if one else m:
            at, turn, _ = M(k.tolist()).decompose()
            if last is not None and turn.dot(last) < 0:
                turn.negate()
            last = turn
            rows.append([*at, turn.x, turn.y, turn.z, turn.w])
        out[name] = np.array(rows)
    return out


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    if args[0] == "look":
        _, key, name, which, n, *secs = args
        parts, T = MACHINES[key][0], motion(key)
        clear()
        copies(bay(), (-1, 1))
        make(key)
        hour(which, (-1, 0, 1))
        made = {s.name.removeprefix(key + "-"): s.build() for s in parts.moving()}
        where = parts.poses(T)
        put = {}
        for part in where:
            o = made[parts.MESH.get(part, part)].copy()
            bpy.context.scene.collection.objects.link(o)
            put[part] = o
        for o in made.values():
            bpy.data.objects.remove(o)
        eye = os.environ.get("EYE", "far")
        if eye == "far":
            camera((-1.35, -5.6, 1.62), (-1.35, 0, 1.72), 24, 1100, 900)
        else:
            x, y, z, fov = map(float, eye.split(","))
            camera((x, y, z), (x * 0.8 - 1.35 * 0.2, -0.3, z - 0.2), fov, 1200, 900)
        for sec in secs:
            i = min(int(float(sec) * 60), len(T["t"]) - 1)
            for part, m in where.items():
                put[part].matrix_world = Matrix((m if m.ndim == 2 else m[i]).tolist())
            picture(os.path.join(OUT, f"{name}-{which}-{sec}.jpg"), int(n))
    else:
        n, keys = int(args[1]), args[2:]
        for key in keys:
            parts = MACHINES[key][0]
            clear()
            copies(bay(), (-1, 1))
            make(key)
            # the light that comes to each part from all round, without the parts themselves
            for which in ("day", "dusk"):
                hour(which, (-1, 0, 1))
                for name, at in parts.SPOTS.items():
                    c = camera(at, (at[0], 0, at[2]), 40, 128, 64)
                    c.data.type = "PANO"
                    c.data.panorama_type = "EQUIRECTANGULAR"
                    engine(n * 4)
                    s = bpy.context.scene
                    s.render.image_settings.file_format = "OPEN_EXR"
                    s.render.filepath = os.path.join(OUT, f"{key}-probe-{name}-{which}.exr")
                    bpy.ops.render.render(write_still=True)
            # and how much of it each corner sees past its own part
            clear()
            w = bpy.data.worlds.new("white")
            bpy.context.scene.world = w
            w.use_nodes = True
            w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
            for shape in parts.moving():
                o = shape.build()
                bake_points(o, n, "ao")
                save_mesh(o, o.name, ("ao",))
                bpy.data.objects.remove(o)
            T = motion(key)
            np.savez(os.path.join(OUT, key + "-run.npz"), **{"at:" + k: v for k, v in run(key).items()},
                     **{"is:" + k: v for k, v in parts.values(T).items()})
            with open(os.path.join(OUT, key + "-run.json"), "w") as f:
                json.dump({"mesh": {k: parts.MESH.get(k, k) for k in parts.LIT}, "lit": parts.LIT, "spots": list(parts.SPOTS),
                           "notes": parts.NOTES}, f)
