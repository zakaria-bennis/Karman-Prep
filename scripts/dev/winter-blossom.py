"""Cherry trees in full flower, grown twig by twig and petal by petal (for blossom-volcano-scene.py)."""
import importlib
import math

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

w, t = importlib.import_module("winter-kit"), importlib.import_module("winter-trees")
kit = w.kit


def petal_paint(name, colour, heart):
    """Petals let the light through: from behind they glow. `heart`: their colour at the foot."""
    p = w.Paint(name)
    out = p.number("foot")
    c = p.mix(p.ramp(out, (0.0, 0.0), (0.42, 1.0)), heart, colour)
    skin = p.node("ShaderNodeBsdfDiffuse", c)
    through = p.node("ShaderNodeBsdfTranslucent", c)
    both = p.node("ShaderNodeMixShader", 0.42, skin.outputs[0], through.outputs[0])
    p.put(both.outputs[0], next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
    return p.m


def petal(r, wide, long, cup):
    """One petal, from its foot at (0, 0) along +x, notched at its end; its points, faces and how far out each is."""
    u, v = np.meshgrid(np.linspace(0, 1, 6), np.linspace(-1, 1, 5), indexing="ij")
    half = wide * np.sin(np.pi * np.clip(u, 0, 1) ** 0.75 * 0.93 + 0.10) ** 0.8
    x = long * u - long * 0.13 * (u**6) * (1 - np.abs(v)) ** 1.5
    y = half * v
    z = cup * long * (u**2) + 0.25 * wide * v**2 * u + r.normal(0, 0.03 * long, u.shape) * u
    i = np.arange(u.size).reshape(u.shape)
    faces = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    return np.stack([x, y, z], -1).reshape(-1, 3), faces, u.ravel()


def turned(p, about_z, tilt, about_x=0.0):
    c, s = math.cos(about_x), math.sin(about_x)
    p = p @ np.array([[1, 0, 0], [0, c, s], [0, -s, c]])
    c, s = math.cos(tilt), math.sin(tilt)
    p = p @ np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    c, s = math.cos(about_z), math.sin(about_z)
    return p @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])


class Build:
    def __init__(self):
        self.co, self.faces, self.foot, self.kind, self.n = [], [], [], [], 0

    def add(self, co, faces, foot, kind):
        self.co.append(co)
        self.faces.append(faces + self.n)
        self.foot.append(foot)
        self.kind.append(np.full(len(faces), kind, "i4"))
        self.n += len(co)

    def object(self, name, materials):
        co, faces = np.concatenate(self.co).astype("f4"), np.concatenate(self.faces).astype("i4")
        m = bpy.data.meshes.new(name)
        m.vertices.add(len(co))
        m.vertices.foreach_set("co", co.ravel())
        m.loops.add(faces.size)
        m.loops.foreach_set("vertex_index", faces.ravel())
        m.polygons.add(len(faces))
        m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
        for k in materials:
            m.materials.append(k)
        m.polygons.foreach_set("material_index", np.concatenate(self.kind))
        m.attributes.new("foot", "FLOAT", "POINT").data.foreach_set("value", np.concatenate(self.foot).astype("f4"))
        m.update()
        m.shade_smooth()
        return bpy.data.objects.new(name, m)


def rod(a, b, wide):
    """A thin stalk with three sides."""
    d = (b - a) / np.linalg.norm(b - a)
    s = np.cross(d, [0.3, 0.5, 0.81])
    s /= np.linalg.norm(s)
    o = np.cross(d, s)
    ring = [math.cos(k) * s + math.sin(k) * o for k in (0, 2.09, 4.19)]
    co = np.array([a + q * wide for q in ring] + [b + q * wide for q in ring])
    return co, np.array([[0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]]), np.ones(6)


def clusters(seed=3, many=9, size=0.0165):
    """Bunches of three to six open flowers and a bud or two on their stalks, as the Yoshino cherry carries them before its
    leaves come; the last two kinds are what comes next: buds alone, and the first bronze leaves among a few flowers."""
    r = np.random.default_rng(seed)
    mats = [petal_paint("petals", (0.94, 0.905, 0.915), (0.88, 0.68, 0.735)), petal_paint("buds", (0.84, 0.56, 0.63), (0.52, 0.24, 0.26)), petal_paint("stalks", (0.20, 0.19, 0.07), (0.20, 0.11, 0.05)), petal_paint("leaves", (0.23, 0.20, 0.055), (0.21, 0.10, 0.05))]
    out = []
    for k in range(many + 2):
        b = Build()
        if k == many + 1:
            for _ in range(int(r.integers(3, 5))):  # young leaves, folded still, standing up
                co, f, foot = petal(r, size * 0.42, size * r.uniform(1.3, 2.3), r.uniform(0.3, 0.9))
                b.add(turned(co * [1, 1, 1] + [0, 0, 0], r.uniform(0, 6.3), -r.uniform(0.3, 1.2)), f, foot, 3)
        # full ones, loose ones the sky shows through, pairs, and some half open
        flowers, loose, shut = (int(r.integers(2, 9)), r.uniform(0.8, 2.3), r.choice((0.08, 0.18, 0.55))) if k < many else (2, 1.0, 0.85 if k == many else 0.3)
        for _ in range(flowers):
            way = r.normal(size=3) + [0, 0, 0.35]
            way /= np.linalg.norm(way)
            head = way * r.uniform(0.014, 0.034) * loose
            b.add(*rod(np.zeros(3), head, 0.0006), 2)
            up, round_ = math.acos(np.clip(way[2], -1, 1)), math.atan2(way[1], way[0])
            if r.random() < shut:  # still a bud
                for j in range(3):
                    co, f, foot = petal(r, size * 0.32, size * 0.75, 0.9)
                    b.add(turned(turned(co, j * 2.09, -1.0), round_, -up) + head, f, foot, 1)
                continue
            cup, spin = r.uniform(0.10, 0.6) if r.random() > 0.25 else r.uniform(0.9, 1.6), r.uniform(0, 6)
            for j in range(5):
                co, f, foot = petal(r, size * r.uniform(0.44, 0.54), size * r.uniform(0.92, 1.08), cup)
                b.add(turned(turned(co, spin + j * math.tau / 5, 0.0), round_, -up) + head, f, foot, 0)
            for j in range(9):  # the stamens
                a, q = r.uniform(0, 6.3), r.uniform(0.1, 0.5)
                end = np.array([[q * math.cos(a), q * math.sin(a), 1.0]]) * size * 0.55
                co, f, foot = rod(np.zeros(3), end[0], 0.00035)
                b.add(turned(co, round_, -up) + head, f, foot * 0, 0)
        out.append(b.object("bunch", mats))
    return out


def fallen(seed=5):
    """Single petals, as they lie on the grass and on the water."""
    r, m, out = np.random.default_rng(seed), petal_paint("fallen", (0.93, 0.89, 0.90), (0.88, 0.74, 0.785)), []
    for _ in range(4):
        b = Build()
        b.add(*petal(r, 0.0078, 0.0155, r.uniform(0.0, 0.25)), 0)
        out.append(b.object("petal", [m]))
    return out


def old_bark(o):
    """A cherry's skin: dark, ringed with pale scars that run round the trunk, cracked in plates where it is old."""
    p = w.Paint("", o.data.materials[0])
    at = p.node("ShaderNodeTexCoord").outputs["Object"]

    def noise(scale, fine, rough=0.6):
        way = p.node("ShaderNodeMapping", at)
        way.inputs["Scale"].default_value = scale
        return p.node("ShaderNodeTexNoise", way.outputs[0], None, 1.0, fine, rough).outputs[0]

    rings, plates, moss = noise((5, 5, 42), 5.0), noise((13, 13, 7), 8.0, 0.7), noise((2.2, 2.2, 1.6), 6.0)
    c = p.mix(p.ramp(plates, (0.36, 0.0), (0.66, 1.0)), (0.026, 0.020, 0.019), (0.135, 0.105, 0.092))
    c = p.mix(p.ramp(rings, (0.60, 0.0), (0.68, 0.75)), c, (0.24, 0.20, 0.17))
    c = p.mix(p.ramp(moss, (0.56, 0.0), (0.70, 0.7)), c, (0.105, 0.120, 0.070))  # lichen
    p.set(Base_Color=c, Roughness=0.9)
    p.set(Normal=p.bump(plates, 0.07, 1.0, p.bump(rings, 0.03, 1.0)))


def old_wood(co, starts, wide, r, thick=0.022):
    """The trunk and the great boughs as real bodies: ribbed, knotted, swollen where boughs leave, and spread into roots."""
    lump = w.soft((64, 64, 64), (5, 2.2, 0.9), 21)
    verts, faces, n = [], [], 0
    for a, b in zip(starts[:-1], starts[1:]):
        if wide[a] < thick:
            continue
        line, rad = co[a:b], wide[a:b]
        first = a == starts[0]
        fine = np.linspace(0, len(line) - 1, max(int(np.linalg.norm(np.diff(line, axis=0), axis=1).sum() / 0.022), 8))
        line = np.stack([gaussian_filter(np.interp(fine, np.arange(len(line)), line[:, k]), 9, mode="nearest") for k in range(3)], -1)
        rad = np.interp(fine, np.arange(len(rad)), rad)
        way = np.gradient(line, axis=0)
        way /= np.linalg.norm(way, axis=1, keepdims=True)
        side = np.cross(way, [0.21, 0.97, 0.13])
        side /= np.linalg.norm(side, axis=1, keepdims=True)
        other = np.cross(way, side)
        turn = np.linspace(0, math.tau, 40, endpoint=False)
        ring = side[:, None] * np.cos(turn)[:, None] + other[:, None] * np.sin(turn)[:, None]
        at = line[:, None] + ring * rad[:, None, None]
        look = lambda k: map_coordinates(lump, [(at[..., j] * k + 3 * j) % 64 for j in range(3)], order=1, mode="grid-wrap")  # noqa: E731, B023
        swell = 1 + 0.10 * look(26) + 0.13 * look(9)
        if first:  # it stands on roots
            low = np.exp(-np.clip(line[:, 2] - line[0, 2] - 0.15, 0, None) / 0.30)[:, None]
            swell = swell + low * (0.55 + 0.55 * np.clip(np.sin(turn * 5 + 1.3 + 0.7 * np.sin(turn * 2)), -0.4, 1))
            swell = swell * (1 + 0.10 * np.sin(turn * 4 + line[:, 2:3] * 1.7))
        else:  # and a bough swells where it leaves
            swell = swell * (1 + 0.45 * np.exp(-np.linspace(0, len(line) * 0.022, len(line)) / 0.10))[:, None]
        at = line[:, None] + ring * (rad[:, None] * swell * 1.04)[..., None]
        i = np.arange(at.shape[0] * 40).reshape(-1, 40)
        j = np.roll(i, -1, 1)
        verts.append(at.reshape(-1, 3))
        faces.append(np.stack([i[:-1], j[:-1], j[1:], i[1:]], -1).reshape(-1, 4) + n)
        n += at.shape[0] * 40
    b = Build()
    b.add(np.concatenate(verts), np.concatenate(faces), np.ones(n), 0)
    b.n = n
    return b.object("wood", [w.Paint("wood").m])


def cherry(name, bunches, seed, tall, at, turn, every=0.030, finest=0.0075, **how):
    """One tree in flower, standing at `at`: old dark wood, and bunches of flowers on every young twig."""
    o = t.bare_tree(seed, tall, 1, 0.0, bark=(0.050, 0.037, 0.034), **how)
    data = o.data
    n = len(data.points)
    co, wide = np.empty(n * 3, "f4"), np.empty(n, "f4")
    data.attributes["position"].data.foreach_get("vector", co)
    data.attributes["radius"].data.foreach_get("value", wide)
    co = co.reshape(-1, 3)
    starts = np.empty(len(data.curves) + 1, "i4")
    data.curve_offset_data.foreach_get("value", starts)
    last = np.zeros(n, bool)
    last[starts[1:] - 1] = True
    a = np.flatnonzero(~last)
    a = a[wide[a] < finest]
    r = np.random.default_rng(seed)
    long = np.linalg.norm(co[a + 1] - co[a], axis=1)
    # no two twigs flower alike: some are bare still, some hold a few, some are wrapped in white
    twig = np.searchsorted(starts, a, side="right")
    much = np.clip(r.gamma(1.2, 0.72, len(starts) + 1), 0, 2.6) * (r.random(len(starts) + 1) > 0.24)
    count = r.poisson(long / every * much[twig])
    tip = last[np.minimum(a + 1, n - 1)]
    count = np.where(tip, r.binomial(count, 0.45), count)  # the very ends are bare or in bud
    i = np.repeat(a, count)
    f = r.random(len(i))[:, None]
    p = co[i] * (1 - f) + co[i + 1] * f + r.normal(0, 0.006, (len(i), 3))
    c, s = math.cos(turn), math.sin(turn)
    p = p @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]) + at
    kit.scatter(name, bunches, p, np.clip(r.lognormal(-0.22, 0.30, len(p)), 0.4, 1.5), [3] * (len(bunches) - 2) + [4, 6], 3.0)
    old_bark(o)
    body = old_wood(co, starts, wide, r)
    old_bark(body)
    w.stand(body, *at, 1.0, turn)
    return w.stand(o, *at, 1.0, turn)
