"""The firefly meadow's own flowers, grown in code: cosmos with its silky toothed petals, and wild carrot, whose white
umbels take any light. Each is one mesh with its colors on its points. `grow(kind, ...)` gives a mesh for Blender."""
import math

import bpy
import numpy as np

STEM, LEAF = (0.085, 0.150, 0.045), (0.110, 0.190, 0.055)
# petal at its foot, in its middle and at its tip
SHADES = {
    "white": ((0.80, 0.78, 0.62), (0.90, 0.89, 0.86), (0.93, 0.92, 0.90)),
    "blush": ((0.86, 0.70, 0.66), (0.90, 0.62, 0.68), (0.88, 0.50, 0.62)),
    "rose": ((0.62, 0.12, 0.28), (0.80, 0.22, 0.42), (0.84, 0.33, 0.52)),
    "lilac": ((0.52, 0.38, 0.70), (0.58, 0.44, 0.82), (0.66, 0.54, 0.88)),
}


class Mesh:
    def __init__(self):
        self.points, self.faces, self.colors, self.count = [], [], [], 0

    def sheet(self, p, c):
        """A grid of points, rows by columns, as a surface; one color for each."""
        rows, columns = p.shape[:2]
        k = np.arange(rows * columns).reshape(rows, columns) + self.count
        self.faces.append(np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 4))
        self.points.append(p.reshape(-1, 3))
        self.colors.append(np.broadcast_to(c, p.shape).reshape(-1, 3))
        self.count += rows * columns

    def tube(self, path, thick, color, sides=6):
        path = np.asarray(path, "f8")
        along = np.gradient(path, axis=0)
        along /= np.linalg.norm(along, axis=1)[:, None]
        a = np.cross(along, (0.31, 0.95, 0.05))
        a /= np.linalg.norm(a, axis=1)[:, None]
        b = np.cross(along, a)
        turn = np.linspace(0, math.tau, sides + 1)[None, :, None]
        thick = np.broadcast_to(thick, len(path))[:, None, None]
        self.sheet(path[:, None] + thick * (np.cos(turn) * a[:, None] + np.sin(turn) * b[:, None]), color)

    def done(self, name):
        p, f, c = (np.concatenate(v) for v in (self.points, self.faces, self.colors))
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(p.tolist(), [], f.tolist())
        mesh.attributes.new("own", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[c, np.ones(len(c))].astype("f4").ravel())
        mesh.shade_smooth()
        return mesh


def basis(axis):
    axis = np.asarray(axis, "f8") / np.linalg.norm(axis)
    a = np.cross(axis, (0.2, 0.1, 0.97) if abs(axis[2]) < 0.9 else (1, 0, 0))
    a /= np.linalg.norm(a)
    return np.stack([a, np.cross(axis, a), axis])


def bent(foot, top, r, much=0.10):
    """A stem's path: up from its foot, swinging a little."""
    k = np.linspace(0, 1, 14)[:, None]
    foot, top = np.asarray(foot, "f8"), np.asarray(top, "f8")
    tall = np.linalg.norm(top - foot)
    swing = r.normal(0, much * tall, 3) * (1, 1, 0)
    return foot + (top - foot) * k + swing * np.sin(k * math.pi) * (0.4 + 0.6 * k)


def bloom(mesh, at, axis, wide, shade, r, open_=1.0):
    """Eight petals round a golden heart."""
    turn = basis(axis)
    foot, middle, tip = (np.array(c) for c in SHADES[shade])
    v, u = np.meshgrid(np.linspace(0, 1, 11), np.linspace(-1, 1, 13), indexing="ij")
    spin = r.uniform(0, 1)
    for k in range(8):
        long, broad = wide / 2 * r.uniform(0.92, 1.05), wide * 0.158 * r.uniform(0.92, 1.08)
        teeth = 1 - 0.15 * np.abs(np.sin(u * math.pi * 1.5)) - 0.12 * u**2
        out = long * (0.10 + 0.90 * v * (1 + (teeth - 1) * v**3))
        side = broad * u * (0.22 + 0.78 * np.sin(np.clip(v * 1.15, 0, 1) * math.pi / 2) ** 0.9) * (1 - 0.14 * np.clip(v - 0.8, 0, 1) / 0.2)
        # silk: lengthwise folds, edges that lift, a tip that falls back
        droop = r.uniform(0.02, 0.24) * open_
        up = long * (0.30 * v * (1.35 - open_) - droop * v**2.2 + 0.10 * u**2 * v) + wide * 0.006 * np.cos(u * math.pi * 3.5) * v
        up += wide * 0.012 * r.normal() * v + 0.0006 * (k % 2)
        a = (k + spin + r.normal(0, 0.05)) * math.tau / 8
        c, s = math.cos(a), math.sin(a)
        p = np.stack([c * out - s * side, s * out + c * side, up], -1)
        color = np.where(v[..., None] < 0.4, foot + (middle - foot) * (v[..., None] / 0.4), middle + (tip - middle) * ((v[..., None] - 0.4) / 0.6))
        color = color * (1 - 0.10 * np.clip(np.cos(u * math.pi * 3.5), 0, 1))[..., None] * r.uniform(0.93, 1.05)
        mesh.sheet(at + p @ turn, color.clip(0, 0.95))
    # the heart: a low dome of small golden florets
    for k in range(46):
        d = math.sqrt((k + 0.5) / 46)
        a = k * 2.39996
        spot = np.array([math.cos(a) * d, math.sin(a) * d, 0.55 * (1 - d * d)]) * wide * 0.095
        path = at + np.stack([spot, spot + (0, 0, wide * 0.032 * (1.2 - 0.4 * d))]) @ turn
        mesh.tube(path, np.array([1.0, 0.75]) * wide * 0.0125, (0.84, 0.50, 0.03) if k % 4 else (0.55, 0.26, 0.02), 4)
    # the green cup under it
    k = np.linspace(0, 1, 5)
    mesh.tube(at + np.stack([0 * k, 0 * k, -wide * 0.10 * (1 - k)], -1) @ turn, wide * (0.018 + 0.055 * k**0.7), STEM, 7)


def thread_leaves(mesh, path, r, number):
    """Cosmos leaves: green threads that fork."""
    for k in r.uniform(0.15, 0.80, number):
        at = path[int(k * (len(path) - 1))]
        a = r.uniform(0, math.tau)
        way = np.array([math.cos(a), math.sin(a), 0.75])
        long = r.uniform(0.035, 0.07)
        s = np.linspace(0, 1, 7)[:, None]
        spine = at + way * long * s - np.array([0, 0, 0.35 * long]) * s**2
        mesh.tube(spine, 0.00055, LEAF, 4)
        for j in range(1, 6):
            for turn in (-0.8, 0.8):
                b = a + turn
                twig = spine[j] + np.array([math.cos(b), math.sin(b), 0.55]) * long * 0.42 * (1 - j / 8) * s
                mesh.tube(twig[::2], 0.00045, LEAF, 3)


def cosmos(tall, axis, wide, shade, seed, open_=1.0, leaves=3, bud=False):
    r = np.random.default_rng(seed)
    mesh = Mesh()
    top = np.array([0, 0, tall])
    path = bent((r.normal(0, 0.03), r.normal(0, 0.03), 0), top, r, 0.05)
    # the neck bends over to where the flower looks
    way = np.asarray(axis, "f8") / np.linalg.norm(axis)
    for k, much in ((-1, 0.0), (-2, 0.4), (-3, 0.15)):
        path[k] = path[k] + (top - way * 0.035 - path[k]) * much
    mesh.tube(path, np.linspace(0.0016, 0.0010, len(path)), STEM)
    thread_leaves(mesh, path, r, leaves)
    bloom(mesh, top + way * 0.004, axis, wide, shade, r, open_)
    if bud:
        start = path[8]
        tip = start + np.array([r.choice([-1, 1]) * r.uniform(0.03, 0.05), 0, r.uniform(0.05, 0.09)])
        side = bent(start, tip, r, 0.08)
        mesh.tube(side, 0.0008, STEM)
        s = np.linspace(0, 1, 9)
        ball = tip + np.stack([0 * s, 0 * s, s * 0.012], -1)
        mesh.tube(ball, 0.0055 * np.sin(s * math.pi * 0.96 + 0.08) ** 0.7, STEM, 9)
    return mesh.done(f"cosmos {seed}")


def carrot(tall, wide, seed, rays=26, tilt=0.42):
    """Wild carrot: a flat plate of small plates of tiny white flowers."""
    r = np.random.default_rng(seed)
    mesh = Mesh()
    top = np.array([0, 0, tall])
    path = bent((r.normal(0, 0.03), r.normal(0, 0.03), 0), top, r, 0.04)
    mesh.tube(path, np.linspace(0.0018, 0.0011, len(path)), STEM)
    thread_leaves(mesh, path, r, 2)
    lean = np.array([[1, 0, 0], [0, math.cos(tilt), math.sin(tilt)], [0, -math.sin(tilt), math.cos(tilt)]])  # its plate turns to us a little
    first = len(mesh.points)
    for k in range(rays):
        d, a = math.sqrt((k + 0.5) / rays), k * 2.39996
        end = top + np.array([math.cos(a) * d * wide / 2, math.sin(a) * d * wide / 2, wide * (0.34 - 0.10 * d * d) + r.normal(0, 0.0012)])
        s = np.linspace(0, 1, 6)[:, None]
        mesh.tube(top + (end - top) * s + np.array([0, 0, -0.05 * wide]) * np.sin(s * math.pi) * d, 0.0005, STEM, 4)
        for j in range(17):
            e, b = math.sqrt((j + 0.5) / 17), j * 2.39996 + k
            spot = end + np.array([math.cos(b) * e, math.sin(b) * e, 0.22 * (1 - e * e)]) * wide * 0.098
            size = wide * 0.021 * r.uniform(0.8, 1.2)
            face = basis((r.normal(0, 0.35), r.normal(0, 0.35), 1))
            turn = np.linspace(0, math.tau, 11)
            rim = np.stack([np.cos(turn), np.sin(turn), 0 * turn + 0.15], -1) * (size * np.where(np.arange(11) % 2, 1.0, 0.55))[:, None]
            mesh.sheet(np.stack([spot + 0 * rim, spot + rim @ face]), np.array((0.90, 0.90, 0.84)) * r.uniform(0.9, 1.03))
    mesh.points[first:] = [top + (p - top) @ lean for p in mesh.points[first:]]
    return mesh.done(f"carrot {seed}")


def stalk(tall, seed):
    """A stem of wild oat grass with its hanging seeds."""
    r = np.random.default_rng(seed)
    mesh = Mesh()
    lean = r.normal(0, 0.10, 2)
    s = np.linspace(0, 1, 20)[:, None]
    path = np.c_[lean[0] * s**2 * tall, lean[1] * s**2 * tall, s * tall]
    straw = np.array((0.30, 0.30, 0.12))
    mesh.tube(path, np.linspace(0.0010, 0.0005, 20), straw, 5)
    for k in range(13, 20):
        for _ in range(2):
            a, long = r.uniform(0, math.tau), r.uniform(0.010, 0.022) * (1.6 - k / 20)
            q = np.linspace(0, 1, 5)[:, None]
            twig = path[k] + np.array([math.cos(a), math.sin(a), 0.7]) * long * q - np.array([0, 0, long * 1.0]) * q**2
            mesh.tube(twig, 0.0003, straw, 3)
            q = np.linspace(0, 1, 6)
            seed_ = twig[-1] + np.stack([0.15 * math.cos(a) * q, 0.15 * math.sin(a) * q, -q], -1) * 0.010
            mesh.tube(seed_, 0.0016 * np.sin(q * math.pi * 0.9 + 0.2), straw * 1.35, 5)
    return mesh.done(f"stalk {seed}")


def material():
    """Thin and soft: about half of the light that falls on it comes out behind."""
    m = bpy.data.materials.new("flowers")
    m.use_nodes = True
    nodes, link = m.node_tree.nodes, m.node_tree.links.new
    nodes.clear()
    own = nodes.new("ShaderNodeAttribute")
    own.attribute_name = "own"
    front, back, both, shine, all_, out = (nodes.new(f"ShaderNode{k}") for k in ("BsdfDiffuse", "BsdfTranslucent", "MixShader", "BsdfGlossy", "MixShader", "OutputMaterial"))
    both.inputs[0].default_value, all_.inputs[0].default_value = 0.45, 0.035
    shine.inputs["Roughness"].default_value = 0.42
    link(own.outputs["Color"], front.inputs["Color"])
    link(own.outputs["Color"], back.inputs["Color"])
    link(front.outputs[0], both.inputs[1])
    link(back.outputs[0], both.inputs[2])
    link(both.outputs[0], all_.inputs[1])
    link(shine.outputs[0], all_.inputs[2])
    link(all_.outputs[0], out.inputs[0])
    return m
