"""Tulips, grown in code since no free scan of one exists: a cup of six petals on a stem, two or three broad gray-green leaves,
planted in beds.

    tulip = importlib.import_module("meadows-tulip")
    beds = tulip.beds(m, close, material)     # lengths of bed; 0 at the camera's feet, 1 a few steps on, 2 far off
"""
import math

import bpy
import numpy as np


def cup(r, close, open_):
    """Six petals, three inside three: rows of quads, and how far up the petal each corner lies."""
    along, wide = ((7, 4), (3, 2), (2, 1))[close]
    quads, marks = [], []
    tall = r.uniform(0.052, 0.068)
    for k in range(6 if close < 2 else 4):
        turn = k * math.tau / (6 if close < 2 else 4) + r.normal(0, 0.06)
        inner, bend = 0.92 if k % 2 else 1.0, r.normal(0, 0.05)
        t = np.linspace(0, 1, along + 1)
        belly = (0.010 + 0.023 * np.sin(np.clip(t * 1.25, 0, 1) * math.pi / 2) ** 0.8 - (0.012 - open_ * 0.028) * np.clip(t - 0.55, 0, 1) ** 1.3 / 0.35) * inner
        spread = (0.66 if close < 2 else 0.95) * np.sqrt(np.clip(1 - (np.clip(t - 0.42, 0, 1) / 0.60) ** 2.2, 0.02, 1)) * (0.55 + 0.45 * np.clip(t * 3, 0, 1))
        s = np.linspace(-1, 1, wide + 1)
        a = turn + s[None] * spread[:, None]
        q = belly[:, None] * (1 + 0.05 * (1 - s[None] ** 2)) * (1 + bend * t[:, None])
        points = np.stack([q * np.cos(a), q * np.sin(a), (t[:, None] - 0.06 * s[None] ** 2 * t[:, None]) * tall * inner], -1)
        for i in range(along):
            for j in range(wide):
                quads.append([points[i, j], points[i, j + 1], points[i + 1, j + 1], points[i + 1, j]])
                marks.append([t[i], t[i], t[i + 1], t[i + 1]])
    return np.array(quads), np.array(marks)


def plant(r, close):
    """(quads, how far up petal or leaf, bloom 1 or green 0)."""
    tall, lean = r.uniform(0.33, 0.45), r.normal(0, 0.035, 2)
    top = np.array([lean[0], lean[1], tall])
    quads, marks, bloom = [], [], []
    w = (0.0032, 0.0038, 0.005)[close]
    for side in (np.array([w, 0, 0]), np.array([0, w, 0])):
        quads.append([-side, side, top + side, top - side])
        marks.append([0.3, 0.3, 0.8, 0.8])
        bloom.append([0] * 4)
    petals, up = cup(r, close, r.uniform(-0.15, 0.55))
    tip = np.array([[1, 0, lean[0] * 2], [0, 1, lean[1] * 2], [-lean[0] * 2, -lean[1] * 2, 1]])
    size = r.uniform(0.92, 1.2) * (1.0 if close < 2 else 1.15)
    quads += list(petals @ tip.T * size + top)
    marks += list(up)
    bloom += [[1] * 4] * len(up)
    turn = r.uniform(0, math.tau)
    for k in range(3 if close < 2 else 2):  # leaves: broad, folded, curling out and over
        a = turn + k * 2.3 + r.normal(0, 0.2)
        out, across = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
        long, n = r.uniform(0.20, 0.33) * (1 - 0.15 * k), (6, 3, 2)[close]
        t = np.linspace(0, 1, n + 1)
        curl = r.uniform(0.35, 0.95)
        spine = out[None] * (0.01 + long * (0.18 * t + 0.42 * curl * t**2))[:, None] + np.array([0, 0, 1])[None] * (0.03 * k + long * (1.0 * t - 0.42 * curl * t**2.4))[:, None]
        wide = 0.024 * np.sin(np.clip(0.18 + t * 0.86, 0, 1) * math.pi) ** 0.7 * r.uniform(0.8, 1.2)
        for s in (-1, 1):
            rim = spine + across[None] * (s * wide)[:, None] - out[None] * (0.45 * wide)[:, None]
            for i in range(n):
                quads.append([spine[i], rim[i], rim[i + 1], spine[i + 1]])
                marks.append([t[i], t[i], t[i + 1], t[i + 1]])
                bloom.append([0] * 4)
    return np.array(quads, "f8"), np.array(marks, "f8"), np.array(bloom, "f8")


def beds(m, close, material, long, wide, thick, count=5):
    """Meshes of a length of bed along x, `thick` plants to a square metre, set in rows across it."""
    made = []
    for seed in range(count):
        r = np.random.default_rng(seed * 10 + close)
        kinds = [plant(r, close) for _ in range(14 if close == 0 else 10)]
        across = 7 if close < 2 else 5
        n = max(int(thick * long * wide / across), 1)
        points, marks, bloom, own = [], [], [], []
        for i in range(n):
            for j in range(across):
                if r.uniform() < 0.05:
                    continue
                q, u, b = kinds[int(r.integers(len(kinds)))]
                a, size = r.uniform(0, math.tau), r.normal(1, 0.07)
                turned = q @ np.array([[math.cos(a), math.sin(a), 0], [-math.sin(a), math.cos(a), 0], [0, 0, 1]]) * size
                points.append(turned + [(i + 0.5) / n * long - long / 2 + r.normal(0, 0.02), ((j + 0.5) / across - 0.5) * wide + r.normal(0, 0.018), 0])
                marks.append(u), bloom.append(b), own.append(np.full(u.shape, r.uniform()))
        points = np.concatenate(points).reshape(-1, 3)
        mesh = bpy.data.meshes.new(f"tulips {close}")
        m.fill(mesh, points, np.arange(len(points)), np.arange(0, len(points), 4))
        for key, values in (("up", marks), ("bloom", bloom), ("own", own)):
            mesh.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.concatenate(values).ravel().astype("f4"))
        mesh.update(calc_edges=True)
        mesh.materials.append(material)
        made.append(bpy.data.objects.new(mesh.name, mesh))
    print("tulips", close, len(points) // 4, "faces", flush=True)
    return made


def colours(m, colour_there):
    """`colour_there`: given the Paint and a place in the world, the colour that was planted there."""
    p = m.Paint("tulips")
    up, own = p.number("up"), p.number("own")
    leaf = p.ramp(up, (0.0, (0.050, 0.088, 0.036)), (1.0, (0.120, 0.180, 0.090)))
    there = colour_there(p, p.node("ShaderNodeObjectInfo").outputs["Location"])
    petal = p.mix(1.0, there, p.ramp(up, (0.0, (0.50, 0.55, 0.42)), (0.35, (0.86, 0.86, 0.86)), (1.0, (1.12, 1.12, 1.12))), "MULTIPLY")
    c = p.mix(p.number("bloom"), leaf, petal)
    c = p.tone(c, p.sum("ADD", 0.49, p.sum("MULTIPLY", own, 0.02)), 1.0, p.sum("ADD", 0.80, p.sum("MULTIPLY", own, 0.35)))
    p.put(c, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.48, 0.35
    through = p.node("ShaderNodeBsdfTranslucent", c)
    p.put(p.node("ShaderNodeMixShader", 0.42, p.body.outputs[0], through.outputs[0]).outputs[0], p.end)
    return p.m
