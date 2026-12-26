"""Tea, grown in code since no free scan of it exists: a low bush plucked flat, so many thousand times that its crown is a table
of young leaves; and the thin silver oaks that shade it.

    tea = importlib.import_module("meadows-tea")
    tea.bushes(m, close)        # 0 a few steps off, 1 across the path, 2 on the next hill
    tea.oaks(m)
"""
import importlib
import math

import bpy
import numpy as np

blade = importlib.import_module("meadows-lupine").blade
UP = np.array([0.0, 0.0, 1.0])
LEAVES = (5200, 1500, 260)  # to a bush
WIDE, TALL = 0.72, 0.74  # metres from its middle to its edge; its height


def shape(a, s, seed):
    """A point of the bush's skin and the way it faces. a: round it; s: 0 the middle of its top, 1 its foot."""
    edge = 1 + 0.10 * np.sin(2 * a + seed) + 0.07 * np.sin(3 * a + 2.1 * seed) + 0.04 * np.sin(7 * a + seed)
    t = s * math.pi / 2
    out, up = np.abs(np.sin(t)) ** 0.50, np.abs(np.cos(t)) ** 0.26
    lump = 1 + 0.05 * np.sin(5 * a + 9 * s + seed) + 0.03 * np.sin(11 * a - 13 * s)
    p = np.stack([np.cos(a) * out * edge * WIDE * lump, np.sin(a) * out * edge * WIDE * lump, 0.06 + up * TALL * (1 + 0.03 * np.sin(4 * a + seed + 5 * s))], -1)
    n = np.stack([np.cos(a) * np.sin(t) ** 3, np.sin(a) * np.sin(t) ** 3, np.cos(t) ** 0.7 + 0.05], -1)
    return p, n / np.linalg.norm(n, axis=-1, keepdims=True)


def bushes(m, close, material, count=6):
    made = []
    for seed in range(count):
        r = np.random.default_rng(seed + 10 * close)
        quads, light, young = [], [], []
        # the dark inside, so that no bush is a basket one sees through
        a, s = np.meshgrid(np.linspace(0, math.tau, 25), np.linspace(0.001, 1, 9), indexing="ij")
        p, _ = shape(a, s, seed)
        p = p * ([0.93, 0.93, 0.95] if close < 2 else [1, 1, 1])
        for i in range(24):
            for j in range(8):
                quads.append([p[i, j], p[i, j + 1], p[i + 1, j + 1], p[i + 1, j]])
                light.append(0.0 if close < 2 else 0.35), young.append(0.0 if close < 2 else float(np.clip(1.25 - 1.6 * s[0, j], 0, 1)) * 0.6)
        n = LEAVES[close]
        a, s = r.uniform(0, math.tau, n), np.where(r.uniform(size=n) < 0.55, 0.62 * np.sqrt(r.uniform(size=n)), r.uniform(0.5, 1.0, n))
        p, face = shape(a, s, seed)
        big = (1.0, 1.75, 3.6)[close]
        for k in range(n):
            shoot = s[k] < 0.62 and r.uniform() < 0.55  # two leaves and a bud, pale, straight up
            any_ = r.normal(size=3)
            if shoot:
                d = face[k] + 0.55 * any_ / np.linalg.norm(any_)
                long, wide = r.uniform(0.035, 0.070), 0.0085
            else:
                along = np.cross(face[k], any_)
                d = along / np.linalg.norm(along) + face[k] * r.uniform(0.05, 0.75) - UP * 0.15 * (s[k] > 0.6)
                long, wide = r.uniform(0.055, 0.105), 0.0190
            d = d / np.linalg.norm(d) * long * big
            for q in blade(p[k] - face[k] * 0.012, d, wide * big, face[k] + 0.3 * any_ * 0.3, 0.35):
                quads.append(q), light.append(r.uniform(0.15, 1.0)), young.append(1.0 if shoot else 0.45 * float(s[k] < 0.55) * r.uniform())
        points = np.array(quads, "f8").reshape(-1, 3)
        o = bpy.data.meshes.new(f"tea {close}")
        m.fill(o, points, np.arange(len(points)), np.arange(0, len(points), 4))
        for key, values in (("light", light), ("young", young)):
            o.attributes.new(key, "FLOAT", "FACE").data.foreach_set("value", np.array(values, "f4"))
        o.update(calc_edges=True)
        o.materials.append(material)
        made.append(bpy.data.objects.new(o.name, o))
    print("tea", close, len(quads), "faces", flush=True)
    return made


def colours(m):
    p = m.Paint("tea")
    own = p.node("ShaderNodeObjectInfo").outputs["Random"]
    old = p.ramp(p.number("light"), (0.0, (0.006, 0.012, 0.004)), (0.15, (0.026, 0.052, 0.012)), (0.7, (0.050, 0.098, 0.020)), (1.0, (0.078, 0.132, 0.028)))
    new = p.ramp(p.number("light"), (0.1, (0.155, 0.215, 0.026)), (1.0, (0.290, 0.350, 0.050)))
    # some plots were plucked today, some are due: darker, or pale with young leaves (`due`, set on every bush by the scene)
    due = p.node("ShaderNodeAttribute", attribute_name="due", attribute_type="INSTANCER").outputs["Fac"]
    c = p.mix(p.sum("MULTIPLY", p.number("young"), p.sum("ADD", 0.25, p.sum("MULTIPLY", due, 0.75))), old, new)
    c = p.tone(c, p.sum("ADD", 0.480, p.sum("MULTIPLY", own, 0.022)), 0.92, p.sum("ADD", 0.74, p.sum("MULTIPLY", own, 0.5)))
    p.put(c, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.42, 0.45  # a leather leaf, it shines
    p.put(p.node("ShaderNodeMixShader", 0.28, p.body.outputs[0], p.node("ShaderNodeBsdfTranslucent", c).outputs[0]).outputs[0], p.end)
    return p.m


def oaks(m, count=8):
    """Silver oaks: a bare pole lopped every year, tufts of gray ferny leaves close about it, thicker toward the top."""
    p, bark = m.Paint("oak leaves"), m.Paint("oak stem")
    own = p.number("own")
    c = p.ramp(own, (0.0, (0.034, 0.052, 0.026)), (0.7, (0.075, 0.100, 0.050)), (1.0, (0.125, 0.140, 0.085)))
    p.put(c, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.6
    p.put(p.node("ShaderNodeMixShader", 0.3, p.body.outputs[0], p.node("ShaderNodeBsdfTranslucent", c).outputs[0]).outputs[0], p.end)
    bark.body.inputs["Base Color"].default_value, bark.body.inputs["Roughness"].default_value = (0.085, 0.074, 0.062, 1), 0.95
    made = []
    for seed in range(count):
        r = np.random.default_rng(seed + 300)
        tall, lean = r.uniform(9, 17), r.normal(0, 0.05, 2)
        wave = r.uniform(0, 6, 2)
        spine = lambda t: np.array([lean[0] * tall * t + 0.22 * math.sin(t * 5 + wave[0]) * t, lean[1] * tall * t + 0.22 * math.sin(t * 4 + wave[1]) * t, tall * t])  # noqa: E731, B023
        wood, leaf, tone = [], [], []

        def pole(a, b, w0, w1, sides=7):  # noqa: B023
            d = (b - a) / np.linalg.norm(b - a)
            e = np.cross(d, [0.3, 0.9, 0.2])
            e /= np.linalg.norm(e)
            f = np.cross(d, e)
            ring = [e * math.cos(k * math.tau / sides) + f * math.sin(k * math.tau / sides) for k in range(sides + 1)]
            for k in range(sides):
                wood.append([a + ring[k] * w0, a + ring[k + 1] * w0, b + ring[k + 1] * w1, b + ring[k] * w1])  # noqa: B023

        t = np.linspace(0, 1, 13)
        for k in range(12):
            pole(spine(t[k]), spine(t[k + 1]), 0.17 * (1 - 0.85 * t[k]), 0.17 * (1 - 0.85 * t[k + 1]))
        first = r.uniform(0.25, 0.55)
        for _ in range(int(r.integers(26, 48))):
            at = first + (1 - first) * r.uniform() ** 0.8
            a, rise = r.uniform(0, math.tau), r.uniform(0.2, 1.1)
            d = np.array([math.cos(a) * math.cos(rise), math.sin(a) * math.cos(rise), math.sin(rise)])
            long = r.uniform(0.7, 2.3) * (1.15 - 0.75 * at) * (1.0 if at > 0.6 else 0.7)
            root = spine(at)
            pole(root, root + d * long, 0.035, 0.012, 4)
            shade = r.uniform(0, 0.55)
            for _ in range(int(20 + 34 * long)):
                q = root + d * long * r.uniform(0.35, 1.1) + r.normal(0, 0.20 + 0.10 * long, 3)
                e = d * 0.5 + r.normal(0, 0.6, 3) - UP * 0.1
                for one in blade(q, e / np.linalg.norm(e) * r.uniform(0.22, 0.42), 0.055, UP + r.normal(0, 0.5, 3), 0.3):
                    leaf.append(one), tone.append(shade + r.uniform(0, 0.45))
        points = np.array(wood + leaf, "f8").reshape(-1, 3)
        o = bpy.data.meshes.new("silver oak")
        m.fill(o, points, np.arange(len(points)), np.arange(0, len(points), 4))
        o.materials.append(bark.m), o.materials.append(p.m)
        o.polygons.foreach_set("material_index", np.repeat([0, 1], [len(wood), len(leaf)]))
        o.attributes.new("own", "FLOAT", "FACE").data.foreach_set("value", np.concatenate([np.zeros(len(wood)), tone]).astype("f4"))
        o.update(calc_edges=True)
        made.append(bpy.data.objects.new("silver oak", o))
    return made
