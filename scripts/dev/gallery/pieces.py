"""The eight works of the research gallery, each made from its study's own numbers (read in the papers, 2026-12-24).
Some of them move. The first: sand.py is how, sand_parts.py its shapes, and machines.py lights the parts that turn. The
second: tops.py, tops_parts.py, tops_skin.py for the paint, and sculpture.py.

A work hangs with its middle at (-1.35, 0, 1.85) of its bay; the words stand to its right.

    ... blender -b -P scripts/dev/gallery/pieces.py -- look <file> <day|dusk> <samples> <key> ...
    ... -- bake <samples> <key> ...
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import crows_parts
import hands_parts
import numpy as np
import sand_parts
import tops_parts
import tortoises_parts
from hall import bay, copies
from kit import *

X, Z = -1.35, 1.85


class Work:
    """`flat` parts keep their light as a picture; `round` ones, small and many, keep it at their corners."""

    def __init__(self, key):
        self.key = key
        self.flat, self.round = Shape(key + "-flat"), Shape(key + "-round")
        self.words = []
        self.rng = np.random.default_rng(7)

    def word(self, text, x, y, z, size=0.075, align="center", ink="dark", turn=0, weight=600):
        """Lettering on the work or on the wall: its middle line at z, `size` its letters' full height."""
        self.words.append(dict(text=text, at=[round(X + x, 4), round(y, 4), round(z, 4)], size=size, align=align,
                               ink=ink, turn=turn, weight=weight))


# ---------------------------------------------------------------- 1. recall beats rereading

def recall(w):
    """Roediger and Karpicke 2006: after five minutes the students who reread were ahead, 81 to 75 percent; after a
    week the ones who had practiced recalling were, 56 to 42. Two trays of sand: sand_parts.py."""
    sand_parts.fixed(w)


# ---------------------------------------------------------------- 2. spacing

def spacing(w):
    """Cepeda and others 2008: people who came back to the same facts three weeks later remembered 77 percent more, almost
    a year on, than people who went over them twice in one sitting. Two tops, each pushed twice: tops_parts.py."""
    tops_parts.fixed(w)


# ---------------------------------------------------------------- 3. practice tests

BOOKS = (
    ("High", (("Practice tests", 0.15, 0.44, (0.02, 0.06, 0.14)), ("Spaced practice", 0.14, 0.42, (0.03, 0.11, 0.12)))),
    ("Moderate", (("Asking why", 0.115, 0.39, (0.23, 0.17, 0.1)), ("Explaining steps", 0.13, 0.42, (0.16, 0.12, 0.09)),
                  ("Mixed practice", 0.11, 0.4, (0.27, 0.22, 0.15)))),
    ("Low", (("Summarizing", 0.11, 0.4, (0.3, 0.27, 0.23)), ("Highlighting", 0.1, 0.38, (0.36, 0.32, 0.26)),
             ("Keyword tricks", 0.115, 0.41, (0.25, 0.22, 0.19)), ("Picturing it", 0.1, 0.38, (0.33, 0.3, 0.26)),
             ("Rereading", 0.11, 0.4, (0.21, 0.19, 0.17)))),
)


def book(w, x, z, wide, tall, ink, title):
    r, deep = w.round, 0.21
    y = -0.225
    cover = 0.0045
    ink = np.array(ink) * 4.2
    # the pages, a little inside the boards
    r.box((x + cover, y + 0.012, z + 0.006), (x + wide - cover, y + deep - 0.007, z + tall - 0.006), "plain", bevel=0.001, tint=(0.72, 0.66, 0.54))
    for a in (x, x + wide - cover):
        r.box((a, y + 0.012, z), (a + cover, y + deep, z + tall), "cloth", bevel=0.0012, tint=ink)
    # a rounded back, with the groove where it hinges
    n, rows = 14, 8
    v = []
    for j in range(rows + 1):
        for i in range(n + 1):
            t = i / n * 2 - 1
            v.append((x + wide / 2 + t * wide / 2, y + 0.014 - 0.017 * math.sqrt(max(0, 1 - t * t)) - 0.0012 * math.cos(t * 9), z + tall * j / rows))
    q = [[j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i] for j in range(rows) for i in range(n)]
    r.add(v, q, "cloth", tint=ink, smooth=True)
    r.add([v[i] for i in range(n + 1)], [list(range(n + 1))[::-1]], "cloth", tint=ink)
    r.add([v[rows * (n + 1) + i] for i in range(n + 1)], [list(range(n + 1))], "cloth", tint=ink)
    for at in (0.045, 0.052, tall - 0.052, tall - 0.045):
        band = [(p[0], p[1] - 0.0008, z + at + d) for d in (0, 0.0022) for p in v[: n + 1]]
        r.add(band, [[i, i + 1, n + 2 + i, n + 1 + i] for i in range(n)], "brass", smooth=True)
    w.word(title, x + wide / 2 - X, y - 0.0045, z + tall / 2, size=0.036, ink="foil", turn=-90, weight=600)


def shelf(w, z, deep=0.25, thick=0.036, wide=0.98):
    w.flat.box((X - wide, -deep, z - thick), (X + wide, 0, z), "oak", bevel=0.004, skip="+y", grain="x")


def tests(w):
    """Dunlosky and others 2013: ten ways to study, two rated high, three moderate, five low."""
    for (rating, books), z in zip(BOOKS, (Z + 0.3, Z - 0.23, Z - 0.76)):
        shelf(w, z, wide=0.9)
        x = X - 0.84
        for title, wide, tall, ink in books:
            book(w, x, z, wide, tall, ink, title)
            x += wide + 0.004
        # a brass plate keeps them up
        w.round.box((x + 0.002, -0.2, z), (x + 0.0055, -0.06, z + 0.17), "brass", bevel=0.001)
        w.round.box((x + 0.002, -0.2, z), (x + 0.11, -0.06, z + 0.0035), "brass", bevel=0.001)
        w.word(rating, 0.86, -0.004, z + 0.13, size=0.105, align="right")


# ---------------------------------------------------------------- 4. mixed practice

def mixed(w):
    """Rohrer and others 2020: on the surprise test the classes whose practice was mixed scored 61 percent, the others
    38. Two crows with the same three keys before the same eight locks: crows_parts.py. How many each opens is the
    founder's choice, to be seen at a glance, and not the study's scores."""
    crows_parts.fixed(w)


# ---------------------------------------------------------------- 5. feedback

EFFECTS = (0.14, 0.20, 0.24, 0.31, 0.34, 0.37, 0.42, 0.46, 0.52, 0.64, 0.94, 0.95, 1.10)


def feedback(w):
    """Hattie and Timperley 2007, table 2: the effect of thirteen kinds of feedback, praise the least of them all and
    cues the most (the one below zero, programmed instruction, is not feedback a tutor gives)."""
    base = Z - 0.56
    shelf(w, base, deep=0.17, thick=0.05)
    for k, e in enumerate(EFFECTS):
        x, h, rad = X + (k - 6) * 0.143, e * 1.1, 0.05
        rim = [(rad, 0.0), (rad, h - 0.004), (rad - 0.0015, h), (rad - 0.0055, h), (rad - 0.007, h - 0.004), (rad - 0.007, h - 0.12)]
        n = max(3, int(h / 0.08))
        rim[1:1] = [(rad, h * i / n) for i in range(1, n)]
        w.round.lathe(rim, (x, -0.085, base), "z", "brass", turns=28)
    for k, name in ((0, "Praise"), (12, "Cues")):
        x = (k - 6) * 0.143
        w.word(name, x + (-0.05 if k == 0 else 0.05), -0.004, base - 0.13, size=0.095, align="left" if k == 0 else "right")
    w.word("0.14", -6 * 0.143 - 0.035, -0.004, base + 0.14 * 1.1 + 0.125, size=0.085)
    w.word("1.10", 6 * 0.143, -0.004, base + 1.10 * 1.1 + 0.09, size=0.085)


# ---------------------------------------------------------------- 6. tutoring

def tutoring(w):
    """Nickow and others 2024: 89 randomized trials, scores up by 0.288 of a standard deviation. Two hills of
    students, to scale: the one behind has been tutored."""
    base, sd, high = Z - 0.6, 0.31, 1.05
    shelf(w, base, deep=0.2, thick=0.05)
    n = 72
    for mat, y0, y1, shift, tint in (("pale", -0.075, -0.02, 0.288 * sd, (1.05, 1.02, 0.98)), ("walnut", -0.155, -0.1, 0.0, (1, 1, 1))):
        cx = X - 0.045 + shift
        xs = np.linspace(-0.9 + (0 if shift else 0), 0.86, n + 1)
        zs = 0.012 + high * np.exp(-0.5 * (xs / sd) ** 2)
        ring = [(cx + a, base + b) for a, b in zip(xs, zs)]
        front = [(a, y0, b) for a, b in ring] + [(a, y0, base) for a, _ in ring]
        w.flat.add(front, [[n + 1 + i, n + 2 + i, i + 1, i] for i in range(n)], mat, tint=tint, grain="z")
        top = [(a, y, b) for y in (y0, y1) for a, b in ring]
        w.flat.add(top, [[i, i + 1, n + 2 + i, n + 1 + i] for i in range(n)], mat, tint=tint, grain="y", smooth=True)
        rod = [(0.0055, 0.0), (0.0055, high + 0.16), (0.004, high + 0.163), (0.0002, high + 0.164)]
        w.round.lathe(rod, (cx, y0 - 0.0065, base), "z", "brass", turns=14)
        w.word("Tutored" if shift else "Not tutored", cx - X + (0.045 if shift else -0.045), -0.004, base + high + 0.115,
               size=0.095, align="left" if shift else "right")


# ---------------------------------------------------------------- 7. small steps

def steps(w):
    """Rai and others 2023: everyone was asked for the same 200 hours; the people given a small goal every week or two
    gave 7 to 8 percent more time. Two tortoises on the same road: tortoises_parts.py. How far apart they end is the
    founder's choice, to be seen at a glance; the words beside it carry the number."""
    tortoises_parts.fixed(w)


# ---------------------------------------------------------------- 8. learning with AI

def ai(w):
    """Bastani and others 2025: in practice, plain AI 48 percent better and the version that only gave hints 127
    percent better than no AI; on the exam alone, 17 percent worse and no different. Three hands that learn to draw a
    circle: hands_parts.py."""
    hands_parts.fixed(w)


WORKS = dict(retrieval=recall, spacing=spacing, review=tests, mixed=mixed, feedback=feedback, tutoring=tutoring,
             steps=steps, ai=ai)


# these stand far enough off the wall to throw their shadow down to the floor
MOVING = ("retrieval", "spacing", "mixed", "steps", "ai")


def make(key):
    w = Work(key)
    WORKS[key](w)
    parts = [s.build() for s in (w.flat, w.round) if s.f]
    return w, parts


def hang(low=0.6):
    """The wall behind the work, down to `low`, to carry its shadow."""
    s = Shape("shade")
    a, b, c, d = X - 1.3, X + 1.3, low, Z + 1.1
    s.add([(a, -0.0015, c), (b, -0.0015, c), (b, -0.0015, d), (a, -0.0015, d)], [[0, 1, 2, 3]], "plaster")
    return s.build()


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    clear()
    copies(bay(), (-1, 1))
    if args[0] == "look":
        _, name, which, n, *keys = args
        hour(which, (-1, 0, 1))
        for key in keys or WORKS:
            w, parts = make(key)
            for t in w.words:
                c = bpy.data.curves.new("t", "FONT")
                c.body, c.size, c.align_x, c.align_y = t["text"], t["size"] * 1.25, t["align"].upper(), "CENTER"
                o = bpy.data.objects.new("t", c)
                bpy.context.scene.collection.objects.link(o)
                o.location = t["at"]
                o.rotation_euler = (math.radians(90), math.radians(-t["turn"]), 0)
                if t["ink"] == "foil":
                    c.materials.append(material("brass"))
                else:
                    m = bpy.data.materials.get("ink") or bpy.data.materials.new("ink")
                    m.use_nodes = True
                    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.02, 0.016, 0.02, 1)
                    c.materials.append(m)
                parts.append(o)
            camera((-1.35, -4.6, 1.75), (-1.35, 0, 1.8), 27, 960, 800)
            picture(os.path.join(OUT, f"{name}-{key}-{which}.jpg"), int(n))
            for o in parts:
                bpy.data.objects.remove(o)
    else:
        _, n, *keys = args
        for key in keys or WORKS:
            # a shelf throws its shadow far down the wall
            shade = hang(0.24 if key in MOVING else 0.6)
            unwrap(shade, 0.01)
            w, parts = make(key)
            lights = []
            for o in parts:
                if o.name.endswith("flat"):
                    unwrap(o, 0.003)
            for which in ("day", "dusk"):
                hour(which, (-1, 0, 1))
                bake_picture(shade, 512, int(n), f"{key}-shade-{which}")
                for o in parts:
                    if o.name.endswith("flat"):
                        bake_picture(o, 1024, int(n), f"{o.name}-{which}")
                    else:
                        bake_points(o, int(n), which)
            for o in parts:
                save_mesh(o, o.name, () if o.name.endswith("flat") else ("day", "dusk"))
            with open(os.path.join(OUT, key + ".json"), "w") as f:
                json.dump(w.words, f)
            for o in parts:
                bpy.data.objects.remove(o)
            save_mesh(shade, key + "-shade" if key in MOVING else "shade")
            bpy.data.objects.remove(shade)
