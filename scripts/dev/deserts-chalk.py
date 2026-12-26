"""Chalk that the wind has carved (White Desert, Farafra, Egypt). Every rock is what is left of the same level beds: `BEDS` is
one pile of layers for the whole desert, so a soft one is worn back at the same height in all of them. Upright joints
break each bed off in corners; sand that flies knee high eats the foot. The relief on it is that of scanned cliffs
(Poly Haven, CC0), pushed into the shape itself.

`rock(kind, seed, tall, cell, base)` gives one Blender object, standing at the origin; `base` is the height of its foot in the pile of beds.
"""
import hashlib
import importlib
import math
import os

import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates

desert = importlib.import_module("deserts-kit")
_r = np.random.default_rng(1951)
_thick = np.where(_r.uniform(size=400) < 0.4, _r.uniform(0.12, 0.35, 400), _r.uniform(0.45, 1.5, 400))
EDGES = np.cumsum(_thick) - 100.0  # metres
HARD = np.where(_thick < 0.36, _r.uniform(-1.0, 0.1, 400), _r.uniform(-0.25, 1.0, 400))
DIP = (0.035, -0.020)  # the whole pile leans a little, the same way everywhere
SCANS = {}


def cloud(shape, size, seed):
    """Noise in space, about -1 to 1, in lumps of `size` cells."""
    r = np.random.default_rng(seed)
    small = tuple(int(np.ceil(n / size * 3)) + 4 for n in shape)
    n = gaussian_filter(r.normal(size=small).astype("f4"), 1.5)
    n /= n.std() * 1.6
    axes = np.meshgrid(*[np.arange(k, dtype="f4") / size * 3 + 1 for k in shape], indexing="ij", copy=False)
    return map_coordinates(n, axes, order=1, mode="nearest")


def outline(r, wide, sides):
    """A rounded polygon as 720 distances from the middle: corners where two joints meet."""
    q = np.linspace(0, math.tau, 720, endpoint=False)
    turn = np.sort(r.uniform(0, math.tau, sides))
    turn = 0.55 * turn + 0.45 * (np.arange(sides) / sides * math.tau + r.uniform(0, 6))
    return turn, r.uniform(0.78, 1.12, sides), q


def cut(turn, reach, q):
    c = np.cos(q[:, None] - turn[None])
    return np.where(c > 0.12, reach[None] / np.maximum(c, 0.12), 9).min(1)


def profile(kind, r, h):
    """How far it stands out from its middle at each height 0 to 1, in parts of its height."""
    s = lambda a, b: np.clip((h - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((h - a) / (b - a), 0, 1))
    if kind == "mushroom":
        neck, low = r.uniform(0.14, 0.20), r.uniform(0.22, 0.40)
        line = neck + 0.16 * np.exp(-h / 0.06) + (r.uniform(0.34, 0.50) - neck) * s(low, low + r.uniform(0.10, 0.22))
        return line * (1 - r.uniform(0.25, 0.6) * s(0.72, 1.02))
    if kind == "leaning":  # broad above and cut through below, all of it hanging to one side
        line = 0.13 + 0.12 * np.exp(-h / 0.05) + 0.36 * s(0.12, 0.85)
        return line * (1 - 0.30 * s(0.88, 1.0))
    if kind == "column":
        line = r.uniform(0.17, 0.24) + 0.14 * np.exp(-h / 0.10) + 0.07 * s(0.55, 0.75)
        return line * (1 - 0.5 * s(0.86, 1.03))
    if kind == "lump":
        line = 0.46 - 0.13 * np.exp(-(((h - 0.10) / 0.09) ** 2)) - 0.10 * h
        return line * (1 - 0.65 * s(0.55, 1.05))
    if kind == "table":  # a flat roof, steep all round, undercut
        return (0.62 - 0.16 * np.exp(-(((h - 0.12) / 0.13) ** 2)) + 0.05 * h) * (1 - 0.22 * s(0.9, 1.0))
    if kind == "tent":
        return 0.60 * np.clip(1.02 - h, 0, 1) ** 0.8 + 0.03
    raise KeyError(kind)


def lay(scan, p, n, metres, shift):
    """The heights of a scanned cliff on every point, from three sides, each only where the rock faces that side."""
    if scan not in SCANS:
        a = desert.relief(scan, 2048).astype("f4")
        SCANS[scan] = a - gaussian_filter(a, 500, mode="wrap") * 0.6
    a = SCANS[scan]
    k = len(a) / metres
    w = np.abs(n) ** 7
    w /= w.sum(1, keepdims=True) + 1e-9
    got = np.zeros(len(p), "f4")
    for axis, (u, v) in enumerate(((1, 2), (0, 2), (0, 1))):
        on = w[:, axis] > 0.01
        got[on] += w[on, axis] * map_coordinates(a, [-(p[on, v] + shift) * k, (p[on, u] + 2.3 * shift + 1.7 * axis) * k], order=1, mode="grid-wrap")
    return np.clip(got, -1.1, 1.1)


def rock(kind="mushroom", seed=1, tall=6.0, cell=0.06, base=0.0, long=None):
    """Kept once made (in $PLACE_KEPT), under a name that changes with this file."""
    import bpy

    folder = os.environ.get("PLACE_KEPT", "/tmp/place-kept") + "/chalk"
    os.makedirs(folder, exist_ok=True)
    mine = open(__file__).read().split("def skin")[0]
    name = hashlib.sha1(f"{mine}{kind}{seed}{tall}{cell:.4f}{base}{long}".encode()).hexdigest()[:16]
    if not os.path.exists(f"{folder}/{name}.npz"):
        v, f, numbers = shape(kind, seed, tall, cell, base, long)
        np.savez(f"{folder}/{name}.npz", v=v, f=f, **numbers)
    kept = np.load(f"{folder}/{name}.npz")
    v, f = kept["v"], kept["f"]
    m = bpy.data.meshes.new(f"chalk {kind} {seed}")
    m.vertices.add(len(v))
    m.vertices.foreach_set("co", v.ravel())
    m.loops.add(f.size)
    m.loops.foreach_set("vertex_index", f.ravel())
    m.polygons.add(len(f))
    m.polygons.foreach_set("loop_start", np.arange(0, f.size, 3, dtype="i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    for key in ("hard", "worn", "foot", "tone"):
        m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", kept[key])
    m.update(calc_edges=True)
    m.materials.append(skin())
    print("chalk", kind, seed, len(v), "points", flush=True)
    return bpy.data.objects.new(m.name, m)


def shape(kind, seed, tall, cell, base, long):
    from skimage.measure import marching_cubes

    r = np.random.default_rng(seed)
    plain = np.random.default_rng(seed + 9000).uniform(0.15, 1.0)  # some are one thick mass, others a pile of thin plates
    heads = [(0.0, 0.0, 1.0, kind)]
    if r.uniform() < 0.45 and kind != "column":  # often a lower one leans against it
        q, off = r.uniform(0, math.tau), r.uniform(0.34, 0.55)
        heads.append((math.cos(q) * off, math.sin(q) * off, r.uniform(0.35, 0.72), str(r.choice(["lump", "mushroom", "tent"]))))
    long = long or r.uniform(1.0, 1.55)
    half = {"mushroom": 0.80, "leaning": 0.85, "column": 0.62, "lump": 0.80, "table": 0.95, "tent": 0.85}[kind] * tall * (1 + 0.45 * (long - 1)) + (0.30 * tall if len(heads) > 1 else 0)
    n = (int(2 * half / cell), int(2 * half / cell), int(tall * 1.12 / cell))
    ax = [(np.arange(k, dtype="f4") - k / 2) * cell for k in n[:2]] + [np.arange(n[2], dtype="f4") * cell - 0.05 * tall]
    x, y, z = np.meshgrid(*ax, indexing="ij", copy=False)
    warp = [cloud(n, 0.45 * tall / cell, seed * 10 + k) * 0.055 * tall for k in range(2)]
    px, py = x + warp[0], y + warp[1]
    deep = z + base + DIP[0] * x + DIP[1] * y + 0.05 * cloud(n, 1.6 / cell, seed * 10 + 2)
    bed = np.clip(np.searchsorted(EDGES, deep.ravel()).reshape(n), 1, len(EDGES) - 1).astype("i4")
    into = (deep - EDGES[bed - 1]) / (EDGES[bed] - EDGES[bed - 1])
    span = (EDGES[bed] - EDGES[bed - 1]).astype("f4")
    edge = np.minimum(into, 1 - into) * span  # metres to the nearest parting
    soft = cloud(n, 0.35 * tall / cell, seed * 10 + 5)
    fade = np.clip(0.55 + 0.9 * soft, 0.05, 1.3)  # a bed stands out here and is smooth a few metres on
    field = np.full(n, 9e9, "f4")
    for i, (cx, cy, part, sort) in enumerate(heads):
        own = tall * part
        h = np.clip((ax[2]) / own, -0.05, 1.3)
        line = profile(sort, r, np.clip(h, 0, 1.05)) * own
        lean = r.normal(0, 0.05, 2) * own + (np.array([0.16, 0.05]) * own if sort == "leaning" else 0)
        qx = (px - cx * tall - lean[0] * h[None, None]) / (long if i == 0 else 1.1)
        qy = (py - cy * tall - lean[1] * h[None, None]) * (long**0.5 if i == 0 else 1)
        turn, reach, q = outline(r, 1, int(r.integers(5, 9)))
        shapes = np.empty((len(EDGES), 720), "f4")
        for b in range(len(EDGES)):  # the same joints in every bed, each bed broken back from them by its own amount
            s = np.random.default_rng(seed * 1000 + 50 * i + b)
            shapes[b] = cut(turn + s.normal(0, 0.09, len(turn)), reach * (1 + s.normal(0, 0.025 + 0.065 * plain, len(turn))), q)
        shapes = gaussian_filter1d(0.72 * np.minimum(shapes, 1.35) + 0.28, 3, axis=1, mode="wrap")
        way = (np.arctan2(qy, qx) % math.tau) / math.tau * 720
        out = shapes[bed, way.astype("i4") % 720]
        d = np.hypot(qx, qy) / out - line[None, None] * (1 + (0.03 + 0.10 * plain) * HARD[bed] * fade)
        roof = (z - own * (0.97 + 0.05 * warp[0] / (0.055 * tall))) * 0.8
        field = np.minimum(field, np.maximum(d, roof))
    # partings weather back into slots, deep in one place and closed in the next; the beds between are rounded a little
    field += (0.05 + 0.13 * plain) * np.exp(-((edge / 0.045) ** 2)) * np.clip(0.45 + soft, 0, 1.1)
    field += 0.05 * plain * np.exp(-((edge / 0.16) ** 2))
    field += 0.020 * tall * cloud(n, 0.16 * tall / cell, seed * 10 + 6) + 0.036 * tall * cloud(n, 0.30 * tall / cell, seed * 10 + 7)
    crack = np.abs(cloud(n, 0.42 * tall / cell, seed * 10 + 9))
    field += 0.030 * tall * np.exp(-((crack / 0.028) ** 2)) * np.clip(0.3 - soft, 0, 1)
    field = np.maximum(field, -(z + 0.045 * tall))
    field = gaussian_filter(field, 0.6)
    for side in (field[:1], field[-1:], field[:, :1], field[:, -1:], field[..., :1], field[..., -1:]):
        np.maximum(side, 0.02, out=side)  # closed where it meets the edge of its block, or one sees into it
    v, f, normal, _ = marching_cubes(field, 0.0)
    v = v * cell + [ax[0][0], ax[1][0], ax[2][0]]
    normal = -normal if (normal * (v - v.mean(0))).sum() < 0 else normal
    shift = r.uniform(0, 40)
    big = min(1.0, tall / 6)
    push = 0.30 * big * lay("marble_cliff_03", v, normal, 6.5, shift) + (0.06 + 0.20 * plain) * big * lay("cliff_side", v, normal, 3.4, shift + 3) + 0.10 * lay("rock_face_03", v, normal, 2.2, shift + 7)
    v = v + normal * push[:, None]
    where = np.clip(np.searchsorted(EDGES, v[:, 2] + base + DIP[0] * v[:, 0] + DIP[1] * v[:, 1]), 0, len(EDGES) - 1)
    a, b, c = (v[f[:, k]] for k in range(3))
    if (a * np.cross(b, c)).sum() < 0:  # the volume inside: faces look outward
        f = f[:, ::-1]
    tone = np.random.default_rng(5).uniform(size=len(EDGES))[where]
    numbers = dict(hard=0.5 + 0.5 * HARD[where], worn=0.5 + 0.5 * np.clip(push / 0.35, -1, 1), foot=v[:, 2], tone=tone)
    return v.astype("f4"), f.astype("i4"), {k: q.astype("f4") for k, q in numbers.items()}


def skin(name="chalk", ground=False):
    """Chalk: white, cream and faintly apricot where iron came down in the rain, gray in the hollows, ochre dust on what lies level."""
    import bpy

    if bpy.data.materials.get(name):
        return bpy.data.materials[name]
    p = desert.Paint(name)
    where = p.node("NewGeometry")
    spot = where.outputs["Position"]

    def noise(scale, detail=7.0, rough=0.6, at=spot):
        n = p.node("TexNoise", at)
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Roughness"].default_value = scale, detail, rough
        return n.outputs[0]

    gray = lambda c: p.shade(c, 0.5, 0.0, 1.0)
    c = p.ramp(noise(0.35), (0.34, (0.72, 0.655, 0.555)), (0.48, (0.80, 0.765, 0.70)), (0.64, (0.86, 0.85, 0.82)))
    stain = p.mix(0.5, gray(p.scan("marble_cliff_03", "diff", 6.5, 0.4, True)), gray(p.scan("rock_face_03", "diff", 2.2, 0.9, True)))
    c = p.mix(1.0, c, p.ramp(stain, (0.05, (0.60, 0.53, 0.45)), (0.20, (0.95, 0.92, 0.88)), (0.40, (1.08, 1.07, 1.05))), "MULTIPLY")
    fine = noise(9.0, 8.0, 0.72)
    c = p.mix(1.0, c, p.ramp(fine, (0.30, 0.78), (0.50, 1.0), (0.70, 1.05)), "MULTIPLY")
    if not ground:
        c = p.mix(1.0, c, p.ramp(p.number("tone"), (0.0, (0.88, 0.80, 0.69)), (0.35, (1.0, 0.985, 0.96)), (1.0, (1.03, 1.03, 1.03))), "MULTIPLY")
        c = p.mix(1.0, c, p.ramp(p.number("worn"), (0.10, (0.70, 0.62, 0.53)), (0.42, (1.0, 1.0, 1.0))), "MULTIPLY")
        up = p.node("SeparateXYZ", where.outputs["Normal"]).outputs[2]
        dust = p.sum("MULTIPLY", p.ramp(up, (0.72, 0.0), (0.93, 1.0)), p.ramp(noise(0.8), (0.42, 0.0), (0.62, 0.55)))
        c = p.mix(dust, c, (0.66, 0.50, 0.335))
        c = p.mix(p.ramp(p.number("foot"), (0.0, 0.42), (1.0, 0.0)), c, (0.70, 0.56, 0.40))
    p.put(c, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.12
    p.put(p.bump(fine, 0.03, 1.0, p.bump(p.scan("rock_face_03", "disp", 1.3, 0.3, True), 0.07)), p.body.inputs["Normal"])
    return p.m
