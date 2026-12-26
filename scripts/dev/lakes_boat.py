"""An old rowing boat, built board by board at its true size, and a jetty of scanned planks and poles. The boat's wood and flaking paint are
scanned too (Rough Wood, Wood Peeling Paint Weathered; Poly Haven, CC0) and run along every board."""
import importlib

import bpy
import numpy as np

lakes = importlib.import_module("lakes-kit")


def wood(name, scan="rough_wood", tint=(1, 1, 1), value=1.0, saturation=0.8, along="v", shine=0.75, wet=0.0):
    """Scanned wood laid along each board by its own measures (`u` along it and `v` across, in metres). `along`: which way the
    grain runs in the scan. `wet`: dark and shining up to this height above the water."""
    p = lakes.Paint(name)
    u, v = p.number("u"), p.number("v")
    at = p.node("ShaderNodeCombineXYZ", *((v, u) if along == "v" else (u, v)))
    colour = p.scan(scan, "diff", 1.0, box=False)
    high = p.scan(scan, "disp", 1.0, box=False)
    for socket in (colour, high):
        for link in list(socket.node.inputs[0].links):
            p.t.links.remove(link)
        p.put(at.outputs[0], socket.node.inputs[0])
    c = p.node("ShaderNodeHueSaturation", None, saturation, value, 1.0, colour).outputs[0]
    c = p.mix(1.0, c, (*tint, 1), "MULTIPLY")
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
        self.co, self.u, self.v, self.tone, self.edge, self.faces, self.n = [], [], [], [], [], [], 0

    def skin(self, p, u, v, tone=1.0, edge=0.0):
        rows, cols = p.shape[:2]
        i = np.arange(rows * cols).reshape(rows, cols) + self.n
        self.faces.append(np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4))
        self.co.append(p.reshape(-1, 3))
        self.u.append(np.broadcast_to(u, (rows, cols)).ravel() + self.r.uniform(0, 7))
        self.v.append(np.broadcast_to(v, (rows, cols)).ravel() + self.r.uniform(0, 7))
        self.tone.append(np.full(rows * cols, tone))
        self.edge.append(np.broadcast_to(edge, (rows, cols)).ravel())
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

    def round(self, points, thick, sides=12, edge=0.0):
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
        self.skin(p, np.concatenate([[0], long, long[-1:]])[:, None], (a * thick.mean() / 2)[None], edge=edge)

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
        for key, values in (("u", self.u), ("v", self.v), ("tone", self.tone), ("edge", self.edge)):
            m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.concatenate(values).astype("f4"))
        m.update(calc_edges=True)
        m.materials.append(self.material)
        o = bpy.data.objects.new(self.name, m)
        bpy.context.scene.collection.objects.link(o)
        return o


def painted(name, colour, worn=0.80, wet=0.06):
    """Old paint over gray wood, laid as `wood` lays it: flaked off along the grain, most of it where boards lap, at the rail and at the
    waterline. Each board has faded its own way (`tone`), and lake water has left a dull green rim."""
    m = wood(name, "rough_wood", (0.95, 0.93, 0.90), 1.0, 0.7, "v", 0.75, wet=wet)
    p = lakes.Paint("", m)
    bare = p.body.inputs["Base Color"].links[0].from_socket
    u, v = p.number("u"), p.number("v")
    flakes = p.scan("wood_peeling_paint_weathered", "diff", 1.0, box=False)
    for link in list(flakes.node.inputs[0].links):
        p.t.links.remove(link)
    p.put(p.node("ShaderNodeCombineXYZ", p.sum("MULTIPLY", u, 1.15), p.sum("MULTIPLY", v, 1.5)).outputs[0], flakes.node.inputs[0])
    parts = p.node("ShaderNodeSeparateColor", flakes)
    lost = p.sum("MULTIPLY", p.sum("SUBTRACT", parts.outputs[0], parts.outputs[2]), 5.0)  # 0 on sound paint, 1 where wood shows
    where = p.node("ShaderNodeCombineXYZ", u, p.sum("MULTIPLY", v, 2.5)).outputs[0]
    broad, fine = (p.node("ShaderNodeTexNoise", where, None, k, 5.0, 0.6).outputs[0] for k in (1.7, 26.0))
    gone = p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", broad, 0.5), 2.6), p.sum("MULTIPLY", p.sum("SUBTRACT", fine, 0.5), 1.1))
    gone = p.sum("ADD", gone, p.sum("MULTIPLY", p.number("edge"), 0.55))
    gone = p.sum("ADD", p.sum("ADD", gone, p.sum("MULTIPLY", lost, 0.75)), worn - 0.75)
    sound = p.sum("SUBTRACT", 1.0, p.ramp(gone, (0.42, 0.0), (0.56, 1.0)))
    streak = p.node("ShaderNodeTexNoise", p.node("ShaderNodeCombineXYZ", p.sum("MULTIPLY", u, 14.0), v).outputs[0], None, 1.0, 6.0, 0.65).outputs[0]
    shade = p.sum("MULTIPLY", p.number("tone"), p.sum("ADD", 0.62, p.sum("MULTIPLY", streak, 0.75)))
    coat = p.mix(p.ramp(broad, (0.3, 0.0), (0.75, 0.5)), (*colour, 1), (*(0.5 * c + 0.13 for c in colour), 1))  # chalky where the sun got it
    coat = p.mix(1.0, coat, p.node("ShaderNodeCombineColor", shade, shade, shade).outputs[0], "MULTIPLY")
    c = p.mix(sound, bare, coat)
    level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
    rim = p.sum("ADD", level, p.sum("MULTIPLY", p.sum("SUBTRACT", fine, 0.5), 0.07))
    c = p.mix(p.ramp(rim, (0.03, 0.75), (0.10, 0.0)), c, (0.045, 0.050, 0.030, 1))
    p.put(c, p.body.inputs["Base Color"])
    bump = p.node("ShaderNodeBump")
    bump.inputs["Distance"].default_value, bump.inputs["Strength"].default_value = 0.0012, 0.8
    p.put(sound, bump.inputs["Height"])
    p.put(p.body.inputs["Normal"].links[0].from_socket, bump.inputs["Normal"])
    p.put(bump.outputs[0], p.body.inputs["Normal"])
    return m


def rowing_boat(x, y, turn, deep=0.10, long=4.3, beam=1.42, colour=(0.150, 0.042, 0.030), seed=11):
    """A clinker boat lying `deep` in the water, so light that its bottom boards are above it, its bow along `turn` (radians from
    the x axis)."""
    r = np.random.default_rng(seed)
    hull = dict(half=long / 2, wide=beam / 2, high=0.52)
    lumps = r.uniform(0, 6.28, 6)  # no old boat is quite fair

    def shape(u, v, side=1):
        """A point of the hull: u from stern (-1) to bow (1), v from the keel (0) to the rail (1)."""
        full = np.where(u > 0, 1 - np.abs(u) ** 2.3, 1 - 0.42 * np.abs(u) ** 2.2)
        full = full + (0.012 * np.sin(5 * u + lumps[0] + side) + 0.007 * np.sin(11 * u + lumps[1] - side)) * (1 - np.abs(u) ** 4)
        out = hull["wide"] * full * np.clip(v, 0, 1) ** (0.52 + 0.45 * np.clip(u, 0, 1))
        z = 0.02 + 0.30 * np.clip(u - 0.45, 0, 1) ** 1.8 * (1 - v) + hull["high"] * v + 0.20 * v * np.abs(u) ** 2.2
        z = z + 0.007 * np.sin(4 * u + lumps[2] + side) * v
        return np.stack([u * hull["half"] + 0.16 * v * np.clip(u, 0, 1) ** 3, out, z], -1)

    paint = painted("boat paint", colour)
    inside = wood("boat inside", tint=(1.0, 0.90, 0.78), value=0.85, shine=0.75)
    rail = painted("boat rail", (0.17, 0.145, 0.11), 1.05, wet=0.0)
    outer, inner, trim, iron = Timber("hull", paint, 3), Timber("lining", inside, 4), Timber("trim", rail, 5), Timber("iron", lakes.plain("iron", (0.045, 0.028, 0.020), look=dict(left=((0.0, 1.0), (1.0, 1.0)), own=((0.0, 0.0), (1.0, 0.0)))), 6)
    u = np.linspace(-1, 1, 90)
    strakes = 7
    for s in (1, -1):
        for k in range(strakes):  # each plank laps over the one below
            v = np.linspace(k / strakes, (k + 1.16) / strakes, 7)
            uu, vv = np.meshgrid(u, np.clip(v, 0, 1), indexing="ij")
            p = shape(uu, vv, s)
            thick = r.uniform(0.020, 0.027)
            p[..., 1] += (np.linspace(thick, 0.004, 7)[None] + 0.002 * np.sin(9 * uu + r.uniform(0, 6))) * (1 - np.abs(uu) ** 6)
            q = p.copy()
            under = p[:, :1].copy()  # the lower edge of the plank, seen as a dark line
            under[..., 1] -= thick * (1 - np.abs(uu[:, :1]) ** 6)
            p = np.concatenate([under, p], 1)
            p[..., 1] *= s
            edge = np.array([1, 1, 0.45, 0, 0, 0, 0.2, 0.6 if k == strakes - 1 else 0.2])
            outer.skin(p if s > 0 else p[:, ::-1], (uu[:, :1] + 1) * hull["half"], (np.concatenate([[v[0]], v])[None] * 0.8)[:, :: 1 if s > 0 else -1], tone=r.uniform(0.75, 1.15), edge=edge[None, :: 1 if s > 0 else -1])
            q[..., 1] = np.clip(q[..., 1] - 0.026, 0, None) * s
            inner.skin(q[:, ::-1] if s > 0 else q, (uu + 1) * hull["half"], vv * 0.8)
        for q in np.linspace(-0.86, 0.80, 15):  # ribs, and the nails that hold the planks to them
            q += r.normal(0, 0.012)
            vv = np.linspace(0.02, 0.97, 12)
            p = shape(np.full(12, q), vv, s)
            p[:, 1] = np.clip(p[:, 1] - 0.034, 0, None) * s
            inner.round(p, 0.026, 6)
            for k in range(2, strakes):
                a = shape(np.array(q), np.array((k + 0.10) / strakes), s)
                a = a * (1, s, 1) + (r.normal(0, 0.004), s * 0.024, 0)
                iron.round([a, a + (0, 0.003 * s, 0)], 0.009, 6)
        p = shape(u, np.ones(90), s)
        p[:, 1] = (p[:, 1] + 0.004) * s
        trim.round(p + (0, 0, 0.008), 0.044, 8, edge=0.8)
        for q in (0.10, 0.17):  # the pins an oar turns between
            a = shape(np.array(q), np.array(1.0), s) * (1, s, 1)
            iron.round([a, a + (0.01, 0, 0.055), a + (0.012, 0, 0.095)], 0.020, 7)
    vv = np.linspace(0, 1, 12)
    end = shape(np.full(12, -1.0), vv)
    across = np.linspace(-1, 1, 14)
    p = np.stack([np.broadcast_to(end[:, :1], (12, 14)), end[:, 1:2] * across, np.broadcast_to(end[:, 2:], (12, 14))], -1)
    for low, top in ((0, 0.40), (0.40, 0.74), (0.74, 1.0)):  # the stern is three boards, with a seam between them
        g = np.array([low, low + 0.012, low + 0.03, (low + top) / 2, top - 0.03, top - 0.012, top])
        back = np.array([0.012, 0.002, 0, 0, 0, 0.002, 0.012])
        e = shape(np.full(7, -1.0), g)
        q = np.stack([np.repeat(e[:, :1] + back[:, None], 14, 1), e[:, 1:2] * across, np.repeat(e[:, 2:], 14, 1)], -1)
        outer.skin(q, (across * e[-1, 1])[None], g[:, None] * 0.6, tone=r.uniform(0.7, 1.05), edge=np.array([1, 0.8, 0.3, 0, 0.2, 0.7, 1])[:, None] + 0.25 * np.abs(across[None]) ** 6)
    inner.skin(p[:, ::-1] + (0.03, 0, 0), across[None], vv[:, None] * 0.6)
    trim.round([(-hull["half"], -end[-1, 1], end[-1, 2]), (-hull["half"], end[-1, 1], end[-1, 2])], 0.045, 8, edge=0.8)
    stem = np.array([shape(np.array(1.0), np.array(v)) for v in np.linspace(0, 1, 10)]) * (1, 0, 1)
    trim.round(np.concatenate([stem, stem[-1:] + (0.02, 0, 0.07)]), 0.055, 8, edge=0.6)
    for q in (-0.62, -0.02, 0.50):  # thwarts
        side = shape(np.array(q), np.array(0.72))
        for off in (-0.115, 0.115) if q < 0.4 else (0.0,):
            inner.board((side[0] + off, -side[1] + 0.03, side[2]), (side[0] + off, side[1] - 0.03, side[2] + 0.006), 0.205, 0.026)
    for off in (-0.19, 0.0, 0.19):  # bottom boards
        inner.board((-1.45 + r.normal(0, 0.03), off, 0.155), (0.72 + r.normal(0, 0.05), off * 0.8, 0.160), 0.165, 0.018)
    for s, a, b in ((1, (-1.85, 0.30, 0.545), (0.80, 0.12, 0.475)), (-1, (-1.62, -0.22, 0.49), (1.02, -0.05, 0.505))):  # the oars, laid in
        a, b = np.array(a), np.array(b)
        trim.round([a + (b - a) * t for t in np.linspace(0, 1, 6)], np.array([0.032, 0.036, 0.046, 0.046, 0.044, 0.036]), 9, edge=0.9)
        way = (b - a) / np.linalg.norm(b - a)
        t = np.linspace(0, 1, 9)
        wide = 0.02 + 0.055 * np.clip(t * 3, 0, 1) ** 0.7
        p = np.stack([b - 0.06 * way + way * 0.72 * k + np.outer((-w, -w * 0.4, 0, w * 0.4, w, w * 0.4, 0, -w * 0.4, -w), (0, 1, 0)) + np.outer((0, 0.006, 0.010, 0.006, 0, -0.004, -0.006, -0.004, 0), (0, 0, 1)) for k, w in zip(t, wide)])
        trim.skin(p, t[:, None] * 0.72, np.linspace(0, 0.3, 9)[None], edge=0.9)
    out = []
    for part in (outer, inner, trim, iron):
        o = part.build()
        o.location, o.rotation_euler = (x, y, -deep), (0.022, -0.014, turn)
        out.append(o)
    return out


# ---- the jetty, out of scanned planks and poles
def pieces():
    """The single planks and poles of a scanned pier (Modular Wooden Pier, Poly Haven, CC0): each as (object, long, wide, thick), lying
    with its length along x and its middle at the origin."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    planks, poles = [], []
    for o in lakes.kit.grab("modular_wooden_pier", [f"modular_wooden_pier_section_0{k}" for k in (1, 2, 3)] + ["modular_wooden_pier_planks"]):
        m = o.data
        n = len(m.vertices)
        co, edges = np.empty(n * 3, "f4"), np.empty(len(m.edges) * 2, int)
        m.vertices.foreach_get("co", co)
        m.edges.foreach_get("vertices", edges)
        co, edges = co.reshape(-1, 3), edges.reshape(-1, 2)
        many, which = connected_components(coo_matrix((np.ones(len(edges)), (edges[:, 0], edges[:, 1])), (n, n)))
        loops = np.empty(len(m.loops), int)
        m.loops.foreach_get("vertex_index", loops)
        start, count, kind = (np.empty(len(m.polygons), int) for _ in range(3))
        m.polygons.foreach_get("loop_start", start)
        m.polygons.foreach_get("loop_total", count)
        m.polygons.foreach_get("material_index", kind)
        uv = np.empty(len(loops) * 2, "f4")
        m.uv_layers[0].data.foreach_get("uv", uv)
        uv = uv.reshape(-1, 2)
        for k in range(many):
            mine = which == k
            size = np.ptp(co[mine], 0)
            axis = int(size.argmax())
            others = np.sort(np.delete(size, axis))
            plank = axis == 0 and size[0] > 1.9 and size[2] < 0.085 and 0.14 < size[1] < 0.34
            pole = size.max() > 2.9 and others[1] < 0.30
            if not (plank or pole):
                continue
            faces = np.flatnonzero(mine[loops[start]])
            new = np.cumsum(mine) - 1
            p = co[mine]
            p = (p - (p.max(0) + p.min(0)) / 2)[:, {0: (0, 1, 2), 1: (1, 2, 0), 2: (2, 0, 1)}[axis]]
            at = np.concatenate([np.arange(start[f], start[f] + count[f]) for f in faces])
            d = bpy.data.meshes.new("piece")
            d.vertices.add(len(p))
            d.vertices.foreach_set("co", p.ravel())
            d.loops.add(len(at))
            d.loops.foreach_set("vertex_index", new[loops[at]].astype("i4"))
            d.polygons.add(len(faces))
            d.polygons.foreach_set("loop_start", np.concatenate([[0], np.cumsum(count[faces])[:-1]]).astype("i4"))
            d.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
            d.uv_layers.new().data.foreach_set("uv", uv[at].ravel())
            d.update(calc_edges=True)
            d.materials.append(m.materials[int(kind[faces[0]])])
            (planks if plank else poles).append((d, *np.ptp(p, 0)))
    print("scanned planks", len(planks), "poles", len(poles), flush=True)
    return planks, poles


def _lay(piece, middle, along, up, size):
    """One piece from the scan, its length along `along`, `up` the way its broad side looks."""
    from mathutils import Matrix

    along, up = (np.asarray(q, float) / np.linalg.norm(q) for q in (along, up))
    side = np.cross(up, along)
    side /= np.linalg.norm(side)
    up = np.cross(along, side)
    o = bpy.data.objects.new("piece", piece[0])
    m = np.eye(4)
    m[:3, :3] = np.stack([along, side, up], 1) * (np.asarray(size) / piece[1:])
    m[:3, 3] = middle
    o.matrix_world = Matrix(m.tolist())
    bpy.context.scene.collection.objects.link(o)
    return o


def jetty(a, b, wide=1.3, high=0.46, seed=4, bend=0.22):
    """An old jetty from `a` to `b` on round posts. It has settled: it bends a little, its bays lean each their own way, and no plank is quite
    like its neighbour. Returns (its objects, where its last posts stand and how high they reach)."""
    r = np.random.default_rng(seed)
    planks, poles = pieces()
    a, b = np.array(a, float), np.array(b, float)
    long = np.linalg.norm(b - a)
    way = (b - a) / long
    left = np.array((-way[1], way[0]))
    bays = np.arange(0.4, long + 0.01, (long - 0.55) / round((long - 0.55) / 2.15))
    level = {s: high + r.normal(0, 0.030, len(bays)) for s in (-1, 1)}

    def at(t, s=0.0):
        """A point of the deck's top: t metres along it, s from its middle line (-1 to 1)."""
        z = sum((1 + k * s) / 2 * np.interp(t, bays, level[k]) for k in (-1, 1))
        off = left * (s * wide / 2 + bend * np.sin(np.pi * t / long) + 0.04 * np.sin(t * 1.3 + 1))
        return np.array((*(a + way * t + off), z))

    made, ends = [], []
    t, last = 0.0, -1
    while t < long:
        k = r.integers(len(planks))
        k = (k + 1) % len(planks) if k == last else k
        last = k
        w = r.choice((0.115, 0.14, 0.14, 0.165)) * r.uniform(0.95, 1.05)
        if not (r.random() < 0.02 and 1 < t < long - 1):  # one here and there is gone
            p, q = at(t + w / 2, -1 - abs(r.normal(0, 0.030))), at(t + w / 2, 1 + abs(r.normal(0, 0.035)))
            if r.random() < 0.06:
                q += (p - q) * r.uniform(0.03, 0.09)  # broken off short
            skew = np.array((*(way * r.normal(0, 0.010)), 0))
            p, q = p - skew, q + skew
            p[2] += r.normal(0, 0.0035)
            q[2] += r.normal(0, 0.0035)
            flip = 1 if r.random() < 0.5 else -1
            lean = (*(way * r.normal(0, 0.020)), r.choice((-1.0, 1.0)))
            made.append(_lay(planks[k], (p + q) / 2, (q - p) * flip, lean, (np.linalg.norm(q - p), w, r.uniform(0.030, 0.040))))
        t += w + abs(r.normal(0.012, 0.006)) + (0.03 if r.random() < 0.05 else 0)
    for s in (-0.66, 0.66):  # the beams it lies on, end to end over the posts
        for i in range(len(bays) - 1):
            p, q = at(bays[i] - 0.25, s) - (0, 0, 0.095), at(bays[i + 1] + 0.2, s) - (0, 0, 0.095 + 0.01 * (i % 2))
            made.append(_lay(poles[r.integers(len(poles))], (p + q) / 2, q - p, (0, 0, 1), (np.linalg.norm(q - p), 0.10, 0.11)))
    for i, t in enumerate(bays):
        for s in (-1, 1):
            top = at(min(t, long - 0.15), s * 1.09)
            over = r.uniform(0.03, 0.16) if i < len(bays) - 1 and r.random() < 0.75 else r.uniform(0.38, 0.62)
            lean = r.normal(0, 0.028, 2)
            p, q = np.array((*(top[:2] - lean * 2.2), -1.7)), np.array((*(top[:2] + lean * over), top[2] + over))
            thick = r.uniform(0.125, 0.165)
            made.append(_lay(poles[r.integers(len(poles))], (p + q) / 2, (q - p) * r.choice((-1, 1)), (r.normal(), r.normal(), 0), (np.linalg.norm(q - p), thick, thick)))
            ends.append(q)
        p, q = at(min(t, long - 0.15), -1.15) - (0, 0, 0.17), at(min(t, long - 0.15), 1.15) - (0, 0, 0.17)
        made.append(_lay(poles[r.integers(len(poles))], (p + q) / 2, q - p, (0, 0, 1), (np.linalg.norm(q - p), 0.09, 0.10)))
    damp({m for o in made for m in o.data.materials})
    return made, ends, at


def damp(materials, high=0.17):
    """Old wood out in the weather: silvery on top, dark, wet and a little green where the lake reaches it."""
    for m in materials:
        p = lakes.Paint("", m)
        old = p.body.inputs["Base Color"]
        c = old.links[0].from_socket
        one = p.node("ShaderNodeObjectInfo").outputs["Random"]
        c = p.node("ShaderNodeHueSaturation", None, 0.75, 1.0, 1.0, c).outputs[0]
        c = p.mix(1.0, c, p.ramp(one, (0.0, (1.05, 0.95, 0.86)), (0.35, (1.45, 1.45, 1.42)), (0.7, (1.9, 1.86, 1.78)), (1.0, (2.5, 2.35, 2.05))), "MULTIPLY")
        where = p.node("ShaderNodeNewGeometry").outputs["Position"]
        level = p.node("ShaderNodeSeparateXYZ", where).outputs[2]
        rag = p.node("ShaderNodeTexNoise", where, None, 9.0, 4.0).outputs[0]
        dry = p.node("ShaderNodeMapRange", p.sum("SUBTRACT", level, p.sum("MULTIPLY", rag, high)), -0.02, 0.10).outputs[0]
        c = p.mix(dry, p.mix(1.0, c, (0.24, 0.27, 0.20, 1), "MULTIPLY"), c)
        rough = p.body.inputs["Roughness"]
        r = rough.links[0].from_socket if rough.links else rough.default_value
        p.put(p.sum("ADD", p.sum("MULTIPLY", dry, r), p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, dry), 0.22)), rough)
        p.put(c, old)


def hemp():
    m = lakes.plain("hemp", (0.24, 0.19, 0.12), look=dict(left=((0.0, (1, 1, 1)), (1.0, (1, 1, 1))), own=((0.0, 0.0), (1.0, 0.0))))
    p = lakes.Paint("", m)
    twist = p.node("ShaderNodeMath", p.sum("ADD", p.sum("MULTIPLY", p.number("u"), 260.0), p.sum("MULTIPLY", p.number("v"), 220.0)), operation="SINE").outputs[0]
    bump = p.node("ShaderNodeBump")
    bump.inputs["Distance"].default_value = 0.003
    p.put(twist, bump.inputs["Height"])
    p.put(bump.outputs[0], p.body.inputs["Normal"])
    return m


def rope(a, b, sag=0.25, thick=0.020):
    """A slack rope."""
    line = Timber("rope", hemp(), 9)
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = np.linspace(0, 1, 40)[:, None]
    line.round(a + (b - a) * t - np.array((0, 0, sag)) * 4 * t * (1 - t) * (1 + 0.25 * np.sin(5 * t)), thick, 7)
    return [line.build()]


def lashing(at, radius, turns=3, thick=0.020):
    """The turns a rope takes round its post, and the end that hangs down."""
    line = Timber("lashing", hemp(), 10)
    a = np.linspace(0, turns * 2 * np.pi, turns * 20)
    line.round(np.stack([at[0] + radius * np.cos(a), at[1] + radius * np.sin(a), at[2] + 0.02 * a / 6.28 + 0.008 * np.sin(a * 1.7)], 1), thick, 7)
    t = np.linspace(0, 1, 12)
    line.round(np.stack([at[0] + radius * 1.05 + 0.03 * t, at[1] - radius * 0.3 + 0.02 * np.sin(4 * t), at[2] - 0.34 * t], 1), thick, 7)
    return [line.build()]
