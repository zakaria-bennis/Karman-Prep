"""The dry brush of the American desert, grown twig by twig: no library has it scanned. Each kind follows the real plant
(blackbrush, rabbitbrush, sage, snakeweed, ricegrass, yucca, juniper): how its stems leave the ground, how often they
fork, how dense it is, and its colours from the grey wood at its foot to its tips. Every one grows differently.

`grow(kind, how_many)` gives Blender objects of about life size, standing at the origin, for scene_kit.scatter."""
import math

import numpy as np

# stems, forks at each level, wide, tall (metres), thickness of a stem, how much it bends, how upright (0 flat, 1 a broom),
# leaves to a twig, a leaf's length; colours at the foot, in the middle and at the tips
KINDS = {
    "blackbrush": dict(stems=64, forks=(10, 8), wide=1.35, tall=0.85, thick=0.0085, bend=0.34, up=0.30, leaves=1, leaf=0.010, foot=(0.075, 0.058, 0.048), mid=(0.23, 0.185, 0.155), tip=(0.40, 0.315, 0.225)),
    "rabbitbrush": dict(stems=330, forks=(8,), wide=1.15, tall=0.85, thick=0.0042, bend=0.16, up=0.58, leaves=3, leaf=0.022, foot=(0.12, 0.095, 0.07), mid=(0.30, 0.265, 0.15), tip=(0.50, 0.42, 0.19)),
    "sage": dict(stems=44, forks=(9, 7), wide=1.0, tall=0.75, thick=0.009, bend=0.28, up=0.45, leaves=5, leaf=0.020, foot=(0.09, 0.07, 0.055), mid=(0.235, 0.235, 0.155), tip=(0.37, 0.37, 0.25)),
    "snakeweed": dict(stems=380, forks=(5,), wide=0.55, tall=0.36, thick=0.0025, bend=0.14, up=0.55, leaves=1, leaf=0.010, foot=(0.14, 0.105, 0.07), mid=(0.33, 0.255, 0.13), tip=(0.50, 0.40, 0.19)),
    "ricegrass": dict(stems=420, forks=(), wide=0.55, tall=0.50, thick=0.0016, bend=0.42, up=0.80, leaves=0, leaf=0, foot=(0.17, 0.13, 0.08), mid=(0.42, 0.34, 0.20), tip=(0.60, 0.50, 0.32)),
    "skeleton": dict(stems=20, forks=(6, 5), wide=1.1, tall=0.42, thick=0.0095, bend=0.42, up=0.05, leaves=0, leaf=0, foot=(0.15, 0.125, 0.105), mid=(0.30, 0.26, 0.225), tip=(0.42, 0.375, 0.33)),
    "litter": dict(stems=26, forks=(3,), wide=0.55, tall=0.03, thick=0.0028, bend=0.25, up=0.0, leaves=0, leaf=0, foot=(0.30, 0.24, 0.18), mid=(0.38, 0.31, 0.23), tip=(0.46, 0.38, 0.28)),
    "yucca": dict(stems=170, forks=(), wide=1.0, tall=0.75, thick=0.0085, bend=0.07, up=0.42, leaves=0, leaf=0, foot=(0.33, 0.28, 0.17), mid=(0.15, 0.185, 0.075), tip=(0.25, 0.25, 0.12)),
    "juniper": dict(stems=34, forks=(10, 10), wide=2.6, tall=2.9, thick=0.035, bend=0.22, up=0.50, leaves=12, leaf=0.034, foot=(0.13, 0.10, 0.08), mid=(0.055, 0.070, 0.028), tip=(0.105, 0.125, 0.050)),
    "paloverde": dict(stems=16, forks=(11, 10), wide=3.6, tall=3.4, thick=0.034, bend=0.24, up=0.62, leaves=7, leaf=0.017, foot=(0.13, 0.15, 0.055), mid=(0.19, 0.235, 0.065), tip=(0.46, 0.43, 0.055)),
    "paloverde in flower": dict(stems=15, forks=(11, 11), wide=3.9, tall=3.5, thick=0.036, bend=0.25, up=0.58, leaves=30, leaf=0.036, foot=(0.13, 0.15, 0.055), mid=(0.17, 0.20, 0.065), tip=(0.24, 0.27, 0.075), bloom=(0.76, 0.56, 0.045)),
    "creosote": dict(stems=26, forks=(9, 9), wide=1.9, tall=1.6, thick=0.011, bend=0.20, up=0.60, leaves=5, leaf=0.013, foot=(0.10, 0.085, 0.07), mid=(0.115, 0.125, 0.050), tip=(0.20, 0.225, 0.070)),
    "croton": dict(stems=22, forks=(9, 8), wide=1.9, tall=1.35, thick=0.013, bend=0.30, up=0.50, leaves=5, leaf=0.048, foot=(0.16, 0.135, 0.115), mid=(0.115, 0.130, 0.060), tip=(0.165, 0.200, 0.080)),
    "spinifex": dict(stems=1100, forks=(), wide=1.05, tall=0.46, thick=0.0023, bend=0.10, up=0.30, leaves=0, leaf=0, foot=(0.17, 0.145, 0.075), mid=(0.31, 0.30, 0.125), tip=(0.58, 0.50, 0.25)),
    "spinifex gone gray": dict(stems=520, forks=(), wide=0.95, tall=0.24, thick=0.0025, bend=0.26, up=0.10, leaves=0, leaf=0, foot=(0.16, 0.13, 0.10), mid=(0.27, 0.235, 0.19), tip=(0.44, 0.39, 0.32)),
}  # fmt: skip
STEPS = 5  # points along a twig


def twigs(r, start, way, length, bend):
    """Curves that wander from `start` along `way`: n x STEPS x 3."""
    n = len(start)
    path = [start]
    for _ in range(STEPS - 1):
        way = way + r.normal(0, bend, (n, 3)) + [0, 0, bend * 0.16]
        way = way / np.linalg.norm(way, axis=1, keepdims=True)
        path.append(path[-1] + way * (length / (STEPS - 1))[:, None])
    return np.stack(path, 1)


def plant(kind, seed):
    """Points, triangles and the colour of every point."""
    k, r = KINDS[kind], np.random.default_rng(seed)
    n = int(k["stems"] * r.uniform(0.75, 1.25))
    round_, high = r.uniform(0, math.tau, n), np.arcsin(np.clip(r.uniform(0.04, 1, n) ** (1 - 0.72 * k["up"]), 0, 1))
    # a plant is never a perfect dome: it leans, and some of it is gone
    lean = r.uniform(0, math.tau)
    share = 1 - 0.34 * (0.5 + 0.5 * np.cos(round_ - lean)) * r.uniform(0.3, 1.2) - 0.16 * r.uniform(0, 1, n)
    way = np.stack([np.cos(round_) * np.cos(high), np.sin(round_) * np.cos(high), np.sin(high)], -1)
    reach = 1 / np.sqrt((np.cos(high) / (k["wide"] / 2)) ** 2 + (np.sin(high) / k["tall"]) ** 2)
    loose = kind == "litter"  # not a plant: what has blown off them, lying about
    foot = np.stack([*(r.normal(0, (0.42 if loose else 0.055) * k["wide"], (2, n))), np.full(n, 0.006 if loose else -0.03)], -1)
    whole = max(k["wide"] / 2, k["tall"])
    levels = [(twigs(r, foot, way, reach * share * (0.72 if k["forks"] else 1.0), k["bend"]), np.full(n, k["thick"]))]
    for depth, forks in enumerate(k["forks"]):
        path, thick = levels[-1]
        i = np.repeat(np.arange(len(path)), forks)
        along = r.uniform(0.30, 1.0, len(i)) * (STEPS - 1.001)
        a, f = along.astype(int), (along % 1)[:, None]
        start = path[i, a] * (1 - f) + path[i, a + 1] * f
        on = path[i, a + 1] - path[i, a]
        on /= np.linalg.norm(on, axis=1, keepdims=True) + 1e-9
        way = on + r.normal(0, 0.50, (len(i), 3))
        way /= np.linalg.norm(way, axis=1, keepdims=True)
        length = np.linalg.norm(path[i, -1] - path[i, 0], axis=1) * r.uniform(0.28, 0.62, len(i))
        levels.append((twigs(r, start, way, length, k["bend"] * 1.15), thick[i] * 0.52))
    points, faces, tones, base = [], [], [], 0
    colours = np.array([k["foot"], k["mid"], k["tip"]], "f4")

    def tone(p, own):
        far = np.clip(np.linalg.norm(p, axis=-1) / whole, 0, 1) * 2
        low = np.minimum(far.astype(int), 1)
        c = colours[low] + (colours[low + 1] - colours[low]) * (far - low)[..., None]
        c = c * (0.42 + 0.58 * np.clip(far - 0.35, 0, 1))[..., None]  # the heart of a bush is dark old wood
        return c * own

    for path, thick in levels:
        m = len(path)
        along = np.gradient(path, axis=1)
        along /= np.linalg.norm(along, axis=-1, keepdims=True) + 1e-9
        a = np.cross(along, r.normal(size=(m, 1, 3)))
        a /= np.linalg.norm(a, axis=-1, keepdims=True) + 1e-9
        b = np.cross(along, a)
        size = thick[:, None] * np.linspace(1, 0.30, STEPS)[None]
        flat = 0.25 if kind == "yucca" else 0.9
        if kind == "yucca":
            size = thick[:, None] * np.array([1.0, 1.25, 1.0, 0.6, 0.08])[None]
        ring = np.stack([path + size[..., None] * (math.cos(q) * a + flat * math.sin(q) * b) for q in (0, math.tau / 3, 2 * math.tau / 3)], 2)
        points.append(ring.reshape(-1, 3))
        own = r.uniform(0.62, 1.25, (m, 1, 1)) * r.normal(1, 0.05, (m, 1, 3))
        tones.append(np.repeat(tone(path, own)[:, :, None], 3, 2).reshape(-1, 3))
        i = base + np.arange(m * STEPS * 3).reshape(m, STEPS, 3)
        for q in range(3):
            w = (q + 1) % 3
            one, two, three, four = i[:, :-1, q], i[:, :-1, w], i[:, 1:, w], i[:, 1:, q]
            faces += [np.stack([one, two, three], -1).reshape(-1, 3), np.stack([one, three, four], -1).reshape(-1, 3)]
        base += m * STEPS * 3
    if k["leaves"]:
        path, _ = levels[-1]
        i = np.repeat(np.arange(len(path)), k["leaves"])
        at = path[i, r.integers(1, STEPS, len(i))] + r.normal(0, k["leaf"] * 0.5, (len(i), 3))
        way = r.normal(size=(len(i), 3)) + [0, 0, 0.8]
        way *= (k["leaf"] * r.uniform(0.6, 1.3, len(i)) / np.linalg.norm(way, axis=1))[:, None]
        side = np.cross(way, r.normal(size=(len(i), 3)))
        side *= (np.linalg.norm(way, axis=1) * 0.16 / (np.linalg.norm(side, axis=1) + 1e-9))[:, None]
        points.append(np.stack([at, at + way * 0.5 + side, at + way, at + way * 0.5 - side], 1).reshape(-1, 3))
        own = r.uniform(0.7, 1.25, (len(i), 1, 1)) * np.ones((1, 4, 1))
        t = tone(np.repeat(at[:, None], 4, 1), own)
        if "bloom" in k:  # a tree in flower: the twigs stay green, and nearly every leaf is a blossom
            t = np.where(r.uniform(size=(len(i), 1, 1)) < 0.8, np.array(k["bloom"]) * own, t)
        tones.append(t.reshape(-1, 3))
        q = base + np.arange(len(i) * 4).reshape(-1, 4)
        faces += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    return np.concatenate(points), np.concatenate(faces), np.clip(np.concatenate(tones), 0.01, 0.9)


def grow(kind, how_many=5, seed=1):
    import bpy

    mat = bpy.data.materials.get("brush")
    if mat is None:
        mat = bpy.data.materials.new("brush")
        mat.use_nodes = True
        nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
        body = nodes["Principled BSDF"]
        body.inputs["Roughness"].default_value, body.inputs["Specular IOR Level"].default_value = 0.8, 0.15
        colour, one, own = nodes.new("ShaderNodeAttribute"), nodes.new("ShaderNodeObjectInfo"), nodes.new("ShaderNodeHueSaturation")
        colour.attribute_name = "tone"
        # no two alike: one is greyer, one greener, one half dead
        for key, low, high in (("Hue", 0.488, 0.508), ("Saturation", 1.12, 0.62), ("Value", 0.74, 1.22)):
            much, turn = nodes.new("ShaderNodeMapRange"), nodes.new("ShaderNodeMath")
            turn.operation, turn.inputs[1].default_value = "MULTIPLY", {"Hue": 7.0, "Saturation": 13.0, "Value": 29.0}[key]
            again = nodes.new("ShaderNodeMath")
            again.operation = "FRACT"
            link(one.outputs["Random"], turn.inputs[0])
            link(turn.outputs[0], again.inputs[0])
            link(again.outputs[0], much.inputs["Value"])
            much.inputs["To Min"].default_value, much.inputs["To Max"].default_value = low, high
            link(much.outputs[0], own.inputs[key])
        link(colour.outputs["Color"], own.inputs["Color"])
        link(own.outputs[0], body.inputs["Base Color"])
    found = []
    for n in range(how_many):
        points, faces, tones = plant(kind, 1000 * seed + 37 * n + len(kind))
        m = bpy.data.meshes.new(f"{kind} {n}")
        m.vertices.add(len(points))
        m.vertices.foreach_set("co", points.astype("f4").ravel())
        m.loops.add(faces.size)
        m.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
        m.polygons.add(len(faces))
        m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 3, dtype="i4"))
        m.update(calc_edges=True)
        m.attributes.new("tone", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[tones, np.ones(len(tones))].astype("f4").ravel())
        m.materials.append(mat)
        found.append(bpy.data.objects.new(f"{kind} {n}", m))
    return found
