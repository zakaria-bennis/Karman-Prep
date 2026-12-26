"""The way into the museum (founder, 2026-12-25: "falling down through the clouds and then crashing into the ceiling ...
there's actually debris, and then landing"): the round building as it is seen from the sky, and the piece of ceiling the
visitor breaks through, whose parts fall by the laws of physics.

    MUSEUM_HOUR=day|dusk MUSEUM_BAKED=<folder> blender -b -P plunge.py -- <size> <roof | rubble | rim | film | look-roof | look-rubble ...>

Lengths are meters. The roof stands in the museum's own frame, its middle at the middle of the round hall. The broken
ceiling has a frame of its own: right below the visitor on the floor, x along the hall, y toward the wall, z up.
film works out how the parts fall (track "fall") and how they fly when the visitor leaves (track "burst").
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake as B
import bmesh
import bpy
import hall as H
import numpy as np
from hall import *
from mathutils import Euler

rng = np.random.default_rng(12)
OUTWARD = 4.4  # the visitor stands this far from the wall at the entrance (plan.ts)
HOLE = 1.5
FPS = 30
LONG = 3.0  # seconds of falling, until the last piece lies still
BURST = 1.6
FREE = 9  # sixtieths of a second
SIZE = next((int(a) for a in B.args if a.isdigit()), 512)  # of the pictures, in pixels


# ---------- the building from above ----------
@once
def copper():
    """Old copper sheets: green, darker in the runs of the rain, brown where the wind rubs them."""
    m, t, b = nodes("copper")
    v = mapped(t)
    big, runs, fine = noise(t, v, 0.5, 6, 0.6, 0.4), noise(t, mapped(t, (1, 1, 0.2)), 3.0, 6, 0.65), noise(t, v, 16, 6, 0.7)
    mix = node(t, "Mix", data_type="RGBA", blend_type="MULTIPLY")
    mix.inputs["Factor"].default_value = 0.8
    t.links.new(ramp(t, big, [(0.28, (0.10, 0.23, 0.20)), (0.5, (0.20, 0.40, 0.34)), (0.72, (0.34, 0.54, 0.46))]), mix.inputs["A"])
    t.links.new(ramp(t, runs, [(0.3, (0.52, 0.50, 0.46)), (0.62, (1, 1, 1))]), mix.inputs["B"])
    t.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = 0.35
    b.inputs["Roughness"].default_value = 0.58
    bump(t, b, fine, 0.004)
    return m


def lathe(profile, m, n=384, name="lathe", smooth=True):
    """A profile of (radius, height) turned round the building's middle."""
    v, f, k = [], [], len(profile)
    for i in range(n):
        a = 2 * math.pi * i / n
        v += [(r * math.sin(a), r * math.cos(a), z) for r, z in profile]
    for i in range(n):
        j = (i + 1) % n
        f += [(i * k + p, i * k + p + 1, j * k + p + 1, j * k + p) for p in range(k - 1)]
    return put(mesh(name, v, f), None, m, smooth=smooth)


def round_(n, r, make, off=0.0):
    """`make(empty)` built n times round the ring, y pointing outward."""
    for i in range(n):
        a = 2 * math.pi * (i + off) / n
        e = empty(None, (r * math.sin(a), r * math.cos(a), 0))
        e.rotation_euler = (0, 0, -a)
        make(e, i)


def building():
    pale = stone((0.74, 0.69, 0.60) if not NIGHT else (0.50, 0.50, 0.54), 2.6)
    roof, gold, dark = copper(), gilt(), plain((0.10, 0.11, 0.12), 0.5)
    lit = glow((1.0, 0.62, 0.28), 5.0) if NIGHT else plain((0.20, 0.27, 0.33), 0.08, 1.0, "pane")
    # the outer wall goes down into the clouds; its cornice and parapet carry the roof
    lathe([(17.0, -26), (17.0, 2.6), (17.25, 2.7), (17.25, 3.0), (17.6, 3.2), (17.75, 3.5), (17.75, 3.75), (17.0, 3.8), (16.9, 3.8)], pale)
    lathe([(17.55, 3.75), (17.55, 3.95), (17.2, 3.95), (17.2, 3.75)], pale)
    lathe([(17.62, 4.72), (17.62, 4.92), (17.12, 4.92), (17.12, 4.72), (17.62, 4.72)], pale)
    bal = [(0.045, 0), (0.09, 0.05), (0.05, 0.14), (0.10, 0.36), (0.055, 0.60), (0.09, 0.72), (0.06, 0.80)]
    one = turned(bal, (0, 0, 0), pale, None, 10)
    def post(e, i):
        if i % 12 == 0:
            box((0.62, 0.62, 1.15), (0, 0, 4.42), pale, e, 0.03)
            box((0.74, 0.74, 0.12), (0, 0, 5.02), pale, e, 0.02)
            # Blender's own ball numbers its corners anew each time, and both hours must light the very same mesh
            turned([(max(0.24 * math.sin(math.pi * k / 14), 0.0005), -0.24 * math.cos(math.pi * k / 14)) for k in range(15)], (0, 0, 5.32), gold, e, 28)
        else:
            o = bpy.data.objects.new("baluster", one.data)
            bpy.context.scene.collection.objects.link(o)
            o.parent, o.location = e, (0, 0, 3.93)
    round_(192, 17.37, post)
    one.hide_render = True
    # the roof: a broad ring of copper, its seams standing, a skylight in every third field
    up = [(17.0, 3.9), (16.6, 3.72), (16.3, 3.86), (13.2, 4.72), (11.7, 4.80), (10.2, 4.72), (8.9, 4.40), (8.7, 4.40)]
    lathe(up, roof, 768, smooth=False)
    def seam(e, i):
        for (r0, z0), (r1, z1) in zip(up[2:6], up[3:7]):
            a, b_ = Vector((0, r0 - 12, z0 + 0.03)), Vector((0, r1 - 12, z1 + 0.03))
            o = box((0.05, (a - b_).length, 0.075), (a + b_) / 2, roof, e, 0.012)
            o.rotation_euler = (math.atan2(z0 - z1, r0 - r1), 0, 0)
        if i % 4 == 2:
            q = empty(e, (0, 14.9 - 12, 4.27))
            q.rotation_euler = (math.atan2(-0.86, 3.1), 0, 0)
            box((0.98, 1.5, 0.16), (0, 0, 0.05), pale, q, 0.02)
            box((0.80, 1.32, 0.02), (0, 0, 0.14), lit, q, 0.0)
            for x in (-0.13, 0.13):
                box((0.03, 1.32, 0.03), (x, 0, 0.155), gold, q, 0.004)
            box((0.80, 0.03, 0.03), (0, 0, 0.155), gold, q, 0.004)
    round_(96, 12.0, seam)
    # the drum in the middle and its dome of glass and gold
    lathe([(8.7, 4.2), (8.7, 5.5), (8.95, 5.6), (8.95, 5.9), (8.5, 6.0), (8.3, 6.0)], pale)
    def window(e, i):
        box((0.62, 0.05, 0.86), (0, 0, 4.98), lit, e, 0.0)
        box((0.10, 0.10, 0.98), (0.55, 0.0, 4.98), pale, e, 0.01)
    round_(48, 8.71, window)
    arch = [(8.3 * math.cos(a), 6.0 + 6.2 * math.sin(a)) for a in np.linspace(0, math.radians(80), 26)]
    dome = glow((1.0, 0.66, 0.33), 2.6) if NIGHT else plain((0.33, 0.47, 0.55), 0.06, 1.0, "dome")
    lathe(arch, dome, 192)
    for k in (5, 10, 15, 20):
        r, z = arch[k]
        lathe([(r + 0.10, z - 0.06), (r + 0.13, z + 0.03), (r + 0.02, z + 0.12), (r - 0.05, z + 0.05)], pale if k % 10 else gold, 192)
    for i in range(24):
        a = 2 * math.pi * i / 24
        c = bpy.data.curves.new("rib", "CURVE")
        c.dimensions, c.bevel_depth = "3D", 0.10 if i % 3 == 0 else 0.05
        s = c.splines.new("POLY")
        s.points.add(len(arch) - 1)
        for p, (r, z) in zip(s.points, arch):
            p.co = ((r + 0.03) * math.sin(a), (r + 0.03) * math.cos(a), z, 1)
        put(bpy.data.objects.new("rib", c), None, gold if i % 3 == 0 else pale)
    top = arch[-1]
    lathe([(top[0] + 0.25, top[1] - 0.1), (top[0] + 0.25, top[1] + 0.25), (1.1, top[1] + 0.35), (1.0, top[1] + 1.7), (1.35, top[1] + 1.8), (1.2, top[1] + 2.0), (0.8, top[1] + 2.7), (0.2, top[1] + 3.2), (0.1, top[1] + 4.6), (0.001, top[1] + 5.0)], gold, 48)


def skylight():
    """The light outside: a low sun and a blue sky, or the moon."""
    w = bpy.context.scene.world.node_tree.nodes["Background"]
    w.inputs[0].default_value = (0.05, 0.08, 0.20, 1) if NIGHT else (0.50, 0.68, 1.0, 1)
    w.inputs[1].default_value = 0.75 if NIGHT else 0.95
    d = bpy.data.lights.new("sun", "SUN")
    d.energy, d.color, d.angle = (0.75, (0.62, 0.74, 1.0), 0.02) if NIGHT else (4.4, (1.0, 0.86, 0.66), 0.015)
    o = bpy.data.objects.new("sun", d)
    bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = (math.radians(52), 0, math.radians(38))


def from_above(high=26.0):
    c = H.camera(60)
    c.location = (0, R - OUTWARD, high)
    c.rotation_euler = (0, 0, 0)
    return c


# ---------- the ceiling, in pieces ----------
def cells(points, r, bend=0.10):
    """The disc of radius r shared out among the points, each to its nearest: their outlines, with worn edges."""
    out = []
    for i, p in enumerate(points):
        poly = [((r + bend * math.sin(5 * a) + bend * math.sin(8 * a + 1)) * math.cos(a), (r + bend * math.sin(5 * a) + bend * math.sin(8 * a + 1)) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 48, endpoint=False)]
        for j, q in enumerate(points):
            if i == j or not poly:
                continue
            m, n = (p + q) / 2, q - p
            new = []
            for a, b_ in zip(poly, poly[1:] + poly[:1]):
                da, db = np.dot(np.array(a) - m, n), np.dot(np.array(b_) - m, n)
                if da <= 0:
                    new.append(a)
                if da * db < 0:
                    t = da / (da - db)
                    new.append((a[0] + (b_[0] - a[0]) * t, a[1] + (b_[1] - a[1]) * t))
            poly = new
        if len(poly) > 2:
            out.append((p, poly))
    return out


def shard(poly, mid, thick, faces, name, rough=0.012):
    """A flat piece with broken sides. `faces`: what its lower side, its upper side and its broken edge are made of."""
    pts = []
    for a, b_ in zip(poly, poly[1:] + poly[:1]):
        a, b_ = np.array(a), np.array(b_)
        n = max(1, int(np.linalg.norm(b_ - a) / 0.07))
        for i in range(n):
            q = a + (b_ - a) * i / n
            pts.append(q + (rng.normal(0, rough, 2) if i else 0))
    k = len(pts)
    rows = [(0.0, 0.0), (0.34, rough), (0.7, rough), (1.0, 0.0)]
    v = [((q[0] - mid[0]) * 0.985 + (rng.normal(0, w) if w else 0), (q[1] - mid[1]) * 0.985 + (rng.normal(0, w) if w else 0), (h - 0.5) * thick) for h, w in rows for q in pts]
    f = [tuple(reversed(range(k))), tuple(range(3 * k, 4 * k))]
    for j in range(3):
        f += [(j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i) for i in range(k)]
    o = put(mesh(name, v, f))
    for m in faces:
        o.data.materials.append(m)
    for i, p in enumerate(o.data.polygons):
        p.material_index = min(i, 2)
    return o


def timber(a, b_, w, h, m, name, split=(True, True), tear=0.16):
    """A length of wood from a to b along x, torn into fibers at its ends."""
    nx, ny, nz = 7, 6, 6
    v, f = [], []
    ends = [rng.random((ny + 1, nz + 1)) ** 1.6 * tear + rng.random(ny + 1)[:, None] * tear * 0.7 for _ in range(2)]
    c = (a + b_) / 2
    for i in range(nx + 1):
        for j in range(ny + 1):
            for k in range(nz + 1):
                x = a + (b_ - a) * i / nx
                if i == 0 and split[0]:
                    x += ends[0][j, k] - tear * 0.6
                if i == nx and split[1]:
                    x -= ends[1][j, k] - tear * 0.6
                v.append((x - c, (j / ny - 0.5) * w, (k / nz - 0.5) * h))
    at_ = lambda i, j, k: i * (ny + 1) * (nz + 1) + j * (nz + 1) + k
    for i in range(nx):
        for j in range(ny):
            f += [(at_(i, j, 0), at_(i, j + 1, 0), at_(i + 1, j + 1, 0), at_(i + 1, j, 0)), (at_(i, j, nz), at_(i + 1, j, nz), at_(i + 1, j + 1, nz), at_(i, j + 1, nz))]
        for k in range(nz):
            f += [(at_(i, 0, k), at_(i + 1, 0, k), at_(i + 1, 0, k + 1), at_(i, 0, k + 1)), (at_(i, ny, k), at_(i, ny, k + 1), at_(i + 1, ny, k + 1), at_(i + 1, ny, k))]
    torn = len(f)
    for j in range(ny):
        for k in range(nz):
            f += [(at_(0, j, k), at_(0, j, k + 1), at_(0, j + 1, k + 1), at_(0, j + 1, k)), (at_(nx, j, k), at_(nx, j + 1, k), at_(nx, j + 1, k + 1), at_(nx, j, k + 1))]
    o = put(mesh(name, v, f))
    o.data.materials.append(m)
    o.data.materials.append(wood("oak_veneer_04", 0.5, (1.30, 1.55, 1.85), 0.85, (0, math.pi / 2, 0)))
    for i, p in enumerate(o.data.polygons):
        p.material_index = int(i >= torn)
    return o


def crumb(r, m):
    b = bmesh.new()
    bmesh.ops.create_icosphere(b, subdivisions=2, radius=r)
    s = rng.uniform(0.55, 1.25, 3)
    cuts = [(Vector(rng.normal(0, 1, 3)).normalized(), rng.uniform(0.45, 0.85) * r) for _ in range(6)]
    for v in b.verts:
        for n, d in cuts:
            over = v.co.dot(n) - d
            if over > 0:
                v.co -= n * over
        v.co = Vector(v.co * Vector(s)) if False else Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
    me = bpy.data.meshes.new("crumb")
    b.to_mesh(me)
    b.free()
    return put(bpy.data.objects.new("crumb", me), None, m)


def pieces():
    """Every part of the broken ceiling where it was before it broke. The rosettes come down whole."""
    paint = plaster((0.030, 0.062, 0.066) if NIGHT else (0.84, 0.79, 0.70), 0.4)
    raw = plaster((0.62, 0.58, 0.52) if NIGHT else (0.86, 0.83, 0.77), 1.6)
    oak, board = limed(), wood("oak_veneer_04", 0.9, (0.50, 0.50, 0.50) if NIGHT else (0.92, 0.97, 1.02), 0.8, (0, math.pi / 2, 0))
    out = []

    def set_(o, x, y, z, turn=0.0):
        o.location, o.rotation_euler = (x, y, z), (0, 0, turn)
        out.append(o)

    def scatter(n, r):
        p = []
        while len(p) < n:
            a, d = rng.uniform(0, 2 * math.pi), math.sqrt(rng.random()) * r
            q = np.array((d * math.cos(a), d * math.sin(a)))
            if all(np.linalg.norm(q - o) > 0.62 * r / math.sqrt(n) for o in p):
                p.append(q)
        return p

    # the painted plaster between the beams, then the boards, then the copper outside
    for p, poly in cells(scatter(46, HOLE), HOLE):
        set_(shard(poly, p, 0.055, (paint, raw, raw), "plaster"), *p, 4.33)
    for y in np.arange(-1.35, 1.36, 0.27):
        reach = math.sqrt(max(0.05, HOLE**2 - y * y))
        cut_ = rng.uniform(-0.4, 0.4) * reach
        for a, b_ in ((-reach, cut_), (cut_, reach)):
            if b_ - a > 0.25:
                set_(timber(a, b_, 0.25, 0.035, board, "board", tear=0.12), (a + b_) / 2, y, 4.56)
    for p, poly in cells(scatter(13, HOLE), HOLE):
        o = shard(poly, p, 0.012, (copper(), copper(), copper()), "copper", 0.004)
        s = o.modifiers.new("bend", "SUBSURF")
        s.subdivision_type, s.levels, s.render_levels = "SIMPLE", 1, 1
        set_(o, *p, 4.62)
    # the beams of the coffers
    for x in (-0.62, 0.62):
        for a, b_ in ((-1.45, -0.35), (-0.35, 0.55), (0.55, 1.45)):
            set_(timber(a, b_, 0.21, 0.26, oak, "beam"), x, (a + b_) / 2, 4.19, math.pi / 2)
    for y in (-0.72, 0.41):
        for a, b_ in ((-1.42, -0.73), (-0.51, 0.51), (0.73, 1.42)):
            set_(timber(a, b_, 0.18, 0.20, oak, "cross", tear=0.12), (a + b_) / 2, y, 4.20)
    for x, y in ((0.0, -0.16), (0.0, 0.98), (-1.1, -0.16), (1.1, -0.16)):
        b = Bay(bent=False)
        b.leaves("rosette", 0, 0, 0.25 / 0.15, 0.0, overhead=True)
        o = b.done(name="rosette")[0]
        s = o.modifiers.new("thick", "SOLIDIFY")
        s.thickness = 0.02
        set_(o, x, y, 4.27)
    for _ in range(52):
        a, d = rng.uniform(0, 2 * math.pi), math.sqrt(rng.random()) * HOLE * 0.9
        set_(crumb(rng.uniform(0.016, 0.055), raw), d * math.cos(a), d * math.sin(a), rng.uniform(4.36, 4.52))
    return out


def edge():
    """What stays: the torn rim of the hole, plaster, laths and copper one behind the other."""
    paint = plaster((0.030, 0.062, 0.066) if NIGHT else (0.84, 0.79, 0.70), 0.4)
    raw = plaster((0.62, 0.58, 0.52) if NIGHT else (0.86, 0.83, 0.77), 1.6)
    board = wood("oak_veneer_04", 0.9, (0.50, 0.50, 0.50) if NIGHT else (0.92, 0.97, 1.02), 0.8, (0, math.pi / 2, 0))
    out, n = [], 220
    for z0, z1, in_, wide, m, wild in ((4.285, 4.36, 1.44, 0.16, raw, 0.07), (4.36, 4.40, 1.50, 0.2, paint, 0.05), (4.60, 4.625, 1.40, 0.4, copper(), 0.10)):
        w = np.convolve(rng.normal(0, 1, n * 3), np.ones(3) / 3, "same")[n : 2 * n] * wild
        v, f = [], []
        for i in range(n):
            a = 2 * math.pi * i / n
            for r, z in ((in_ + wide + 0.3, z0), (in_ + w[i], z0 + 0.004), (in_ + w[i] + rng.normal(0, 0.012), z1), (in_ + wide + 0.3, z1)):
                v.append((r * math.cos(a), r * math.sin(a), z))
        for i in range(n):
            j = (i + 1) % n
            f += [(i * 4 + p, i * 4 + p + 1, j * 4 + p + 1, j * 4 + p) for p in range(3)]
        out.append(put(mesh("rim", v, f), None, m))
    for y in np.arange(-1.62, 1.63, 0.27):
        reach = math.sqrt(max(0.0, 1.5**2 - y * y))
        for s in (-1, 1):
            a = reach - rng.uniform(0.02, 0.30) if reach else 0.0
            o = timber(a, 2.1, 0.25, 0.035, board, "lath", (True, False), 0.2)
            o.location, o.rotation_euler = (s * (a + 2.1) / 2, y, 4.56), (0, 0, 0 if s > 0 else math.pi)
            out.append(o)
    for x in (-0.62, 0.62):
        for s in (-1, 1):
            o = timber(1.36, 2.1, 0.21, 0.26, limed(), "stump", (True, False), 0.22)
            o.location, o.rotation_euler = (x, s * 1.73, 4.19), (0, 0, s * math.pi / 2)
            out.append(o)
    return out


# ---------- how they move ----------
def fall(parts):
    s = bpy.context.scene
    s.render.fps, s.frame_start, s.frame_end = 60, 1, int(LONG * 60) + 8
    bpy.ops.rigidbody.world_add()
    w = s.rigidbody_world
    w.substeps_per_frame, w.solver_iterations = 20, 40
    w.point_cache.frame_end = s.frame_end

    def solid_(o, kind, shape="CONVEX_HULL", **kw):
        B.alone(o)
        bpy.ops.rigidbody.object_add()
        r = o.rigid_body
        r.type, r.collision_shape = kind, shape
        for k, v in kw.items():
            setattr(r, k, v)
        return r

    ground = box((40, 40, 1), (0, 0, -0.5), None, None, 0)
    wall = box((40, 1, 6), (0, OUTWARD + 0.5, 3), None, None, 0)
    for o in (ground, wall):
        solid_(o, "PASSIVE", "BOX", friction=0.75, restitution=0.18, use_margin=True, collision_margin=0.0).collision_collections = [k < 5 for k in range(20)]
    dense = {"copper": 5, "beam": 9, "cross": 6, "board": 1.4, "rosette": 1.2, "plaster": 2.4, "crumb": 0.12}
    for o in parts:
        name = o.name.split(".")[0]
        r = solid_(o, "ACTIVE", mass=dense[name], friction=0.8, restitution=0.12 if name != "copper" else 0.25, linear_damping=0.06, angular_damping=0.25, use_margin=True, collision_margin=0.003)
        # each layer of the ceiling knocks about among its own: let go all together they overlap, and are thrown
        layer = {"beam": 0, "cross": 0, "board": 1, "plaster": 2, "copper": 3, "rosette": 3, "crumb": 4}[name]
        r.collision_collections = [k == layer for k in range(20)]
        # the blow spreads the pieces before they can knock into one another: for a moment each goes its own way
        p, turn = o.location.copy(), o.rotation_euler.copy()
        push = math.exp(-((math.hypot(p.x, p.y) / 1.5) ** 2))
        v = Vector((p.x * 1.35, p.y * 1.35, -(1.2 + 3.4 * push + (4.65 - p.z) * 3.0))) + Vector(rng.normal(0, 0.12, 3))
        spin = Vector(rng.normal(0, 1.4 if name in ("beam", "board", "cross") else 3.2, 3))
        r.kinematic = True
        o.keyframe_insert("rigid_body.kinematic", frame=1)
        for k in range(FREE):
            t = max(0, k - 1) / 60
            o.location = p + v * t + Vector((0, 0, -4.9 * t * t))
            o.rotation_euler = Euler([a + b_ * t for a, b_ in zip(turn, spin)])
            o.keyframe_insert("location", frame=k + 1)
            o.keyframe_insert("rotation_euler", frame=k + 1)
        r.kinematic = False
        o.keyframe_insert("rigid_body.kinematic", frame=FREE + 1)
    n = int(LONG * FPS) + 1
    track = np.zeros((n, len(parts), 9), np.float32)
    for f in range(1, s.frame_end + 1):
        s.frame_set(f)
        if f >= 2 and f % 2 == 0 and (f - 2) // 2 < n:
            for i, o in enumerate(parts):
                loc, rot, _ = o.matrix_world.decompose()
                track[(f - 2) // 2, i] = (*loc, rot.x, rot.y, rot.z, rot.w, 1, 1)
    far = np.linalg.norm(track[-1, :, :2], axis=1)
    print("farthest", np.sort(far)[-6:].round(2), "median", float(np.median(far)))
    print("lies still:", float(np.abs(track[-1, :, :3] - track[-6, :, :3]).max()), "lowest", float(track[-1, :, 2].min()), "highest", float(track[-1, :, 2].max()), flush=True)
    return track


def burst(places):
    """The visitor goes up: the ceiling flies open ahead of them, up and outward."""
    n = int(BURST * FPS) + 1
    track = np.zeros((n, len(places), 9), np.float32)
    for i, (p, turn) in enumerate(places):
        d = max(0.15, math.hypot(p.x, p.y))
        push = math.exp(-((d / 1.3) ** 2))
        v = Vector((p.x / d, p.y / d, 0)) * rng.uniform(2.2, 4.6) + Vector((0, 0, rng.uniform(3.4, 7.0) * (0.5 + push)))
        axis, rate = Vector(rng.normal(0, 1, 3)).normalized(), rng.uniform(1.5, 7.0)
        late = 0.05 * d
        for f in range(n):
            t = max(0.0, f / FPS - late)
            q = p + v * t + Vector((0, 0, -4.9 * t * t))
            from mathutils import Quaternion

            r = Quaternion(axis, rate * t) @ turn
            track[f, i] = (*q, r.x, r.y, r.z, r.w, 1, 1)
    return track


def nearer(track):
    """One turn is written two ways: keep to the nearer one, so it can be blended."""
    for f in range(1, len(track)):
        flip = (track[f, :, 3:7] * track[f - 1, :, 3:7]).sum(-1) < 0
        track[f, flip, 3:7] *= -1
    return track


def pose(parts, track, f):
    for o, q in zip(parts, track[f]):
        o.rotation_mode = "QUATERNION"
        o.matrix_world = Matrix.Translation(q[:3]) @ __import__("mathutils").Quaternion((q[6], *q[3:6])).to_matrix().to_4x4()
    bpy.context.view_layer.update()


def grounded(parts, track):
    """The soft shadow the rubble lays on the floor once it lies there, as seen from above."""
    n, half = 256, 3.2
    dark = np.zeros((n, n), np.float32)
    pose(parts, track, -1)
    dg = bpy.context.evaluated_depsgraph_get()
    for o in parts:
        me = o.evaluated_get(dg).to_mesh()
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", co)
        m = np.array(o.matrix_world)
        co = co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
        me.calc_loop_triangles()
        for t in me.loop_triangles:
            p = co[list(t.vertices)]
            w = rng.dirichlet((1, 1, 1), 60) @ p
            x, y = ((w[:, 0] + half) / (2 * half) * n).astype(int), ((w[:, 1] + half) / (2 * half) * n).astype(int)
            ok = (x >= 0) & (x < n) & (y >= 0) & (y < n)
            np.maximum.at(dark, (n - 1 - y[ok], x[ok]), np.exp(-w[ok, 2] / 0.12))
    def soft(a, r):
        k = np.exp(-0.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2)
        k /= k.sum()
        a = np.apply_along_axis(lambda v: np.convolve(v, k, "same"), 0, a)
        return np.apply_along_axis(lambda v: np.convolve(v, k, "same"), 1, a)
    return np.clip(0.62 * soft(dark, 2) + 0.5 * soft(dark, 7), 0, 0.85)


# ---------- what is asked for ----------
def film():
    parts = pieces()
    np.savez(os.path.join(B.OUT, "plunge-places.npz"), n=len(parts))
    places = [(o.location.copy(), o.rotation_euler.to_quaternion()) for o in parts]
    b = nearer(burst(places))
    t = nearer(fall(parts))
    print("PIECES", len(parts), {k: sum(o.name.startswith(k) for o in parts) for k in ("plaster", "board", "copper", "beam", "cross", "rosette", "crumb")}, flush=True)
    for o in parts:
        o.animation_data_clear()
    bpy.ops.rigidbody.world_remove()
    np.savez(os.path.join(B.OUT, "trackfall.npz"), track=t)
    np.savez(os.path.join(B.OUT, "trackburst.npz"), track=b)
    np.save(os.path.join(B.OUT, "plunge-under.npy"), grounded(parts, t))


def in_the_hall():
    H.hall(range(-2, 3))
    H.engine(64, 64, 64)
    B.eye_at(0)
    e = empty()
    e.matrix_world = at(0) @ Matrix.Translation((0, -OUTWARD, 0))
    bpy.context.view_layer.update()
    return e


def through_the_hole(e, high, power=1.0):
    """The light of the sky, as it falls in where the ceiling was."""
    d = bpy.data.lights.new("hole", "AREA")
    d.energy, d.color, d.size = (60 * power, (0.5, 0.65, 1.0), 2.4) if NIGHT else (420 * power, (0.9, 0.95, 1.0), 2.4)
    o = bpy.data.objects.new("hole", d)
    bpy.context.scene.collection.objects.link(o)
    o.matrix_world = e.matrix_world @ Matrix.Translation((0, 0, high))


# what a piece is made of, for the grain the page lays on it (paint.ts)
KIND = {"board": 1, "beam": 1, "cross": 1, "plaster": 2, "crumb": 2, "copper": 3, "rosette": 4}


def rubble():
    e = in_the_hall()
    parts = pieces()
    through_the_hole(e, 4.12, 0.35)
    kind = np.array([KIND[o.name.split(".")[0]] for o in parts], np.float32) / 255
    t = np.load(os.path.join(B.OUT, "trackfall.npz"))["track"]
    best, uv = None, None
    for f in (12, 17, len(t) - 1):
        pose(parts, t, f)
        for o in parts:
            o.hide_render = True
            o.matrix_world = e.matrix_world @ o.matrix_world
        bpy.context.view_layer.update()
        b = B.flatten([(o, i) for i, o in enumerate(parts)], e.matrix_world.inverted(), "rubble")
        if uv is None:
            B.unwrap(b, SIZE, "rubble")
            uv = np.empty(len(b.data.loops) * 2, np.float32)
            b.data.uv_layers["light"].data.foreach_get("uv", uv)
            part = B.number(b, "part", np.int32)
            co = np.empty(len(b.data.vertices) * 3, np.float32)
            b.data.vertices.foreach_get("co", co)
            co = co.reshape(-1, 3)
            local = np.empty_like(co)
            for i, o in enumerate(parts):
                q = np.array((e.matrix_world.inverted() @ o.matrix_world).inverted())
                w = part == i
                local[w] = co[w] @ q[:3, :3].T + q[:3, 3]
            B.save_mesh(b, "rubble", local, part=part, grow=kind[part])
        else:
            b.data.uv_layers.new(name="light").data.foreach_set("uv", uv)
        c = B.bake(b, SIZE, 40)
        best = c if best is None else np.maximum(best, c)
        bpy.data.objects.remove(b)
    B.keep("rubble", best)


def still_(objs, name, size, back=None, samples=48):
    b = B.flatten([(o, 0) for o in objs], back or Matrix(), name)
    for o in objs:
        o.hide_render = True
    B.unwrap(b, size, name)
    B.keep(name, B.bake(b, size, samples))
    B.save_mesh(b, name)


def rim():
    e = in_the_hall()
    parts = edge()
    for o in parts:
        o.matrix_world = e.matrix_world @ o.matrix_basis
    bpy.context.view_layer.update()
    through_the_hole(e, 6.2)
    still_(parts, "rim", SIZE, e.matrix_world.inverted())


def roof():
    building()
    H.engine(64, 64, 64)
    skylight()
    from_above()
    bpy.context.view_layer.update()
    still_([o for o in bpy.context.scene.objects if o.type in ("MESH", "CURVE") and not o.hide_render], "roof", SIZE)


def look(what):
    """Stills to judge by."""
    s = None
    out = os.environ["MUSEUM_LOOK"]
    if what == "roof":
        building()
        s = H.engine(SIZE, SIZE, 32)
        skylight()
        views = [("high", from_above(90)), ("low", from_above(17))]
    else:
        e = in_the_hall()
        s = H.engine(SIZE, SIZE * 7 // 10, 32)
        parts = pieces()
        t = np.load(os.path.join(B.OUT, "trackfall.npz"))["track"]
        views = []
        c = H.camera(62)
        for f in (4, 10, 16, 30, len(t) - 1):
            pose(parts, t, f)
            for o in parts:
                o.matrix_world = e.matrix_world @ o.matrix_world
            c.matrix_world = e.matrix_world @ Matrix.Translation((-1.2, -2.2, 1.7)) @ Matrix.Rotation(-0.42, 4, "Z") @ Matrix.Rotation(math.radians(94 if f < 20 else 74), 4, "X")
            s.render.filepath = f"{out}/rubble-{f:02d}{B.HOUR}.jpg"
            s.render.image_settings.file_format = "JPEG"
            bpy.context.scene.camera = c
            bpy.ops.render.render(write_still=True)
    s.render.image_settings.file_format = "JPEG"
    for name, c in views:
        s.camera = c
        s.render.filepath = f"{out}/roof-{name}-{B.HOUR}.jpg"
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    for what in B.args:
        if what.isdigit():
            continue
        clear()
        bpy.context.preferences.addons["cycles"].preferences.kernel_optimization_level = "OFF"
        H._made.clear()
        rng = np.random.default_rng(12)
        look(what[5:]) if what.startswith("look-") else globals()[what]()
        print("DONE", what, flush=True)
