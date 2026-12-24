"""Baobabs (Adansonia grandidieri, western Madagascar): a gray column as wide as a room, a little swollen and never quite
round, with folds, scars and pegs in its skin; and only at the very top a flat crown of crooked limbs.

`grow(seed, tall, wide)` gives one Blender object, `tall` metres to where the limbs begin, standing at the origin."""
import importlib
import math

import numpy as np

desert = importlib.import_module("deserts-kit")
quiver = importlib.import_module("deserts-quiver")
poppy = importlib.import_module("deserts-poppy")


def bark():
    import bpy

    if bpy.data.materials.get("baobab bark"):
        return bpy.data.materials["baobab bark"]
    p = desert.Paint("baobab bark")
    spot = p.node("TexCoord").outputs["Object"]

    def cloud(size, scale, detail=6.0):
        n = p.node("TexNoise", p.node("Mapping", spot).outputs[0])
        n.inputs["Vector"].links[0].from_node.inputs["Scale"].default_value = size
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, detail
        return n.outputs[0]

    streaks, patches, fine = cloud((2.2, 2.2, 0.16), 1.0), cloud((0.5, 0.5, 0.35), 1.0), cloud((1, 1, 0.55), 9.0, 9.0)
    skin = p.mix(p.ramp(patches, (0.36, 0.0), (0.64, 1.0)), (0.255, 0.215, 0.185), (0.40, 0.315, 0.255))
    skin = p.mix(1.0, skin, p.ramp(streaks, (0.30, (0.55, 0.53, 0.52)), (0.52, (1.0, 1.0, 1.0)), (0.75, (1.16, 1.12, 1.08))), "MULTIPLY")
    skin = p.mix(1.0, skin, p.ramp(fine, (0.30, 0.55), (0.52, 1.0), (0.7, 1.15)), "MULTIPLY")
    p.put(skin, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.8, 0.25
    p.put(p.bump(fine, 0.05, 1.0, p.bump(p.scan("rock_face_03", "disp", 2.2, 0.3, True), 0.05)), p.body.inputs["Normal"])
    return p.m


def column(r, tall, wide):
    """The trunk: rings of 160 points, folded and dented more toward the foot."""
    around, up = 160, int(tall * 12)
    q, h = np.arange(around) / around * math.tau, np.linspace(0, 1, up)
    dents = desert.soft((up, around), (up / 16, 6), int(r.integers(1e6)))
    folds = desert.soft((up, around), (up / 3, 3.2), int(r.integers(1e6)))
    fine = desert.soft((up, around), (2.2, 1.6), int(r.integers(1e6)))
    shape = 1 + 0.10 * np.sin(h * math.pi) ** 2 + 0.24 * np.exp(-h * tall / 0.8) - 0.20 * h**3
    foot = np.exp(-h * tall / 2.2)[:, None]
    lobes = 0.05 * np.sin(3 * q + r.uniform(0, 6)) + 0.04 * np.sin(5 * q + r.uniform(0, 6)) + foot * 0.07 * np.sin(8 * q + r.uniform(0, 6))
    ring = wide / 2 * (shape[:, None] * (1 + lobes) + 0.018 * dents + (0.020 + 0.03 * foot) * folds + 0.0045 * fine)
    for _ in range(int(r.integers(26, 48))):  # pegs and scars, where bark was cut
        a, b = r.uniform(0, math.tau), r.uniform(0.02, 0.9)
        off = (q - a + math.pi) % math.tau - math.pi
        ring += r.choice([-1, 1]) * r.uniform(0.03, 0.09) * np.exp(-((off * wide / 2 / r.uniform(0.10, 0.28)) ** 2) - (((h[:, None] - b) * tall / r.uniform(0.10, 0.35)) ** 2))
    lean = r.normal(0, 0.012, 2) * tall
    points = np.stack([ring * np.cos(q) + (h**1.5 * lean[0])[:, None], ring * np.sin(q) + (h**1.5 * lean[1])[:, None], np.repeat(h[:, None], around, 1) * tall - 0.2], -1)
    i = np.arange(up * around).reshape(up, around)
    j = np.roll(i, -1, 1)
    return points.reshape(-1, 3), np.stack([i[:-1], j[:-1], j[1:], i[1:]], -1).reshape(-1, 4), np.array([*lean, tall - 0.2]), ring[-1].mean()


def grow(seed=1, tall=13.0, wide=3.0, leafy=1.0):
    import bpy

    r = np.random.default_rng(seed)
    points, faces, top, girth = column(r, tall, wide)
    wood, green = [(points, faces)], poppy.Shape()

    def leaves(at, way):
        for _ in range(int(r.integers(5, 10) * leafy)):
            foot = at + r.normal(0, 0.16, 3)
            tone = np.array((0.105, 0.150, 0.045)) * r.uniform(0.65, 1.45)
            q = r.uniform(0, math.tau)
            for k in range(6):  # a leaf like a hand
                a = q + k / 6 * math.tau
                go = np.array([math.cos(a), math.sin(a), r.uniform(-0.5, 0.35)]) * r.uniform(0.10, 0.17)
                side = np.array([-math.sin(a), math.cos(a), 0]) * 0.026
                green.patch(np.stack([np.stack([foot, foot]), np.stack([foot + go * 0.6 - side, foot + go * 0.6 + side]), np.stack([foot + go, foot + go])]), tone)

    def branch(at, way, thick, long, level):
        steps = 7
        path, on = [at], way / np.linalg.norm(way)
        for _ in range(steps - 1):
            on = on + r.normal(0, 0.17, 3) + [0, 0, 0.035 if level else -0.02]
            on /= np.linalg.norm(on)
            path.append(path[-1] + on * long / (steps - 1))
        path = np.array(path)
        wood.append(quiver.limb(path, thick * np.linspace(1, 0.62, steps)))
        if level >= 3:
            leaves(path[-1], on), leaves(path[-3], on)
        if level == 5:
            return
        for k in range(int(r.choice([2, 3], p=[0.6, 0.4]))):
            turn = r.normal(0, 0.62, 3) * [1, 1, 0.55]
            branch(path[-1] - on * thick * 0.4, on + turn, thick * (0.62 if k == 0 else r.uniform(0.40, 0.56)), long * r.uniform(0.60, 0.85), level + 1)
        if level < 3:  # and one from the middle
            branch(path[3], on + r.normal(0, 0.8, 3) * [1, 1, 0.6], thick * 0.36, long * 0.55, level + 2)

    arms = int(r.integers(7, 11))
    for k in range(arms):
        q = k / arms * math.tau + r.normal(0, 0.25)
        out = np.array([math.cos(q), math.sin(q), r.uniform(0.25, 0.95)])
        branch(top + np.array([math.cos(q), math.sin(q), 0]) * girth * 0.45 - [0, 0, r.uniform(0.1, 1.0)], out, r.uniform(0.24, 0.38) * wide / 3, r.uniform(1.8, 2.8), 0)
    wood.append(quiver.limb(np.stack([top + [0, 0, d] for d in (-0.6, 0.0, 0.35)]), np.array([girth * 0.98, girth * 0.95, 0.05])))
    pts, fs, base = [], [], 0
    for a, b in wood:
        pts.append(a), fs.append(b + base)
        base += len(a)
    trunk_faces = sum(len(b) for _, b in wood)
    tones = np.concatenate([np.zeros((base, 3)), *green.tones])
    pts, fs = np.concatenate(pts + green.points), np.concatenate(fs + [f + base for f in green.faces])
    m = bpy.data.meshes.new(f"baobab {seed}")
    m.vertices.add(len(pts))
    m.vertices.foreach_set("co", pts.astype("f4").ravel())
    m.loops.add(fs.size)
    m.loops.foreach_set("vertex_index", fs.astype("i4").ravel())
    m.polygons.add(len(fs))
    m.polygons.foreach_set("loop_start", np.arange(0, fs.size, 4, dtype="i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(fs), bool))
    m.polygons.foreach_set("material_index", (np.arange(len(fs)) >= trunk_faces).astype("i4"))
    m.update(calc_edges=True)
    m.attributes.new("tone", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[tones, np.ones(len(tones))].astype("f4").ravel())
    m.materials.append(bark())
    m.materials.append(poppy.silk())
    print("baobab", seed, len(pts), "points", flush=True)
    return bpy.data.objects.new(f"baobab {seed}", m)
