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
STEMS = (520, 430, 170)  # to a bush


def bush(seed, close):
    """Quads, and for each: is it bloom (1) or green (0), how light it is, and its age (0 in bud, 1 fading)."""
    r = np.random.default_rng(seed * 10 + close)
    quads, marks = [], []

    def add(new, bloom, tone, age=0.5):
        for q in new:
            quads.append(q)
            marks.append((bloom, tone, age))

    far = (1.0, 1.15, 1.8)[close]  # fewer stems, each wider
    for _ in range(STEMS[close]):
        out, turn = math.sqrt(r.uniform(0, 1)), r.uniform(0, math.tau)
        heading = np.array([math.cos(turn), math.sin(turn), 0.0])
        foot = heading * out * 0.20
        lean = 0.05 + 0.92 * out**1.35 + r.normal(0, 0.13)  # a dome: straight up in the middle, low at the sides
        long = r.uniform(0.46, 0.70) * (1 - 0.10 * out)
        age = r.beta(2.2, 2.2)
        along = heading * math.sin(lean) + np.array([0, 0, math.cos(lean)])
        along /= np.linalg.norm(along)
        droop = np.array([0, 0, -0.035 * out])
        side = np.cross(along, r.normal(size=3))
        side /= np.linalg.norm(side)
        bend = np.cross(along, r.normal(size=3)) * long * 0.05  # no stem is a ruler
        a, b, c = foot, foot + along * long * 0.55 + bend, foot + along * long * 0.86 + droop
        tone = r.uniform(0.25, 1.0)
        w = side * 0.0015 * far
        add([[a - w, a + w, b + w, b - w], [b - w, b + w, c + w, c - w]], 0, tone)
        spike = along * r.uniform(0.030, 0.085) + droop * 0.5 - bend * 0.6 + r.normal(0, 0.006, 3)
        plump = r.uniform(0.75, 1.25)
        up = spike / np.linalg.norm(spike)
        if close == 0:  # whorls of small flowers round the stem
            other = np.cross(up, side)
            for k in range(6):
                t = k / 5
                size = 0.0085 * (1 - 0.45 * abs(t - 0.4)) * r.uniform(0.7, 1.25) * plump
                for j in range(4):
                    g = j * math.tau / 4 + k * 0.8 + r.normal(0, 0.2)
                    d = side * math.cos(g) + other * math.sin(g) + up * 0.7
                    add(blade(c + spike * t, d * size, size * 0.48, up, 0.4), 1, tone * 0.6 + 0.4 * r.uniform(0, 1), age)
        else:
            for k in range(2):
                s = (side if k else np.cross(up, side)) * (0.0046 if close == 1 else 0.0070) * plump
                # a gap under the last whorls, a waist, a blunt tip: what tells a spike from a blade of grass
                at, wide = (0.0, 0.16, 0.24, 0.62, 1.0), (0.75, 0.95, 0.45, 1.0, 0.35)
                for i in range(4) if close == 1 else (0, 3):
                    j = i + 1 if close == 1 or i else 3
                    e, f = c + spike * at[i], c + spike * at[j]
                    add([[e - s * wide[i], e + s * wide[i], f + s * wide[j], f - s * wide[j]]], 1, tone * 0.7 + 0.3 * r.uniform(0, 1), age)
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
        for key, values in (("bloom", marks[:, 0]), ("light", marks[:, 1]), ("age", marks[:, 2])):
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
    # in bud a spike is gray-green, in full flower violet, and past it a dull mauve
    bloom = p.mix(p.ramp(p.number("age"), (0.16, 0.75), (0.34, 0.0)), bloom, (0.120, 0.125, 0.130, 1))
    bloom = p.mix(p.ramp(p.number("age"), (0.60, 0.0), (0.92, 0.7)), bloom, (0.215, 0.130, 0.250, 1))
    c = p.mix(p.number("bloom"), leaf, bloom)
    # no two bushes flower quite alike: bluer, redder, some already fading
    c = p.tone(c, p.sum("ADD", 0.480, p.sum("MULTIPLY", own, 0.045)), p.sum("ADD", 0.78, p.sum("MULTIPLY", own, 0.25)), p.sum("ADD", 0.75, p.sum("MULTIPLY", own, 0.5)))
    p.put(c, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.8, 0.15
    through = p.node("ShaderNodeBsdfTranslucent", c)
    p.put(p.node("ShaderNodeMixShader", 0.42, p.body.outputs[0], through.outputs[0]).outputs[0], p.end)
    return p.m
