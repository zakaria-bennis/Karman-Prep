"""The museum hall of the Research page (founder, 2026-12-24: photorealistic, "a lot more ornate", "patterned, and
beautiful"; pale wood and light walls by day, dark ones in the evening). A round hall of equal bays: damask in carved
frames between fluted pilasters, gold leaves (ornament.py), a coffered ceiling with a slot of daylight, parquet.
bake.py works its light out for the page; look.py takes stills of it.

Lengths are meters. The wall is a circle of radius R seen from inside. Every exhibit has its own frame of reference:
x runs right along the wall, y goes into the wall (the room is negative y), z is up, and the wall stands at y = 0.
"""
import math
import os
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

from ornament import CROWN, MAPS, PANEL, RAIL, SKIRTING, cove, cut, drawn

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../../.."))
SCANS = os.environ.get("MUSEUM_SCANS", "/Users/zakariabennis/Karman-Prep-ops/gallery-1224/assets")
R, WIDE, TALL, STEP = 16.0, 7.0, 4.3, 5.0 / 16.0
EYE = 1.55


def at(k):
    """The frame of stop k (1 to 8), as a matrix."""
    a = k * STEP
    s, c = math.sin(a), math.cos(a)
    return Matrix(((c, s, 0, s * R), (-s, c, 0, c * R), (0, 0, 1, 0), (0, 0, 0, 1)))


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------- materials ----------
def nodes(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    return m, t, t.nodes["Principled BSDF"]


def node(t, kind, **kw):
    n = t.nodes.new("ShaderNode" + kind)
    for k, v in kw.items():
        if k.startswith("i_"):
            n.inputs[k[2:].replace("_", " ")].default_value = v
        else:
            setattr(n, k, v)
    return n


def math_(t, op, a, b=None):
    n = node(t, "Math", operation=op)
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            t.links.new(v, n.inputs[i])
    return n.outputs[0]


def ramp(t, src, stops):
    n = node(t, "ValToRGB")
    e = n.color_ramp.elements
    while len(e) < len(stops):
        e.new(0.5)
    for el, (p, c) in zip(e, stops):
        el.position = p
        el.color = (*c, 1) if len(c) == 3 else c
    t.links.new(src, n.inputs[0])
    return n.outputs[0]


def mapped(t, scale=(1, 1, 1), rot=(0, 0, 0), space="Object"):
    c = node(t, "TexCoord")
    m = node(t, "Mapping")
    m.inputs["Scale"].default_value = scale
    m.inputs["Rotation"].default_value = rot
    t.links.new(c.outputs[space], m.inputs[0])
    return m.outputs[0]


def noise(t, vec, scale, detail=6, rough=0.55, warp=0.0):
    n = node(t, "TexNoise", i_Scale=scale, i_Detail=detail, i_Roughness=rough, i_Distortion=warp)
    t.links.new(vec, n.inputs["Vector"])
    return n.outputs[0]


def bump(t, b, height, dist, strength=1.0):
    n = node(t, "Bump", i_Strength=strength, i_Distance=dist)
    t.links.new(height, n.inputs["Height"])
    if b.inputs["Normal"].is_linked:
        t.links.new(b.inputs["Normal"].links[0].from_socket, n.inputs["Normal"])
    t.links.new(n.outputs[0], b.inputs["Normal"])


_made = {}


def once(f):
    def g(*a, **kw):
        key = (f.__name__, a, tuple(sorted(kw.items())))
        if key not in _made:
            _made[key] = f(*a, **kw)
        return _made[key]

    return g


@once
def plaster(tone=(0.70, 0.62, 0.51), deep=1.0):
    """Old lime plaster: clouds of tone, trowel sweeps, a sandy grain, a few hairline cracks."""
    m, t, b = nodes("plaster")
    v = mapped(t)
    cloud, small, grain = noise(t, v, 0.7, 7, 0.6, 0.4), noise(t, v, 5, 6, 0.6), noise(t, v, 90, 4, 0.7)
    sweep = noise(t, mapped(t, (1, 1, 1.5), (0.3, 0.2, 0.5)), 1.7, 3, 0.5, 0.35)
    c = np.array(tone)
    col = ramp(t, cloud, [(0.28, tuple(c * (0.80, 0.79, 0.76))), (0.5, tuple(c)), (0.74, tuple(np.minimum(c * (1.13, 1.14, 1.17), 0.9)))])
    mix = node(t, "Mix", data_type="RGBA", blend_type="MULTIPLY")
    mix.inputs["Factor"].default_value = 0.55
    t.links.new(col, mix.inputs["A"])
    t.links.new(ramp(t, small, [(0.3, (0.78, 0.76, 0.72)), (0.65, (1, 1, 1))]), mix.inputs["B"])
    t.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.93
    b.inputs["Specular IOR Level"].default_value = 0.25
    bump(t, b, sweep, 0.022 * deep)
    bump(t, b, noise(t, v, 11, 8, 0.62, 0.15), 0.0065 * deep)
    bump(t, b, grain, 0.0011 * deep)
    return m


def scan(name, word="diff"):
    d = os.path.join(SCANS, name, "textures")
    return os.path.join(d, next(f for f in sorted(os.listdir(d)) if f"_{word}_" in f))


@once
def wood(name="oak_veneer_01", size=1.2, tint=(1, 1, 1), rough=0.5, turn=(0, 0, 0), deep=0.0008, seed=0.0):
    """Scanned wood, laid on from six sides, its own grain as the relief."""
    m, t, b = nodes("wood")
    v = mapped(t, (1 / size,) * 3, turn)
    if seed:
        v.node.inputs["Location"].default_value = (seed, seed * 1.7, seed * 0.6)
    i = node(t, "TexImage", projection="BOX", projection_blend=0.15)
    i.image = bpy.data.images.load(scan(name), check_existing=True)
    t.links.new(v, i.inputs[0])
    mix = node(t, "Mix", data_type="RGBA", blend_type="MULTIPLY")
    mix.inputs["Factor"].default_value = 1
    mix.inputs["B"].default_value = (*tint, 1)
    t.links.new(i.outputs[0], mix.inputs["A"])
    t.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    wear = noise(t, mapped(t), 3.0, 5)
    t.links.new(math_(t, "ADD", math_(t, "MULTIPLY", wear, 0.28), rough - 0.14), b.inputs["Roughness"])
    bump(t, b, i.outputs[0], deep)
    return m


@once
def metal(color=(0.72, 0.50, 0.24), rough=0.3, age=0.14):
    m, t, b = nodes("metal")
    b.inputs["Metallic"].default_value = 1
    v = mapped(t)
    n = noise(t, v, 9, 7, 0.65, 0.5)
    c = np.array(color)
    t.links.new(ramp(t, n, [(0.3, tuple(c * (0.62, 0.58, 0.52))), (0.62, tuple(c))]), b.inputs["Base Color"])
    t.links.new(math_(t, "ADD", math_(t, "MULTIPLY", n, age * 2), rough - age), b.inputs["Roughness"])
    bump(t, b, noise(t, v, 220, 2), 0.00012)
    return m


@once
def stone(tone=(0.66, 0.60, 0.50), size=1.4, rough=0.82, deep=1.0):
    """Pale limestone: a scan for its veins, pits and tool marks on top."""
    m, t, b = nodes("stone")
    i = node(t, "TexImage", projection="BOX", projection_blend=0.3)
    i.image = bpy.data.images.load(scan("marble_01"), check_existing=True)
    t.links.new(mapped(t, (1 / size,) * 3), i.inputs[0])
    v = mapped(t)
    mix = node(t, "Mix", data_type="RGBA", blend_type="MULTIPLY")
    mix.inputs["Factor"].default_value = 0.75
    mix.inputs["A"].default_value = (*tone, 1)
    t.links.new(ramp(t, noise(t, v, 6, 7, 0.65), [(0.25, (0.84, 0.82, 0.79)), (0.7, (1.06, 1.05, 1.04))]), mix.inputs["B"])
    two = node(t, "Mix", data_type="RGBA", blend_type="SOFT_LIGHT")
    two.inputs["Factor"].default_value = 0.7
    t.links.new(mix.outputs["Result"], two.inputs["A"])
    t.links.new(i.outputs[0], two.inputs["B"])
    t.links.new(two.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    pits = node(t, "TexVoronoi", i_Scale=70.0)
    t.links.new(v, pits.inputs["Vector"])
    bump(t, b, ramp(t, pits.outputs[0], [(0.0, (0, 0, 0)), (0.22, (1, 1, 1))]), 0.0012 * deep)
    bump(t, b, noise(t, v, 26, 7, 0.7), 0.004 * deep)
    return m


@once
def plain(color, rough=0.6, coat=0.0, name="plain"):
    m, t, b = nodes(name)
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.08
    bump(t, b, noise(t, mapped(t), 120, 3), 0.0002)
    return m


@once
def glow(color, power):
    m, t, b = nodes("glow")
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    b.inputs["Emission Color"].default_value = (*color, 1)
    b.inputs["Emission Strength"].default_value = power
    return m


# ---------- shapes ----------
def put(o, parent=None, m=None, bevel=0.0, smooth=False):
    bpy.context.scene.collection.objects.link(o)
    if parent is not None:
        o.parent = parent
    if m is not None:
        o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, 3, "ANGLE"
        b.harden_normals = False
    if smooth or bevel:
        for p in o.data.polygons:
            p.use_smooth = True
        if not smooth:
            o.modifiers.new("n", "WEIGHTED_NORMAL").keep_sharp = True
    return o


def mesh(name, verts, faces):
    d = bpy.data.meshes.new(name)
    d.from_pydata([tuple(map(float, v)) for v in verts], [], faces)
    d.update()
    return bpy.data.objects.new(name, d)


def box(size, loc, m, parent=None, bevel=0.004, rot=(0, 0, 0), name="box"):
    x, y, z = (s / 2 for s in size)
    v = [(i * x, j * y, k * z) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = put(mesh(name, v, f), parent, m, bevel)
    o.location, o.rotation_euler = loc, rot
    return o


def turned(profile, loc, m, parent=None, turns=64, rot=(0, 0, 0), name="turned"):
    """(radius, height) pairs spun round z, with sharp edges kept where the profile turns."""
    v, f = [], []
    for r, h in profile:
        for i in range(turns):
            a = i / turns * 2 * math.pi
            v.append((r * math.cos(a), r * math.sin(a), h))
    for j in range(len(profile) - 1):
        for i in range(turns):
            n = (i + 1) % turns
            f.append((j * turns + i, j * turns + n, (j + 1) * turns + n, (j + 1) * turns + i))
    f += [tuple(range(turns))[::-1], tuple(range(len(v) - turns, len(v)))]
    o = put(mesh(name, v, f), parent, m, smooth=True)
    o.data.set_sharp_from_angle(angle=math.radians(35))
    o.location, o.rotation_euler = loc, rot
    return o


def ball(r, loc, m, parent=None, name="ball"):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=r)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    o.parent = parent
    o.location = loc
    return o


def rod(a, b, r, m, parent=None, name="rod"):
    a, b = Vector(a), Vector(b)
    d = b - a
    o = turned([(r, 0), (r, d.length)], a, m, parent, 20, name=name)
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return o


def flat(points, thick, m, parent=None, bevel=0.0, name="flat"):
    """A flat shape in x and z, `thick` deep in y about its own middle."""
    n = len(points)
    v = [(x, -thick / 2, z) for x, z in points] + [(x, thick / 2, z) for x, z in points]
    f = [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [((i + 1) % n, i, n + i, n + (i + 1) % n) for i in range(n)]
    o = put(mesh(name, v, f), parent, m, bevel)
    import bmesh
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(o.data)
    b.free()
    return o


def words(text, loc, size, m, parent=None, align="CENTER", font="hanken-grotesk-latin-wght-normal"):
    """Lettering on the wall, as a museum sets it: thin, cut out, a hair in front of the plaster."""
    c = bpy.data.curves.new("words", "FONT")
    c.body, c.size, c.align_x, c.align_y = text, size, align, "CENTER"
    c.font = bpy.data.fonts.load(os.path.join(ROOT, "src/app/fonts/web", font + ".woff2"), check_existing=True)
    c.extrude, c.offset = 0.002, size * 0.012
    o = bpy.data.objects.new("words", c)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m)
    o.parent, o.location, o.rotation_euler = parent, loc, (math.pi / 2, 0, 0)
    return o


def frame(w, h, m, parent, loc, face=0.075, deep=0.05):
    """A picture frame: a moulded section run round four mitred corners. The picture sits at y = -0.012."""
    sec = [(0, 0.010), (0, 0.022), (0.006, 0.026), (0.012, 0.022), (0.018, 0.030), (face * 0.62, deep), (face * 0.86, deep), (face, deep - 0.008), (face, 0)]
    e = empty(parent, loc)
    S = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for s in range(4):
        A, B = S[s], S[(s + 1) % 4]
        v = [(c[0] * (w / 2 + o), -d, c[1] * (h / 2 + o)) for c in (A, B) for o, d in sec]
        n = len(sec)
        put(mesh("frame", v, [(k, k + 1, n + k + 1, n + k) for k in range(n - 1)]), e, m)
    return e


def empty(parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new("group", None)
    bpy.context.scene.collection.objects.link(o)
    o.parent, o.location = parent, loc
    return o


def onwall(parent, x, z=0.0):
    """A place on the wall, x to the right of the stop: the wall curves, so it is turned to lie flat on it."""
    a = x / R
    o = empty(parent, (R * math.sin(a), R * math.cos(a) - R, z))
    o.rotation_euler = (0, 0, -a)
    return o


def stop(k):
    o = empty()
    o.matrix_world = at(k)
    return o


# ---------- the hall ----------
def ring(r0, r1, z0, z1, a0, a1, m, n=400, name="ring"):
    """A strip from (r0, z0) to (r1, z1), run round the curve. Its coordinates are its own, so the grain is even."""
    v, f = [], []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        for r, z in ((r0, z0), (r1, z1)):
            v.append((r * math.sin(a), r * math.cos(a), z))
    for i in range(n):
        f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    return put(mesh(name, v, f), None, m, smooth=True)


NIGHT = os.environ.get("MUSEUM_HOUR", "day") == "dusk"
SLOT = 1.35  # how wide the opening to the sky is, beside the wall
LEFT, WIDTH = -1.40, STEP * R  # one bay of the hall: from its pilaster to the next one, along the wall
RAIL_Z, FRIEZE_Z = 0.86, 3.14


@once
def limed(kind="wood"):
    """The hall's own wood: pale limed oak by day, dark walnut in the evening."""
    if NIGHT:
        return wood("natural_walnut_veneer", 1.1, (0.30, 0.165, 0.10), 0.36, (0, math.pi / 2, 0))
    return wood("oak_veneer_01", 1.1, PALE, 0.46, (0, math.pi / 2, 0))


@once
def gilt():
    """Old gold leaf, rubbed on the high places."""
    return metal((0.80, 0.55, 0.22) if NIGHT else (0.86, 0.66, 0.36), 0.33, 0.12)


def tiled(t, name, u0=0.0, v0=0.0, turn=0):
    """A carved map (ornament.py) laid on by the mesh's own meters. Returns its height."""
    _, w, h = MAPS[name]
    m = node(t, "Mapping")
    t.links.new(node(t, "UVMap", uv_map="m").outputs[0], m.inputs[0])
    m.inputs["Scale"].default_value = (1 / w, 1 / h, 1)
    m.inputs["Location"].default_value = (u0 / w, v0 / h, 0)
    i = node(t, "TexImage", interpolation="Cubic")
    i.image = drawn(name)
    t.links.new(m.outputs[0], i.inputs[0])
    return i.outputs[0]


@once
def carved(name, ground, high, deep=0.012, gold=False, u0=0.0, v0=0.0, rough=0.6):
    """A surface carved with a map: `ground` between the leaves, `high` on them; gilded where `gold`."""
    m, t, b = nodes("carved-" + name)
    h = tiled(t, name, u0, v0)
    on = ramp(t, h, [(0.02, (0, 0, 0)), (0.12, (1, 1, 1))])
    age = noise(t, mapped(t), 3.2, 7, 0.65, 0.4)
    mix = node(t, "Mix", data_type="RGBA")
    t.links.new(on, mix.inputs["Factor"])
    for slot_, c in (("A", ground), ("B", high)):
        c = np.array(c)
        t.links.new(ramp(t, age, [(0.3, tuple(c * 0.84)), (0.7, tuple(c * 1.08))]), mix.inputs[slot_])
    t.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    if gold:
        t.links.new(math_(t, "MULTIPLY", on, 0.92), b.inputs["Metallic"])
    t.links.new(math_(t, "ADD", math_(t, "MULTIPLY", age, 0.25), rough - 0.12 - (0.18 if gold else 0)), b.inputs["Roughness"])
    bump(t, b, h, deep)
    bump(t, b, noise(t, mapped(t), 120, 3), 0.0004)
    return m


PALE, BAND = (1.62, 2.24, 3.45), (0.74, 0.66, 0.54)  # limed oak: the scan with its orange taken out
IVORY, CREAM = (0.70, 0.61, 0.475), (0.90, 0.86, 0.78)
INKY, TEAL, MOSS = (0.012, 0.030, 0.036), (0.026, 0.066, 0.070), (0.05, 0.10, 0.095)


@once
def silk():
    """The wall: a woven damask, tone on tone, so that words can be read on it."""
    m, t, b = nodes("silk")
    h = tiled(t, "damask")
    on = ramp(t, h, [(0.03, (0, 0, 0)), (0.16, (1, 1, 1))])
    ground, figure = (INKY, TEAL) if NIGHT else (IVORY, CREAM)
    age = noise(t, mapped(t), 0.9, 6, 0.6, 0.3)
    mix = node(t, "Mix", data_type="RGBA")
    t.links.new(on, mix.inputs["Factor"])
    for slot_, c in (("A", ground), ("B", figure)):
        c = np.array(c)
        t.links.new(ramp(t, age, [(0.3, tuple(c * 0.93)), (0.7, tuple(c * 1.04))]), mix.inputs[slot_])
    t.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    # the figure is satin, the ground is matt
    t.links.new(math_(t, "SUBTRACT", 0.82, math_(t, "MULTIPLY", on, 0.36)), b.inputs["Roughness"])
    b.inputs["Sheen Weight"].default_value = 0.25
    bump(t, b, h, 0.0035)
    weave = node(t, "TexWave", i_Scale=260.0, wave_type="BANDS", bands_direction="Z")
    t.links.new(mapped(t), weave.inputs["Vector"])
    bump(t, b, weave.outputs[0], 0.00025)
    return m


class Bay:
    """Meshes drawn flat (x along the wall, y into the room as minus, z up) and then bent to the hall's curve."""

    def __init__(self, bent=True):
        self.parts, self.bent = {}, bent

    def add(self, m, v, f, uv):
        V, F, U, S = self.parts.setdefault(m, ([], [], [], []))
        n = len(V)
        V += v
        F += [tuple(i + n for i in q) for q in f]
        U += uv
        S += [False] * len(f)

    def sheet(self, m, x0, x1, z0, z1, y=0.0, n=24, u0=None, v0=None):
        u0, v0 = x0 if u0 is None else u0, z0 if v0 is None else v0
        v, f, uv = [], [], []
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            v += [(x, y, z0), (x, y, z1)]
        for i in range(n):
            f.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
            a, b_ = u0 + (x1 - x0) * i / n, u0 + (x1 - x0) * (i + 1) / n
            uv.append([(a, v0), (b_, v0), (b_, v0 + z1 - z0), (a, v0 + z1 - z0)])
        self.add(m, v, f, uv)

    def box(self, m, x0, x1, y0, y1, z0, z1, cut=0.006, faces="ftlrb"):
        """A block with its front edges cut."""
        c = cut
        v = [(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1), (x0 + c, y0, z0 + c), (x1 - c, y0, z0 + c), (x1 - c, y0, z1 - c), (x0 + c, y0, z1 - c),
             (x0, y0 + c, z0), (x1, y0 + c, z0), (x1, y0 + c, z1), (x0, y0 + c, z1)]
        f = [(4, 5, 6, 7), (8, 9, 5, 4), (9, 10, 6, 5), (10, 11, 7, 6), (11, 8, 4, 7), (0, 1, 9, 8), (1, 2, 10, 9), (2, 3, 11, 10), (3, 0, 8, 11)]
        w, h = x1 - x0, z1 - z0
        uv = []
        for q in f:
            flat_ = q == (4, 5, 6, 7)
            uv.append([(v[i][0] - x0 - w / 2, v[i][2] - z0 - h / 2) if flat_ or abs(v[q[0]][0] - v[q[1]][0]) > 1e-6 else (v[i][1], v[i][2]) for i in q])
        self.add(m, v, f, uv)

    def sweep(self, m, profile, x0, x1, z, n=24):
        """A moulding along the wall."""
        k = len(profile)
        long = np.concatenate([[0], np.cumsum([math.dist(a, b_) for a, b_ in zip(profile, profile[1:])])])
        v, f, uv = [], [], []
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            v += [(x, y, z + q) for y, q in profile]
        for i in range(n):
            a, b_ = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
            for j in range(k - 1):
                f.append((i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1))
                uv.append([(a, long[j]), (b_, long[j]), (b_, long[j + 1]), (a, long[j + 1])])
        self.add(m, v, f, uv)

    def frame(self, m, profile, x0, x1, z0, z1, y=0.0, n=10):
        """A moulding round a rectangle, its corners mitred. The profile's second number runs inward."""
        k = len(profile)
        ring_ = [(x0 + (x1 - x0) * i / n, z0, 0) for i in range(n)] + [(x1, z0 + (z1 - z0) * i / 4, 1) for i in range(4)]
        ring_ += [(x1 - (x1 - x0) * i / n, z1, 2) for i in range(n)] + [(x0, z1 - (z1 - z0) * i / 4, 3) for i in range(4)]
        v, f, uv, run = [], [], [], 0.0
        at_ = []
        for i, (x, z, _) in enumerate(ring_):
            for d, q in profile:
                sx = (x0 + x1) / 2 + (x - (x0 + x1) / 2) * (1 - 2 * q / (x1 - x0))
                sz = (z0 + z1) / 2 + (z - (z0 + z1) / 2) * (1 - 2 * q / (z1 - z0))
                v.append((sx, y + d, sz))
            at_.append(run)
            nx = ring_[(i + 1) % len(ring_)]
            run += math.dist((x, z), nx[:2])
        at_.append(run)
        for i in range(len(ring_)):
            j = (i + 1) % len(ring_)
            for p in range(k - 1):
                f.append((i * k + p, j * k + p, j * k + p + 1, i * k + p + 1))
                uv.append([(at_[i], profile[p][1]), (at_[i + 1], profile[p][1]), (at_[i + 1], profile[p + 1][1]), (at_[i], profile[p + 1][1])])
        self.add(m, v, f, uv)

    def leaves(self, name, cx, cz, size, y, turn=0, flip=False, overhead=False):
        """Gilded leaves cut from a map and laid on the wall, `size` times as big as drawn, turned by half turns. Laid
        overhead, `cz` runs into the wall and `y` is their height."""
        m = leafwork(name)
        P, F = cut(name)
        v, uv = [], []
        s = -1 if turn % 4 == 2 else 1
        for a, b_ in P:
            x, z = cx + a * size * s * (-1 if flip else 1), cz + b_ * size * s
            v.append((x, z, y) if overhead else (x, y, z))
        back = flip != overhead
        f = [q[::-1] if back else q for q in F]
        for q in f:
            uv.append([P[i] for i in q])
        self.add(m, v, f, uv)

    def done(self, parent=None, name="bay"):
        made = []
        for m, (V, F, U, _) in self.parts.items():
            if self.bent:
                V = [((R + y) * math.sin(x / R), (R + y) * math.cos(x / R) - R, z) for x, y, z in V]
            o = mesh(name, V, F)
            uv = o.data.uv_layers.new(name="m")
            i = 0
            for q in U:
                for c in q:
                    uv.data[i].uv = c
                    i += 1
            made.append(put(o, parent, m))
        return made


def centered(name):
    """A map that is drawn once has its middle where its patch has its middle."""
    _, w, h = MAPS[name]
    return dict(u0=w / 2, v0=h / 2)


@once
@once
def leafwork(name):
    """The gold of leaves laid on the wall (Bay.leaves), carved with their map."""
    m, t, b = nodes("leafwork-" + name)
    h = tiled(t, name, **centered(name))
    c = np.array((0.80, 0.55, 0.22) if NIGHT else (0.84, 0.64, 0.35))
    age = noise(t, mapped(t), 9, 6, 0.6)
    t.links.new(ramp(t, age, [(0.3, tuple(c * 0.66)), (0.65, tuple(c))]), b.inputs["Base Color"])
    b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = 1.0, 0.36
    bump(t, b, h, 0.014)
    return m


def one_bay():
    """Everything that repeats, from one pilaster to the next. Returns its objects by what they are baked with."""
    w, g, silk_ = limed(), gilt(), silk()
    ground, high = ((0.022, 0.050, 0.054), (0.62, 0.42, 0.17)) if NIGHT else ((0.74, 0.68, 0.57), (0.86, 0.68, 0.40))
    x0, x1 = LEFT, LEFT + WIDTH
    b = Bay()
    # the low part of the wall: moulded panels, each with carved leaves
    b.sheet(w, x0, x1, 0.0, RAIL_Z, -0.004)
    b.sweep(w, SKIRTING, x0, x1, 0)
    b.sweep(w, RAIL, x0, x1, RAIL_Z)
    b.sheet(carved("beads", (0.10, 0.06, 0.035) if NIGHT else BAND, high, 0.006, True), x0, x1, RAIL_Z + 0.0345, RAIL_Z + 0.0645, -0.0352, v0=0.015)
    half = 0.17
    panels = ((x0 + half + 0.10, 1.10), (1.32, x1 - half - 0.10))
    for a, c in panels:
        n = 2
        wide = (c - a - 0.10 * (n - 1)) / n
        for i in range(n):
            p, q = a + i * (wide + 0.10), a + i * (wide + 0.10) + wide
            b.frame(w, PANEL, p, q, 0.235, RAIL_Z - 0.06, -0.004)
            b.frame(g, [(-0.001, 0.056), (-0.007, 0.059), (-0.007, 0.065), (-0.001, 0.068)], p, q, 0.235, RAIL_Z - 0.06, -0.004)
            b.leaves("lozenge", (p + q) / 2, (0.235 + RAIL_Z - 0.06) / 2, 0.95, -0.0085)
    # the silk, in two tall frames: the exhibit's and the words'
    b.sheet(silk_, x0, x1, RAIL_Z + 0.09, FRIEZE_Z, 0.0, 40)
    for a, c in panels:
        lo, hi = RAIL_Z + 0.20, FRIEZE_Z - 0.12
        b.frame(w, PANEL, a, c, lo, hi, 0.0, 14)
        b.frame(g, [(-0.001, 0.058), (-0.008, 0.062), (-0.008, 0.069), (-0.001, 0.073)], a, c, lo, hi, 0.0, 14)
        s = 0.34
        for cx, cz, turn, flip in ((a + 0.06 + s / 2, lo + 0.06 + s / 2, 0, False), (c - 0.06 - s / 2, lo + 0.06 + s / 2, 0, True), (c - 0.06 - s / 2, hi - 0.06 - s / 2, 2, False), (a + 0.06 + s / 2, hi - 0.06 - s / 2, 2, True)):
            b.leaves("corner", cx, cz, 1, -0.005, turn, flip)
    # frieze and cornice
    b.sweep(w, [(0, 0), (-0.02, 0.0), (-0.03, 0.012), (-0.03, 0.026), (-0.012, 0.04)], x0, x1, FRIEZE_Z - 0.03)
    b.sheet(carved("frieze", ground, high, 0.016, True), x0, x1, FRIEZE_Z + 0.01, FRIEZE_Z + 0.25, -0.012, v0=0.0)
    z = FRIEZE_Z + 0.25
    b.sweep(w, CROWN, x0, x1, z)
    n = 60
    for i in range(n):
        c = x0 + (i + 0.5) * WIDTH / n
        b.box(w, c - 0.024, c + 0.024, -0.088, -0.05, z + 0.066, z + 0.124, 0.004)
    b.sheet(carved("beads", (0.10, 0.06, 0.035) if NIGHT else BAND, high, 0.006, True), x0, x1, z + 0.139, z + 0.176, -0.1512, v0=0.071)
    b.sheet(plaster((0.055, 0.095, 0.095) if NIGHT else (0.86, 0.82, 0.74), 0.5), x0, x1, z + 0.25, TALL + 0.7, 0.0)
    # half a fluted pilaster at each end: the next bay brings the other half
    for side, c in ((1, x0), (-1, x1)):
        far = lambda d: (c, c + d) if side > 0 else (c - d, c)
        b.box(w, *far(half + 0.03), -0.105, 0, 0.0, 0.20, 0.008)
        b.sweep(w, [(-0.10, 0), *cove(-0.10, 0, -0.068, 0.05), (-0.068, 0.06)], *far(half + 0.012), 0.20, 2)
        lo, hi = 0.26, FRIEZE_Z - 0.40
        prof, flutes = [], 3
        for i in range(flutes + 1):  # a hollow, then a flat
            u = i * 0.112 - 0.040
            for a_ in np.linspace(0, math.pi, 9):
                px = u + 0.040 - 0.040 * math.cos(a_)
                if -1e-6 <= px <= half - 0.018:
                    prof.append((max(0.0, px), -0.068 + 0.030 * math.sin(a_)))
        prof += [(half - 0.012, -0.068), (half, -0.056), (half, 0)]
        v, f, uv = [], [], []
        for px, py in prof:
            v += [(c + side * px, py, lo), (c + side * px, py, hi)]
        for i in range(len(prof) - 1):
            q = (2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1)
            f.append(q if side > 0 else q[::-1])
            uv.append([(v[j][0], v[j][2]) for j in f[-1]])
        b.add(w, v, f, uv)
        b.sweep(g, [(-0.066, 0), (-0.082, 0.006), (-0.082, 0.02), (-0.066, 0.026)], *far(half + 0.006), hi - 0.002, 2)
        b.box(w, *far(half + 0.004), -0.074, 0, hi + 0.02, FRIEZE_Z - 0.09, 0.004)
        b.sheet(carved("frieze", (0.10, 0.06, 0.035) if NIGHT else BAND, high, 0.02, True), *far(half), hi + 0.045, hi + 0.285, -0.0755, 4, u0=(0 if side > 0 else -half) + 0.21, v0=0.0)
        b.box(w, *far(half + 0.035), -0.112, 0, FRIEZE_Z - 0.09, FRIEZE_Z - 0.005, 0.012)
    wall = b.done(name="wall")

    # the floor: a border with inlaid bands beside the wall, then pattern
    floor = parquet(x0, x1)

    # the ceiling: coffers with gilded rosettes; its beams go on across the light to the wall
    c = Bay()
    paint = plaster((0.030, 0.062, 0.066) if NIGHT else (0.84, 0.79, 0.70), 0.4)
    inner = -SLOT
    c.sheet(w, x0, x1, 0, 0.0001, 0)  # keeps the wood first
    rows = [inner - 1.13 * i for i in range(6)]
    n = 4
    step = WIDTH / n
    for i in range(n + 1):
        x = x0 + i * step
        wide = 0.11 if 0 < i < n else 0.055
        a_, b_ = (x - wide if i else x), (x + wide if i < n else x)
        soffit(c, w, a_, b_, rows[-1], 0.02, TALL - 0.24)
        for s in (a_, b_):
            side_wall(c, w, s, rows[-1], 0.02, TALL - 0.24, TALL + 0.5, s == a_)
    for y in rows[:-1]:
        for i in range(n):
            a_, b_ = x0 + i * step + (0.11 if i else 0.055), x0 + (i + 1) * step - (0.11 if i < n - 1 else 0.055)
            soffit(c, w, a_, b_, y - 0.20, y, TALL - 0.20)
            for yy in (y - 0.20, y):
                c.add(w, [(a_, yy, TALL - 0.20), (b_, yy, TALL - 0.20), (b_, yy, TALL + (0.6 if yy == inner else 0.02)), (a_, yy, TALL + (0.6 if yy == inner else 0.02))], [(0, 1, 2, 3)], [[(a_, 0), (b_, 0), (b_, 0.22), (a_, 0.22)]])
            lo, hi = y - 1.13, y - 0.20
            soffit(c, paint, a_, b_, lo, hi, TALL)
            # the coffer's own moulding, and its rosette
            overhead(c, g, a_ + 0.06, b_ - 0.06, lo + 0.06, hi - 0.06, 0.02, TALL - 0.004)
            overhead(c, w, a_, b_, lo, hi, 0.05, TALL - 0.03)
            mx, my, s = (a_ + b_) / 2, (lo + hi) / 2, 0.25
            c.leaves("rosette", mx, my, s / 0.15, TALL - 0.02, overhead=True)
    top = c.done(name="ceiling")

    # the far side, which only lends its light: tall windows of pale glass between posts
    d = Bay()
    pane = glow((0.12, 0.17, 0.30) if NIGHT else (1.0, 0.96, 0.88), 0.35 if NIGHT else 1.7)
    d.sheet(pane, x0, x1, 0.5, TALL, -WIDE)
    d.sheet(w, x0, x1, 0, 0.9, -WIDE + 0.03)
    for i in range(6):
        c_ = x0 + (i + 0.5) * WIDTH / 6
        d.sheet(w, c_ - 0.12, c_ + 0.12, 0.9, TALL, -WIDE + 0.04, 2)
    far_ = d.done(name="far")
    return {"wall": wall, "floor": floor, "ceiling": top, "far": far_}


def console(e, y, top, w=1.96, d=0.46):
    """The table an exhibit stands on, made like the wall behind it. Its front has a plain band for the label."""
    m, g = limed(), gilt()
    high = (0.62, 0.42, 0.17) if NIGHT else (0.86, 0.68, 0.40)
    beads = carved("beads", (0.10, 0.06, 0.035) if NIGHT else BAND, high, 0.006, True)
    box((w, d, 0.034), (0, y, top - 0.017), m, e, 0.01)
    for dx, dz, h in ((0.05, 0.055, 0.042), (0.12, 0.086, 0.02)):
        box((w - dx, d - dx, h), (0, y, top - dz), m, e, 0.008)
    bw, bd, high_ = w - 0.17, d - 0.13, top - 0.096
    box((bw, bd, high_), (0, y, high_ / 2), m, e, 0.006)
    box((bw + 0.07, bd + 0.07, 0.10), (0, y, 0.05), m, e, 0.012)
    f = empty(e, (0, y - bd / 2, 0))
    b = Bay(bent=False)
    b.sheet(beads, -bw / 2 + 0.01, bw / 2 - 0.01, high_ - 0.032, high_ - 0.002, -0.003, 2, v0=0.015)
    lo, hi = 0.135, high_ - 0.235
    wide = (bw - 0.10) / 2 - 0.02
    for c in (-(wide / 2 + 0.02), wide / 2 + 0.02):
        b.frame(m, PANEL, c - wide / 2, c + wide / 2, lo, hi, 0.0, 2)
        b.frame(g, [(-0.001, 0.056), (-0.007, 0.059), (-0.007, 0.065), (-0.001, 0.068)], c - wide / 2, c + wide / 2, lo, hi, 0.0, 2)
        b.leaves("lozenge", c, (lo + hi) / 2, 0.76, -0.005)
    b.done(f, "console")


GILT_FRAME = [(0, -0.098), (-0.030, -0.098), *cove(-0.030, -0.098, -0.062, -0.070, 6, True), (-0.080, -0.066), (-0.080, -0.055), (-0.068, -0.049)]


def fine_frame(w, h, parent, at_=(0, 0, 0)):
    """A picture frame: carved wood outside, a gilded band of eggs and darts, a gilded lip."""
    f = empty(parent, at_)
    b = Bay(bent=False)
    m, g = limed(), gilt()
    high = (0.62, 0.42, 0.17) if NIGHT else (0.86, 0.68, 0.40)
    box_ = (-w / 2, w / 2, -h / 2, h / 2)
    b.frame(m, GILT_FRAME, *box_, 0.0, 2)
    b.frame(carved("beads", tuple(0.62 * c for c in high), high, 0.007, True), [(-0.066, -0.049), (-0.056, -0.012)], *box_, 0.0, 2)
    b.frame(g, [(-0.056, -0.012), (-0.064, -0.009), (-0.064, -0.002), (-0.058, 0.0), (-0.010, 0.0)], *box_, 0.0, 2)
    b.done(f, "frame")


def soffit(b, m, x0, x1, y0, y1, z):
    b.add(m, [(x0, y0, z), (x0, y1, z), (x1, y1, z), (x1, y0, z)], [(0, 1, 2, 3)], [[(y0, x0), (y1, x0), (y1, x1), (y0, x1)]])


def side_wall(b, m, x, y0, y1, z0, z1, left):
    q = (3, 2, 1, 0) if left else (0, 1, 2, 3)
    c = [(y0, z0), (y1, z0), (y1, z1), (y0, z1)]
    b.add(m, [(x, *p) for p in c], [q], [[c[i] for i in q]])


def overhead(b, m, x0, x1, y0, y1, wide, z):
    """A flat band round a coffer."""
    o = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    i_ = [(x0 + wide, y0 + wide), (x1 - wide, y0 + wide), (x1 - wide, y1 - wide), (x0 + wide, y1 - wide)]
    v = [(*p, z) for p in o] + [(*p, z) for p in i_]
    f = [(k, k + 4, (k + 1) % 4 + 4, (k + 1) % 4) for k in range(4)]
    b.add(m, v, f, [[(v[j][0], v[j][1]) for j in q] for q in f])


def parquet(x0, x1):
    """Inlaid wood: a border of dark and light bands with a chain of diamonds, then big woven squares, each stave its
    own piece of wood."""
    b = Bay()
    light, mid, dark = staves()
    rnd = random.Random(7)
    gap = 0.0009

    def piece(m, pts, along):
        """One stave: its grain runs along it, from its own place in the plank."""
        s, c = math.sin(along), math.cos(along)
        o = (rnd.uniform(0, 40), rnd.uniform(0, 40))
        z = rnd.uniform(-0.0004, 0)
        b.add(m, [(x, y, z) for x, y in pts], [tuple(range(len(pts)))], [[(x * c + y * s + o[0], -x * s + y * c + o[1]) for x, y in pts]])

    def slab(m, xa, xb, ya, yb, along=0.0, n=1):
        for i in range(n):
            p, q = xa + (xb - xa) * i / n + gap, xa + (xb - xa) * (i + 1) / n - gap
            piece(m, [(p, ya + gap), (q, ya + gap), (q, yb - gap), (p, yb - gap)], along)

    y = 0.0
    slab(mid, x0, x1, y - 0.22, y, 0, 4)
    slab(dark, x0, x1, y - 0.245, y - 0.22, 0, 6)
    slab(light, x0, x1, y - 0.265, y - 0.245, 0, 6)
    # diamonds between two dark lines
    n = 28
    s = (x1 - x0) / n
    hi, lo = y - 0.265, y - 0.265 - s
    for i in range(n):
        a, m_, c = x0 + i * s, x0 + (i + 0.5) * s, x0 + (i + 1) * s
        my = (hi + lo) / 2
        piece(dark, [(a, my), (m_, lo), (c, my), (m_, hi)], 0.78)
        k = 0.42
        for p in ([(a, hi), (a, my), (m_, hi)], [(c, hi), (m_, hi), (c, my)], [(a, lo), (m_, lo), (a, my)], [(c, lo), (c, my), (m_, lo)]):
            piece(light, p, 0)
    y = lo
    slab(light, x0, x1, y - 0.02, y, 0, 6)
    slab(dark, x0, x1, y - 0.045, y - 0.02, 0, 6)
    y -= 0.045
    # Versailles squares: a dark frame, woven staves on the diagonal inside
    n = 4
    s = (x1 - x0) / n
    f = 0.055
    while y > -WIDE:
        for i in range(n):
            a, c, hi, lo = x0 + i * s, x0 + (i + 1) * s, y, y - s
            slab(dark, a, c, hi - f, hi)
            slab(dark, a, c, lo, lo + f)
            piece(dark, [(a, lo + f), (a + f, lo + f), (a + f, hi - f), (a, hi - f)], math.pi / 2)
            piece(dark, [(c - f, lo + f), (c, lo + f), (c, hi - f), (c - f, hi - f)], math.pi / 2)
            weave(piece, light, mid, a + f, c - f, lo + f, hi - f, i)
        y -= s
    return b.done(name="floor")


def clip(poly, x0, x1, y0, y1):
    """The part of a polygon inside a square."""
    for axis, bound, keep in ((0, x0, 1), (0, x1, -1), (1, y0, 1), (1, y1, -1)):
        out = []
        for p, q in zip(poly, poly[1:] + poly[:1]):
            a, b = (p[axis] - bound) * keep, (q[axis] - bound) * keep
            if a >= 0:
                out.append(p)
            if a * b < 0:
                t = a / (a - b)
                out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
        poly = out
        if len(poly) < 3:
            return []
    return poly


def weave(piece, light, mid, x0, x1, y0, y1, seed):
    """Staves three by three, over and under, set on the diagonal."""
    cx, cy, s = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) * math.sqrt(2) / 4
    g, k = 0.0011, math.sqrt(0.5)
    for i in range(-3, 3):
        for j in range(-3, 3):
            for t in range(3):
                a, b = i * s, j * s
                r = [(a + g, b + t * s / 3 + g), (a + s - g, b + t * s / 3 + g), (a + s - g, b + (t + 1) * s / 3 - g), (a + g, b + (t + 1) * s / 3 - g)]
                turn = (i + j) % 2
                if turn:
                    r = [(a + (q - b), b + (p - a)) for p, q in r][::-1]
                poly = clip([(cx + (p - q) * k, cy + (p + q) * k) for p, q in r], x0 + g, x1 - g, y0 + g, y1 - g)
                if poly:
                    piece(light if turn else mid, poly, math.pi / 4 + (math.pi / 2 if turn else 0))


@once
def stave(tint, scan_="oak_veneer_01", rough=0.34):
    m, t, b = nodes("stave")
    v = node(t, "Mapping")
    t.links.new(node(t, "UVMap", uv_map="m").outputs[0], v.inputs[0])
    v.inputs["Rotation"].default_value = (0, 0, math.pi / 2)
    v.inputs["Scale"].default_value = (0.9, 0.9, 1)
    i = node(t, "TexImage")
    i.image = bpy.data.images.load(scan(scan_), check_existing=True)
    t.links.new(v.outputs[0], i.inputs[0])
    # each stave a shade of its own: its place in the plank is its number
    f = node(t, "VectorMath", operation="SNAP")
    f.inputs[1].default_value = (3.1, 3.1, 1)
    t.links.new(node(t, "UVMap", uv_map="m").outputs[0], f.inputs[0])
    r = node(t, "TexWhiteNoise")
    t.links.new(f.outputs[0], r.inputs["Vector"])
    mix = node(t, "Mix", data_type="RGBA", blend_type="MULTIPLY")
    mix.inputs["Factor"].default_value = 1
    t.links.new(i.outputs[0], mix.inputs["A"])
    c = np.array(tint)
    t.links.new(ramp(t, r.outputs[0], [(0, tuple(c * 0.82)), (1, tuple(c * 1.14))]), mix.inputs["B"])
    t.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    worn = noise(t, mapped(t), 1.6, 6, 0.6, 0.5)
    t.links.new(ramp(t, worn, [(0.3, (rough - 0.1,) * 3), (0.7, (rough + 0.12,) * 3)]), b.inputs["Roughness"])
    bump(t, b, i.outputs[0], 0.0005)
    return m


def staves():
    if NIGHT:
        return stave((0.42, 0.255, 0.155), rough=0.28), stave((0.30, 0.175, 0.105), rough=0.28), stave((0.115, 0.07, 0.05), "natural_walnut_veneer", 0.26)
    return stave(tuple(1.05 * c for c in PALE)), stave(tuple(0.84 * c for c in PALE)), stave((0.95, 0.80, 0.68), "natural_walnut_veneer")


def hall(bays=range(-3, 13)):
    """The hall is a ring of equal bays, so it can be walked for ever."""
    made = one_bay()
    objects = [o for group in made.values() for o in group]
    for k in bays:
        if k == 0:
            continue
        e = empty()
        e.matrix_world = at(k)
        for o in objects:
            c = bpy.data.objects.new(o.name, o.data)
            bpy.context.scene.collection.objects.link(c)
            c.parent = e
    first = empty()
    first.matrix_world = at(0)
    for o in objects:
        o.parent = first
    a0, a1 = (min(bays) - 0.5) * STEP, (max(bays) + 0.5) * STEP
    # above the opening: the sky, and by day a late sun that falls between the beams
    sky = ring(R - SLOT - 0.4, R + 0.3, TALL + 0.95, TALL + 0.95, a0, a1, glow((0.10, 0.16, 0.34) if NIGHT else (0.86, 0.93, 1.0), 0.5 if NIGHT else 8.0), name="sky")
    sky.visible_shadow = False
    for a in (a0, a1):  # the ends, far out of sight, so no light leaks
        s, c = math.sin(a), math.cos(a)
        put(mesh("end", [(s * r, c * r, z) for r, z in ((R - WIDE, 0), (R + 0.2, 0), (R + 0.2, TALL + 1), (R - WIDE, TALL + 1))], [(0, 1, 2, 3)]), None, plaster())
    for k in bays:
        if NIGHT:
            evening(k)
        else:
            ray(k, 5600, (1.0, 0.83, 0.60), (-2.6, -2.5, 10.4), (0.3, 0, 2.3), 44, 0.10)
    return made


def ray(k, power, color, from_, to, wide, soft):
    d = bpy.data.lights.new("ray", "SPOT")
    d.energy, d.color, d.spot_size, d.spot_blend, d.shadow_soft_size = power, color, math.radians(wide), 0.8, soft
    o = bpy.data.objects.new("ray", d)
    bpy.context.scene.collection.objects.link(o)
    o.parent = empty()
    o.parent.matrix_world = at(k)
    o.location = from_
    o.rotation_euler = (Vector(to) - Vector(from_)).to_track_quat("-Z", "Y").to_euler()
    return o


def evening(k):
    """Lamplight: hidden along the cornice, washing the ceiling, and one soft pool on each tall frame."""
    d = bpy.data.lights.new("cove", "AREA")
    d.energy, d.color, d.shape, d.size, d.size_y = 95, (1.0, 0.66, 0.36), "RECTANGLE", 4.6, 0.10
    o = bpy.data.objects.new("cove", d)
    bpy.context.scene.collection.objects.link(o)
    o.parent = empty()
    o.parent.matrix_world = at(k)
    o.location, o.rotation_euler = (LEFT + WIDTH / 2, -0.30, FRIEZE_Z + 0.56), (math.pi, 0, 0)
    ray(k, 520, (1.0, 0.76, 0.50), (2.3, -2.5, TALL - 0.3), (2.35, 0, 1.75), 78, 0.14)
    ray(k, 420, (1.0, 0.75, 0.48), (0.0, -2.5, TALL - 0.3), (0.0, 0, 1.6), 78, 0.14)
    # and one that falls straight down on the floor the visitor walks on
    ray(k, 260, (1.0, 0.72, 0.44), (1.1, -3.2, TALL - 0.25), (1.1, -3.0, 0), 118, 0.2)
    # the coffers, from the cornice across the hall
    ray(k, 330, (1.0, 0.70, 0.42), (1.1, -WIDE + 0.5, 2.9), (1.1, -3.4, TALL), 120, 0.3)


# ---------- the eye ----------
def eye(k, dx=1.02, dy=-4.9, z=EYE, yaw=0.0):
    """Where the visitor stands: before stop k (it may be between stops), turned by yaw to the right of the wall."""
    return at(k) @ Matrix.Translation((dx, dy, z)) @ Matrix.Rotation(-yaw, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X")


def camera(fov=52):
    c = bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
    bpy.context.scene.collection.objects.link(c)
    c.data.lens_unit = "FOV"
    c.data.angle = math.radians(fov)
    c.data.clip_start = 0.05
    bpy.context.scene.camera = c
    return c


def engine(w, h, samples):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = os.environ.get("MUSEUM_DEVICE", "GPU")  # CPU on a computer that is not a Mac
    if s.cycles.device == "GPU":
        p = bpy.context.preferences.addons["cycles"].preferences
        p.compute_device_type = "METAL"
        p.get_devices()
        for d in p.devices:
            d.use = d.type == "METAL"
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.03
    s.cycles.use_denoising = True
    s.cycles.denoiser = "OPENIMAGEDENOISE"
    s.cycles.denoising_use_gpu = False
    s.cycles.max_bounces, s.cycles.diffuse_bounces, s.cycles.glossy_bounces = 8, 4, 4
    s.cycles.transmission_bounces = 8
    s.cycles.sample_clamp_indirect = 6
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.render.use_persistent_data = True
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.view_settings.exposure = float(os.environ.get("MUSEUM_EXPOSURE", "0"))
    s.world = bpy.data.worlds.new("dark")
    s.world.use_nodes = True
    s.world.node_tree.nodes["Background"].inputs[0].default_value = (0.01, 0.01, 0.01, 1)
    return s
