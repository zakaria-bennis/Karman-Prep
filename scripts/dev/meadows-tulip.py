"""Tulips, grown in code since no free scan of one exists: a cup of petals on a stem, broad gray-green leaves, planted in beds.
Made to be seen from eighty metres and more: what counts there is that no two lots, and no two flowers, are the same.

    tulip = importlib.import_module("meadows-tulip")
    beds = tulip.beds(m, close, style, material, long, wide, thick)     # close: 1 from eighty metres on, 2 far off
"""
import math

import bpy
import numpy as np

# how a lot stands on the day of the picture: (share of buds, share wide open, share without a flower, how tall)
STYLES = dict(full=(0.06, 0.16, 0.03, 1.0), open=(0.01, 0.62, 0.09, 1.04), bud=(0.86, 0.0, 0.42, 0.80), headed=(0.0, 0.3, 0.985, 0.84), thin=(0.12, 0.25, 0.36, 0.90), small=(0.05, 0.08, 0.02, 0.80), big=(0.10, 0.22, 0.16, 1.16))
HEAD = dict(small=0.74, big=1.28)  # sorts differ: small heads close together, or great ones with leaves between


def cup(r, close, open_):
    """Petals, three inside three: rows of quads, and how far up the petal each corner lies."""
    along, wide = ((3, 2), (2, 1))[close - 1]
    petals = 6 if close == 1 else 4
    quads, marks = [], []
    tall = r.uniform(0.050, 0.074)
    for k in range(petals):
        turn = k * math.tau / petals + r.normal(0, 0.12)
        inner, bend = 0.92 if k % 2 else 1.0, r.normal(0, 0.12)
        t = np.linspace(0, 1, along + 1)
        belly = (0.010 + 0.023 * np.sin(np.clip(t * 1.25, 0, 1) * math.pi / 2) ** 0.8 - (0.012 - open_ * 0.030) * np.clip(t - 0.55, 0, 1) ** 1.3 / 0.35) * inner
        spread = (0.66 if close == 1 else 0.95) * np.sqrt(np.clip(1 - (np.clip(t - 0.42, 0, 1) / 0.60) ** 2.2, 0.02, 1)) * (0.55 + 0.45 * np.clip(t * 3, 0, 1))
        s = np.linspace(-1, 1, wide + 1)
        a = turn + s[None] * spread[:, None]
        q = belly[:, None] * (1 + 0.05 * (1 - s[None] ** 2)) * (1 + bend * t[:, None])
        points = np.stack([q * np.cos(a), q * np.sin(a), (t[:, None] - 0.06 * s[None] ** 2 * t[:, None]) * tall * inner * (1 - 0.3 * max(open_ - 0.8, 0))], -1)
        for i in range(along):
            for j in range(wide):
                quads.append([points[i, j], points[i, j + 1], points[i + 1, j + 1], points[i + 1, j]])
                marks.append([t[i], t[i], t[i + 1], t[i + 1]])
    return np.array(quads), np.array(marks)


def plant(r, close, style):
    """(quads, how far up petal or leaf, bloom 1 or green 0). Buds, cups, wide open ones, some that lean over, some that lost
    petals, some that never flowered."""
    buds, wide_open, bare, tallness = STYLES[style]
    tall = float(np.clip(r.normal(0.40, 0.050), 0.24, 0.54)) * tallness
    lean = r.normal(0, 0.16 if r.uniform() < 0.10 else 0.055, 2)
    age = r.uniform()
    top = np.array([lean[0], lean[1], tall])
    quads, marks, bloom = [], [], []
    w = (0.0038, 0.005)[close - 1]
    for side in (np.array([w, 0, 0]), np.array([0, w, 0])):
        quads.append([-side, side, top + side, top - side])
        marks.append([0.3, 0.3, 0.8, 0.8])
        bloom.append([0] * 4)
    if r.uniform() > bare:
        bud, blown = age < buds, age > 1 - wide_open
        petals, up = cup(r, close, r.uniform(-0.25, -0.1) if bud else r.uniform(0.8, 1.9) if blown else r.uniform(-0.15, 0.6))
        if blown and r.uniform() < 0.3:  # a petal or two are down already
            keep = np.repeat(r.uniform(size=6 if close == 1 else 4) > 0.3, len(petals) // (6 if close == 1 else 4))
            petals, up = petals[keep], up[keep]
        tip = np.array([[1, 0, lean[0] * 3], [0, 1, lean[1] * 3], [-lean[0] * 3, -lean[1] * 3, 1]])
        size = r.uniform(0.92, 1.42) * HEAD.get(style, 1.0) * (0.66 if bud else 1.0) * (1.0 if close == 1 else 1.15)
        quads += list(petals @ tip.T * size + top)
        marks += list(up)
        bloom += [[0.45 if bud and style == "bud" else 1] * 4] * len(up)
    turn = r.uniform(0, math.tau)
    for k in range(3 if close == 1 else 2):  # leaves: broad, folded, curling out and over
        a = turn + k * 2.3 + r.normal(0, 0.3)
        out, across = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
        long, n = r.uniform(0.20, 0.36) * (1 - 0.15 * k), (3, 2)[close - 1]
        t = np.linspace(0, 1, n + 1)
        curl = r.uniform(0.35, 1.05)
        spine = out[None] * (0.01 + long * (0.18 * t + 0.42 * curl * t**2))[:, None] + np.array([0, 0, 1])[None] * (0.03 * k + long * (1.0 * t - 0.42 * curl * t**2.4))[:, None]
        half = 0.026 * np.sin(np.clip(0.18 + t * 0.86, 0, 1) * math.pi) ** 0.7 * r.uniform(0.8, 1.3)
        for s in (-1, 1):
            rim = spine + across[None] * (s * half)[:, None] - out[None] * (0.45 * half)[:, None]
            for i in range(n):
                quads.append([spine[i], rim[i], rim[i + 1], spine[i + 1]])
                marks.append([t[i], t[i], t[i + 1], t[i + 1]])
                bloom.append([0] * 4)
    return np.array(quads, "f8"), np.array(marks, "f8"), np.array(bloom, "f8")


def beds(m, close, style, material, long, wide, thick, count=4):
    """Meshes of a length of bed along x, `thick` plants to a square metre, set in rows across it."""
    thick = thick * dict(small=1.45, big=0.66).get(style, 1.0)
    made = []
    r = np.random.default_rng(close + 100 * list(STYLES).index(style))
    kinds = [plant(r, close, style) for _ in range((160, 60)[close - 1])]  # the same for all lengths, or some would be paler squares
    for seed in range(count):
        r = np.random.default_rng(seed * 10 + close + 100 * list(STYLES).index(style))
        across = 7 if close == 1 else 5
        n = max(int(thick * long * wide / across), 1)
        points, marks, bloom, own = [], [], [], []
        # bulbs fail in stretches of a row, not one by one here and there; and a stretch stands taller or lower together
        weak = np.convolve(r.normal(size=(n + 8) * across), np.ones(9) / 3, "same")[: n * across].reshape(across, n).T
        weak = (weak.argsort(axis=None).argsort().reshape(weak.shape) + 0.5) / weak.size  # every length has as many weak ones: no squares in the field
        for i in range(n):
            for j in range(across):
                if r.uniform() < (0.45 if weak[i, j] > 0.95 else 0.05):
                    continue
                q, u, b = kinds[int(r.integers(len(kinds)))]
                a, size = r.uniform(0, math.tau), float(np.clip(r.normal(1.04 - 0.08 * weak[i, j], 0.10), 0.6, 1.35))
                turned = q @ np.array([[math.cos(a), math.sin(a), 0], [-math.sin(a), math.cos(a), 0], [0, 0, 1]]) * size
                points.append(turned + [(i + 0.5) / n * long - long / 2 + r.normal(0, 0.03), ((j + 0.5) / across - 0.5) * wide + r.normal(0, 0.030), 0])
                marks.append(u), bloom.append(b), own.append(np.full(u.shape, r.uniform()))
        points = np.concatenate(points).reshape(-1, 3)
        mesh = bpy.data.meshes.new(f"tulips {close} {style}")
        m.fill(mesh, points, np.arange(len(points)), np.arange(0, len(points), 4))
        for key, values in (("up", marks), ("bloom", bloom), ("own", own)):
            mesh.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.concatenate(values).ravel().astype("f4"))
        mesh.update(calc_edges=True)
        mesh.materials.append(material)
        made.append(bpy.data.objects.new(mesh.name, mesh))
    print("tulips", close, style, len(points) // 4, "faces", flush=True)
    return made


def colours(m):
    """The petals take the colours that their bed carries (`hue_of`, and `tip_of` toward the rim); each flower strays from
    them a little, one in thirty is fading, one in two hundred is of another sort altogether."""
    p = m.Paint("tulips")
    up, own = p.number("up"), p.number("own")
    bed = lambda key: p.node("ShaderNodeAttribute", attribute_name=key, attribute_type="INSTANCER").outputs["Color"]  # noqa: E731
    other = p.sum("FRACT", p.sum("MULTIPLY", own, 37.7))
    third = p.sum("FRACT", p.sum("MULTIPLY", own, 211.3))
    leaf = p.ramp(up, (0.0, (0.045, 0.080, 0.036)), (1.0, (0.125, 0.185, 0.105)))
    petal = p.mix(p.ramp(up, (0.35, 0.0), (0.95, 1.0)), bed("hue_of"), bed("tip_of"))
    petal = p.mix(1.0, petal, p.ramp(up, (0.0, (0.46, 0.52, 0.36)), (0.35, (0.86, 0.86, 0.86)), (1.0, (1.12, 1.12, 1.12))), "MULTIPLY")
    petal = p.tone(petal, p.sum("ADD", 0.482, p.sum("MULTIPLY", other, 0.036)), p.sum("ADD", 0.80, p.sum("MULTIPLY", third, 0.32)), p.sum("ADD", 0.70, p.sum("MULTIPLY", own, 0.60)))
    petal = p.mix(p.ramp(other, (0.955, 0.0), (0.985, 0.75)), petal, (0.30, 0.17, 0.085, 1))
    petal = p.mix(p.sum("GREATER_THAN", third, 0.995), petal, (0.70, 0.36, 0.02, 1))
    c = p.mix(p.number("bloom"), p.tone(leaf, p.sum("ADD", 0.485, p.sum("MULTIPLY", third, 0.03)), 1.0, p.sum("ADD", 0.7, p.sum("MULTIPLY", other, 0.6))), petal)
    p.put(c, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.48, 0.35
    through = p.node("ShaderNodeBsdfTranslucent", c)
    p.put(p.node("ShaderNodeMixShader", 0.42, p.body.outputs[0], through.outputs[0]).outputs[0], p.end)
    return p.m
