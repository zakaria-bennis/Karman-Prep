"""Flowers for the Woods places, made petal by petal: rhododendrons as they stand among redwoods in May, and the blossom of
wild cherries and plums. Each petal is thin enough for the sun to come through, and no two flowers are alike.
Used by the scene scripts beside woods-trees.py, which hands itself over: `flowers.trees = trees`.
"""
import math

import bpy
import numpy as np

trees = None  # woods-trees.py, set by the scene


def silk(name, through=0.55, sheen=0.35):
    """What petals are made of: painted point by point, half the light passing through, with fine veins."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    new, link = t.nodes.new, t.links.new
    own, veins, lift, skin, glow, mix = (new("ShaderNode" + n) for n in ("Attribute", "TexNoise", "Bump", "BsdfPrincipled", "BsdfTranslucent", "MixShader"))
    own.attribute_name = "paint"
    veins.inputs["Scale"].default_value, veins.inputs["Detail"].default_value = 900, 2
    lift.inputs["Strength"].default_value, lift.inputs["Distance"].default_value = 0.25, 0.0004
    link(veins.outputs[0], lift.inputs["Height"])
    link(lift.outputs[0], skin.inputs["Normal"])
    link(own.outputs["Color"], skin.inputs["Base Color"])
    link(own.outputs["Color"], glow.inputs[0])
    skin.inputs["Roughness"].default_value, skin.inputs["Specular IOR Level"].default_value = 0.55, sheen
    mix.inputs[0].default_value = through
    link(skin.outputs[0], mix.inputs[1])
    link(glow.outputs[0], mix.inputs[2])
    link(mix.outputs[0], next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL").inputs["Surface"])
    return m


def sheet_of(rows, columns, closed=False):
    """The faces of a grid of points."""
    i = np.arange(rows * columns).reshape(rows, columns)
    if closed:
        i = np.concatenate([i, i[:, :1]], 1)
    return np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)


def painted(name, parts, material):
    """One mesh from many (points, faces, paint[, where each point lies on its leaf: along its veins, and out from the middle])."""
    start = np.cumsum([0] + [len(p[0]) for p in parts[:-1]])
    o = trees.woods.quads(name, np.concatenate([p[0] for p in parts]), np.concatenate([p[1] + s for p, s in zip(parts, start)]))
    paint = np.concatenate([np.broadcast_to(p[2], (len(p[0]), 3)) for p in parts])
    o.data.attributes.new("paint", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[paint, np.ones(len(paint))].astype("f4").ravel())
    layer = o.data.uv_layers.new(name="UVMap")
    if any(len(p) > 3 for p in parts):
        lies = np.concatenate([p[3] if len(p) > 3 else np.full((len(p[0]), 2), -9.0) for p in parts])
        faces = np.concatenate([p[1] + s for p, s in zip(parts, start)])
        layer.data.foreach_set("uv", lies[faces.ravel()].astype("f4").ravel())
    o.data.materials.append(material)
    bpy.context.scene.collection.objects.unlink(o)
    return o


def frame(d, r):
    """Three directions at right angles, the last along d."""
    d = d / (np.linalg.norm(d) + 1e-9)
    a = np.cross(d, r.normal(0, 1, 3))
    a /= np.linalg.norm(a) + 1e-9
    return np.stack([a, np.cross(d, a), d])


def threads(r, count, long, base, colour, tip, spread=0.35, up=0.15):
    """Stamens: fine threads, each with a grain at its end."""
    made = []
    for k in range(count):
        a, s = r.uniform(0, 6.3), r.uniform(0.7, 1.1) * long
        lean = spread * r.uniform(0.3, 1)
        t = np.linspace(0, 1, 4)[:, None]
        line = np.array([[0, 0, base]]) + t * s * np.array([[math.cos(a) * lean, math.sin(a) * lean, 1.0]]) + t**2 * s * np.array([[up, 0, 0]])
        v, f, _ = trees.tube(line, np.array([1, 0.9, 0.8, 0.7]) * long * 0.014, 3, 1.0)
        made.append((v, f, colour))
        v, f, _ = trees.tube(line[-1] + np.linspace(-0.5, 0.5, 3)[:, None] * long * 0.09 * np.array([[0.7, 0.2, 0.6]]), np.array([0.3, 1, 0.3]) * long * 0.034, 4, 1.0)
        made.append((v, f, tip))
    return made


def funnel(r, wide=0.055, pink=(0.72, 0.17, 0.38)):
    """A rhododendron's flower: five ruffled lobes grown together into a funnel, darker on the back, freckled on the upper one."""
    rows, columns = 9, 45
    t, a = np.meshgrid(np.linspace(0, 1, rows), np.linspace(0, math.tau, columns, endpoint=False), indexing="ij")
    lobe = np.abs(np.sin(a * 2.5))  # nought between two lobes, one down the middle of each
    reach = 0.66 + 0.34 * lobe**0.55 + 0.03 * np.sin(a * 1 + r.uniform(0, 6))
    s = t * reach
    open_ = r.uniform(0.75, 1.1)
    out = wide / 2 * (0.10 + 0.30 * s + 0.72 * open_ * s**2.6)
    high = wide * (0.78 * s - 0.30 * open_ * s**3.5)
    ruffle = s**3 * wide * (0.05 * np.sin(a * 15 + r.uniform(0, 6)) + 0.035 * np.sin(a * 23 + r.uniform(0, 6)))
    points = np.stack([out * np.cos(a), out * np.sin(a), high + ruffle], -1).reshape(-1, 3)
    pink = np.array(pink) * r.uniform(0.8, 1.15) * (1 + r.normal(0, 0.05, 3))
    pale = np.array([0.86, 0.55, 0.68])
    mix = np.clip(0.75 * (1 - s) + 0.45 * lobe * (1 - s) + 0.1 * np.sin(a * 40), 0, 0.8)[..., None]
    paint = pink * (1 - mix) + pale * mix
    freckle = (np.cos(a - 0.63) > 0.86) & (s > 0.3) & (s < 0.72) & (r.uniform(size=s.shape) < 0.55)
    paint = np.where(freckle[..., None], np.array([0.42, 0.20, 0.07]), paint).reshape(-1, 3)
    return [(points, sheet_of(rows, columns, True), np.clip(paint, 0, 0.92))] + threads(r, 8, wide * 0.72, wide * 0.05, (0.82, 0.5, 0.6), (0.5, 0.32, 0.16), 0.22, 0.2)


def saucer(r, wide=0.028, blush=0.35, petals=5, pale=(0.88, 0.80, 0.82), rich=(0.80, 0.36, 0.48)):
    """The flower of a cherry or a plum: five round petals with a nick at the end, hollowed, and a brush of stamens."""
    made, cup = [], r.uniform(0.05, 0.75)
    white, pink = np.array(pale), np.array(rich)
    tone = np.clip(blush + r.normal(0, 0.12), 0, 1)
    for k in range(petals):
        t, v = np.meshgrid(np.linspace(0, 1, 6), np.linspace(-1, 1, 7), indexing="ij")
        half = 0.36 * np.sin(np.pi * np.clip(t * 0.86 + 0.06, 0, 1)) ** 0.7 * r.uniform(0.9, 1.1)
        long = t * (1 - 0.10 * np.exp(-((v / 0.22) ** 2)) * t**4) * r.uniform(0.92, 1.06)
        x = v * half
        z = cup * long**1.4 * 0.62 + 0.42 * x**2 + 0.05 * np.sin(v * 5 + t * 4 + r.uniform(0, 6)) * t
        turn = k * math.tau / petals + r.normal(0, 0.07)
        y = 0.09 + long * 0.9
        p = np.stack([x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn), z + 0.012 * (k % 2)], -1).reshape(-1, 3) * wide / 2
        deep = np.clip(tone * (0.35 + 0.65 * (1 - t) ** 2 + 0.35 * t**3), 0, 1)[..., None]
        made.append((p, sheet_of(6, 7), (white * (1 - deep) + pink * deep).reshape(-1, 3)))
    cone, f, _ = trees.tube(np.array([[0, 0, -0.30], [0, 0, -0.12], [0, 0, 0.03]]) * wide / 2, np.array([0.05, 0.13, 0.17]) * wide / 2, 6, 1.0)
    made.append((cone, f, (0.22, 0.10, 0.06)))
    return made + threads(r, 14, wide * 0.30, 0, (0.86, 0.72, 0.72), (0.62, 0.40, 0.08), 0.75, 0.0)


def placed(parts, at, d, r, size=1.0):
    turn = frame(np.asarray(d, float), r)
    return [(at + p * size @ turn, f, c) for p, f, c in parts]


def rhododendrons(r, leaf, kinds=3, high=(2.0, 3.2), bloom=0.5, bark=(0.13, 0.085, 0.06)):
    """Whole bushes: crooked bare stems, a wheel of long leaves at every tip, and on many a dome of flowers. `leaf` as a
    sheet for trees.fallen."""
    found, green, _ = leaf
    petal, wood = silk("rhododendron"), bpy.data.materials.new("rhododendron wood")
    wood.use_nodes = True
    wood.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*bark, 1)
    wood.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.85
    flowers, made = [funnel(r) for _ in range(14)], []
    for k in range(kinds):
        tall, tips, tubes = r.uniform(*high), [], []

        def grow(p, d, long, wide, level):
            line, at, d = [p], p, d
            for _ in range(7):
                d = d + r.normal(0, 0.2, 3) + [0, 0, 0.10]
                d = d / np.linalg.norm(d)
                at = at + d * long / 7
                line.append(at)
            tubes.append(trees.tube(np.array(line), np.linspace(wide, wide * 0.6, 8), 8 - 2 * level, 1.0))
            if level == 3:
                tips.append((at, d))
                return
            for _ in range(int(r.integers(2, 5))):
                side = d + r.normal(0, 0.62, 3)
                grow(at, side / np.linalg.norm(side), long * r.uniform(0.45, 0.8), wide * 0.6, level + 1)

        for _ in range(int(r.integers(4, 7))):
            a = r.uniform(0, 6.3)
            grow(np.array([0.12 * math.cos(a), 0.12 * math.sin(a), -0.1]), np.array([math.cos(a) * 0.55, math.sin(a) * 0.55, 0.9]), tall * r.uniform(0.32, 0.5), 0.022, 0)
        blades, silk_ = [], []
        for at, d in tips:
            turn, blooms = frame(d + [0, 0, 0.5], r), r.uniform() < bloom
            for w in range(2):
                for j in range(int(r.integers(6, 10))):
                    a, droop = j * 2.4 + r.normal(0, 0.2), r.uniform(-0.55, 0.25) - 0.25 * w
                    out = turn[0] * math.cos(a) + turn[1] * math.sin(a) + turn[2] * droop
                    out /= np.linalg.norm(out)
                    face = turn[2] - out * (turn[2] @ out) + r.normal(0, 0.1, 3)
                    face /= np.linalg.norm(face)
                    flat, uv, tris = found[r.integers(len(found))]
                    v = trees.bent(flat * [0.72, 1], r, 0.7) * r.uniform(0.7, 1.15)
                    blades.append((at - turn[2] * (0.012 + 0.05 * w) + v @ np.stack([np.cross(out, face), out, face]), uv, tris, r.uniform(size=3)))
            if blooms:
                many, young = int(r.integers(9, 17)), r.uniform()
                for j in range(many):
                    z = 1 - 0.95 * (j + 0.5) / many
                    a, flat_ = j * 2.4, math.sqrt(1 - z * z)
                    way = turn[0] * math.cos(a) * flat_ + turn[1] * math.sin(a) * flat_ + turn[2] * (z + 0.15)
                    foot, base = at + turn[2] * 0.012, at + turn[2] * 0.02 + way * 0.032
                    v, f, _ = trees.tube(np.linspace(foot, base, 3), np.full(3, 0.0011), 3, 1.0)
                    silk_.append((v, f, (0.30, 0.22, 0.10)))
                    silk_ += placed(flowers[r.integers(14)], base, way + r.normal(0, 0.12, 3), r, r.uniform(0.85, 1.1) * (0.55 if young < 0.15 else 1))
        start = np.cumsum([0] + [len(t[0]) for t in tubes[:-1]])
        stems = trees.woods.quads("stems", np.concatenate([t[0] for t in tubes]), np.concatenate([t[1] + s for t, s in zip(tubes, start)]))
        stems.data.uv_layers.new(name="UVMap")
        stems.data.materials.append(wood)
        bpy.context.scene.collection.objects.unlink(stems)
        parts = [stems, trees.surface_of("blades", blades, green)] + ([painted("petals", silk_, petal)] if silk_ else [])
        made.append(trees.joined(f"rhododendron {k}", parts))
        print("rhododendron", k, len(tips), "tips,", len(made[-1].data.polygons), "faces", flush=True)
    return made


def shoots(r, kinds=8, long=0.26, blush=0.35, wide=0.030, leaf=None):
    """Twigs of cherry or plum in full flower, grown along z: a bunch of four to seven at every spur, buds at the end, and
    here and there a first small leaf (`leaf` as a sheet for trees.fallen)."""
    petal, made = bpy.data.materials.get("blossom") or silk("blossom", 0.5, 0.25), []
    for k in range(kinds):
        parts, blades = [], []
        tone, full = blush * r.uniform(0.55, 1.35), r.uniform(0.45, 1.0)  # one twig is days ahead of the next
        bow = r.normal(0, 0.16, 2)
        path = lambda t: np.array([bow[0] * t * t, bow[1] * t * t, t]) * long  # noqa: B023, E731
        v, f, _ = trees.tube(np.array([path(t) for t in np.linspace(-0.1, 1, 6)]), np.linspace(0.0032, 0.0014, 6), 5, 1.0)
        parts.append((v, f, (0.12, 0.07, 0.055)))
        for i in range(int(r.integers(6, 9))):
            t = (i + r.uniform(0.2, 0.8)) / 8.5
            at, a = path(t), i * 2.4 + r.normal(0, 0.3)
            out = np.array([math.cos(a), math.sin(a), 0.35])
            for _ in range(max(1, int(r.integers(4, 8) * full))):
                d = out + r.normal(0, 0.55, 3)
                d /= np.linalg.norm(d)
                stalk = r.uniform(0.012, 0.030)
                v, f, _ = trees.tube(np.array([at, at + d * stalk * 0.5, at + d * stalk]), np.full(3, 0.0008), 3, 1.0)
                parts.append((v, f, (0.20, 0.24, 0.07)))
                face = d + r.normal(0, 0.35, 3)
                parts += placed(saucer(r, wide * r.uniform(0.75, 1.1), tone * r.uniform(0.7, 1.4)), at + d * (stalk + 0.004), face, r, 0.45 if r.uniform() < 0.35 - 0.3 * full else 1)
            for _ in range(int(r.integers(0, 4)) if leaf else 0):
                flat, uv, tris = leaf[0][r.integers(len(leaf[0]))]
                blades.append((at + trees.bent(flat, r, 1.2) * r.uniform(0.5, 1) @ frame(out + [0, 0, 0.8], r)[[0, 2, 1]], uv, tris, r.uniform(size=3)))
        whole = [painted(f"shoot {k}", parts, petal)] + ([trees.surface_of(f"shoot leaves {k}", blades, leaf[1])] if blades else [])
        made.append(trees.joined(f"shoot {k}", whole))
    print("shoots", kinds, len(made[0].data.polygons), "faces each", flush=True)
    return made


def shed(r, blush=0.35, kinds=6):
    """Single petals, as they lie in the grass."""
    petal, made = bpy.data.materials["blossom"], []
    for k in range(kinds):
        p, f, c = saucer(r, 0.030, blush)[0]
        made.append(painted(f"petal {k}", [(p - p.mean(0), f, c)], petal))
    return made


def grown(name, objects, points, ways, sizes, r):
    """One of the objects on every point, its z along the way given there, turned about it at random."""
    o = trees.woods.kit.scatter(name, objects, points, np.asarray(sizes, float), [1] * len(objects), 0.0)
    ways = ways / (np.linalg.norm(ways, axis=1, keepdims=True) + 1e-9)
    b, c, s = np.arccos(np.clip(ways[:, 2], -1, 1)), np.arctan2(ways[:, 1], ways[:, 0]), r.uniform(0, math.tau, len(ways))
    cb, sb, cc, sc, cs, ss = np.cos(b), np.sin(b), np.cos(c), np.sin(c), np.cos(s), np.sin(s)
    # Rz(c) Ry(b) Rz(s), written as the three turns Blender wants
    turn = np.stack([np.arctan2(sb * ss, cb), np.arcsin(np.clip(sb * cs, -1, 1)), np.arctan2(sc * cb * cs + cc * ss, cc * cb * cs - sc * ss)], -1)
    o.data.attributes["turn"].data.foreach_set("vector", turn.astype("f4").ravel())
    return o


def bell(r, long=0.017, blue=(0.17, 0.16, 0.52)):
    """One flower of a bluebell, hanging along -z: a narrow tube whose six tips curl back."""
    rows, columns = 8, 18
    t, a = np.meshgrid(np.linspace(0, 1, rows), np.linspace(0, math.tau, columns, endpoint=False), indexing="ij")
    tip = 0.5 + 0.5 * np.cos(a * 6)
    s = t * (0.80 + 0.20 * tip)
    wide = long * (0.12 + 0.16 * np.minimum(s * 4, 1) + 0.05 * s) + long * 0.55 * np.maximum(s - 0.74, 0) ** 1.0 * tip * 1.6
    down = long * (s - 1.5 * np.maximum(s - 0.86, 0))
    points = np.stack([wide * np.cos(a), wide * np.sin(a), -down], -1).reshape(-1, 3)
    vein = 0.86 + 0.14 * np.cos(a * 6 + math.pi)
    paint = np.array(blue) * r.uniform(0.85, 1.15) * (vein * (0.8 + 0.45 * t))[..., None]
    return [(points, sheet_of(rows, columns, True), np.clip(paint.reshape(-1, 3), 0, 0.9))]


def panicles(r, kinds=8, mauve=(0.30, 0.19, 0.55), long=0.24):
    """Jacaranda in flower, grown along z: a loose cone of thirty nodding trumpets, five lobes each, no two of one tone; buds at the tip."""
    petal, made = bpy.data.materials.get("jacaranda") or silk("jacaranda", 0.5, 0.25), []
    for k in range(kinds):
        parts, tall = [], long * r.uniform(0.8, 1.25)
        bow = r.normal(0, 0.10, 2)
        stem = np.array([[bow[0] * t * t * tall, bow[1] * t * t * tall, t * tall] for t in np.linspace(-0.15, 1, 7)])
        v, f, _ = trees.tube(stem, np.linspace(0.0034, 0.0012, 7), 5, 1.0)
        parts.append((v, f, (0.16, 0.13, 0.08)))
        n = int(r.integers(26, 40))
        for i in range(n):
            t = (i + 0.5) / n
            at = np.array([bow[0] * t * t * tall, bow[1] * t * t * tall, t * tall])
            a, reach = i * 2.4 + r.normal(0, 0.4), (0.095 * (1 - t) ** 0.8 + 0.018) * r.uniform(0.6, 1.2)
            end = at + np.array([math.cos(a), math.sin(a), 0.35]) * reach
            v, f, _ = trees.tube(np.array([at, (at + end) / 2 + [0, 0, 0.004], end]), np.array([0.0013, 0.0010, 0.0008]), 3, 1.0)
            parts.append((v, f, (0.20, 0.15, 0.12)))
            size = 0.041 * r.uniform(0.8, 1.12) * (1 if t < 0.8 else 0.45)
            u, b = np.meshgrid(np.linspace(0, 1, 7), np.linspace(0, math.tau, 15, endpoint=False), indexing="ij")
            lobe = 0.5 + 0.5 * np.cos(b * 5)
            wide = size * (0.055 + 0.17 * np.clip((u - 0.12) * 2.2, 0, 1) ** 0.8 + (0.30 * np.maximum(u - 0.68, 0) / 0.32 * (0.35 + 0.65 * lobe) if t < 0.8 else 0))
            p = np.stack([wide * np.cos(b), wide * np.sin(b) * 0.85, size * (u - 0.10 * np.maximum(u - 0.8, 0) / 0.2 * (1 - lobe))], -1).reshape(-1, 3)
            p[:, 1] += size * 0.16 * u.ravel() ** 2
            tone = np.array(mauve) * r.uniform(0.75, 1.3) * (1 + r.normal(0, 0.05, 3))
            shade = (0.72 + 0.42 * u + 0.10 * np.cos(b * 5))[..., None]
            d = np.array([math.cos(a), math.sin(a), r.uniform(-0.75, 0.25)])
            parts.append((end + p @ frame(d, r), sheet_of(7, 15, True), np.clip(tone * shade, 0, 0.9).reshape(-1, 3)))
        made.append(painted(f"panicle {k}", parts, petal))
    print("panicles", kinds, len(made[0].data.polygons), "faces each", flush=True)
    return made


def bluebells(r, kinds=6, many=1, wide=0.0, high=(0.20, 0.36), leafy=5, bells=(6, 12), blue=(0.17, 0.16, 0.52)):
    """Bluebells as they grow: arching green stems, all their bells to one side and nodding, over long flat leaves.
    `many` of them within `wide` metres make one object, for further off."""
    petal, blade, made = bpy.data.materials.get("bluebell") or silk("bluebell", 0.4, 0.2), bpy.data.materials.get("bluebell leaf") or silk("bluebell leaf", 0.45, 0.45), []
    # no two alike: most are deep, some lean to pink, some have begun to fade
    ready = [bell(r, blue=np.array(blue) * r.uniform(0.7, 1.25) + pale) for pale in ([0, 0, 0], [0, 0, 0], [0.05, 0, 0], [0.10, 0.02, 0.02], [0.13, 0.12, 0.10]) for _ in range(4)]
    for k in range(kinds):
        parts, green = [], []
        for _ in range(many):
            foot = np.array([*(r.normal(0, 0.45, 2) * wide), 0.0]) if many > 1 else np.zeros(3)
            tall, way = r.uniform(*high) * (r.uniform(0.6, 1) if r.uniform() < 0.3 else 1), r.normal(0.5, 0.9)  # they lean to the light
            hue = int(r.integers(5)) * 4
            over = np.array([math.cos(way), math.sin(way), 0])
            path = lambda t: foot + over * tall * (0.06 * t + 0.20 * t**5) + np.array([0, 0, tall * (t - 0.10 * t**5)])  # noqa: B023, E731
            v, f, _ = trees.tube(np.array([path(t) for t in np.linspace(-0.05, 1, 9)]), np.linspace(0.0024, 0.0010, 9), 5, 1.0)
            parts.append((v, f, (0.12, 0.19, 0.07)))
            count = int(r.integers(*bells))
            for i in range(count):
                t = 0.56 + 0.44 * (i + 1) / count
                at = path(t)
                out = over + 0.55 * np.array([-over[1], over[0], 0]) * r.choice([-1, 1]) * r.uniform(0.3, 1)
                hang = at + out / np.linalg.norm(out) * r.uniform(0.006, 0.014) - [0, 0, 0.004]
                v, f, _ = trees.tube(np.array([at, (at + hang) / 2 + [0, 0, 0.003], hang]), np.full(3, 0.0006), 3, 1.0)
                parts.append((v, f, (0.12, 0.12, 0.30)))
                nod = -(out * r.uniform(0.2, 0.7) + [0, 0, -1])
                parts += placed(ready[hue + r.integers(4)], hang, nod, r, 1.0 - 0.45 * (i / count) ** 2)
            for j in range(leafy):
                a, long, broad = way + j * 1.3 + r.normal(0, 0.4), tall * r.uniform(0.7, 1.15), r.uniform(0.005, 0.009)
                t, side = np.meshgrid(np.linspace(0, 1, 9), np.linspace(-1, 1, 3), indexing="ij")
                reach, rise = long * (0.25 * t + 0.6 * t**2), long * (0.95 * t - 0.80 * t**2.2)
                half = broad * np.sin(np.pi * np.clip(t * 0.9 + 0.1, 0, 1)) ** 0.6 * side
                x, y = reach * math.cos(a) - half * math.sin(a), reach * math.sin(a) + half * math.cos(a)
                p = np.stack([x, y, rise + np.abs(side) * broad * 0.5 - 0.005], -1).reshape(-1, 3) + foot
                tone = np.array([0.075, 0.150, 0.035]) * r.uniform(0.7, 1.3)
                green.append((p, sheet_of(9, 3), tone))
        made.append(trees.joined(f"bluebell {many} {k}", [painted(f"bells {many} {k}", parts, petal), painted(f"straps {many} {k}", green, blade)]))
    print("bluebells", kinds, "x", many, len(made[0].data.polygons), "faces each", flush=True)
    return made


def garlic(r, kinds=6):
    """Wild garlic: a ball of white stars on a bare stem over a few broad leaves."""
    petal, blade, made = silk("garlic", 0.35, 0.2), bpy.data.materials.get("bluebell leaf") or silk("bluebell leaf", 0.45, 0.45), []
    stars = [saucer(r, 0.017, 0.0, 6) for _ in range(4)]
    for k in range(kinds):
        parts, green, tall = [], [], r.uniform(0.18, 0.30)
        top = np.array([*r.normal(0, 0.02, 2), tall])
        v, f, _ = trees.tube(np.array([[0, 0, -0.02], top * [0.4, 0.4, 0.5], top]), np.array([0.002, 0.0017, 0.0014]), 5, 1.0)
        parts.append((v, f, (0.16, 0.26, 0.08)))
        for _ in range(int(r.integers(9, 18))):
            d = r.normal(size=3) + [0, 0, 0.7]
            d /= np.linalg.norm(d)
            parts += placed(stars[r.integers(4)], top + d * 0.021, d, r, r.uniform(0.7, 1.1))
        for j in range(int(r.integers(3, 6))):
            a, long, broad = r.uniform(0, math.tau), r.uniform(0.16, 0.26), r.uniform(0.018, 0.030)
            t, side = np.meshgrid(np.linspace(0, 1, 9), np.linspace(-1, 1, 5), indexing="ij")
            reach, rise = long * (0.30 * t + 0.6 * t**2), long * (0.9 * t - 0.75 * t**2.2)
            half = broad * np.sin(np.pi * np.clip(t * 0.88 + 0.05, 0, 1)) * side
            x, y = reach * math.cos(a) - half * math.sin(a), reach * math.sin(a) + half * math.cos(a)
            green.append((np.stack([x, y, rise + np.abs(side) * broad * 0.4 - 0.005], -1).reshape(-1, 3), sheet_of(9, 5), np.array([0.07, 0.17, 0.03]) * r.uniform(0.75, 1.2)))
        made.append(trees.joined(f"garlic {k}", [painted(f"stars {k}", parts, petal), painted(f"garlic leaves {k}", green, blade)]))
    return made


def pea(r, wide=0.021, violet=(0.30, 0.20, 0.60)):
    """A wisteria's flower, looking along z: a broad pale standard behind, with its yellow mark, two darker wings before it."""
    made, deep = [], np.array(violet) * r.uniform(0.85, 1.15)
    pale = np.array([0.62, 0.54, 0.80])
    t, v = np.meshgrid(np.linspace(0, 1, 6), np.linspace(-1, 1, 7), indexing="ij")
    half = 0.56 * np.sin(np.pi * np.clip(t * 0.82 + 0.10, 0, 1)) ** 0.6
    y, x = t * (1 - 0.10 * np.exp(-((v / 0.25) ** 2)) * t**4), v * half
    z = -0.30 * t**2 - 0.35 * x**2 + 0.12 * t
    mark = np.exp(-(((t - 0.22) / 0.13) ** 2) - (v / 0.35) ** 2)[..., None]
    paint = pale * (0.55 + 0.45 * t[..., None]) + (deep - pale) * (0.25 * np.abs(v[..., None]) + 0.15 * t[..., None])
    made.append((np.stack([x, y, z], -1).reshape(-1, 3) * wide, sheet_of(6, 7), (paint * (1 - mark) + np.array([0.72, 0.66, 0.24]) * mark).reshape(-1, 3)))
    t, v = np.meshgrid(np.linspace(0, 1, 5), np.linspace(-1, 1, 4), indexing="ij")
    for side in (-1, 1):
        x = side * (0.05 + 0.17 * np.sin(np.pi * t * 0.9) + 0.04 * v)
        y, z = 0.06 - 0.22 * t + 0.20 * v * np.sin(np.pi * np.clip(t * 0.85 + 0.12, 0, 1)) ** 0.7, 0.12 + 0.62 * t
        made.append((np.stack([x, y, z], -1).reshape(-1, 3) * wide, sheet_of(5, 4), deep * (0.7 + 0.3 * t.reshape(-1, 1))))
    return made


def chains(r, kinds=9, long=(0.32, 0.62)):
    """Wisteria: long hanging chains of flowers, open above, still in bud at the tip."""
    petal, made, ready = bpy.data.materials.get("wisteria") or silk("wisteria", 0.45, 0.25), [], [pea(r) for _ in range(12)]
    for k in range(kinds):
        whole, sway, parts = r.uniform(*long), r.normal(0, 0.10, 2), []
        path = lambda t: np.array([sway[0] * t * t, sway[1] * t * t, -t]) * whole  # noqa: B023, E731
        v, f, _ = trees.tube(np.array([path(t) for t in np.linspace(0, 1, 9)]), np.linspace(0.0022, 0.0008, 9), 4, 1.0)
        parts.append((v, f, (0.16, 0.20, 0.09)))
        for i in range(int(whole * 165)):
            t = 0.07 + 0.93 * (i + r.uniform()) / (whole * 165)
            a, open_ = i * 2.4 + r.normal(0, 0.3), np.clip((1.02 - t) * 2.2, 0.16, 1)
            out = np.array([math.cos(a), math.sin(a), 0.0])
            stalk = 0.026 * (0.35 + 0.65 * open_) * r.uniform(0.8, 1.2)
            at, end = path(t), path(t) + out * stalk + np.array([0, 0, 0.004 - 0.006 * open_])
            v, f, _ = trees.tube(np.array([at, (at + end) / 2 + [0, 0, 0.003], end]), np.full(3, 0.0006), 3, 1.0)
            parts.append((v, f, (0.26, 0.19, 0.30)))
            z = out + r.normal(0, 0.22, 3)
            z /= np.linalg.norm(z)
            y = np.array([0, 0, 1.0]) - z * z[2]
            y /= np.linalg.norm(y)
            turn, size = np.stack([np.cross(y, z), y, z]), (0.35 + 0.65 * open_) * r.uniform(0.88, 1.12)
            parts += [(end + p * size @ turn, f, c * (0.72 if open_ < 0.5 else 1)) for p, f, c in ready[r.integers(12)]]
        made.append(painted(f"chain {k}", parts, petal))
    print("chains", kinds, len(made[0].data.polygons), "faces each", flush=True)
    return made


def foxgloves(r, leaf, kinds=6, high=(0.8, 1.45), pink=(0.55, 0.16, 0.38)):
    """Foxgloves: a tall stem, long bells down one side of it, open below and still in bud above, and a ring of leaves
    (`leaf` as a sheet for trees.fallen) at the foot."""
    petal, made = bpy.data.materials.get("foxglove") or silk("foxglove", 0.45, 0.3), []
    rows, columns = 9, 20
    t, a = np.meshgrid(np.linspace(0, 1, rows), np.linspace(0, math.tau, columns, endpoint=False), indexing="ij")
    for k in range(kinds):
        tall, way, bow, parts, blades = r.uniform(*high), r.uniform(0, math.tau), r.normal(0, 0.07, 2), [], []
        path = lambda s: np.array([bow[0] * s * s, bow[1] * s * s, s]) * tall  # noqa: B023, E731
        v, f, _ = trees.tube(np.array([path(s) for s in np.linspace(-0.03, 1, 12)]), np.linspace(0.0065, 0.0016, 12), 7, 1.0)
        parts.append((v, f, (0.14, 0.20, 0.08)))
        tone, count = np.array(pink) * r.uniform(0.8, 1.2), int(tall * 30)
        for i in range(count):
            s = 0.42 + 0.57 * (i / count) ** 0.9
            ripe = np.clip((0.97 - s) * 3.2, 0.12, 1)
            round_ = way + r.normal(0, 0.75)
            long = 0.050 * (0.25 + 0.75 * ripe) * r.uniform(0.9, 1.1)
            lip = 0.10 * np.cos(a - math.pi) * t**4
            wide = long * (0.10 + 0.19 * np.minimum(t * 2.6, 1) ** 1.3 + 0.10 * t**5)
            p = np.stack([wide * np.cos(a), wide * np.sin(a), long * (t + lip)], -1).reshape(-1, 3)
            droop = -0.55 if ripe > 0.35 else 0.35
            z = np.array([math.cos(round_), math.sin(round_), droop])
            z /= np.linalg.norm(z)
            x = np.array([0, 0, 1.0]) - z * z[2]
            x /= np.linalg.norm(x)
            turn = np.stack([x, np.cross(z, x), z])
            colour = tone * (0.75 + 0.35 * t[..., None]) + np.array([0.20, 0.22, 0.18]) * np.clip(1 - ripe * 1.4, 0, 1)
            colour = colour + (np.array([0.62, 0.46, 0.55]) - colour) * (0.45 * np.clip(np.cos(a), 0, 1) ** 2)[..., None]
            parts.append((path(s) + z * 0.006 + p @ turn, sheet_of(rows, columns, True), np.clip(colour, 0.02, 0.9).reshape(-1, 3)))
            v, f, _ = trees.tube(np.array([path(s), path(s) + z * 0.012]), np.array([0.0035, 0.0055]), 6, 1.0)
            parts.append((v, f, (0.13, 0.21, 0.07)))
        for i in range(15):
            low, turn_ = 0.36 * max(i - 8, 0) / 7, i * 2.4
            out = np.array([math.cos(turn_), math.sin(turn_), 0.45 + low])
            out /= np.linalg.norm(out)
            face = np.array([0, 0, 1.0]) - out * out[2]
            face /= np.linalg.norm(face)
            flat, uv, tris = leaf[0][r.integers(len(leaf[0]))]
            v = trees.bent(flat * [0.85, 1], r, 0.8) * r.uniform(0.7, 1.15) * (1 - low)
            blades.append((path(low) + v @ np.stack([np.cross(out, face), out, face]), uv, tris, r.uniform(size=3)))
        made.append(trees.joined(f"foxglove {k}", [painted(f"spire {k}", parts, petal), trees.surface_of(f"foxglove leaves {k}", blades, leaf[1])]))
    print("foxgloves", kinds, len(made[0].data.polygons), "faces each", flush=True)
    return made
