"""What grows in warm shallow water, grown in code since no free scans of it exist: day lilies on their pads, papyrus, and the
tall fan palms of its islands.

    wet = importlib.import_module("meadows-wetland")
    wet.pads(m, close), wet.lilies(m, close), wet.papyrus(m, close), wet.palms(m)      # each: a few meshes
"""
import importlib
import math

import bmesh
import bpy
import numpy as np

blade = importlib.import_module("meadows-lupine").blade
UP = np.array([0.0, 0.0, 1.0])


def mesh(m, name, quads, material, sew=False, **fields):
    """An object out of loose quads; `fields`: a number for every quad, or for each of its corners. `sew`: join them into one smooth skin."""
    points = np.array(quads, "f8").reshape(-1, 3)
    o = bpy.data.meshes.new(name)
    m.fill(o, points, np.arange(len(points)), np.arange(0, len(points), 4))
    for key, values in fields.items():
        values = np.asarray(values, "f4")
        o.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", (np.repeat(values, 4) if values.ndim == 1 else values.ravel()))
    o.update(calc_edges=True)
    if sew:
        b = bmesh.new()
        b.from_mesh(o)
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-6)
        b.to_mesh(o)
        b.free()
        o.polygons.foreach_set("use_smooth", np.ones(len(o.polygons), bool))
    o.materials.append(material)
    return bpy.data.objects.new(name, o)


def two_sided(p, c, through):
    p.put(c, p.body.inputs["Base Color"])
    p.put(p.node("ShaderNodeMixShader", through, p.body.outputs[0], p.node("ShaderNodeBsdfTranslucent", c).outputs[0]).outputs[0], p.end)


def pads(m, close, count=8):
    """Floating leaves, nearly round, slit to the middle; some lift an edge and show their red side."""
    p = m.Paint(f"pads {close}")
    own, vein, out = p.node("ShaderNodeObjectInfo").outputs["Random"], p.number("vein"), p.number("out")
    c = p.ramp(own, (0.0, (0.055, 0.105, 0.022)), (0.55, (0.095, 0.150, 0.030)), (0.88, (0.135, 0.165, 0.036)), (0.97, (0.165, 0.120, 0.036)), (1.0, (0.120, 0.060, 0.028)))
    # no leaf is one green: blotches, brown bites of age, dust
    here = p.node("ShaderNodeTexCoord").outputs["Object"]
    spots, fine = p.node("ShaderNodeTexNoise", here, None, 3.1, 6.0).outputs[0], p.node("ShaderNodeTexNoise", here, None, 26.0, 4.0).outputs[0]
    c = p.mix(1.0, c, p.ramp(p.sum("ADD", p.sum("MULTIPLY", spots, 0.6), p.sum("MULTIPLY", fine, 0.4)), (0.35, (0.70, 0.74, 0.70)), (0.52, (1.0, 1.0, 1.0)), (0.68, (1.28, 1.20, 1.05))), "MULTIPLY")
    c = p.mix(p.ramp(p.sum("ADD", fine, p.sum("MULTIPLY", p.sum("SUBTRACT", own, 0.5), 0.16)), (0.66, 0.0), (0.70, 0.8)), c, (0.075, 0.046, 0.020, 1))
    c = p.mix(1.0, c, p.ramp(vein, (0.0, 0.82), (1.0, 1.25)), "MULTIPLY")
    c = p.mix(p.ramp(p.sum("ADD", out, p.sum("MULTIPLY", p.sum("SUBTRACT", own, 0.5), 0.5)), (0.90, 0.0), (1.15, 0.45)), c, (0.130, 0.052, 0.022, 1))
    c = p.mix(p.node("ShaderNodeNewGeometry").outputs["Backfacing"], c, (0.085, 0.030, 0.034, 1))
    p.body.inputs["Specular IOR Level"].default_value = 0.5
    p.put(p.ramp(spots, (0.3, 0.36), (0.7, 0.55)), p.body.inputs["Roughness"])
    skin = p.node("ShaderNodeBump", 0.35)
    skin.inputs["Distance"].default_value = 0.02
    p.put(p.sum("ADD", p.sum("MULTIPLY", vein, 0.6), p.sum("MULTIPLY", fine, 0.5)), skin.inputs["Height"])
    p.put(skin.outputs[0], p.body.inputs["Normal"])
    two_sided(p, c, 0.12)
    made = []
    for seed in range(count):
        r = np.random.default_rng(seed)
        n, rings = ((120, 12), (40, 5), (16, 2))[close]
        a = np.linspace(0.10, math.tau - 0.10, n + 1)
        edge = 1 + 0.03 * np.sin(a * 3 + seed) + 0.02 * np.sin(a * 7 + 2 * seed) + r.normal(0, 0.004, n + 1)
        for _ in range(r.integers(1, 6)):  # nibbled by snails and beetles
            edge -= r.uniform(0.03, 0.13) * np.exp(-(((a - r.uniform(0.3, 6)) / r.uniform(0.025, 0.09)) ** 4))
        ribs = r.integers(13, 18)
        lift, where = (r.uniform(0.10, 0.34) if seed % 4 == 0 else 0.0), r.uniform(0, math.tau)
        t = np.linspace(0, 1, rings + 1)
        q, vein_, out_ = [], [], []
        def at(i, j):  # noqa: E306
            rib = abs(math.sin(a[i] * ribs / 2))  # the skin swells between its ribs
            z = 0.004 + 0.012 * rib * math.sin(math.pi * min(t[j] * 1.02, 1)) ** 0.7 + 0.014 * t[j] ** 9 * (1 + math.sin(a[i] * 5 + seed) + 0.6 * math.sin(a[i] * 13 + seed * 2)) * 0.5 + lift * max(math.cos(a[i] - where), 0) ** 3 * t[j] ** 2.5 * 0.6
            return [math.cos(a[i]) * edge[i] * t[j], math.sin(a[i]) * edge[i] * t[j], z]
        for i in range(n):
            for j in range(rings):
                q.append([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)])
                vein_.append([1 - min(abs(math.sin(a[k] * ribs / 2)) * 2.2, 1) for k in (i, i, i + 1, i + 1)])
                out_.append([t[j], t[j + 1], t[j + 1], t[j]])
        made.append(mesh(m, f"pad {close}", q, p.m, sew=True, vein=np.array(vein_), out=np.array(out_)))
    return made


def lilies(m, close, count=8):
    """Blue day lilies a hand above the water, a few white, a few still shut."""
    p = m.Paint(f"lilies {close}")
    own, up, kind = p.node("ShaderNodeObjectInfo").outputs["Random"], p.number("up"), p.sum("MULTIPLY", p.number("kind"), 0.5)
    tone = p.ramp(own, (0.0, (0.300, 0.260, 0.760)), (0.35, (0.460, 0.360, 0.820)), (0.60, (0.640, 0.420, 0.760)), (0.72, (0.820, 0.800, 0.840)), (1.0, (0.880, 0.860, 0.860)))
    petal = p.mix(1.0, p.mix(p.ramp(up, (0.0, 1.0), (0.45, 0.0)), tone, (0.86, 0.84, 0.76, 1)), p.ramp(up, (0.5, 1.0), (1.0, 0.72)), "MULTIPLY")
    c = p.mix(p.ramp(kind, (0.2, 0.0), (0.3, 1.0)), petal, (0.86, 0.52, 0.03, 1))  # stamens
    c = p.mix(p.ramp(kind, (0.7, 0.0), (0.8, 1.0)), c, (0.085, 0.080, 0.034, 1))
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.6, 0.25
    two_sided(p, c, 0.45)
    made = []
    for seed in range(count):
        r = np.random.default_rng(seed + 50)
        q, up_, kind_ = [], [], []

        def add(new, u, k):
            for one in new:
                q.append(one), up_.append(u), kind_.append(k)

        tall = r.uniform(0.10, 0.24)
        lean = np.array([*r.normal(0, 0.16, 2), 1.0])
        lean /= np.linalg.norm(lean)
        top = lean * tall
        for s in (np.array([0.004, 0, 0]), np.array([0, 0.004, 0])):
            add([[-s - UP * 0.05, s - UP * 0.05, top + s, top - s]], [0] * 4, 2)
        side = np.cross(lean, [0, 1, 0])
        side /= np.linalg.norm(side)
        other = np.cross(lean, side)
        open_ = 0.12 if seed % 7 == 6 else r.uniform(0.75, 1.0)
        for ring, (n, tilt, long) in enumerate(((7, 0.22, 0.070), (8, 0.48, 0.074), (8, 0.80, 0.066), (7, 1.10, 0.052))):
            for k in range(n if close < 2 else 5):
                long_ = long * r.uniform(0.88, 1.08)
                a = (k + ring * 0.5) * math.tau / (n if close < 2 else 5) + r.normal(0, 0.08)
                rise = math.pi / 2 - (math.pi / 2 - tilt - r.normal(0, 0.07)) * open_
                out = side * math.cos(a) + other * math.sin(a)
                d = out * math.cos(rise) + lean * math.sin(rise)
                wide = np.cross(d, lean)
                wide *= long * (0.17 if close < 2 else 0.30) / np.linalg.norm(wide)
                f = np.cross(wide, d)
                f *= 1 if f @ lean > 0 else -1
                f /= np.linalg.norm(f)
                if close < 2:  # a boat of a petal: hollow along, its tip turned out a little, never quite flat
                    ts, ss = np.linspace(0.04, 1, 9 if close == 0 else 5), np.linspace(-1, 1, 5 if close == 0 else 3)
                    twist = r.normal(0, 0.10)

                    def on(t, s):  # noqa: B023
                        girth = (math.sin(math.pi * min(t, 1) ** 0.85) ** 0.75 if t < 1 else 0) * 0.92 + 0.10 * (1 - t)
                        return top + d * long_ * t + wide * s * girth + f * long_ * (0.26 * t * t - 0.12 * t**5 + 0.085 * s * s * girth + twist * s * t * girth)

                    for i in range(len(ts) - 1):
                        for j in range(len(ss) - 1):
                            add([[on(ts[i], ss[j]), on(ts[i], ss[j + 1]), on(ts[i + 1], ss[j + 1]), on(ts[i + 1], ss[j])]], [ts[i], ts[i], ts[i + 1], ts[i + 1]], 0)
                    continue
                a0, a1, a2, a3 = (top + d * long * t + f * long * 0.20 * t * t for t in (0.05, 0.35, 0.72, 1.0))
                cup = f * long * 0.05
                add([[a0, a1 + wide * 0.8 + cup, a1, a0], [a0, a1, a1 - wide * 0.8 + cup, a0]], [0, 0.35, 0.35, 0], 0)
                add([[a1 + wide * 0.8 + cup, a2 + wide * 0.85 + cup, a2, a1], [a1, a2, a2 - wide * 0.85 + cup, a1 - wide * 0.8 + cup]], [0.35, 0.72, 0.72, 0.35], 0)
                add([[a2 + wide * 0.85 + cup, a3, a3, a2], [a2, a3, a3, a2 - wide * 0.85 + cup]], [0.72, 1, 1, 0.72], 0)
        if open_ > 0.5:
            for k in range((26, 12, 6)[close]):
                a, tilt = r.uniform(0, math.tau), r.uniform(0.75, 1.5)
                d = (side * math.cos(a) + other * math.sin(a)) * math.cos(tilt) + lean * math.sin(tilt)
                add(blade(top, d * r.uniform(0.020, 0.032), 0.0018 * (1, 1.6, 3)[close], lean, 0.2), [0.5] * 4, 1)
        made.append(mesh(m, f"lily {close}", q, p.m, sew=close < 2, up=np.array(up_), kind=kind_))
    return made


def papyrus(m, close, count=5):
    """A stand of it: bare stems with a mop of threads on each."""
    p = m.Paint(f"papyrus {close}")
    own, kind = p.number("own"), p.number("kind")
    c = p.mix(kind, p.ramp(own, (0.0, (0.045, 0.080, 0.022)), (1.0, (0.095, 0.130, 0.036))), p.ramp(own, (0.0, (0.110, 0.150, 0.036)), (0.7, (0.190, 0.210, 0.062)), (1.0, (0.280, 0.200, 0.085))))
    p.body.inputs["Roughness"].default_value = 0.7
    two_sided(p, c, 0.4)
    made = []
    for seed in range(count):
        r = np.random.default_rng(seed + 90)
        q, own_, kind_ = [], [], []
        for _ in range((60, 46)[close]):
            foot = np.array([*r.normal(0, 0.42, 2), -0.1])
            tall, one = r.uniform(0.9, 2.3), r.uniform()
            top = foot + np.array([*(foot[:2] * 0.30 + r.normal(0, 0.10, 2)), 1.0]) * tall
            for s in (np.array([0.007, 0, 0]), np.array([0, 0.007, 0])):
                q.append([foot - s, foot + s, top + s * 0.6, top - s * 0.6]), own_.append(one), kind_.append(0)
            size = r.uniform(0.13, 0.24)
            for _ in range((60, 24)[close]):
                a, tilt = r.uniform(0, math.tau), r.uniform(-0.1, 1.5)
                d = np.array([math.cos(a) * math.cos(tilt), math.sin(a) * math.cos(tilt), math.sin(tilt)])
                middle, tip = top + d * size * 0.6, top + d * size + np.array([0, 0, -0.45 * size * math.cos(tilt)])
                s = np.cross(d, UP + 0.01)
                s *= (0.0016, 0.0034)[close] / np.linalg.norm(s)
                q.append([top - s, top + s, middle + s, middle - s]), q.append([middle - s, middle + s, tip, tip])
                own_ += [r.uniform(), r.uniform()]
                kind_ += [1, 1]
        made.append(mesh(m, f"papyrus {close}", q, p.m, own=own_, kind=kind_))
    return made


def palms(m, count=7):
    """Fan palms: a gray stem that leans a little, thirty stiff fans round its head, last year's hanging brown beneath."""
    p, bark = m.Paint("palm leaves"), m.Paint("palm stem")
    own, dead = p.number("own"), p.number("dead")
    c = p.mix(dead, p.ramp(own, (0.0, (0.042, 0.078, 0.030)), (1.0, (0.105, 0.150, 0.062))), p.ramp(own, (0.0, (0.110, 0.074, 0.040)), (1.0, (0.260, 0.190, 0.110))))
    p.body.inputs["Roughness"].default_value = 0.5
    two_sided(p, c, 0.25)
    bark.put(bark.tone(bark.scan("palm_bark", "diff", 1.3), 0.5, 0.7, 1.0), bark.body.inputs["Base Color"])
    bark.body.inputs["Roughness"].default_value = 0.9
    made = []
    for seed in range(count):
        r = np.random.default_rng(seed + 130)
        tall, lean, turn = r.uniform(7, 17), r.uniform(0.02, 0.20), r.uniform(0, math.tau)
        way = np.array([math.cos(turn), math.sin(turn), 0])
        spine = lambda t: way * lean * tall * (t**2 * 1.4 - 0.4 * t) + UP * tall * t  # noqa: E731, B023
        t = np.linspace(0, 1, 15)
        wide = 0.17 + 0.10 * np.exp(-t * 14) + 0.05 * np.exp(-(((t - 0.62) / 0.2) ** 2)) - 0.05 * t
        q, own_, dead_ = [], [], []
        a = np.linspace(0, math.tau, 11)
        for i in range(14):
            for j in range(10):
                q.append([spine(t[k]) + wide[k] * np.array([math.cos(a[n]), math.sin(a[n]), 0]) for k, n in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))])
        stem = mesh(m, "palm", q, bark.m)
        q = []
        head = spine(1.0)
        old, full = r.integers(3, 15), r.uniform(0.8, 1.2)
        for k in range(66):
            gone = k >= 66 - old
            tilt = math.asin(r.uniform(-0.62, 0.99)) if not gone else r.uniform(-1.35, -0.55)
            b = k * 2.39996 + r.normal(0, 0.15)
            d = np.array([math.cos(b) * math.cos(tilt), math.sin(b) * math.cos(tilt), math.sin(tilt)])
            side = np.cross(d, UP)
            side /= np.linalg.norm(side)
            up = np.cross(side, d)
            reach, one = r.uniform(0.7, 1.5) * full * (0.55 if gone else 1), r.uniform()
            heart = head + d * reach + np.array([0, 0, -0.10 * reach])
            q += [[head - side * 0.02, head + side * 0.02, heart + side * 0.015, heart - side * 0.015]]
            own_.append(one), dead_.append(float(gone))
            for j in range(26):
                e = (j / 25 - 0.5) * 2
                fan = e * (2.0 if not gone else 1.1)
                along = d * math.cos(fan) + side * math.sin(fan) + up * 0.18 * abs(e)
                along *= r.uniform(1.0, 1.25) * (1 - 0.18 * e * e) / np.linalg.norm(along)
                middle = heart + along * 0.62
                tip = middle + along * 0.42 + np.array([0, 0, -0.16 - 0.10 * r.uniform()]) * (1 if tilt < 0.9 else 0.5)
                w = np.cross(along, up)
                w *= 0.050 / max(np.linalg.norm(w), 1e-6)
                fold = up * 0.016
                q += [[heart, middle + w + fold, tip, middle], [heart, middle, tip, middle - w + fold]]
                own_ += [min(max(one + r.normal(0, 0.12), 0), 1)] * 2
                dead_ += [float(gone)] * 2
        crown = mesh(m, "palm", q, p.m, own=own_, dead=dead_)
        # one object, so that it can be scattered
        points = np.empty(len(stem.data.vertices) * 3, "f4")
        stem.data.vertices.foreach_get("co", points)
        more = np.empty(len(crown.data.vertices) * 3, "f4")
        crown.data.vertices.foreach_get("co", more)
        n, k = len(points) // 3, len(more) // 3
        whole = bpy.data.meshes.new("palm")
        m.fill(whole, np.concatenate([points, more]).reshape(-1, 3), np.arange(n + k), np.arange(0, n + k, 4))
        whole.materials.append(bark.m), whole.materials.append(p.m)
        whole.polygons.foreach_set("material_index", np.repeat([0, 1], [n // 4, k // 4]))
        for key, values in (("own", own_), ("dead", dead_)):
            whole.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.concatenate([np.zeros(n), np.repeat(values, 4)]).astype("f4"))
        whole.update(calc_edges=True)
        made.append(bpy.data.objects.new("palm", whole))
    return made
