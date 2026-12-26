"""What stands in a Dutch polder in April: trees not yet all in leaf, pollard willows, farms, stacks of bulb crates, a windmill.
All grown and built in code, with the wear of years on them, to be seen from two hundred metres and more.

    polder = importlib.import_module("meadows-polder")
    trees = polder.trees(m)                          # {kind: [objects]}, all 1 metre high: give `spread` their true height
    polder.house(m, ground, light, x, y, face, ...)  polder.mill(m, ground, light, x, y, face)
"""
import math

import bpy
import numpy as np


# ---- trees
def limbs(r, kind):
    """The branches of one tree as (start, end, thick at the start, thick at the end), and the ends of its twigs."""
    lines, ends = [], []
    side_angle, share, levels, many, up = dict(broad=(0.95, 0.66, 5, 7, 0.14), poplar=(0.36, 0.42, 4, 26, 0.55), ash=(0.72, 0.62, 5, 6, 0.26), scrub=(0.8, 0.60, 4, 6, 0.25))[kind]

    def grow(at, way, long, thick, level):
        steps = 5 if level < 2 else 3
        points = [at]
        for _ in range(steps):
            way = way + r.normal(0, 0.05 + 0.055 * level, 3) + np.array([0, 0, up * 0.25 if level else 0.05])
            way /= np.linalg.norm(way)
            points.append(points[-1] + way * long / steps)
        for k in range(steps):
            lines.append((points[k], points[k + 1], thick * (1 - 0.72 * k / steps), thick * (1 - 0.72 * (k + 1) / steps)))
        if level >= levels - 1:
            ends.extend(points[1:])
            return
        n = many if level == 0 else int(r.integers(4, 7))
        first = {"poplar": 0.10, "scrub": 0.05}.get(kind, 0.26) if level == 0 else 0.22
        spin = r.uniform(0, math.tau)
        for k in range(n):
            f = first + (1 - first) * (k + r.uniform(0.1, 0.9)) / n
            i = min(int(f * steps), steps - 1)
            start = points[i] + (points[i + 1] - points[i]) * (f * steps - i)
            a = spin + k * 2.4 + r.normal(0, 0.35)
            one = np.cross(way, [0.3, 0.9, 0.1])
            one /= np.linalg.norm(one)
            two = np.cross(way, one)
            lean = side_angle * r.uniform(0.7, 1.25)
            child = way * math.cos(lean) + (one * math.cos(a) + two * math.sin(a)) * math.sin(lean)
            reach = share * r.uniform(0.7, 1.2) * ((1.15 - f * 0.75) if level == 0 else (1.05 - 0.4 * f))
            grow(start, child, long * reach, thick * (1 - 0.72 * f) * (0.36 if kind == "poplar" and level == 0 else 0.56), level + 1)

    stems = int(r.integers(3, 7)) if kind == "scrub" else 1
    for _ in range(stems):
        way = np.array([0.0, 0.0, 1.0]) + r.normal(0, 0.45 if stems > 1 else 0.03, 3)
        grow(np.array([*r.normal(0, 0.05 if stems > 1 else 0, 2), 0.0]), way / np.linalg.norm(way), 0.62 if kind != "poplar" else 0.95, 0.016 if stems > 1 else 0.026, 0)
    return lines, np.array(ends)


def willow(r):
    """A pollard: a short thick trunk, a knob, and the shoots of two or three summers."""
    high, tilt, thick, wild = r.uniform(0.26, 0.44), r.normal(0, 0.07, 2), r.uniform(0.045, 0.085), r.uniform(0.6, 1.5)
    lines, ends, at = [], [], np.zeros(3)
    for k in range(5):  # a crooked trunk, swollen at the top
        to = np.array([*(tilt * (k + 1) / 5 + r.normal(0, 0.012, 2)), high * (k + 1) / 5])
        lines.append((at, to, thick * (1.25, 1.0, 0.9, 0.92, 1.1)[k], thick * (1.0, 0.9, 0.92, 1.1, 1.45)[k]))
        at = to
    head = at
    lines.append((head, head + [0, 0, 0.05], thick * 1.45, thick * 0.9))
    for _ in range(int(r.integers(30, 130))):
        a, out = r.uniform(0, math.tau), r.beta(1.4, 1.6) * wild
        way = np.array([math.cos(a) * out, math.sin(a) * out, 1.0])
        at, long = head + np.array([math.cos(a) * thick, math.sin(a) * thick, 0.02]), r.uniform(0.15, 0.62)
        for k in range(4):
            to = at + way / np.linalg.norm(way) * long / 4
            lines.append((at, to, 0.0055 * (1 - k / 4.6), 0.0055 * (1 - (k + 1) / 4.6)))
            at, way = to, way + r.normal(0, 0.18, 3)
            ends.append(at)
    return lines, np.array(ends)


def tree(m, name, r, kind, leafy, bark, leaf):
    """One tree a metre high. `leafy`: 0 bare, 1 in full spring leaf."""
    lines, ends = willow(r) if kind == "willow" else limbs(r, kind)
    a, b = np.array([q[0] for q in lines]), np.array([q[1] for q in lines])
    ra, rb = np.array([q[2] for q in lines]), np.array([q[3] for q in lines])
    d = (b - a) / np.maximum(np.linalg.norm(b - a, axis=1), 1e-6)[:, None]
    s = np.cross(d, np.where(np.abs(d[:, 2:3]) > 0.9, [[1.0, 0, 0]], [[0, 0, 1.0]]))
    s /= np.linalg.norm(s, axis=1)[:, None]
    t = np.cross(d, s)
    ring = [(math.cos(k * math.tau / 4), math.sin(k * math.tau / 4)) for k in range(5)]
    quads = [np.stack([p + (s * c0 + t * s0) * w[:, None] for p, w, (c0, s0) in ((a, ra, ring[k]), (a, ra, ring[k + 1]), (b, rb, ring[k + 1]), (b, rb, ring[k]))], 1) for k in range(4)]
    wood = np.concatenate(quads)
    n = int(len(ends) * leafy * 5)
    at = ends[r.integers(0, len(ends), n)] + r.normal(0, 0.014, (n, 3)) if n else np.zeros((0, 3))
    one = r.normal(size=(n, 3))
    one /= np.linalg.norm(one, axis=1)[:, None] + 1e-9
    two = np.cross(one, r.normal(size=(n, 3)))
    two /= np.linalg.norm(two, axis=1)[:, None] + 1e-9
    size = r.uniform(0.005, 0.0125, (n, 1))
    green = np.stack([at - one * size, at + two * size * 0.7, at + one * size, at - two * size * 0.7], 1)
    points = np.concatenate([wood, green]).reshape(-1, 3)
    points /= max(np.percentile(points[:, 2], 99.9), 0.2)
    mesh = bpy.data.meshes.new(name)
    m.fill(mesh, points, np.arange(len(points)), np.arange(0, len(points), 4))
    mesh.polygons.foreach_set("material_index", np.repeat([0, 1], [len(wood), len(green)]).astype("i4"))
    mesh.attributes.new("own", "FLOAT", "POINT").data.foreach_set("value", np.repeat(r.uniform(size=len(points) // 4), 4).astype("f4"))
    mesh.materials.append(bark), mesh.materials.append(leaf)
    mesh.update(calc_edges=True)
    return bpy.data.objects.new(name, mesh)


def foliage(m, name, colour, value=1.0):
    p = m.Paint(name)
    own, each = p.number("own"), p.node("ShaderNodeObjectInfo").outputs["Random"]
    c = p.tone((*colour, 1), p.sum("ADD", 0.478, p.sum("MULTIPLY", each, 0.044)), p.sum("ADD", 0.75, p.sum("MULTIPLY", p.sum("FRACT", p.sum("MULTIPLY", each, 7.7)), 0.4)), p.sum("MULTIPLY", value, p.sum("MULTIPLY", p.sum("ADD", 0.6, p.sum("MULTIPLY", own, 0.7)), p.sum("ADD", 0.65, p.sum("MULTIPLY", p.sum("FRACT", p.sum("MULTIPLY", each, 3.3)), 0.7)))))
    p.put(c, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.55
    p.put(p.node("ShaderNodeMixShader", 0.45, p.body.outputs[0], p.node("ShaderNodeBsdfTranslucent", c).outputs[0]).outputs[0], p.end)
    return p.m


def trees(m):
    """The kinds of the polder, a few of each: some still bare, some in their first yellow green, some full, some in blossom."""
    bark = m.Paint("bark")
    each = bark.node("ShaderNodeObjectInfo").outputs["Random"]
    bark.put(bark.mix(each, (0.050, 0.044, 0.036, 1), (0.095, 0.084, 0.066, 1)), bark.body.inputs["Base Color"])
    bark.body.inputs["Roughness"].default_value = 0.95
    fresh, full, olive, white, dark = (foliage(m, *q) for q in (("fresh", (0.215, 0.250, 0.045)), ("full", (0.085, 0.135, 0.032)), ("olive", (0.170, 0.150, 0.055)), ("blossom", (0.62, 0.60, 0.54)), ("dark", (0.030, 0.055, 0.022))))
    made = {}
    for kind, group, list_ in (
        ("broad", "wood", ((0.0, fresh), (0.35, fresh), (1.0, full), (0.7, olive), (1.3, full), (0.12, olive))),
        ("ash", "wood", ((0.0, fresh), (0.25, olive), (0.8, fresh), (1.1, full))),
        ("scrub", "scrub", ((0.8, full), (1.0, white), (0.5, fresh), (1.3, dark), (0.2, olive))),
        ("poplar", "poplar", ((0.35, olive), (0.7, fresh), (0.5, olive))),
        ("willow", "willow", ((1.2, fresh), (3.0, fresh), (0.6, olive), (2.2, full), (0.0, olive), (1.6, olive), (4.0, fresh))),
    ):
        for k, (leafy, leaf) in enumerate(list_):
            o = tree(m, f"{kind} {k}", np.random.default_rng(31 * k + len(kind)), kind, leafy, bark.m, leaf)
            made.setdefault(group, []).append(o)
    print("trees", {k: sum(len(o.data.polygons) for o in v) for k, v in made.items()}, flush=True)
    return made


# ---- buildings
class Built:
    """Flat pieces sorted by what they are made of."""

    def __init__(self):
        self.parts = {}

    def quad(self, kind, *points):
        self.parts.setdefault(kind, []).append([np.asarray(p, "f8") for p in points])

    def box(self, kind, a, b):
        (x0, y0, z0), (x1, y1, z1) = a, b
        c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        for k in range(4):
            (p, q), (r, s) = c[k], c[(k + 1) % 4]
            self.quad(kind, (p, q, z0), (r, s, z0), (r, s, z1), (p, q, z1))
        self.quad(kind, *[(p, q, z1) for p, q in c])
        self.quad(kind, *[(p, q, z0) for p, q in c[::-1]])

    def bar(self, kind, a, b, w, t=None):
        a, b = np.asarray(a, "f8"), np.asarray(b, "f8")
        d = (b - a) / np.linalg.norm(b - a)
        s = np.cross(d, [0, 1, 0] if abs(d[1]) < 0.9 else [1, 0, 0])
        s /= np.linalg.norm(s)
        q = np.cross(d, s) * (t or w) / 2
        s = s * w / 2
        c = [s + q, s - q, -s - q, -s + q]
        for k in range(4):
            self.quad(kind, a + c[k], a + c[(k + 1) % 4], b + c[(k + 1) % 4], b + c[k])

    def stand(self, m, ground, light, name, x0, y0, face):
        lift = float(ground(np.array([x0]), np.array([y0]))[0]) - 0.1
        for kind, quads in self.parts.items():
            points = np.array(quads, "f8").reshape(-1, 3)
            mesh = bpy.data.meshes.new(f"{name} {kind}")
            m.fill(mesh, points, np.arange(len(points)), np.arange(0, len(points), 4))
            mesh.update(calc_edges=True)
            mesh.polygons.foreach_set("use_smooth", np.zeros(len(mesh.polygons), bool))
            mesh.materials.append(stuff(m, kind, light))
            o = bpy.data.objects.new(mesh.name, mesh)
            o.location, o.rotation_euler = (x0, y0, lift), (0, 0, face)
            bpy.context.scene.collection.objects.link(o)


PLAIN = dict(white=(0.60, 0.585, 0.54), green=(0.022, 0.062, 0.040), dark=(0.030, 0.029, 0.027), tar=(0.020, 0.019, 0.018), wood=(0.150, 0.118, 0.080), sheet=(0.30, 0.31, 0.31), red=(0.24, 0.035, 0.022), sail=(0.21, 0.075, 0.042), foil=(0.52, 0.53, 0.52), plaster=(0.56, 0.54, 0.48), blue=(0.27, 0.32, 0.34), rust=(0.135, 0.080, 0.055))
SCANS = dict(brick=("red_brick_03", 2.4, 0.505, 0.72, 0.62), brown=("red_brick_03", 2.4, 0.52, 0.5, 0.42), tiles=("clay_roof_tiles", 3.2, 0.497, 0.95, 0.70), slate=("clay_roof_tiles", 3.2, 0.56, 0.12, 0.34), old=("clay_roof_tiles", 3.2, 0.503, 0.58, 0.44), thatch=("withered_grass", 3.0, 0.49, 0.38, 0.30))


def stuff(m, kind, light):
    """Paint, brick, tile and thatch, all with rain down them and moss on them."""
    if kind in bpy.data.materials:
        return bpy.data.materials[kind]
    p = m.Paint(kind)
    if kind.startswith("glass"):
        p.body.inputs["Base Color"].default_value = (0.020, 0.024, 0.028, 1)
        p.body.inputs["Roughness"].default_value = 0.12
        if kind == "glass lit" and light == "night":
            where = p.node("ShaderNodeNewGeometry").outputs["Position"]
            some = p.node("ShaderNodeTexNoise", where, None, 0.9, 2.0).outputs[0]
            p.put(p.mix(some, (1, 0.36, 0.10, 1), (1, 0.66, 0.32, 1)), p.body.inputs["Emission Color"])
            p.put(p.ramp(some, (0.35, 0.25), (0.65, 1.0)), p.body.inputs["Emission Strength"])
        return p.m
    where = p.node("ShaderNodeNewGeometry").outputs["Position"]
    long = p.node("ShaderNodeMapping", where)
    long.inputs["Scale"].default_value = (2.2, 2.2, 0.22)
    streak = p.node("ShaderNodeTexNoise", long.outputs[0], None, 1.0, 5.0).outputs[0]
    patch = p.node("ShaderNodeTexNoise", where, None, 0.45, 5.0).outputs[0]
    if kind in SCANS:
        asset, metres, hue, sat, value = SCANS[kind]
        c = p.tone(p.scan(asset, "diff", metres), hue, sat, value)
        rough = p.node("ShaderNodeBump", 0.8)
        rough.inputs["Distance"].default_value = 0.06
        p.put(p.relief(asset, metres), rough.inputs["Height"])
        p.put(rough.outputs[0], p.body.inputs["Normal"])
        if kind in ("tiles", "old", "slate", "thatch"):  # moss, most of it low down and on the side away from the sun
            c = p.mix(p.ramp(patch, (0.50, 0.0), (0.68, 0.62)), c, (0.060, 0.066, 0.030, 1))
    else:
        c = (*PLAIN[kind], 1)
    c = p.mix(1.0, c, p.ramp(streak, (0.32, (0.42, 0.40, 0.36)), (0.52, (0.92, 0.92, 0.92)), (0.70, (1.18, 1.17, 1.14))), "MULTIPLY")
    p.put(c, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.5 if kind == "sheet" else 0.85, 0.25
    return p.m


def window(b, x, y, z, w, h, side, lit, shutters=False):
    """A window in a wall that looks along y: a white frame, its bars, and glass set back in it."""
    o = side * 0.05
    b.quad("glass lit" if lit else "glass", (x, y + o * 0.4, z), (x + w, y + o * 0.4, z), (x + w, y + o * 0.4, z + h), (x, y + o * 0.4, z + h))
    for a, c in (((x - 0.1, z), (x, z + h)), ((x + w, z), (x + w + 0.1, z + h)), ((x - 0.1, z + h), (x + w + 0.1, z + h + 0.12)), ((x - 0.16, z - 0.12), (x + w + 0.16, z)), ((x + w / 2 - 0.035, z), (x + w / 2 + 0.035, z + h)), ((x, z + h * 0.62), (x + w, z + h * 0.62 + 0.06))):
        b.box("white", (a[0], min(y, y + o), a[1]), (c[0], max(y, y + o), c[1]))
    if shutters:
        for a in (x - 0.1 - w * 0.5, x + w + 0.1):
            b.box("green", (a, min(y, y + o), z), (a + w * 0.5, max(y, y + o), z + h))


def house(m, ground, light, x0, y0, face, long, wide, wall, roof, skin="brick", cover="tiles", kind="house", lit=0.3, seed=0, hip=0.0, plain=False):
    """A farmhouse, a barn or a shed: windows and doors where people put them, eaves, a gutter, a chimney, dormers.
    `plain`: neither chimney nor dormers.     `hip`: how much of each gable the roof cuts off."""
    r, b = np.random.default_rng(seed), Built()
    a, w, e, top = long / 2, wide / 2, 0.45, wall + roof
    drop = roof * hip
    for s in (-1, 1):
        b.quad(skin, (-a * s, -w * s, 0), (a * s, -w * s, 0), (a * s, -w * s, wall), (-a * s, -w * s, wall))
        b.quad(skin, (a * s, -w * s, 0), (a * s, w * s, 0), (a * s, w * s, wall), (a * s, -w * s, wall))
        k = w * hip
        b.quad(skin, (a * s, -w * s, wall), (a * s, w * s, wall), (a * s, k * s, top - drop), (a * s, -k * s, top - drop))
        low, slope = wall - e * roof / w, a - drop * 0.9
        out = a + e
        for t in (0.0, 0.14):  # a roof has a thickness
            b.quad(cover, (-out * s, (-w - e) * s, low + t), (out * s, (-w - e) * s, low + t), (out * s, -k * s, top - drop + t), (-out * s, -k * s, top - drop + t))
            if hip:
                b.quad(cover, (-out * s, -k * s, top - drop + t), (out * s, -k * s, top - drop + t), (slope * s, 0, top + t), (-slope * s, 0, top + t))
                b.quad(cover, (out * s, -k * s, top - drop + t), (out * s, k * s, top - drop + t), (slope * s, 0, top + t), (slope * s, 0, top + t))
        for t in (-1, 1):  # boards along the gables, a gutter along the eaves
            b.bar("white", (out * s, (w + e) * t, low + 0.05), (out * s, k * t, top - drop + 0.05), 0.07, 0.24)
        b.bar("dark" if kind == "house" else "sheet", (-out, (w + e) * s, low), (out, (w + e) * s, low), 0.14)
        b.box("dark", (-a, min(w * s, w * s * 1.004), 0), (a, max(w * s, w * s * 1.004), 0.45))
        if kind == "house":
            x = -a + r.uniform(0.8, 1.6)
            door = r.integers(1, 4)
            n = 0
            while x < a - 1.8:
                if n == door:
                    b.box("green", (x, min(w * s, w * s + 0.06 * s), 0), (x + 1.05, max(w * s, w * s + 0.06 * s), 2.15))
                    b.box("white", (x - 0.12, min(w * s, w * s + 0.04 * s), 0), (x + 1.17, max(w * s, w * s + 0.04 * s), 2.65))
                    x += 1.9
                else:
                    big = r.uniform(0.95, 1.7)
                    window(b, x, w * s, 0.85, big, min(1.55, wall - 1.2), s, r.uniform() < lit, r.uniform() < 0.3)
                    x += big + r.uniform(1.0, 2.6)
                n += 1
            for q in np.arange(-a * 0.6, a * 0.7, 4.2):  # dormers
                if r.uniform() < 0.5 and not plain:
                    y = w * 0.62 * s
                    z = wall + roof * 0.38
                    b.box("white", (q, min(y, y - 1.6 * s), z - 0.3), (q + 1.8, max(y, y - 1.6 * s), z + 1.25))
                    window(b, q + 0.25, y, z + 0.1, 1.3, 0.95, s, r.uniform() < lit)
                    b.box("dark", (q - 0.2, min(y + 0.2 * s, y - 2.2 * s), z + 1.25), (q + 2.0, max(y + 0.2 * s, y - 2.2 * s), z + 1.38))
        else:
            for q in np.arange(-a + 1.4, a - 3.6, r.uniform(4.2, 6.5)):
                if r.uniform() < 0.24:
                    b.box("green" if skin != "sheet" else "white", (q, min(w * s, w * s + 0.09 * s), 0), (q + 3.3, max(w * s, w * s + 0.09 * s), min(3.4, wall - 0.3)))
                elif r.uniform() < 0.6:
                    window(b, q, w * s, wall * 0.55, 1.1, 0.7, s, r.uniform() < lit * 0.3)
                if r.uniform() < 0.3:  # a pane in the roof
                    z0, z1 = 0.35, 0.50
                    at = lambda f: ((-w - e) * s * (1 - f), low + (top - low) * f + 0.17)  # noqa: E731
                    b.quad("glass", (q, *at(z0)), (q + 0.8, *at(z0)), (q + 0.8, *at(z1)), (q, *at(z1)))
    # the end walls, turned a quarter: a great door in a barn, windows in a house
    turned = Built()
    for s in (-1, 1):
        if kind != "house":
            tall, half = min(wall + roof * 0.25, 4.6), 2.2
            turned.box("green" if skin != "sheet" else "dark", (-half, min(a * s, a * s + 0.08 * s), 0), (half, max(a * s, a * s + 0.08 * s), tall))
            for q in (-half, 0, half):
                turned.box("white", (q - 0.06, min(a * s, a * s + 0.12 * s), 0), (q + 0.06, max(a * s, a * s + 0.12 * s), tall))
        else:
            for q in (-w * 0.62, w * 0.2):
                window(turned, q, a * s, 0.85, 1.2, 1.4, s, r.uniform() < lit)
        window(turned, -0.55, a * s, wall + roof * 0.30, 1.1, 1.1, s, r.uniform() < lit * 0.6)
    for part, quads in turned.parts.items():
        for q in quads:
            b.quad(part, *[(p[1], -p[0], p[2]) for p in q])
    if kind == "house" and not plain:
        for q in (-a * 0.55, a * 0.62)[: int(r.integers(1, 3))]:
            b.box("brown", (q - 0.45, -0.35, top - 0.9), (q + 0.45, 0.35, top + 1.1))
            b.box("dark", (q - 0.3, -0.2, top + 1.1), (q + 0.3, 0.2, top + 1.35))
    b.stand(m, ground, light, f"house {x0:.0f} {y0:.0f}", x0, y0, face)


def crates(m, ground, light, x0, y0, face, long, deep, high, seed=0):
    """The wooden crates in which the bulbs will dry: stacked by the hundred, never quite straight."""
    r, b = np.random.default_rng(seed), Built()
    for i in range(long):
        for j in range(deep):
            for k in range(max(high - int(r.integers(0, 3)) * (r.uniform() < 0.35), 0)):
                x, y, z = i * 1.75 + r.normal(0, 0.03), j * 1.45 + r.normal(0, 0.04), k * 1.05
                b.box("wood", (x, y, z + 0.14), (x + 1.6, y + 1.25, z + 1.0))
                b.box("dark", (x + 0.07, y - 0.012, z + 0.50), (x + 1.53, y, z + 0.54))
                b.box("dark", (x + 0.1, y + 0.05, z), (x + 1.5, y + 1.2, z + 0.14))
    b.stand(m, ground, light, "crates", x0, y0, face)


def poles(m, ground, light, places, high):
    """Wooden poles with two sagging wires."""
    b = Built()
    tops = []
    for x, y in places:
        b.bar("wood", (x, y, 0), (x + 0.05, y, high), 0.24)
        b.bar("wood", (x - 0.7, y, high - 0.5), (x + 0.7, y, high - 0.5), 0.12)
        tops.append(np.array([x, y, high - 0.4]))
    for p, q in zip(tops, tops[1:]):
        for s in (-0.6, 0.6):
            t = np.linspace(0, 1, 7)
            line = p + (q - p) * t[:, None] - np.array([0, 0, 1.1]) * (4 * t * (1 - t))[:, None] + [s, 0, 0]
            for c, d in zip(line, line[1:]):
                b.bar("dark", c, d, 0.022)
    b.stand(m, lambda x, y: x * 0.0, light, f"poles {places[0][1]:.0f}", 0, 0, 0)


def fence(m, ground, light, places, r):
    """Posts along a pasture, leaning as they please, with a wire between them."""
    b, last = Built(), None
    for x, y in places:
        z = float(ground(np.array([x]), np.array([y]))[0])
        top = np.array([x + r.normal(0, 0.06), y + r.normal(0, 0.06), z + r.uniform(1.05, 1.3)])
        b.bar("wood", (x, y, z - 0.1), top, 0.13)
        if last is not None and np.hypot(*(top - last)[:2]) < 6:
            b.bar("dark", last - [0, 0, 0.12], top - [0, 0, 0.12], 0.012)
        last = top
    b.stand(m, lambda x, y: x * 0.0, light, "fence", 0, 0, 0)


def church(m, ground, light, x0, y0, face):
    """The tower of the next village, brick below and slate above."""
    b = Built()
    b.box("brown", (-3.8, -3.8, 0), (3.8, 3.8, 23))
    b.box("dark", (-4.0, -4.0, 23), (4.0, 4.0, 23.7))
    for s in (-1, 1):
        for q in (-1.9, 0.7):
            b.quad("dark", (q, 3.83 * s, 16), (q + 1.2, 3.83 * s, 16), (q + 1.2, 3.83 * s, 21), (q, 3.83 * s, 21))
    ring = lambda r, z: [(r * math.cos((k + 0.5) * math.tau / 8), r * math.sin((k + 0.5) * math.tau / 8), z) for k in range(8)]  # noqa: E731
    for (r0, z0), (r1, z1) in (((4.2, 23.7), (2.0, 29)), ((2.0, 29), (0.15, 46))):
        c, d = ring(r0, z0), ring(r1, z1)
        for k in range(8):
            b.quad("slate", c[k], c[(k + 1) % 8], d[(k + 1) % 8], d[k])
    b.stand(m, ground, light, f"church {x0:.0f}", x0, y0, face)
    x, y = x0 + 17 * math.cos(face), y0 + 17 * math.sin(face)
    house(m, ground, light, x, y, face, 26, 13, 8, 9, skin="brown", cover="slate", kind="barn", lit=0)


def mill(m, ground, light, x0, y0, face):
    """A polder mill that has pumped for two hundred years: tarred boards below, old thatch above, the cap turned by the long
    tail behind it, sails with a cloth or two rolled up."""
    b, r = Built(), np.random.default_rng(9)

    def ring(radius, z, n=8):
        return [np.array([radius * math.cos((k + 0.5) * math.tau / n), radius * math.sin((k + 0.5) * math.tau / n), z]) for k in range(n)]

    def tube(kind, profile, n=8):
        for (r0, z0), (r1, z1) in zip(profile, profile[1:]):
            c, d = ring(r0, z0, n), ring(r1, z1, n)
            for k in range(n):
                b.quad(kind, c[k], c[(k + 1) % n], d[(k + 1) % n], d[k])

    lean = lambda z: 5.6 if z < 2.2 else 5.6 - 2.75 * ((z - 2.2) / 11.6) ** 0.82  # noqa: E731
    tube("brown", [(5.75, 0), (5.6, 2.2)])
    tube("dark", [(5.6, 2.2), (5.95, 2.1), (5.95, 2.3), (5.6, 2.4)])
    t = np.linspace(2.4, 13.8, 14)
    tube("thatch", [(lean(z) + 0.12, z) for z in t])
    for c, d in ((ring(1, 0), 0),):  # the corners, laid double and worn
        for k in range(8):
            for z0, z1 in zip(t, t[1:]):
                b.bar("thatch", c[k] * (lean(z0) + 0.14) + [0, 0, z0], c[k] * (lean(z1) + 0.14) + [0, 0, z1], 0.22)
    tube("white", [(lean(13.8) + 0.10, 13.8), (lean(13.8) + 0.10, 14.05)])
    tube("dark", [(3.1, 14.05), (3.1, 14.35)], 16)
    # the cap: a boat upside down, higher in front (toward -y)
    at = lambda s, f: np.array([-math.cos(s) * 2.75 * math.sin(math.pi * (0.24 + 0.66 * f)) ** 0.6, -3.1 + 6.4 * f, 14.3 + math.sin(s) * (3.5 - 1.8 * f) * (0.9 + 0.1 * math.cos(s))])  # noqa: E731
    for k in range(14):
        s0, s1 = math.pi * k / 14, math.pi * (k + 1) / 14
        for j in range(8):
            b.quad("thatch", at(s0, j / 8), at(s1, j / 8), at(s1, (j + 1) / 8), at(s0, (j + 1) / 8))
        middle = np.array([0, -3.0, 14.3])
        b.quad("green", at(s0, 0.0), at(s1, 0.0), middle, middle)
        b.bar("white", at(s0, 0.0) - [0, 0.04, 0], at(s1, 0.0) - [0, 0.04, 0], 0.16)
        b.quad("tar", at(s0, 1.0), at(s1, 1.0), np.array([0, 3.2, 14.3]), np.array([0, 3.2, 14.3]))
    b.box("white", (-0.9, -3.22, 14.5), (0.9, -3.12, 14.9))
    b.box("red", (-0.55, -3.26, 14.95), (0.55, -3.12, 15.4))
    # the tail: beams from both sides of the cap down to the capstan
    foot = np.array([0, 9.6, 1.0])
    b.bar("white", (0, 3.0, 15.0), foot, 0.34)
    for s in (-1, 1):
        b.bar("white", (2.9 * s, 0.6, 14.6), foot + [0.1 * s, 0, 0.5], 0.24)
        b.bar("white", (2.6 * s, 2.4, 14.5), (0.25 * s, 6.9, 6.4), 0.20)
        b.bar("dark", foot, foot + [1.1 * s, 0.7, -0.4], 0.12)
    b.bar("wood", (-3.6, 0.6, 14.55), (3.6, 0.6, 14.55), 0.26)
    b.box("wood", (-0.5, 9.2, 0.2), (0.5, 9.9, 1.1))
    hub = np.array([0, -4.0, 16.2])
    b.bar("tar", [0, -1.5, 16.35], hub + [0, -0.35, 0], 0.72)
    b.box("red", hub - [0.5, 0.42, 0.5], hub + [0.5, -0.1, 0.5])
    for k in range(4):
        a = math.radians(27) + k * math.pi / 2
        d, s = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)])
        end, twist = 12.9, np.array([0, 1.0, 0])
        b.bar("green" if k % 2 else "dark", hub, hub + d * end, 0.36, 0.30)
        b.box("white", hub + d * end - 0.2, hub + d * end + 0.2)
        set_back = lambda f, off: hub + d * f + s * off + twist * off * (0.34 - 0.24 * f / end)  # noqa: E731
        for off in (0.72, 1.30, 1.92):
            b.bar("wood" if off < 1.9 else "white", set_back(2.2, off), set_back(end, off), 0.06)
        n = 32
        for j in range(n):
            f = 2.2 + (end - 2.2) * j / (n - 1)
            if r.uniform() > 0.03:
                b.bar("wood", set_back(f, 0), set_back(f, 1.95 + r.normal(0, 0.02)), 0.055)
        for j in range(5):  # boards along the front edge
            f0, f1 = 2.2 + (end - 2.2) * j / 5, 2.2 + (end - 2.2) * (j + 0.985) / 5
            b.quad("white" if (j + k) % 5 else "sheet", hub + d * f0 - s * 0.16, hub + d * f1 - s * 0.16, hub + d * f1 - s * 0.52 - twist * 0.12, hub + d * f0 - s * 0.52 - twist * 0.12)
        for j in range(9):  # the cloth, rolled along the stock
            f0, f1 = 2.6 + j * 1.1, 2.6 + (j + 1) * 1.1
            b.bar("sail", set_back(f0, 0.26 + 0.05 * math.sin(j * 1.7)) - [0, 0.12, 0], set_back(f1, 0.26 + 0.05 * math.sin((j + 1) * 1.7)) - [0, 0.12, 0], 0.20 + 0.05 * math.sin(j * 2.3))
    flat = math.cos(math.pi / 8)
    for turn in range(8):
        c, d = math.cos(turn * math.tau / 8), math.sin(turn * math.tau / 8)
        own = Built()
        if turn % 4 == 1:
            own.box("green", (-0.75, 5.66 * flat, 0), (0.75, 5.66 * flat + 0.1, 2.1))
            own.box("white", (-0.9, 5.66 * flat, 2.1), (0.9, 5.66 * flat + 0.12, 2.24))
        for z, w, h in ((0.8, 0.9, 1.0),) * (turn % 4 != 1 and turn % 2 == 0) + ((4.0, 0.85, 1.15), (8.4, 0.62, 0.85)) * (turn % 2 == 0) + ((6.2, 0.6, 0.8),) * (turn % 4 == 3):
            y = (lean(z + h) if z > 2.2 else 5.66) * flat + (0.42 if z > 2.2 else 0.02)
            if z > 2.2:
                own.box("thatch", (-w / 2 - 0.35, y - 1.2, z - 0.2), (w / 2 + 0.35, y - 0.03, z + h + 0.3))
            window(own, -w / 2, y, z, w, h, 1, (turn, z) in ((6, 4.0), (0, 0.8)))
        for part, quads in own.parts.items():
            for q in quads:
                b.quad(part, *[(p[0] * c - p[1] * d, p[0] * d + p[1] * c, p[2]) for p in q])
    b.stand(m, ground, light, "mill", x0, y0, face)
