"""The eight works of the research gallery, each made from its study's own numbers (read in the papers, 2026-12-24).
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
import numpy as np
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
    """Roediger and Karpicke 2006, experiment 1: reread 81, 54, 42 percent; tested 75, 68, 56 percent, after five
    minutes, two days and a week. Two wool cords on linen; the days are to scale."""
    f, r = w.flat, w.round
    f.box((X - 0.98, -0.055, Z - 0.72), (X + 0.98, 0, Z + 0.72), "linen", bevel=0.01, skip="+y")
    for lo, hi, g in (
        ((-1.0, -0.07, -0.74), (1.0, 0, -0.72), "x"), ((-1.0, -0.07, 0.72), (1.0, 0, 0.74), "x"),
        ((-1.0, -0.07, -0.72), (-0.98, 0, 0.72), "z"), ((0.98, -0.07, -0.72), (1.0, 0, 0.72), "z")):
        f.box((X + lo[0], lo[1], Z + lo[2]), (X + hi[0], hi[1], Z + hi[2]), "walnut", bevel=0.003, skip="+y", grain=g)
    px = lambda day: X - 0.72 + day * 0.165
    pz = lambda pct: Z + (pct - 60) * 0.0215 + 0.05
    lines = (("Reread", (81, 54, 42), (0.36, 0.05, 0.035), 0), ("Answered", (75, 68, 56), (0.02, 0.13, 0.2), 1))
    for name, got, ink, k in lines:
        pins = [(px(d), pz(p)) for d, p in zip((0, 2, 7), got)]
        path = []
        for (x0, z0), (x1, z1) in zip(pins, pins[1:]):
            n = 90
            for i in range(n):
                t = i / n
                path.append((x0 + (x1 - x0) * t, -0.083 - 0.004 * k, z0 + (z1 - z0) * t - 0.012 * math.sin(math.pi * t)))
        path.append((pins[-1][0], -0.083 - 0.004 * k, pins[-1][1]))
        # a hand's length hangs loose past the last pin
        x, z = pins[-1]
        path += [(x + 0.014 + 0.012 * math.sin(t * 3), -0.08, z - 0.13 * t) for t in np.linspace(0.06, 1, 22)]
        path = np.array(path)
        d = np.gradient(path, axis=0)
        step = np.linalg.norm(d, axis=1)
        d /= step[:, None]
        run = np.cumsum(step)
        side = np.cross(d, [0, 1, 0.0])
        side /= np.linalg.norm(side, axis=1)[:, None]
        for ply in range(3):
            a = run / 0.046 * 2 * math.pi + ply * 2 * math.pi / 3
            strand = path + 0.0068 * (np.cos(a)[:, None] * side + np.sin(a)[:, None] * np.array([0, 1, 0]))
            r.tube(strand, 0.0072, "wool", sides=7, tint=np.array(ink) * (0.9 + 0.1 * ply))
        for (x, z), p, first in zip(pins, got, (1, 0, 0)):
            head = [(0.007, 0.0), (0.007, -0.056), (0.017, -0.059), (0.0185, -0.064), (0.013, -0.07), (0.0005, -0.072)]
            r.lathe(head, (x, -0.05, z), "y", "brass", turns=18)
            up = (name == "Reread") == bool(first)
            if p != got[-1]:
                w.word(f"{p}%", x - X - (0.05 if first and k else 0), -0.058, z + (0.092 if up else -0.092), size=0.085)
        x, z = pins[-1]
        w.word(f"{got[-1]}%", x - X + 0.09, -0.058, z + 0.02, size=0.12, align="left", weight=700)
        w.word(name, x - X + 0.09, -0.058, z - 0.085, size=0.08, align="left")
    for d, t in ((0, "5 min"), (2, "2 days"), (7, "1 week")):
        w.word(t, px(d) - X, -0.058, Z - 0.63, size=0.075, weight=500)


# ---------------------------------------------------------------- 2. spacing

def spacing(w):
    """Cepeda and others 2008: with a test 350 days away, two sessions 21 days apart left people remembering 77
    percent more than the same two back to back. One peg a day: 1, 22 and 372."""
    f, r = w.flat, w.round
    f.box((X - 0.98, -0.04, Z - 0.68), (X + 0.98, 0, Z + 0.68), "pale", bevel=0.006, skip="+y", grain="x")
    turned = [(0.0165, 0.0), (0.0165, -0.026), (0.0145, -0.032), (0.009, -0.0365), (0.0004, -0.038)]
    big = [(0.015, 0.0), (0.015, -0.026), (0.025, -0.037), (0.029, -0.048), (0.025, -0.06), (0.013, -0.068), (0.0004, -0.07)]
    for k in range(372):
        x, z = X + (k % 31 - 15) * 0.0595, Z + (5.5 - k // 31) * 0.088
        if k + 1 in (1, 22, 372):
            r.lathe(big, (x, -0.039, z), "y", "brass", turns=24)
        else:
            t = 0.2 + 0.1 * w.rng.random()
            r.lathe(turned, (x, -0.039, z), "y", "plain", turns=12, tint=(t, t * 0.62, t * 0.42))
    w.word("Study", -0.8925, -0.043, Z + 0.59, align="left")
    w.word("Study again", 6 * 0.0595, -0.043, Z + 0.59)
    w.word("Test, a year on", 0.8025, -0.043, Z - 0.59, align="right")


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

GLAZE = ((0.03, 0.09, 0.3), (0.16, 0.36, 0.27), (0.3, 0.035, 0.03), (0.72, 0.68, 0.58))


def mixed(w):
    """Rohrer and others 2020: 38 percent on the surprise test after one type at a time, 61 percent after mixed.
    A glazed tile is a right answer; a bare one is not."""
    for x0, got, blocked, name in ((-0.5, 38, True, "One type at a time"), (0.5, 61, False, "Mixed")):
        cx, cz, half = X + x0, Z + 0.1, 0.455
        w.flat.box((cx - half, -0.03, cz - half), (cx + half, 0, cz + half), "walnut", bevel=0.004, skip="+y", grain="x")
        for lo, hi, g in (((-half, -half), (half, -half + 0.014), "x"), ((-half, half - 0.014), (half, half), "x"),
                          ((-half, -half + 0.014), (-half + 0.014, half - 0.014), "z"), ((half - 0.014, -half + 0.014), (half, half - 0.014), "z")):
            w.flat.box((cx + lo[0], -0.052, cz + lo[1]), (cx + hi[0], -0.03, cz + hi[1]), "walnut", bevel=0.002, skip="+y", grain=g)
        kinds = np.repeat(np.arange(4), 25)
        if not blocked:
            w.rng.shuffle(kinds)
        right = np.zeros(100, bool)
        right[w.rng.permutation(100)[:got]] = True
        for i in range(100):
            x, z = cx + (i % 10 - 4.5) * 0.0872, cz + (4.5 - i // 10) * 0.0872
            j = w.rng.normal(0, 0.0009, 2)
            s = 0.0398
            if right[i]:
                ink = np.array(GLAZE[kinds[i]]) * (0.85 + 0.3 * w.rng.random())
                w.round.box((x - s + j[0], -0.049, z - s + j[1]), (x + s + j[0], -0.029, z + s + j[1]), "glaze", bevel=0.0065, skip="+y", tint=ink)
            else:
                t = 0.9 + 0.2 * w.rng.random()
                w.round.box((x - s + j[0], -0.044, z - s + j[1]), (x + s + j[0], -0.029, z + s + j[1]), "plain", bevel=0.003, skip="+y",
                            tint=(0.5 * t, 0.33 * t, 0.235 * t))
        w.word(f"{got}%", x0, -0.004, cz - half - 0.12, size=0.15, weight=700)
        w.word(name, x0, -0.004, cz - half - 0.245, size=0.078)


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
    """Rai and others 2023: 200 hours in a year, or 4 hours every week. Fifty small steps, and the same height at
    once."""
    base, high = Z - 0.58, 1.15
    shelf(w, base, deep=0.3, thick=0.05)
    w.flat.box((X - 0.94, -0.27, base), (X - 0.6, -0.03, base + high), "walnut", bevel=0.006, skip="-z", grain="z")
    run, rise = 1.36 / 50, high / 50
    for k in range(50):
        x, t = X - 0.42 + k * run, 0.86 + 0.24 * w.rng.random()
        w.flat.box((x + 0.0009, -0.27, base), (x + run - 0.0009, -0.03, base + (k + 1) * rise), "pale", bevel=0.0022,
                   skip="-z+y", grain="z", tint=(t, t * 0.98, t * 0.95), shift=(k * 0.37, k * 0.61))
    w.word("200 hours a year", -0.94, -0.004, base - 0.14, size=0.085, align="left")
    w.word("4 hours a week", 0.94, -0.004, base - 0.14, size=0.085, align="right")


# ---------------------------------------------------------------- 8. learning with AI

def ai(w):
    """Bastani and others 2025: in practice, plain AI 48 percent better and the version that only gave hints 127
    percent better than no AI; on the exam alone, 17 percent worse and no different. One thin booklet for every
    two points."""
    rows = ((Z - 0.02, (100, 148, 227), "Practice, with help"), (Z - 0.76, (100, 83, 100), "Exam, on their own"))
    for z, piles, name in rows:
        shelf(w, z, deep=0.33, thick=0.045)
        for x0, count in zip((-0.66, 0.0, 0.66), piles):
            books = round(count / 2)
            a = count * 0.0024 / books
            lean = np.cumsum(w.rng.normal(0, 0.0009, (books, 2)), axis=0)
            for k in range(books):
                dx, dy = lean[k] + w.rng.normal(0, 0.0014, 2)
                if w.rng.random() < 0.02:
                    dx += w.rng.choice((-1, 1)) * 0.006
                t = 0.74 + 0.16 * w.rng.random()
                w.round.box((X + x0 - 0.19 + dx, -0.3 + dy, z + k * a), (X + x0 + 0.19 + dx, -0.03 + dy, z + (k + 1) * a),
                            "plain", bevel=0.0, skip="+y" + ("-z" if k else ""), tint=(t, t * 0.965, t * 0.89))
        w.word(name, -0.95, -0.004, z + 0.52, size=0.085, align="left")
    for x0, t in ((-0.66, "No AI"), (0.0, "Plain AI"), (0.66, "AI that gives hints")):
        w.word(t, x0, -0.004, Z - 0.9, size=0.078)


WORKS = dict(retrieval=recall, spacing=spacing, review=tests, mixed=mixed, feedback=feedback, tutoring=tutoring,
             steps=steps, ai=ai)


def make(key):
    w = Work(key)
    WORKS[key](w)
    parts = [s.build() for s in (w.flat, w.round) if s.f]
    return w, parts


def hang():
    """The wall behind the work, to carry its shadow."""
    s = Shape("shade")
    a, b, c, d = X - 1.3, X + 1.3, Z - 1.25, Z + 1.1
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
        shade = hang()
        unwrap(shade, 0.01)
        for key in keys or WORKS:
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
        save_mesh(shade, "shade")
