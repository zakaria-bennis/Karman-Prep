"""The hall of the research gallery: one bay, which repeats, and the tall doorway at its far end.

    PLACE_ASSETS=... GALLERY_OUT=... blender -b -P scripts/dev/gallery/hall.py -- look <name> <day|dusk> <samples>
    ... -- bake <samples>
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from kit import *


def plane(s, a, b, c, d, mat, **kw):
    s.add([a, b, c, d], [[0, 1, 2, 3]], mat, **kw)


def curtain(s, x0, x1, seed):
    """A linen curtain drawn to the side of the window: soft folds, tighter at the top."""
    rng = np.random.default_rng(seed)
    n, rows = 90, 14
    bend = np.cumsum(0.6 + 0.8 * rng.random(n))
    bend = bend / bend[-1] * 7.5 * 2 * math.pi
    size = 0.65 + 0.6 * np.interp(np.arange(n), np.arange(0, n + 9, 9), rng.random(len(np.arange(0, n + 9, 9))))
    v = []
    for j in range(rows + 1):
        t = j / rows
        z = 4.72 - t * 4.69
        for i in range(n):
            a = (0.028 + 0.03 * t) * size[i]
            lean = 0.02 * math.sin(t * 2.4 + i * 0.05)
            v.append((x0 + (x1 - x0) * i / (n - 1) + 0.012 * math.cos(bend[i]) + lean, -DEEP + 0.11 + a * math.sin(bend[i] + 0.3 * t), z))
    f = [[j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i] for j in range(rows) for i in range(n - 1)]
    s.add(v, [q[::-1] for q in f], "linen", tint=(1, 0.98, 0.94), smooth=True)


def bay():
    h = PITCH / 2
    s = Shape("bay")
    # floor boards run along the hall
    plane(s, (-h, 0.05, 0), (-h, -DEEP - 0.01, 0), (h, -DEEP - 0.01, 0), (h, 0.05, 0), "floor", grain="y")
    # the wall for the works stands a hand off the floor on a dark gap
    plane(s, (-h, 0, 0.055), (h, 0, 0.055), (h, 0, TALL), (-h, 0, TALL), "plaster")
    plane(s, (-h, 0.05, 0), (h, 0.05, 0), (h, 0.05, 0.06), (-h, 0.05, 0.06), "walnut")
    plane(s, (-h, 0.05, 0.055), (h, 0.05, 0.055), (h, 0, 0.055), (-h, 0, 0.055), "plaster")
    # the ceiling: oak boards over oak ribs
    plane(s, (-h, 0, TALL), (h, 0, TALL), (h, -DEEP, TALL), (-h, -DEEP, TALL), "oak", grain="y")
    for k in range(8):
        x = -h + 0.4 + k * 0.8
        s.box((x - 0.045, -DEEP, TALL - 0.3), (x + 0.045, 0, TALL + 0.02), "oak", skip="+z+y-y", grain="y")
    # a stone pier on each side, with a beam across
    for y0, y1 in ((-PIER_D, 0.05), (-DEEP - 0.05, -DEEP + PIER_D)):
        s.box((-h - PIER_W / 2, y0, -0.01), (-h + PIER_W / 2, y1, TALL + 0.02), "stone", bevel=0.012, skip="-z+z", shift=(1.1, 0.35))
    s.box((-h - 0.17, -DEEP + PIER_D, TALL - 0.46), (-h + 0.17, -PIER_D, TALL + 0.02), "oak", skip="+z+y-y", grain="y")
    # the window wall, deep and of stone, with an oak seat in it
    y, back, w = -DEEP, -DEEP - REVEAL, WIN_W / 2
    for x0, x1, z0, z1 in ((-h, -w, 0, TALL), (w, h, 0, TALL), (-w, w, 0, WIN_LOW - 0.06), (-w, w, WIN_HIGH, TALL)):
        plane(s, (x1, y, z0), (x0, y, z0), (x0, y, z1), (x1, y, z1), "plaster")
    for x, d in ((-w, 1), (w, -1)):
        q = [(x, y, WIN_LOW), (x, back, WIN_LOW), (x, back, WIN_HIGH), (x, y, WIN_HIGH)]
        s.add(q, [[0, 1, 2, 3] if d < 0 else [3, 2, 1, 0]], "stone")
    plane(s, (-w, back, WIN_HIGH), (w, back, WIN_HIGH), (w, y, WIN_HIGH), (-w, y, WIN_HIGH), "stone")
    s.box((-w, back, WIN_LOW - 0.06), (w, y + 0.09, WIN_LOW), "oak", bevel=0.008, grain="x")
    at = back + 0.05
    for x in (-w + 0.035, -w / 3, w / 3, w - 0.035):
        s.box((x - 0.035, at, WIN_LOW), (x + 0.035, at + 0.11, WIN_HIGH), "oak", grain="z", skip="-z+z")
    for z in (WIN_LOW + 0.04, 3.52, WIN_HIGH - 0.04):
        s.box((-w, at + 0.01, z - 0.035), (w, at + 0.1, z + 0.035), "oak", grain="x", skip="+x-x")
    curtain(s, w + 0.02, h - PIER_W / 2 - 0.02, 4)
    return s.build()


def doorway():
    """The end of the hall: a stone wall with one opening, as tall as two people and more, onto the valley."""
    s = Shape("door")
    x, deep = PITCH / 2, 0.7
    a, b, top = -DEEP + 1.4, -1.4, 4.55
    for y0, y1, z0, z1 in ((-DEEP, a, 0, TALL), (b, 0.06, 0, TALL), (a, b, top, TALL)):
        plane(s, (x, y1, z0), (x, y0, z0), (x, y0, z1), (x, y1, z1), "stone", shift=(0.4, 0.2))
    s.add([(x, a, 0), (x + deep, a, 0), (x + deep, a, top), (x, a, top)], [[3, 2, 1, 0]], "stone")
    s.add([(x, b, 0), (x + deep, b, 0), (x + deep, b, top), (x, b, top)], [[0, 1, 2, 3]], "stone")
    plane(s, (x, a, top), (x, b, top), (x + deep, b, top), (x + deep, a, top), "stone")
    plane(s, (x, a, 0), (x + deep, a, 0), (x + deep, b, 0), (x, b, 0), "stone")
    return s.build()


def copies(o, ks):
    made = []
    for k in ks:
        c = bpy.data.objects.new(f"{o.name}{k}", o.data)
        c.location.x = k * PITCH
        bpy.context.scene.collection.objects.link(c)
        made.append(c)
    return made


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    clear()
    one = bay()
    if args[0] == "look":
        copies(one, (-2, -1, 1, 2, 3))
        end = doorway()
        end.location.x = 3 * PITCH
        hour(args[2])
        n = int(args[3])
        views = {
            "in": ((-2.6, -4.9, 1.62), (3.2, -2.5, 1.9), 52),
            "stop": ((0, -5.6, 1.7), (0, 0, 1.9), 36),
            "end": ((9.0, -3.8, 1.65), (22, -3.8, 2.1), 46),
        }
        for v in args[4:] or views:
            camera(*views[v], 960, 600)
            picture(os.path.join(OUT, f"{args[1]}-{v}-{args[2]}.jpg"), n, 0.0)
    elif args[0] == "around":
        # what brass and glaze mirror: the hall seen all the way round from in front of a work
        copies(one, (-2, -1, 1, 2))
        for which in ("day", "dusk"):
            hour(which)
            o = camera((-1.0, -1.6, 1.8), (-1.0, 0, 1.8), 40, 512, 256)
            o.data.type = "PANO"
            o.data.panorama_type = "EQUIRECTANGULAR"
            engine(int(args[1]))
            s = bpy.context.scene
            s.render.image_settings.file_format = "OPEN_EXR"
            s.render.filepath = os.path.join(OUT, f"around-{which}.exr")
            bpy.ops.render.render(write_still=True)
    else:
        n = int(args[1])
        others = copies(one, (-2, -1, 1, 2))
        end = doorway()
        end.hide_render = True
        unwrap(one, 0.0022)
        for which in ("day", "dusk"):
            hour(which)
            bake_picture(one, 2048, n, "bay-" + which)
        save_mesh(one, "bay")
        for c in others[2:]:
            c.hide_render = True
        end.hide_render = False
        unwrap(end, 0.004)
        for which in ("day", "dusk"):
            hour(which, (-2, -1, 0))
            bake_picture(end, 1024, n, "door-" + which)
        save_mesh(end, "door")
