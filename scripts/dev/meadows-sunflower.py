"""Sunflowers, grown in code since no free scan of one exists. No two are at the same moment: some still shut, some just open with
a green heart, most in full flower, some past it with limp petals and a brown disc that hangs. Rough stems, heart-shaped
leaves with ribs, ruffled and toothed at the edge.

    sunflower = importlib.import_module("meadows-sunflower")
    flowers = sunflower.plants(m, close, sunflower.colours(m))      # facing -y; close: 0 near, 1 a few steps on, 2 far off
"""
import math

import bpy
import numpy as np

UP = np.array([0.0, 0.0, 1.0])
STEM, LEAF, PETAL, DISC, GREEN = 0.0, 1.0, 2.0, 3.0, 4.0


def unit(v):
    return v / max(np.linalg.norm(v), 1e-9)


class Growing:
    """Surfaces as grids of points, so that they bend smoothly; every point carries what its colour needs."""

    def __init__(self):
        self.points, self.corners, self.marks, self.n = [], [], [], 0

    def grid(self, p, kind, a, b, age):
        rows, cols = p.shape[:2]
        i = np.arange(rows * cols).reshape(rows, cols) + self.n
        self.corners.append(np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4))
        self.points.append(p.reshape(-1, 3))
        f = lambda v: np.broadcast_to(v, (rows, cols)).ravel()  # noqa: E731
        self.marks.append(np.stack([f(kind), f(a), f(b), f(age)], -1))
        self.n += rows * cols


def leaf(g, r, root, out, long, close, age):
    """A stalk and a heart-shaped blade: `out` is the way it grows."""
    across = unit(np.cross(UP, out))
    droop, rise = r.uniform(0.25, 1.15), r.uniform(0.15, 0.75)
    stalk = long * r.uniform(0.45, 0.70)
    t = np.linspace(0, 1, (5, 3, 2)[close])[:, None]
    line = root + out * stalk * t + UP * stalk * (rise * t - 0.30 * droop * t**2)
    ring = np.linspace(0, math.tau, (6, 4, 3)[close] + 1)
    w = 0.0042
    g.grid(line[:, None] + w * (np.cos(ring)[None, :, None] * across + np.sin(ring)[None, :, None] * UP), STEM, 0.8, 0.5, age)
    hinge = line[-1]
    n, half = ((15, 5), (8, 3), (4, 1))[close]
    s, q = np.linspace(0, 1, n + 1), np.linspace(-1, 1, 2 * half + 1)
    wide = long * 0.50 * np.sin(np.clip(s * 0.86 + 0.14, 0, 1) * math.pi) ** 0.62 * (1.05 - 0.35 * s)  # broadest near the stalk
    wide[-1] = long * 0.004
    teeth = 1 + (0.055 * np.where(np.arange(n + 1) % 2, 1, -1) if close == 0 else 0) * (s < 0.97)
    bend = droop * 1.5
    angle = rise * 0.7 - bend * s**1.2
    step = long / n
    mid = hinge + np.concatenate([[np.zeros(3)], np.cumsum([out * math.cos(a) * step + UP * math.sin(a) * step for a in angle[1:]], 0)])
    normal = np.stack([-out * math.sin(a) + UP * math.cos(a) for a in angle])
    fold, ruffle, seed = r.uniform(0.05, 0.45), r.uniform(0.04, 0.13), r.uniform(0, 9)
    x = q[None] * wide[:, None] * np.where(np.abs(q[None]) > 0.99, teeth if np.ndim(teeth) == 0 else teeth[:, None], 1)
    lift = np.abs(x) * fold + long * ruffle * np.abs(q[None]) ** 2 * np.sin(s[:, None] * 15 + seed + 2.2 * np.sign(q[None])) * (0.5 + 0.5 * np.sin(s[:, None] * 6 + seed * 2))
    back = np.where(s < 0.12, 1, 0)[:, None] * np.abs(q[None]) * long * 0.12  # the heart's two lobes reach back past the stalk
    twist = r.normal(0, 0.35)
    side = across * math.cos(twist) + UP * math.sin(twist)
    p = mid[:, None] + x[..., None] * side + lift[..., None] * normal[:, None] - back[..., None] * out
    g.grid(p, LEAF, q[None] * 0.5 + 0.5, s[:, None], age)


def plant(r, close, stage=None):
    g = Growing()
    stage = r.choice(5, p=(0.09, 0.13, 0.50, 0.18, 0.10)) if stage is None else stage  # shut, opening, open, late, over
    tall = r.uniform(1.30, 1.74)
    lean = r.normal(0, 0.055, 2)
    hang = (0.0, 0.05, 0.12, 0.30, 0.62)[stage] * r.uniform(0.7, 1.3)  # how far the neck has bent over
    askew = r.normal(0, 0.45)
    front = np.array([math.sin(askew), -math.cos(askew), 0.0])
    t = np.linspace(0, 1, (16, 9, 5)[close])
    neck = np.clip((t - 0.86) / 0.14, 0, 1) ** 1.6
    spine = np.stack([lean[0] * t**2 * 1.5, lean[1] * t**2 * 1.5, tall * (t - 0.05 * neck * hang * 2)], -1) + front * (neck * (0.05 + 0.10 * hang))[:, None]
    ring = np.linspace(0, math.tau, (9, 6, 4)[close] + 1)
    thick = 0.0175 - 0.0065 * t
    g.grid(spine[:, None] + thick[:, None, None] * np.stack([np.cos(ring), np.sin(ring), 0 * ring], -1)[None], STEM, 0.4, t[:, None], 0.0)
    count = (int(r.integers(13, 18)), 12, 7)[close]
    for k in range(count):
        at = 0.14 + 0.80 * (k + r.uniform(0.2, 0.8)) / count
        turn = k * 2.39996 + r.normal(0, 0.3)
        i = at * (len(t) - 1)
        root = spine[int(i)] + (spine[min(int(i) + 1, len(t) - 1)] - spine[int(i)]) * (i % 1)
        long = r.uniform(0.15, 0.29) * (1.20 - 0.85 * max(at - 0.5, 0)) * (1 if close < 2 else 1.25)
        leaf(g, r, root, np.array([math.cos(turn), math.sin(turn), 0.0]), long, close, np.clip(1.1 * max(0.42 - at, 0) / 0.42 + 0.22 * (stage > 2) + r.uniform(0, 0.3), 0, 1))

    # ---- the head
    tilt = r.normal(0.10, 0.15) - hang * 1.35
    look = unit(front * math.cos(tilt) + UP * math.sin(tilt))
    u = unit(np.cross(look, UP))
    v = np.cross(u, look)
    size = r.uniform(0.74, 1.14) * (0.62, 0.86, 1.0, 1.05, 1.05)[stage]
    core, heart = 0.070 * size, spine[-1] + look * 0.040
    ripe = np.clip((0.0, 0.15, 0.50, 0.80, 1.0)[stage] + r.normal(0, 0.10), 0, 1)
    around = lambda a: u * np.cos(a)[..., None] + v * np.sin(a)[..., None]  # noqa: E731
    n, seg = ((12, 40), (5, 18), (2, 9))[close]
    x, a = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, math.tau, seg + 1), indexing="ij")
    dome = (0.004 + 0.020 * ripe) * size * (1 - x**2) - 0.010 * size * np.exp(-((x / 0.35) ** 2)) * (1 - ripe)
    if stage:
        g.grid(heart + around(a) * (x * core)[..., None] + look * dome[..., None], DISC, x * np.cos(a), x * np.sin(a), ripe)
    x, a = np.meshgrid(np.linspace(0, 1, (5, 3, 2)[close]), np.linspace(0, math.tau, seg + 1), indexing="ij")
    g.grid(heart - look * 0.036 * size * (1 - x[..., None] ** 2) ** 0.5 + around(a) * (core * 1.10 * x)[..., None], GREEN, 0.5, 0.5, ripe)  # its green back

    def strap(a, long, wide, open_, kind, bow, curl, tone):
        """A petal or a green bract: grooved, narrow at its foot, pointed; `open_`: 0 folded over the disc, 1 flat out, above 1 thrown back."""
        rows = (8, 5, 3)[close]
        s, q = np.linspace(0, 1, rows + 1), np.linspace(-1, 1, (5, 3, 2)[close])
        away = u * math.cos(a) + v * math.sin(a)
        angle = (1 - open_) * 1.45 + bow * s + curl * np.sin(s * 3 + tone * 9) * 0.35
        run = np.concatenate([[np.zeros(3)], np.cumsum([(away * math.cos(k) + look * math.sin(k)) * long / rows for k in angle[1:]], 0)])
        lay = np.stack([-away * math.sin(k) + look * math.cos(k) for k in angle])
        turn = curl * s * 1.3
        side = np.cross(look, away)[None] * np.cos(turn)[:, None] + lay * np.sin(turn)[:, None]
        shape = wide * np.clip(np.sin(np.clip(s * 0.80 + 0.17, 0, 1) * math.pi), 0, 1) ** 0.75
        shape[-1] = wide * 0.02
        groove = -np.cos(q * math.pi * 1.5) * 0.10 + 0.30 * q**2
        root = heart + away * core * 0.95 - look * 0.003
        g.grid(root + run[:, None] + (q[None] * shape[:, None])[..., None] * side[:, None] + (groove[None] * shape[:, None])[..., None] * lay[:, None], kind, s[:, None], q[None] * 0.5 + 0.5, tone)

    layers = 2 if close < 2 else 1
    number = (int(r.integers(17, 23)), 15, 12)[close]
    open_ = (0.10, 0.62, 0.98, 1.02, 0.85)[stage]
    for layer in range(layers):
        for k in range(number):
            if r.uniform() < (0, 0, 0.03, 0.16, 0.55)[stage]:
                continue  # fallen
            a = (k + layer * 0.5 + r.normal(0, 0.16)) * math.tau / number
            long = r.uniform(0.058, 0.094) * size * (0.75 if stage == 0 else 1.0)
            limp = (0.0, 0.05, 0.10, 0.75, 1.5)[stage]
            strap(a, long, r.uniform(0.010, 0.0155) * size * (1, 1.15, 1.7)[close], open_ + 0.10 * layer + r.normal(0, 0.10), PETAL, -limp * r.uniform(0.3, 1.3) + r.normal(0.05, 0.22), r.normal(0, 0.35 + 0.5 * limp), np.clip(r.uniform(0, 0.5) + 0.5 * (stage > 2), 0, 1))
    for k in range((18, 11, 6)[close]):
        strap((k + r.normal(0, 0.2)) * math.tau / (18, 11, 6)[close], r.uniform(0.034, 0.056) * size * (1.35 if stage == 0 else 1), 0.0125 * size * (1, 1.2, 1.8)[close], (0.12, 0.7, 1.12, 1.2, 1.1)[stage] + r.normal(0, 0.1), GREEN, 0.0, r.normal(0, 0.3), 0.0)
    return np.concatenate(g.points), np.concatenate(g.corners), np.concatenate(g.marks)


def colours(m):
    p = m.Paint("sunflowers")
    kind = p.sum("DIVIDE", p.number("kind"), 4.0)
    is_ = lambda k: p.sum("LESS_THAN", p.sum("ABSOLUTE", p.sum("SUBTRACT", kind, k / 4)), 0.1)  # noqa: E731
    a, b, age, own = p.number("a"), p.number("b"), p.number("age"), p.node("ShaderNodeObjectInfo").outputs["Random"]
    here = p.node("ShaderNodeTexCoord").outputs["Object"]
    rough, spots = p.node("ShaderNodeTexNoise", here, None, 70.0, 6.0).outputs[0], p.node("ShaderNodeTexNoise", here, None, 17.0, 5.0).outputs[0]
    # leaf: a pale midrib, ribs that leave it slantwise, a net between them, yellowing from the edge in
    off = p.sum("ABSOLUTE", p.sum("SUBTRACT", a, 0.5))  # 0 at the midrib, 0.5 at the edge
    slant = p.sum("FRACT", p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", b, p.sum("MULTIPLY", off, 0.95)), 6.5), 4.0))
    ribs = p.sum("MAXIMUM", p.ramp(off, (0.012, 1.0), (0.040, 0.0)), p.sum("MULTIPLY", p.ramp(p.sum("ABSOLUTE", p.sum("SUBTRACT", slant, 0.5)), (0.03, 1.0), (0.10, 0.0)), p.ramp(off, (0.25, 0.85), (0.48, 0.2))))
    net = p.ramp(p.node("ShaderNodeTexVoronoi", here, None, 95.0, feature="DISTANCE_TO_EDGE").outputs[0], (0.0, 1.0), (0.10, 0.0))
    leaf_ = p.mix(p.ramp(p.sum("ADD", spots, p.sum("MULTIPLY", own, 0.2)), (0.35, 0.0), (0.75, 1.0)), (0.036, 0.082, 0.018, 1), (0.082, 0.142, 0.030, 1))
    leaf_ = p.mix(p.sum("MULTIPLY", net, 0.30), leaf_, (0.100, 0.165, 0.050, 1))
    leaf_ = p.mix(p.sum("MULTIPLY", ribs, 0.75), leaf_, (0.200, 0.260, 0.105, 1))
    tired = p.sum("ADD", age, p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", spots, 0.5), 1.3), p.sum("MULTIPLY", off, 0.5)))
    leaf_ = p.mix(p.ramp(tired, (0.70, 0.0), (1.05, 0.9)), leaf_, (0.260, 0.215, 0.040, 1))
    leaf_ = p.mix(p.ramp(tired, (1.02, 0.0), (1.20, 1.0)), leaf_, (0.105, 0.062, 0.026, 1))
    leaf_ = p.mix(p.node("ShaderNodeNewGeometry").outputs["Backfacing"], leaf_, p.mix(0.5, leaf_, (0.120, 0.165, 0.070, 1)))
    # petal: deep gold at the foot, lines along it, browner when it goes
    lines = p.node("ShaderNodeTexNoise", p.node("ShaderNodeCombineXYZ", p.sum("MULTIPLY", a, 1.5), p.sum("MULTIPLY", b, 14.0), p.sum("MULTIPLY", age, 40.0)).outputs[0], None, 1.0, 3.0).outputs[0]
    petal = p.mix(p.ramp(a, (0.0, 0.0), (0.55, 1.0)), (0.70, 0.260, 0.006, 1), p.mix(rough, (0.80, 0.470, 0.010, 1), (0.88, 0.600, 0.030, 1)))
    petal = p.mix(1.0, petal, p.ramp(lines, (0.35, (0.70, 0.62, 0.55)), (0.62, (1.06, 1.06, 1.04))), "MULTIPLY")
    petal = p.mix(p.ramp(p.sum("ADD", p.sum("MULTIPLY", age, 0.7), p.sum("MULTIPLY", a, 0.5)), (0.72, 0.0), (1.15, 0.8)), petal, (0.300, 0.140, 0.028, 1))
    # disc: green buds in the middle, a ring of florets that wanders inward as it ripens, brown seed behind it
    far = p.sum("SQRT", p.sum("ADD", p.sum("MULTIPLY", a, a), p.sum("MULTIPLY", b, b)))
    seeds = p.node("ShaderNodeTexVoronoi", p.node("ShaderNodeCombineXYZ", a, b, own).outputs[0], None, 26.0).outputs["Distance"]
    ring = p.sum("ADD", far, p.sum("SUBTRACT", p.sum("MULTIPLY", age, 1.15), 0.80))  # below 0 not yet, 0 to 0.25 in flower, above over
    disc = p.ramp(p.sum("MULTIPLY", p.sum("ADD", ring, 0.8), 0.5), (0.20, (0.110, 0.120, 0.024)), (0.38, (0.075, 0.060, 0.014)), (0.43, (0.300, 0.150, 0.012)), (0.50, (0.190, 0.075, 0.010)), (0.56, (0.050, 0.020, 0.007)), (0.80, (0.026, 0.013, 0.007)))
    disc = p.mix(1.0, disc, p.ramp(seeds, (0.05, 1.8), (0.5, 0.35)), "MULTIPLY")
    stem = p.mix(rough, (0.075, 0.110, 0.034, 1), (0.150, 0.180, 0.075, 1))
    c = p.mix(is_(LEAF), stem, leaf_)
    c = p.mix(is_(PETAL), c, petal)
    c = p.mix(is_(DISC), c, disc)
    c = p.mix(is_(GREEN), c, p.mix(rough, (0.060, 0.105, 0.026, 1), (0.120, 0.170, 0.052, 1)))
    c = p.tone(c, p.sum("ADD", 0.493, p.sum("MULTIPLY", own, 0.014)), 1.0, p.sum("ADD", 0.80, p.sum("MULTIPLY", own, 0.38)))
    p.put(c, p.body.inputs["Base Color"])
    p.put(p.mix(is_(LEAF), 0.70, p.ramp(rough, (0.3, 0.48), (0.7, 0.72))), p.body.inputs["Roughness"])
    p.body.inputs["Specular IOR Level"].default_value = 0.3
    skin = p.node("ShaderNodeBump", 0.55)
    skin.inputs["Distance"].default_value = 0.004
    height = p.sum("SUBTRACT", p.sum("MULTIPLY", rough, 0.6), p.sum("ADD", p.sum("MULTIPLY", ribs, 1.2), p.sum("MULTIPLY", net, 0.45)))
    p.put(p.mix(is_(DISC), p.mix(is_(LEAF), p.sum("MULTIPLY", rough, 0.5), height), p.sum("MULTIPLY", p.sum("SUBTRACT", 0.6, seeds), 2.4)), skin.inputs["Height"])
    p.put(skin.outputs[0], p.body.inputs["Normal"])
    through = p.sum("MULTIPLY", 0.42, p.sum("MAXIMUM", is_(LEAF), is_(PETAL)))
    p.put(p.node("ShaderNodeMixShader", through, p.body.outputs[0], p.node("ShaderNodeBsdfTranslucent", p.tone(c, 0.49, 1.1, 1.25)).outputs[0]).outputs[0], p.end)
    return p.m


def plants(m, close, material, count=9, along=1, apart=0.30):
    """Meshes of one plant, or of `along` of them standing in a row (x), for far off."""
    made = []
    for seed in range(count):
        r = np.random.default_rng(seed * 10 + close)
        points, corners, marks, n = [], [], [], 0
        for k in range(along):
            p, c, w = plant(r, close)
            points.append(p * r.normal(1, 0.05) + [(k - (along - 1) / 2) * apart, r.normal(0, 0.04), 0]), corners.append(c + n), marks.append(w)
            n += len(p)
        points, corners, marks = np.concatenate(points), np.concatenate(corners), np.concatenate(marks)
        o = bpy.data.meshes.new(f"sunflower {close}")
        m.fill(o, points, corners.ravel(), np.arange(0, corners.size, 4))
        for j, key in enumerate(("kind", "a", "b", "age")):
            o.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", marks[:, j].astype("f4"))
        o.update(calc_edges=True)
        o.materials.append(material)
        made.append(bpy.data.objects.new(o.name, o))
    print("sunflowers", close, len(corners), "faces", flush=True)
    return made
