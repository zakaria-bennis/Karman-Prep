"""Lavender, grown in code since no free scan of one exists: a mound of gray-green stems, each with a short spike of violet
whorls, planted in rows as they are in Provence.

    lavender = importlib.import_module("meadows-lavender")
    bushes = lavender.bushes(m, close)        # 0 at the camera's feet, 1 a few steps on, 2 far off
"""
import importlib
import math

import bpy
import numpy as np

blade = importlib.import_module("meadows-lupine").blade
STEMS = (330, 210, 95)  # to a bush


def bush(seed, close):
    """Quads, and for each: is it bloom (1) or green (0), how light it is, and how far up the bush it stands."""
    r = np.random.default_rng(seed * 10 + close)
    quads, marks = [], []

    def add(new, bloom, tone):
        for q in new:
            quads.append(q)
            marks.append((bloom, tone))

    far = (1.0, 1.35, 2.3)[close]  # fewer stems, each wider
    for _ in range(STEMS[close]):
        out, turn = math.sqrt(r.uniform(0, 1)), r.uniform(0, math.tau)
        heading = np.array([math.cos(turn), math.sin(turn), 0.0])
        foot = heading * out * 0.20
        lean = 0.08 + 1.05 * out**1.15 + r.normal(0, 0.10)  # a dome: straight up in the middle, low at the sides
        long = r.uniform(0.50, 0.68) * (1 - 0.13 * out)
        along = heading * math.sin(lean) + np.array([0, 0, math.cos(lean)])
        along /= np.linalg.norm(along)
        droop = np.array([0, 0, -0.035 * out])
        side = np.cross(along, r.normal(size=3))
        side /= np.linalg.norm(side)
        a, b, c = foot, foot + along * long * 0.55, foot + along * long * 0.86 + droop
        tone = r.uniform(0.25, 1.0)
        w = side * 0.0011 * far
        add([[a - w, a + w, b + w, b - w], [b - w, b + w, c + w, c - w]], 0, tone)
        spike = along * r.uniform(0.045, 0.085) + droop * 0.5
        up = spike / np.linalg.norm(spike)
        if close == 0:  # whorls of small flowers round the stem
            other = np.cross(up, side)
            for k in range(6):
                t = k / 5
                size = 0.0085 * (1 - 0.45 * abs(t - 0.4)) * r.uniform(0.8, 1.2)
                for j in range(4):
                    g = j * math.tau / 4 + k * 0.8 + r.normal(0, 0.2)
                    d = side * math.cos(g) + other * math.sin(g) + up * 0.7
                    add(blade(c + spike * t, d * size, size * 0.48, up, 0.4), 1, tone * 0.6 + 0.4 * r.uniform(0, 1))
        else:
            for k in range(2):
                s = (side if k else np.cross(up, side)) * (0.0062 if close == 1 else 0.0092)
                middle = c + spike * 0.4
                add([[c - s * 0.5, c + s * 0.5, middle + s, middle - s], [middle - s, middle + s, c + spike * 1.05 + s * 0.3, c + spike * 1.05 - s * 0.3]], 1, tone)
    for _ in range((110, 60, 26)[close]):  # the gray leaves low down
        turn, out = r.uniform(0, math.tau), math.sqrt(r.uniform(0, 1))
        d = np.array([math.cos(turn) * (0.35 + out), math.sin(turn) * (0.35 + out), r.uniform(0.5, 1.3)])
        root = np.array([math.cos(turn) * 0.13 * out, math.sin(turn) * 0.13 * out, r.uniform(0, 0.12)])
        add(blade(root, d / np.linalg.norm(d) * r.uniform(0.13, 0.26), 0.0042 * far, [0, 0, 1], 0.4), 0, r.uniform(0, 0.7))
    return np.array(quads, "f8"), np.array(marks, "f8")


def bushes(m, close, material, count=5, along=1):
    """Meshes of one bush, or of `along` of them side by side in the row (x), for far off."""
    made = []
    for k in range(count):
        parts = [bush(k * 7 + j, close) for j in range(along)]
        r = np.random.default_rng(k)
        points = np.concatenate([(q * r.uniform(0.86, 1.12)) + [(j - (along - 1) / 2) * 0.42, r.normal(0, 0.03), 0] for j, (q, _) in enumerate(parts)]).reshape(-1, 3)
        marks = np.concatenate([w for _, w in parts])
        mesh = bpy.data.meshes.new(f"lavender {close}")
        m.fill(mesh, points, np.arange(len(points)), np.arange(0, len(points), 4))
        for key, values in (("bloom", marks[:, 0]), ("light", marks[:, 1])):
            mesh.attributes.new(key, "FLOAT", "FACE").data.foreach_set("value", values.astype("f4"))
        mesh.update(calc_edges=True)
        mesh.materials.append(material)
        made.append(bpy.data.objects.new(mesh.name, mesh))
    print("lavender", close, len(points) // 4, "faces", flush=True)
    return made


def colours(m):
    p = m.Paint("lavender")
    tone, own = p.number("light"), p.node("ShaderNodeObjectInfo").outputs["Random"]
    leaf = p.ramp(tone, (0.0, (0.050, 0.066, 0.038)), (1.0, (0.165, 0.190, 0.115)))
    bloom = p.ramp(tone, (0.25, (0.085, 0.048, 0.200)), (0.6, (0.190, 0.120, 0.420)), (1.0, (0.350, 0.250, 0.620)))
    c = p.mix(p.number("bloom"), leaf, bloom)
    # no two bushes flower quite alike: bluer, redder, some already fading
    c = p.tone(c, p.sum("ADD", 0.485, p.sum("MULTIPLY", own, 0.03)), p.sum("ADD", 0.78, p.sum("MULTIPLY", own, 0.25)), p.sum("ADD", 0.75, p.sum("MULTIPLY", own, 0.5)))
    p.put(c, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.8, 0.15
    through = p.node("ShaderNodeBsdfTranslucent", c)
    p.put(p.node("ShaderNodeMixShader", 0.42, p.body.outputs[0], through.outputs[0]).outputs[0], p.end)
    return p.m
