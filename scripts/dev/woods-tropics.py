"""What grows in a rainforest, made leaf by leaf for the Woods places: elephant ears, bananas, heliconias, palms, lianas and
trees on buttress roots. Leaves are pleated, torn and old at the edges as real ones are, and the sun comes through them.
Used by the scene scripts beside woods-trees.py and woods-flowers.py: `tropics.trees, tropics.flowers = trees, flowers`.
"""
import math

import bpy
import numpy as np

trees = flowers = None  # set by the scene

GREEN = np.array([0.062, 0.118, 0.018])


def skin(name="great leaf", through=0.42, sheen=0.5):
    """What great leaves are made of: flowers.silk, and on it fine veins side by side, dust and mould in patches, brown spots, and
    a shine that is broken where the leaf is old. The veins run where the mesh says (its UV: across them, and out from the rib)."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = flowers.silk(name, through, sheen)
    if name != "great leaf":
        return m
    t = m.node_tree
    new, link = t.nodes.new, t.links.new
    paint = next(n for n in t.nodes if n.type == "ATTRIBUTE")
    skin_, glow, lift = (next(n for n in t.nodes if n.type == k) for k in ("BSDF_PRINCIPLED", "BSDF_TRANSLUCENT", "BUMP"))

    def maths(way, a, b=None, c=None):
        n = new("ShaderNodeMath")
        n.operation = way
        for i, v in enumerate((a, b, c)):
            if v is not None:
                link(v, n.inputs[i]) if hasattr(v, "links") else setattr(n.inputs[i], "default_value", v)
        return n.outputs[0]

    def cloud(scale, detail, source, low, high):
        n, r = new("ShaderNodeTexNoise"), new("ShaderNodeMapRange")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, detail
        link(source, n.inputs["Vector"])
        r.inputs[1].default_value, r.inputs[2].default_value = low, high
        link(n.outputs[0], r.inputs[0])
        return r.outputs[0]

    lies, place, where = new("ShaderNodeUVMap"), new("ShaderNodeSeparateXYZ"), new("ShaderNodeTexCoord")
    link(lies.outputs[0], place.inputs[0])
    on = maths("GREATER_THAN", place.outputs[0], -5.0)
    wobble = maths("MULTIPLY", cloud(9, 2, where.outputs["Object"], 0.3, 0.7), 0.35)
    across = maths("ADD", place.outputs[0], wobble)
    def ribs(often, sharp):
        return maths("MULTIPLY", maths("POWER", maths("SUBTRACT", 1.0, maths("ABSOLUTE", maths("SINE", maths("MULTIPLY", across, math.pi * often)))), sharp), on)

    vein = maths("MAXIMUM", ribs(2, 5.0), maths("MULTIPLY", ribs(8, 2.0), 0.45))
    patch, spot, dust = cloud(14, 5, where.outputs["Object"], 0.42, 0.72), cloud(75, 3, where.outputs["Object"], 0.66, 0.72), cloud(210, 4, where.outputs["Object"], 0.4, 0.75)

    def mixed(first, colour, much, way="MIX"):
        n = new("ShaderNodeMix")
        n.data_type, n.blend_type = "RGBA", way
        a, b = [i for i in n.inputs if i.type == "RGBA"][:2]
        link(first, a)
        b.default_value = (*colour, 1)
        link(much, n.inputs[0]) if hasattr(much, "links") else setattr(n.inputs[0], "default_value", much)
        return next(o for o in n.outputs if o.type == "RGBA")

    c = mixed(paint.outputs["Color"], (0.13, 0.20, 0.055), maths("MULTIPLY", vein, 0.62))
    c = mixed(c, (0.62, 0.70, 0.55), maths("MULTIPLY", patch, 0.55), "MULTIPLY")
    c = mixed(c, (0.17, 0.17, 0.10), maths("MULTIPLY", dust, maths("MULTIPLY", patch, 0.20)))
    c = mixed(c, (0.10, 0.055, 0.02), maths("MULTIPLY", spot, maths("MULTIPLY", patch, 0.85)))
    each, own = new("ShaderNodeObjectInfo"), new("ShaderNodeHueSaturation")
    tone = new("ShaderNodeMapRange")
    tone.inputs[3].default_value, tone.inputs[4].default_value = 0.472, 0.525
    link(each.outputs["Random"], tone.inputs[0])
    link(tone.outputs[0], own.inputs["Hue"])
    much = maths("FRACT", maths("MULTIPLY", each.outputs["Random"], 7.31))
    link(maths("ADD", maths("MULTIPLY", much, 0.75), 0.55), own.inputs["Value"])
    link(maths("SUBTRACT", 1.05, maths("MULTIPLY", much, 0.25)), own.inputs["Saturation"])
    link(c, own.inputs["Color"])
    c = own.outputs[0]
    sunny = mixed(c, (2.3, 1.95, 0.80), 1.0, "MULTIPLY")
    sunny = mixed(sunny, (0.22, 0.30, 0.25), maths("MULTIPLY", vein, 0.9), "MULTIPLY")
    sunny = mixed(sunny, (0.45, 0.40, 0.30), maths("MULTIPLY", patch, 0.6), "MULTIPLY")
    for n, colour in ((skin_, c), (glow, sunny)):
        for l in list(n.inputs[0].links):
            t.links.remove(l)
        link(colour, n.inputs[0])
    skin_.inputs["Specular IOR Level"].default_value = 0.38
    for l in list(lift.inputs["Height"].links):
        t.links.remove(l)
    link(maths("ADD", maths("MULTIPLY", vein, -1.0), maths("MULTIPLY", dust, 0.35)), lift.inputs["Height"])
    lift.inputs["Strength"].default_value, lift.inputs["Distance"].default_value = 0.9, 0.0030
    link(maths("ADD", maths("MULTIPLY", patch, 0.28), maths("ADD", maths("MULTIPLY", dust, 0.15), 0.34)), skin_.inputs["Roughness"])
    return m


def wet(share=1.0):
    """Rain on everything green: a film of water that mirrors the sky, broken where it has run off in beads."""
    for m in list(bpy.data.materials):
        if not m.use_nodes or "bark" in m.name or "ground" in m.name:
            continue
        t = m.node_tree
        for skin in [n for n in t.nodes if n.type == "BSDF_PRINCIPLED"]:
            where, beads, film = (t.nodes.new("ShaderNode" + n) for n in ("TexCoord", "TexNoise", "MapRange"))
            beads.inputs["Scale"].default_value, beads.inputs["Detail"].default_value = 26, 5
            film.inputs[1].default_value, film.inputs[2].default_value = 0.40, 0.62
            film.inputs[3].default_value, film.inputs[4].default_value = share * 0.15, share
            t.links.new(where.outputs["Object"], beads.inputs["Vector"])
            t.links.new(beads.outputs[0], film.inputs[0])
            t.links.new(film.outputs[0], skin.inputs["Coat Weight"])
            skin.inputs["Coat Roughness"].default_value, skin.inputs["Coat IOR"].default_value = 0.12, 1.5


def worn(r, points, torn):
    """What wind and insects do to a leaf, a grid of points from its foot to its tip: slits that open toward the edge, the
    strips between them hanging each its own way, and small round holes. Gives the points and which of its faces are left."""
    rows, columns = points.shape[:2]
    down, over = np.meshgrid(np.arange(rows, dtype=float), np.arange(columns, dtype=float), indexing="ij")
    gone = np.zeros((rows, columns), bool)  # points inside a hole
    long, wide = (np.linalg.norm(points[1:] - points[:-1], axis=-1).sum(0).max(), np.linalg.norm(points[:, 1:] - points[:, :-1], axis=-1).sum(1).max())
    for _ in range(r.poisson(2.2)):
        at, out, size = r.uniform(0.12, 0.92) * rows, r.uniform(0.04, 0.96) * columns, r.uniform(0.010, 0.028) * (1.8 if r.uniform() < 0.2 else 1)
        a, b = (down - at) * long / rows, (over - out) * wide / columns
        round_, a0, b0 = np.arctan2(b, a), *r.uniform(0, 6, 2)
        ring = size * (1 + 0.28 * np.sin(2 * round_ + a0) + 0.16 * np.sin(5 * round_ + b0))
        far = np.hypot(a, b) / ring
        inside = far < 1
        gone |= inside
        push = np.where(inside, 1 / np.maximum(far, 0.05), 1.0)
        down, over = at + (down - at) * push, out + (over - out) * push
    down, over = np.clip(down, 0, rows - 1), np.clip(over, 0, columns - 1)
    i, j = np.minimum(down.astype(int), rows - 2), np.minimum(over.astype(int), columns - 2)
    f, g = (down - i)[..., None], (over - j)[..., None]
    points = (points[i, j] * (1 - f) + points[i + 1, j] * f) * (1 - g) + (points[i, j + 1] * (1 - f) + points[i + 1, j + 1] * f) * g
    keep = ~(gone[:-1, :-1] & gone[1:, :-1] & gone[:-1, 1:] & gone[1:, 1:])
    half = (columns - 1) / 2
    for edge in (0, 1):
        slits = np.sort(r.choice(np.arange(rows // 8, int(rows * 0.93)), min(r.poisson(torn / 2), rows // 6), replace=False))
        slits = [k for n, k in enumerate(slits) if n == 0 or k - slits[n - 1] > 2]
        hang = np.zeros(rows)
        for a, b in zip([0, *slits], [*slits, rows - 1], strict=True):
            hang[a + (a > 0) : b + 1] = r.normal(0, 0.05) if a and b < rows - 1 else 0
        reach = np.abs(np.arange(columns) - half) / half * ((np.arange(columns) > half) == bool(edge))
        points[..., 2] += (hang[:, None] - np.abs(hang[:, None]) * 0.8) * np.clip(reach - 0.25, 0, 1) ** 1.5 * wide
        for k in slits:
            deep = r.uniform(0.15, 0.85) ** 0.8  # how far in from the edge it goes
            open_ = np.clip((reach - (1 - deep)) / deep, 0, 1)
            cut = reach[:-1] + reach[1:] > 2 * (1 - deep)
            keep[k] &= ~cut
            middle = (points[k] + points[k + 1]) / 2
            apart = np.clip(0.03 + r.uniform(0.3, 2.4) * open_, 0, 1.9)[:, None]
            inside = (reach > 1 - deep - 1.5 / half)[:, None]
            points[k], points[k + 1] = (np.where(inside, middle + (p - middle) * apart, p) for p in (points[k].copy(), points[k + 1].copy()))
    return points.reshape(-1, 3), keep.reshape(-1)


def leaf(r, long, wide, shape="long", bend=0.9, rise=0.5, tone=GREEN, torn=0.0, pleats=30, rows=54):
    """One great leaf from its stalk outward along y, its face up: `long` as a banana's, or `ear`: heart-shaped, its
    stalk fixed inside the edge. `rise` is how steeply it starts, `bend` how far it arches over, both in radians."""
    rows, columns = (96, 40) if shape == "ear" else (rows, 34)
    t, v = np.meshgrid(np.linspace(0, 1, rows), np.linspace(-1, 1, columns), indexing="ij")
    side = np.abs(v)
    if shape == "ear":
        s = t * 1.28 - 0.28
        half = np.where(s < 0, 0.80 * np.sqrt(np.clip(1 - (s / 0.285) ** 2, 0, 1)) ** 0.8, 0.80 * np.clip(1 - s, 0, 1) ** 0.62 * (1 + 0.42 * s))
        gap = np.where(s < 0, 0.20 * np.clip(-s / 0.28, 0, 1) ** 0.6, 0)
        x = np.sign(v) * (gap * half + half * (1 - gap) * side) * wide / 2
        phase = (s - 0.55 * side) * 9.0 / 1.28
    else:
        s = t
        half = np.sin(np.pi / 2 * np.clip(t * 5.5, 0, 1)) ** 0.8 * np.clip(1 - t**2.8, 0, 1) ** 0.8 * (0.92 + 0.10 * np.sin(np.pi * t))
        x = v * half * wide / 2
        phase = (t + 0.10 * side) * pleats
    ribs = np.abs(np.sin(np.pi * phase)) ** (0.32 if shape == "ear" else 0.5)
    turn = rise - bend * np.clip(s, 0, 1) ** 1.25
    step = np.gradient(s, axis=0) * long
    y, z = np.cumsum(step * np.cos(turn), 0), np.cumsum(step * np.sin(turn), 0)
    zero = np.abs(s[:, 0]).argmin()
    y, z = y - y[zero], z - z[zero]
    fold = r.uniform(0.10, 0.45) * np.abs(x) - r.uniform(0.0, 0.9) * x**2 / wide
    wave = wide * 0.035 * side**2 * np.sin(t * r.uniform(14, 24) + np.sign(v) * r.uniform(0, 3)) + wide * (0.028 if shape == "ear" else 0.010) * ribs * np.minimum(side * 6, 1)
    up = fold + wave
    points = np.stack([x, y - up * np.sin(turn), z + up * np.cos(turn)], -1).reshape(-1, 3)
    faces = flowers.sheet_of(rows, columns)
    row, column = np.divmod(faces[:, 0], columns)
    keep = np.ones(len(faces), bool)
    if shape == "ear":
        keep &= ~((column == columns // 2 - 1) & (s[row, 0] < -0.012))
    points, more = worn(r, points.reshape(rows, columns, 3), torn if shape != "ear" else 0.5)
    keep &= more
    tone = np.array(tone) * r.uniform(0.75, 1.3) * (1 + r.normal(0, 0.06, 3))
    paint = tone * ((0.55 + 0.45 * ribs) * (0.9 + 0.12 * np.sin(phase * 40)) if shape == "ear" else 0.78 + 0.34 * ribs)[..., None]
    if shape == "ear":  # pale veins running out to the edge
        paint = paint + (np.array([0.17, 0.23, 0.07]) - paint) * (np.clip(1 - ribs * 2.6, 0, 1) * 0.6)[..., None]
    paint = paint + (np.array([0.20, 0.26, 0.08]) - paint) * (np.exp(-((side / 0.075) ** 2)) * 0.75)[..., None]
    old = np.clip((side - r.uniform(0.85, 1.25)) * 6 + np.clip(t - r.uniform(0.86, 1.2), 0, 1) * 6 + 0.5 * np.sin(t * 40 + v * 9), 0, 1)[..., None]
    paint = paint + (np.array([0.20, 0.13, 0.04]) - paint) * old * 0.8
    lies = np.stack([phase + 40 * (v > 0), side], -1).reshape(-1, 2)  # where each point is among its veins
    return points, faces[keep], np.clip(paint, 0.004, 0.9).reshape(-1, 3), lies


def toward(way, lift=0.0):
    """The turn that takes a leaf grown along y to a heading (radians) on the ground, tipped up by `lift`."""
    c, s, a, b = math.cos(way), math.sin(way), math.cos(lift), math.sin(lift)
    out = np.array([c * a, s * a, b])
    face = np.array([-c * b, -s * b, a])
    return np.stack([np.cross(out, face), out, face])


def stalk(points, wide, tone=(0.09, 0.15, 0.035), sides=7):
    points = np.asarray(points, float)
    v, f, _ = trees.tube(points, np.asarray(wide, float), sides, 1.0)
    return v, f, tone


def sheathed(r, foot, top, thick):
    """A banana's stem: leaf sheaths wrapped over one another, each paler at its foot and brown and dry where it ends, with a rag hanging here and there."""
    n, sides, tall = 90, 14, np.linalg.norm(top - foot)
    line = arch(foot, top, 0, n)
    line[:, :2] += np.cumsum(r.normal(0, thick * 0.012, (n, 2)), 0)
    ends = np.sort(r.uniform(0, 1, max(3, int(tall * r.uniform(3, 5)))))
    parts, tone = [], np.array([0.075, 0.105, 0.026]) * r.uniform(0.7, 1.2)
    t = np.linspace(0, 1, n)
    last = np.array([ends[ends <= x].max(initial=-0.1) for x in t])
    into = np.clip((t - last) * tall / 0.35, 0, 1)
    wide = thick * (1.25 - 0.55 * t) * (0.93 + 0.12 * np.clip(1 - into, 0, 1) * (last < 0) + 0.10 * into)
    v, f, _ = trees.tube(line, wide, sides, 1.0)
    ring = len(v) // n
    around, along = np.tile(np.linspace(0, 2 * np.pi, ring), n), np.repeat(np.arange(n), ring)
    dry = np.clip((into[along] - 0.72 + 0.16 * np.sin(around * 2 + last[along] * 50)) * 5, 0, 1)[:, None]
    paint = tone * (0.55 + 0.6 * into[along] + 0.10 * np.sin(around * 5 + last[along] * 90))[:, None]
    paint = paint + (np.array([0.085, 0.050, 0.024]) * r.uniform(0.7, 1.3) - paint) * dry
    parts.append((v, f, np.clip(paint, 0.004, 0.9)))
    for x in ends[r.uniform(size=len(ends)) < 0.6]:  # rags of old sheath
        way, long = r.uniform(0, 6.28), r.uniform(0.10, 0.35) * min(1, tall)
        p, g, _, on = leaf(r, long, long * 0.22, "long", r.uniform(1.4, 2.4), 0.6, torn=2, pleats=9, rows=26)
        start = foot + (top - foot) * x + np.array([math.cos(way), math.sin(way), 0]) * thick * 0.9
        parts.append((start + p @ toward(way), g, np.array([0.085, 0.052, 0.027]) * r.uniform(0.6, 1.3), on))
    return parts


def arch(a, b, up=0.3, n=9):
    t = np.linspace(0, 1, n)[:, None]
    a, b = np.asarray(a, float), np.asarray(b, float)
    return a + (b - a) * t + np.array([0, 0, 1.0]) * up * np.sin(np.pi * t) * np.linalg.norm(b - a)


def ears(r, kinds=5, high=(0.7, 1.5)):
    """Elephant ears: great hearts on long stalks, hanging a little."""
    made = []
    for k in range(kinds):
        parts, turn = [], r.uniform(0, 6)
        for i in range(int(r.integers(5, 10))):
            way, tall = turn + i * 2.4, r.uniform(*high) * (0.55 + 0.45 * r.uniform())
            top = np.array([math.cos(way) * tall * 0.42, math.sin(way) * tall * 0.42, tall])
            parts.append(stalk(arch((0.05 * math.cos(way), 0.05 * math.sin(way), -0.05), top, 0.10), np.linspace(0.022, 0.009, 9)))
            long = tall * r.uniform(0.40, 0.66)
            dead = i > 4 and r.uniform() < 0.4
            p, f, c, on = leaf(r, long, long * r.uniform(0.82, 1.0), "ear", r.uniform(0.3, 1.1) + 0.9 * dead, r.uniform(-1.0, -0.1) - 0.5 * dead, np.array([0.095, 0.070, 0.038]) if dead else GREEN * r.uniform(0.7, 1.35), torn=0.8)
            parts.append((top + p @ toward(way + r.normal(0, 0.3)), f, c, on))
        made.append(flowers.painted(f"ears {k}", parts, skin()))
    return made


def bananas(r, kinds=4, stem=(1.2, 2.6), long=(1.7, 2.7), red=False):
    """Bananas; or with `red`, heliconias: smaller, with upright spikes of scarlet boats."""
    made = []
    for k in range(kinds):
        parts = []
        for one in range(int(r.integers(3, 6)) if red else 1):
            foot = np.array([*(r.normal(0, 0.22, 2) if red else (0, 0)), 0.0])
            tall, turn, thick = r.uniform(*stem), r.uniform(0, 6), 0.028 if red else 0.085
            top = foot + [r.normal(0, 0.05) * tall, r.normal(0, 0.05) * tall, tall]
            parts += sheathed(r, foot - [0, 0, 0.1], top, thick)
            for i in range(int(r.integers(4, 6)) if red else int(r.integers(6, 10))):
                way, young, size = turn + i * 2.4 + r.normal(0, 0.2), r.uniform(), r.uniform(*long)
                start = top - [0, 0, 0.12 * i * (0.6 if red else 1)]
                lift = 1.25 - 0.13 * i + 0.2 * young + r.normal(0, 0.12) - (0.7 if i > 5 else 0)
                end = start + np.array([math.cos(way) * math.cos(lift), math.sin(way) * math.cos(lift), math.sin(lift)]) * size * 0.22
                parts.append(stalk(arch(start, end, 0.02, 5), np.linspace(thick * 0.42, thick * 0.22, 5)))
                p, f, c, on = leaf(r, size, size * r.uniform(0.22, 0.28), "long", r.uniform(1.1, 2.0), lift - 0.1, np.array([0.105, 0.078, 0.042]) if i > 5 and r.uniform() < 0.5 else GREEN * [1.15, 1.1, 1] * r.uniform(0.7, 1.35), torn=6 if red else 18, pleats=46, rows=110)
                parts.append((end + p @ toward(way), f, c, on))
            if red and one < 3:
                parts += spike(r, top, tall)
        made.append(flowers.painted(f"{'heliconia' if red else 'banana'} {k}", parts, skin()))
    return made


def spike(r, foot, tall):
    """A heliconia's flower: scarlet boats to left and right of a zigzag stem, edged with yellow."""
    parts, way, at = [], r.uniform(0, 6), np.array(foot, float)
    n, age, big = int(r.integers(4, 12)), r.uniform(), r.uniform(0.7, 1.25)  # one just opening, one nearly over
    own = np.array([0.34, 0.026, 0.026]) * r.uniform(0.55, 1.15) + np.array([0.05, 0.035, 0.0]) * r.uniform()
    for i in range(n):
        side = 1 if i % 2 else -1
        size = 0.17 * big * (1 - 0.60 * i / n) * r.uniform(0.75, 1.15)
        way += r.normal(0, 0.14)
        out = np.array([math.cos(way) * side, math.sin(way) * side, 0.75 + 0.05 * i])
        t, v = np.meshgrid(np.linspace(0, 1, 12), np.linspace(-1, 1, 9), indexing="ij")
        half = 0.17 * np.sin(np.pi * np.clip(t * 0.93 + 0.05, 0, 1)) ** 0.6
        p = np.stack([v * half, t + 0 * v, 0.24 * np.abs(v) ** 1.3 * np.sin(np.pi * np.clip(t + 0.05, 0, 1)) + 0.12 * t**2], -1).reshape(-1, 3) * size
        edge = np.clip((np.abs(v) - 0.72) * 4, 0, 1)[..., None]
        deep = own * r.uniform(0.75, 1.2) * (0.35 + 0.80 * t + 0.13 * np.sin(v * 21) + 0.10 * np.sin(t * 9 + i))[..., None]
        paint = deep * (1 - edge) + np.array([0.46, 0.27, 0.05]) * edge * r.uniform(0.6, 1.1)
        foot_ = np.clip(1 - t * 3.2, 0, 1)[..., None] * 0.55
        paint = paint * (1 - foot_) + np.array([0.24, 0.21, 0.04]) * foot_  # greenish yellow where it leaves the stem
        gone = np.clip((age - 0.55) * 2.6 - i / n + 0.35 * np.sin(t * 8 + v * 4 + i), 0, 1)[..., None]
        paint = paint * (1 - gone) + np.array([0.075, 0.042, 0.022]) * gone
        tip = np.clip((t - 0.80) * 5, 0, 1)[..., None]
        paint = paint * (1 - tip * 0.7) + np.array([0.16, 0.20, 0.04]) * tip * 0.7
        out /= np.linalg.norm(out)
        face = np.array([0, 0, 1.0]) - out * out[2]
        face /= np.linalg.norm(face)
        parts.append((at + p @ np.stack([np.cross(out, face), out, face]), flowers.sheet_of(12, 9), paint.reshape(-1, 3)))
        step = np.array([0.012 * math.cos(way) * side, 0.012 * math.sin(way) * side, 0.052 * (1 - 0.4 * i / n)])
        parts.append(stalk(arch(at, at + step, 0, 3), np.full(3, 0.009), (0.55, 0.05, 0.03)))
        at = at + step
    return parts


def palms(r, kinds=4, trunk=(0.0, 0.0), long=(1.6, 2.8), fronds=(9, 16)):
    """Feather palms, each leaflet its own folded strip; without a trunk they stand as bushes under the trees."""
    made = []
    for k in range(kinds):
        parts, high, turn = [], r.uniform(*trunk), r.uniform(0, 6)
        if high > 0.3:
            t = np.linspace(0, 1, 60)
            parts.append(stalk(np.stack([0.12 * high * t**2 * math.cos(turn), 0.12 * high * t**2 * math.sin(turn), high * t - 0.1], -1), (0.085 - 0.02 * t) * (1 + 0.05 * np.sin(t * high * 38)), (0.17, 0.15, 0.115), 14))
            crown = parts[-1][0][-1] * 0 + np.array([0.12 * high * math.cos(turn), 0.12 * high * math.sin(turn), high - 0.12])
        else:
            crown = np.zeros(3)
        n = int(r.integers(*fronds))
        for i in range(n):
            way, size = turn + i * 2.4 + r.normal(0, 0.15), r.uniform(*long)
            lift, bow = 1.35 - 1.25 * (i / n) + r.normal(0, 0.1), r.uniform(0.9, 1.7)
            t = np.linspace(0, 1, 40)
            angle = lift - bow * t**1.4
            y, z = np.cumsum(np.cos(angle)) * size / 40, np.cumsum(np.sin(angle)) * size / 40
            line = crown + np.stack([math.cos(way) * y, math.sin(way) * y, z], -1)
            parts.append(stalk(line, np.linspace(0.014, 0.002, 40) * size / 2, (0.12, 0.17, 0.05), 5))
            tone = GREEN * r.uniform(0.8, 1.35) * (1 + r.normal(0, 0.06, 3))
            dry = i > n - 4 and r.uniform() < 0.35  # only the lowest hang dead
            for j in range(int(24 * size)):
                at = 0.17 + 0.83 * (j + 0.5) / int(24 * size)
                here = np.array([np.interp(at, t, line[:, c]) for c in range(3)])
                ahead = np.array([np.interp(min(at + 0.03, 1), t, line[:, c]) for c in range(3)]) - np.array([np.interp(at - 0.03, t, line[:, c]) for c in range(3)])
                ahead /= np.linalg.norm(ahead)
                cross = np.cross(ahead, [0, 0, 1.0])
                cross /= np.linalg.norm(cross) + 1e-9
                up = np.cross(cross, ahead)
                span = size * 0.24 * math.sin(math.pi * min(at * 0.86 + 0.08, 1)) ** 0.6 * r.uniform(0.9, 1.1)
                for side in (-1, 1):
                    if r.uniform() < 0.05:
                        continue
                    q, v = np.meshgrid(np.linspace(0, 1, 6), np.linspace(-1, 1, 3), indexing="ij")
                    out = cross * side * 0.82 + ahead * 0.55 + up * r.normal(0.12, 0.17) + ahead * r.normal(0, 0.13)
                    out /= np.linalg.norm(out)
                    width = span * 0.040 * np.sin(np.pi * np.clip(q * 0.93 + 0.07, 0, 1)) ** 0.5
                    p = here + (q * span)[..., None] * out + (v * width)[..., None] * ahead + (np.abs(v) * width * 0.7 - 0.42 * span * q**2)[..., None] * np.array([0, 0, 1.0])
                    c = np.array([0.115, 0.090, 0.055]) if dry else tone * r.uniform(0.85, 1.15)
                    end = np.clip((q - r.uniform(0.70, 1.15)) * 5, 0, 1).reshape(-1, 1)
                    parts.append((p.reshape(-1, 3), flowers.sheet_of(6, 3), c * (1 - end) + np.array([0.135, 0.120, 0.045]) * end))
        made.append(flowers.painted(f"palm {k}", parts, skin()))
        print("palm", k, len(made[-1].data.polygons), "faces", flush=True)
    return made


def buttressed(name, radius, high, bark, across, seed, fins=6, out=2.2, up=2.6, deep=0.04, around=700, along=700):
    """A rainforest giant: a straight trunk that stands on thin walls of root running out over the ground."""
    r = np.random.default_rng(seed + 70)
    a, h = np.linspace(0, math.tau, around + 1), np.concatenate([np.linspace(-0.8, 0, 14, endpoint=False), np.geomspace(0.03, high, along)])
    H, A = np.meshgrid(h, a, indexing="ij")
    wide = radius * (1 - 0.35 * np.maximum(H, 0) / high) * (1 + 0.03 * np.sin(3 * A + r.uniform(0, 6) + 0.1 * H) + 0.02 * np.sin(5 * A + r.uniform(0, 6)))
    for k in range(fins):
        way = (k + r.uniform(-0.25, 0.25)) * math.tau / fins
        far, tall = out * r.uniform(0.55, 1.25), up * r.uniform(0.6, 1.35)
        off = np.angle(np.exp(1j * (A - way - 0.10 * np.sin(H * 1.3 + k) - 0.12 * np.sin(k * 5.0))))
        reach = far * np.clip(1 - np.maximum(H, 0) / tall, 0, 1) ** 2.1
        thin = 0.055 + 0.10 * np.clip(np.maximum(H, 0) / tall, 0, 1)
        wide = np.maximum(wide, radius * 0.9 + (reach + 0.25 * radius * np.clip(1 - H / (tall * 2.2), 0, 1)) * np.exp(-np.abs(off / thin) ** 1.5))
    u, v = A * radius + 0.05 * np.sin(H * 0.7), H / 1.15 + 0.06 * np.sin(A * 3 + seed)
    u = u * max(1, round(math.tau * radius / across)) * across / (math.tau * radius)
    wide = wide + trees.woods.relief(bark.name.split(".")[0], u, v, across, 3) * deep
    i = np.arange(H.size).reshape(H.shape)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    o = trees.woods.quads(name, np.stack([np.cos(A) * wide, np.sin(A) * wide, H], -1).reshape(-1, 3), faces, np.stack([u, v], -1).reshape(-1, 2))
    o.data.materials.append(bark)
    bpy.context.scene.collection.objects.unlink(o)
    return o


def lianas(r, lines, bark, twisted=0.4):
    """Climbers: (from, to, how far they sag, thickness) each; some are two wound together."""
    made = []
    for a, b, sag, thick in lines:
        t = np.linspace(0, 1, 90)[:, None]
        a, b = np.asarray(a, float), np.asarray(b, float)
        line = a + (b - a) * t - np.array([0, 0, 1.0]) * sag * 4 * t * (1 - t)
        drift = np.cumsum(r.normal(0, 0.012, (90, 3)), 0)
        line = line + (drift - t * drift[-1]) + 0.05 * np.sin(t * r.uniform(9, 20) + r.uniform(0, 6, 3))
        for one in range(2 if r.uniform() < twisted else 1):
            turn = t[:, 0] * np.linalg.norm(b - a) * 5 + one * math.pi
            wound = line + thick * 1.1 * np.stack([np.cos(turn), np.sin(turn), 0 * turn], -1) * (1 if twisted and one else 0.4)
            made.append(trees.tube(wound, thick * (1 + 0.10 * np.sin(t[:, 0] * 70 + one)) * r.uniform(0.7, 1.1), 10, 0.5))
    start = np.cumsum([0] + [len(t[0]) for t in made[:-1]])
    o = trees.woods.quads("lianas", np.concatenate([t[0] for t in made]), np.concatenate([t[1] + s for t, s in zip(made, start)]), np.concatenate([t[2] for t in made]))
    o.data.materials.append(bark)
    return o


def culms(r, leaf, kinds=8, high=(12.0, 17.0), thick=(0.042, 0.066)):
    """Bamboo: tall jointed canes, green or gone yellow, with a white bloom under every joint, bending at the top under
    sprays of narrow leaves (`leaf` as a sheet for trees.fallen)."""
    made, cane = [], skin("bamboo cane", 0.0, 0.55)
    for k in range(kinds):
        tall, wide, way = r.uniform(*high), r.uniform(*thick), r.uniform(0, math.tau)
        old = r.uniform() ** 2
        lean, bow = r.uniform(0.0, 0.05), r.uniform(0.05, 0.17)
        rise = [0.0]
        while rise[-1] < tall:  # joints stand close at the foot, far apart in the middle
            rise.append(rise[-1] + min(0.09 + 0.045 * len(rise), 0.36) * r.uniform(0.94, 1.06))
        h, ring, where = [-0.15], [1.0], [0.5]
        for a, b in zip(rise[:-1], rise[1:]):
            for s, w in ((0.0, 1.10), (0.012, 1.09), (0.03, 0.99), (0.10, 0.985), (0.35, 0.985), (0.65, 0.985), (0.88, 0.99), (0.955, 0.995), (0.985, 1.05)):
                h.append(a + (b - a) * s)
                ring.append(w)
                where.append(s)
        h, ring, where = map(np.array, (h, ring, where))
        t = np.clip(h / tall, 0, 1.05)
        off = tall * (lean * t + bow * t**3.2)
        line = np.stack([off * math.cos(way), off * math.sin(way), h - tall * 0.25 * bow * t**4], -1)
        radius = wide * np.clip(1 - t**1.7 * 0.93, 0.05, 1) * ring
        v, f, _ = trees.tube(line, radius, 20, 1.0)
        side = v.shape[0] // len(h)
        base = np.array([0.105, 0.175, 0.040]) * (1 - old) + np.array([0.33, 0.27, 0.085]) * old
        tone = base * (1 + 0.10 * np.sin(h * 2.1 + k))[:, None]
        tone = np.where((where[:, None] > 0.8) & (where[:, None] < 0.98), tone * 0.55 + np.array([0.30, 0.33, 0.27]) * 0.45, tone)
        tone = np.where((where[:, None] >= 0.98) | (where[:, None] < 0.02), tone * 0.55, tone)
        around = np.tile(np.linspace(0, math.tau, side), len(h))
        streak = 1 + 0.10 * np.sin(around * 5 + np.repeat(h, side) * 0.8 + k) + 0.06 * np.sin(around * 13 + 1) + r.normal(0, 0.03, len(v))
        blotch = np.clip(np.sin(around * 2 + np.repeat(h, side) * 3.1) + np.sin(np.repeat(h, side) * 7.3 + around * 3) - 1.1, 0, 1)[:, None]
        paint = np.repeat(tone, side, 0) * streak[:, None]
        paint = paint + (np.array([0.20, 0.19, 0.13]) - paint) * blotch * 0.5
        parts, blades = [(v, f, np.clip(paint, 0.01, 0.9))], []
        for j, a in enumerate(rise):
            share = a / tall
            if share < 0.38 or share > 0.99 or r.uniform() < 0.15:
                continue
            here = np.array([np.interp(a, h, line[:, c]) for c in range(3)])
            for one in range(2):
                turn = way + j * math.pi + one * 0.9 + r.normal(0, 0.35)
                long = (0.5 + 1.5 * math.sin(math.pi * min((share - 0.34) * 1.35, 1)) ** 0.8) * r.uniform(0.6, 1.15)
                s = np.linspace(0, 1, 9)
                reach, up = long * (0.80 * s), long * (0.62 * s - 0.75 * s**2.3)
                twig = here + np.stack([reach * math.cos(turn), reach * math.sin(turn), up], -1)
                parts.append(stalk(twig, np.linspace(0.006, 0.0015, 9), base * 0.9, 5))
                for q in np.linspace(0.18, 1.0, int(9 * long) + 3):
                    at = np.array([np.interp(q, s, twig[:, c]) for c in range(3)])
                    fan = turn + r.normal(0, 0.8)
                    for _ in range(int(r.integers(3, 7))):
                        flat, uv, tris = leaf[0][r.integers(len(leaf[0]))]
                        out = np.array([math.cos(fan + r.normal(0, 0.55)), math.sin(fan + r.normal(0, 0.55)), r.normal(-0.55, 0.35)])
                        out /= np.linalg.norm(out)
                        face = np.array([0, 0, 1.0]) + r.normal(0, 0.35, 3)
                        face -= out * (face @ out)
                        face /= np.linalg.norm(face)
                        blades.append((at + r.normal(0, 0.02, 3) + trees.bent(flat * [0.75, 1], r, 0.6) * r.uniform(0.6, 1.15) @ np.stack([np.cross(out, face), out, face]), uv, tris, r.uniform(size=3)))
        made.append(trees.joined(f"culm {k}", [flowers.painted(f"cane {k}", parts, cane), trees.surface_of(f"bamboo leaves {k}", blades, leaf[1])]))
        print("culm", k, round(tall, 1), "m,", len(blades), "leaves", flush=True)
    return made


def drapes(r, kinds=8, long=(0.10, 0.42), tone=(0.115, 0.135, 0.030)):
    """Moss that hangs from a branch in curtains, grown along z: many fine strands, tangled, golden where they are thin.
    Laid on the undersides of boughs with trees.clothe(..., toward=(0, 0, -1))."""
    made = []
    for k in range(kinds):
        parts, whole, wide = [], r.uniform(*long), r.uniform(0.05, 0.11)
        for _ in range(130):
            foot = np.array([*(r.normal(0, wide, 2)), -0.02])
            size = whole * r.uniform(0.25, 1.0) * math.exp(-(np.linalg.norm(foot[:2]) / wide / 2.2) ** 2)
            t = np.linspace(0, 1, 7)
            line = foot + np.stack([0.02 * np.sin(t * 7 + r.uniform(0, 6)) * t, 0.02 * np.sin(t * 6 + r.uniform(0, 6)) * t, size * t], -1) - np.array([foot[0], foot[1], 0]) * (0.55 * t[:, None])
            colour = np.array(tone) * r.uniform(0.55, 1.5) * (1 + r.normal(0, 0.08, 3))
            parts.append(stalk(line, np.array([1.0, 0.95, 0.9, 0.8, 0.65, 0.45, 0.15]) * r.uniform(0.0012, 0.0026), colour, 4))
            for _ in range(int(size * 60)):  # short side shoots make it soft
                at = np.array([np.interp(q := r.uniform(0.05, 0.95), t, line[:, c]) for c in range(3)])
                out = r.normal(0, 1, 3) * [1, 1, 0.5] + [0, 0, 0.6]
                end = at + out / np.linalg.norm(out) * r.uniform(0.008, 0.022) * (1.2 - q)
                parts.append(stalk(np.array([at, end]), np.array([0.0010, 0.0004]), colour * 1.15, 3))
        made.append(flowers.painted(f"drape {k}", parts, skin("hanging moss", 0.45, 0.1)))
    print("drapes", kinds, len(made[0].data.polygons), "faces each", flush=True)
    return made
