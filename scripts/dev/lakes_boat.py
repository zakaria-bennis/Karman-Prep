"""An old rowing boat and a jetty, built board by board at their true size. The wood is scanned (Rough Wood, Wood Peeling Paint
Weathered; Poly Haven, CC0) and runs along every board."""
import importlib

import bpy
import numpy as np

lakes = importlib.import_module("lakes-kit")


def wood(name, scan="rough_wood", tint=(1, 1, 1), value=1.0, saturation=0.8, along="v", shine=0.75, wet=0.0, plain=None, finer=1.0):
    """Scanned wood laid along each board by its own measures (`u` along it and `v` across, in metres). `along`: which way the
    grain runs in the scan. `wet`: dark and shining up to this height above the water."""
    p = lakes.Paint(name)
    u, v = p.number("u"), p.number("v")
    u, v = p.sum("MULTIPLY", u, finer), p.sum("MULTIPLY", v, finer)
    at = p.node("ShaderNodeCombineXYZ", *((v, u) if along == "v" else (u, v)))
    colour = p.scan(scan, "diff", 1.0, box=False)
    high = p.scan(scan, "disp", 1.0, box=False)
    for socket in (colour, high):
        for link in list(socket.node.inputs[0].links):
            p.t.links.remove(link)
        p.put(at.outputs[0], socket.node.inputs[0])
    c = p.node("ShaderNodeHueSaturation", None, saturation, value, 1.0, colour).outputs[0]
    c = p.mix(1.0, c, (*tint, 1), "MULTIPLY")
    if plain:  # sound paint over most of it: (colour, how much of it is left)
        c = p.mix(plain[1], c, (*plain[0], 1))
    rough = shine
    if wet:
        level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
        dry = p.node("ShaderNodeMapRange", level, wet * 0.6, wet * 1.3).outputs[0]
        c = p.mix(dry, p.mix(1.0, c, (0.30, 0.31, 0.28, 1), "MULTIPLY"), c)
        rough = p.node("ShaderNodeMapRange", dry, 0.0, 1.0, 0.25, shine).outputs[0]
    p.put(c, p.body.inputs["Base Color"])
    p.put(rough, p.body.inputs["Roughness"])
    b = p.node("ShaderNodeBump")
    b.inputs["Distance"].default_value, b.inputs["Strength"].default_value = 0.004, 0.9
    p.put(high, b.inputs["Height"])
    p.put(b.outputs[0], p.body.inputs["Normal"])
    return p.m


class Timber:
    """Boards and rounds gathered into one object, with the measures the wood is laid by."""

    def __init__(self, name, material, seed=1):
        self.name, self.material, self.r = name, material, np.random.default_rng(seed)
        self.co, self.u, self.v, self.faces, self.n = [], [], [], [], 0

    def skin(self, p, u, v):
        rows, cols = p.shape[:2]
        i = np.arange(rows * cols).reshape(rows, cols) + self.n
        self.faces.append(np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4))
        self.co.append(p.reshape(-1, 3))
        self.u.append(np.broadcast_to(u, (rows, cols)).ravel() + self.r.uniform(0, 7))
        self.v.append(np.broadcast_to(v, (rows, cols)).ravel() + self.r.uniform(0, 7))
        self.n += rows * cols

    def board(self, a, b, wide, thick, up=(0, 0, 1), worn=0.006):
        """From `a` to `b`, `up` the way its broad side looks; its edges are worn round."""
        a, b, up = (np.asarray(q, float) for q in (a, b, up))
        along = (b - a) / np.linalg.norm(b - a)
        side = np.cross(along, up)
        side /= np.linalg.norm(side)
        up = np.cross(side, along)
        w, t, e = wide / 2, thick / 2, min(worn, thick * 0.45)
        ring = np.array([(-w + e, -t), (w - e, -t), (w, -t + e), (w, t - e), (w - e, t), (-w + e, t), (-w, t - e), (-w, -t + e), (-w + e, -t)])
        girth = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(ring, axis=0), axis=1))])
        long = np.linalg.norm(b - a)
        s = np.concatenate([[0, 0], np.linspace(0, 1, 8), [1, 1]])
        size = np.concatenate([[0, 1 - e / w], np.ones(8), [1 - e / w, 0]])
        p = a + along * (s * long)[:, None, None] + (ring[:, 0] * size[:, None])[..., None] * side + (ring[:, 1] * size[:, None])[..., None] * up
        self.skin(p, (s * long)[:, None], girth[None])

    def round(self, points, thick, sides=12):
        points = np.asarray(points, float)
        a = np.linspace(0, 2 * np.pi, sides + 1)
        way = np.gradient(points, axis=0)
        way /= np.linalg.norm(way, axis=1)[:, None]
        side = np.cross(way, np.where(np.abs(way[:, 2:]) > 0.9, (1.0, 0, 0), (0, 0, 1.0)))
        side /= np.linalg.norm(side, axis=1)[:, None]
        up = np.cross(side, way)
        thick = np.broadcast_to(thick, len(points))
        p = points[:, None] + (np.cos(a)[None, :, None] * side[:, None] + np.sin(a)[None, :, None] * up[:, None]) * thick[:, None, None] / 2
        p = np.concatenate([np.repeat(points[:1, None], sides + 1, 1), p, np.repeat(points[-1:, None], sides + 1, 1)])
        long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
        self.skin(p, np.concatenate([[0], long, long[-1:]])[:, None], (a * thick.mean() / 2)[None])

    def build(self, smooth=True):
        co, faces = np.concatenate(self.co).astype("f4"), np.concatenate(self.faces).astype("i4")
        m = bpy.data.meshes.new(self.name)
        m.vertices.add(len(co))
        m.vertices.foreach_set("co", co.ravel())
        m.loops.add(faces.size)
        m.loops.foreach_set("vertex_index", faces.ravel())
        m.polygons.add(len(faces))
        m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
        m.polygons.foreach_set("use_smooth", np.full(len(faces), smooth))
        for key, values in (("u", self.u), ("v", self.v)):
            m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.concatenate(values).astype("f4"))
        m.update(calc_edges=True)
        m.materials.append(self.material)
        o = bpy.data.objects.new(self.name, m)
        bpy.context.scene.collection.objects.link(o)
        return o


def rowing_boat(x, y, turn, deep=0.09, long=4.3, beam=1.42):
    """A clinker boat lying `deep` in the water, so light that its bottom boards are above it, its bow along `turn` (radians from
    the x axis)."""
    hull = dict(half=long / 2, wide=beam / 2, high=0.52)

    def shape(u, v):
        """A point of the hull: u from stern (-1) to bow (1), v from the keel (0) to the rail (1)."""
        full = np.where(u > 0, 1 - np.abs(u) ** 2.3, 1 - 0.42 * np.abs(u) ** 2.2)
        out = hull["wide"] * full * np.clip(v, 0, 1) ** (0.52 + 0.45 * np.clip(u, 0, 1))
        z = 0.02 + 0.30 * np.clip(u - 0.45, 0, 1) ** 1.8 * (1 - v) + hull["high"] * v + 0.20 * v * np.abs(u) ** 2.2
        return np.stack([u * hull["half"] + 0.16 * v * np.clip(u, 0, 1) ** 3, out, z], -1)

    paint = wood("boat paint", "wood_peeling_paint_weathered", (0.62, 1.05, 1.18), 1.5, 0.75, "u", 0.6, wet=0.07, plain=((0.060, 0.105, 0.125), 0.52), finer=2.3)
    inside = wood("boat inside", tint=(1.12, 0.92, 0.72), value=0.95, shine=0.6)
    rail = wood("boat rail", tint=(1.10, 0.90, 0.70), value=1.2, shine=0.5)
    outer, inner, trim = Timber("hull", paint, 3), Timber("lining", inside, 4), Timber("trim", rail, 5)
    u = np.linspace(-1, 1, 60)
    strakes = 7
    for s in (1, -1):
        for k in range(strakes):  # each plank laps over the one below
            v = np.linspace(k / strakes, (k + 1.16) / strakes, 5)
            uu, vv = np.meshgrid(u, np.clip(v, 0, 1), indexing="ij")
            p = shape(uu, vv)
            lap = np.linspace(0.020, 0.004, 5)[None]
            p[..., 1] += lap * (1 - np.abs(uu) ** 6)
            q = p.copy()
            p[..., 1] *= s
            outer.skin(p if s > 0 else p[:, ::-1], (uu + 1) * hull["half"], vv * 0.8)
            q[..., 1] = np.clip(q[..., 1] - 0.026, 0, None) * s
            inner.skin(q[:, ::-1] if s > 0 else q, (uu + 1) * hull["half"], vv * 0.8)
        for q in np.linspace(-0.86, 0.80, 15):  # ribs
            vv = np.linspace(0.02, 0.97, 12)
            p = shape(np.full(12, q), vv)
            p[:, 1] = np.clip(p[:, 1] - 0.034, 0, None) * s
            inner.round(p, 0.026, 6)
        p = shape(u, np.ones(60))
        p[:, 1] = (p[:, 1] + 0.004) * s
        trim.round(p + (0, 0, 0.008), 0.046, 8)
    vv = np.linspace(0, 1, 12)
    end = shape(np.full(12, -1.0), vv)
    across = np.linspace(-1, 1, 14)
    p = np.stack([np.broadcast_to(end[:, :1], (12, 14)), end[:, 1:2] * across, np.broadcast_to(end[:, 2:], (12, 14))], -1)
    outer.skin(p, across[None], vv[:, None] * 0.6)
    inner.skin(p[:, ::-1] + (0.03, 0, 0), across[None], vv[:, None] * 0.6)
    trim.round([(-hull["half"], -end[-1, 1], end[-1, 2]), (-hull["half"], end[-1, 1], end[-1, 2])], 0.045, 8)
    stem = np.array([shape(np.array(1.0), np.array(v)) for v in np.linspace(0, 1, 10)]) * (1, 0, 1)
    trim.round(np.concatenate([stem, stem[-1:] + (0.02, 0, 0.07)]), 0.055, 8)
    for q in (-0.62, -0.02, 0.50):  # thwarts
        side = shape(np.array(q), np.array(0.72))
        for off in (-0.115, 0.115) if q < 0.4 else (0.0,):
            inner.board((side[0] + off, -side[1] + 0.02, side[2]), (side[0] + off, side[1] - 0.02, side[2]), 0.205, 0.026)
    for off in (-0.24, 0.0, 0.24):  # bottom boards
        inner.board((-1.55, off, 0.115), (1.15, off * 0.8, 0.125), 0.20, 0.018)
    for s, lean in ((1, 0.03), (-1, -0.05)):  # the oars, shipped
        a, b = np.array((-1.75, 0.26 * s, 0.56)), np.array((0.95, (0.16 + lean) * s, 0.50))
        trim.round([a + (b - a) * t for t in np.linspace(0, 1, 6)], 0.045, 8)
        trim.board(b - (0.05, 0, 0), b + (b - a) / np.linalg.norm(b - a) * 0.62, 0.13, 0.016)
    for part in (outer, inner, trim):
        o = part.build()
        o.location, o.rotation_euler = (x, y, -deep), (0.015, -0.012, turn)


def jetty(a, b, wide=1.25, high=0.46, seed=4):
    """A plank jetty from `a` to `b` on round posts: gray boards, none quite like its neighbour."""
    r = np.random.default_rng(seed)
    a, b = np.array((*a, high)), np.array((*b, high))
    long = np.linalg.norm(b - a)
    along = (b - a) / long
    side = np.array((-along[1], along[0], 0))
    deck, post = Timber("deck", wood("deck", tint=(0.96, 0.98, 1.0), value=1.15, saturation=0.55, shine=0.7), seed), Timber("posts", wood("posts", tint=(0.85, 0.86, 0.84), value=0.8, saturation=0.6, wet=0.10), seed + 1)
    for s in (-0.42, 0.42):
        deck.board(a + side * s * wide - (0, 0, 0.075), b + side * s * wide - (0, 0, 0.075), 0.07, 0.12)
    t = 0.0
    while t < long:
        w = 0.135 * r.uniform(0.92, 1.05)
        at = a + along * (t + w / 2)
        over = r.normal(0, 0.018, 2)
        if r.random() > 0.02:
            deck.board(at - side * (wide / 2 + over[0]) + (0, 0, r.normal(0, 0.003)), at + side * (wide / 2 + over[1]) + (0, 0, r.normal(0, 0.003)), w, 0.032, (*r.normal(0, 0.010, 2), 1))
        t += w + r.uniform(0.008, 0.020)
    for t in np.arange(0.5, long + 0.1, 1.9):
        for s in (-1, 1):
            foot = a + along * min(t, long - 0.12) + side * s * (wide / 2 - 0.02)
            top = r.uniform(0.02, 0.10) if t < long - 1.9 else 0.42
            lean = r.normal(0, 0.02, 2)
            post.round([(foot[0] - lean[0], foot[1] - lean[1], -1.6), (foot[0], foot[1], 0.1), (foot[0] + lean[0], foot[1] + lean[1], high + top)], r.uniform(0.12, 0.155), 14)
    deck.build()
    post.build()


def rope(a, b, sag=0.25, thick=0.018):
    """A slack rope."""
    line = Timber("rope", lakes.plain("hemp", (0.30, 0.25, 0.17), look=dict(left=((0.0, (1, 1, 1)), (1.0, 0.0)), own=((0.0, 0.0), (1.0, 0.0)))), 9)
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = np.linspace(0, 1, 24)[:, None]
    line.round(a + (b - a) * t - np.array((0, 0, sag)) * 4 * t * (1 - t), thick, 7)
    line.build()
