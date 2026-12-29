"""A great banyan for the Woods places: limbs that run level over the ground, roots let down from them in curtains, some grown
thick where they reached the soil, and old temple stone in their grip. Used beside woods-olives.py (its trunk of grown-together
ropes, its crown): `banyan.trees, banyan.flowers, banyan.olives = trees, flowers, olives`.
"""
import math

import bpy
import numpy as np
from scipy.interpolate import PchipInterpolator

trees = flowers = olives = None  # set by the scene


def limbs(r, lines, bark):
    """Great level limbs: (points they pass, thickness at the start, at the end) each. Gives the wood and the lines, fine."""
    tubes, fine = [], []
    for points, thick, thin in lines:
        points = np.asarray(points, float)
        way = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
        n = max(20, int(way[-1] / 0.12))
        s = np.linspace(0, way[-1], n)
        line = np.stack([PchipInterpolator(way, points[:, c])(s) for c in range(3)], -1)
        line += np.stack([0.10 * np.sin(s * f + r.uniform(0, 6)) + 0.03 * np.sin(s * 2.7 * f + r.uniform(0, 6)) for f in (1.1, 0.9, 1.3)], -1) * np.clip(s / 2, 0, 1)[:, None]
        wide = np.linspace(thick, thin, n) * (1 + 0.10 * np.sin(s * 2.1 + r.uniform(0, 6)) + 0.05 * np.sin(s * 5.7))
        tubes.append(trees.tube(line, wide, 22, 0.9))
        fine.append((line, wide))
    start = np.cumsum([0] + [len(t[0]) for t in tubes[:-1]])
    o = trees.woods.quads("limbs", np.concatenate([t[0] for t in tubes]), np.concatenate([t[1] + s for t, s in zip(tubes, start)]), np.concatenate([t[2] for t in tubes]))
    o.data.materials.append(bark)
    return o, fine


def curtains(r, fine, land, bark, clusters=90, pillars=9, floor=None, calm=None):
    """Roots let down from the limbs. A cluster is many strands that hang together, tangle and split; most end in the air in a
    frayed brush, some reach the ground. `floor(x, y)`: the height at which they stop (water, stone); `pillars`: how many have grown thick;
    `calm(x, y)`: true where the view is to stay open: no pillars there and few strands."""
    tubes = []
    floor = floor or land

    def strand(top, end, wide, thin, wave, sides):
        long = top[2] - end[2]
        n = max(8, int(long / 0.12))
        t = np.linspace(0, 1, n)
        line = top + (end - top) * t[:, None]
        drift = np.cumsum(r.normal(0, wave, (n, 2)), 0)
        line[:, :2] += (drift - t[:, None] * drift[-1]) + wave * 2.2 * np.sin(t[:, None] * long * r.uniform(1.0, 3.0, 2) + r.uniform(0, 6, 2)) * np.minimum(t * 5, 1)[:, None]
        tubes.append(trees.tube(line, np.linspace(wide, thin, n) * (1 + 0.15 * np.sin(t * long * 5 + r.uniform(0, 6))), sides, 0.5))
        return line

    weight = np.array([len(f[0]) for f in fine], float)
    for _ in range(clusters):
        line, wide = fine[r.choice(len(fine), p=weight / weight.sum())]
        k = int(r.uniform(0.12, 0.97) * (len(line) - 1))
        if calm and calm(*line[k][:2]) and r.uniform() < 0.72:
            continue
        middle, along = line[k], line[min(k + 1, len(line) - 1)] - line[k - 1]
        along = along / np.linalg.norm(along)
        spread, many = r.uniform(0.06, 0.42), int(r.integers(9, 40))
        base = middle[2] - float(floor(middle[0], middle[1]))
        reach = base * min(1.0, r.uniform(0.25, 1.25))
        for _ in range(many):
            at = middle + along * r.normal(0, spread) + np.array([r.normal(0, wide[k] * 0.4), r.normal(0, wide[k] * 0.4), -wide[k] * 0.6])
            low = max(reach * r.uniform(0.55, 1.05), 0.3)
            z = max(at[2] - low, float(floor(at[0], at[1])) - 0.05)
            foot = np.array([middle[0] + (at[0] - middle[0]) * r.uniform(0.3, 1.0), middle[1] + (at[1] - middle[1]) * r.uniform(0.3, 1.0), z])
            thick = min(r.lognormal(math.log(0.0045), 0.55), 0.02)
            made = strand(at, foot, thick, thick * 0.45, 0.010, 5)
            if z > float(floor(foot[0], foot[1])) + 0.1:  # a brush of fine young tips
                for _ in range(int(r.integers(2, 6))):
                    a = made[-int(r.integers(1, max(2, len(made) // 3)))]
                    strand(a, a + np.array([r.normal(0, 0.05), r.normal(0, 0.05), -r.uniform(0.12, 0.45)]), thick * 0.5, 0.0010, 0.006, 3)
    for _ in range(pillars * 9):
        line, wide = fine[r.choice(len(fine), p=weight / weight.sum())]
        k = int(r.uniform(0.25, 0.85) * (len(line) - 1))
        if not pillars or calm and calm(*line[k][:2]):
            continue
        pillars -= 1
        top, thick = line[k], r.uniform(0.035, 0.12)
        z = float(floor(top[0], top[1])) - 0.15
        for i in range(int(r.integers(3, 7))):
            off = r.normal(0, thick * 0.9, 2)
            strand(top + [off[0], off[1], 0], np.array([top[0] + off[0] * r.uniform(0.6, 2.5), top[1] + off[1] * r.uniform(0.6, 2.5), z]), thick * r.uniform(0.3, 1.0), thick * r.uniform(0.35, 1.1), 0.014, 9)
    start = np.cumsum([0] + [len(t[0]) for t in tubes[:-1]])
    o = trees.woods.quads("curtains", np.concatenate([t[0] for t in tubes]), np.concatenate([t[1] + s for t, s in zip(tubes, start)]), np.concatenate([t[2] for t in tubes]))
    o.data.materials.append(bark)
    print("curtains", len(tubes), "roots", len(o.data.polygons), "faces", flush=True)
    return o


def gripping(r, paths, bark):
    """Roots that run down over stone and along the ground: (points, thickness) each, flattened where they lie."""
    tubes = []
    for points, thick in paths:
        points = np.asarray(points, float)
        way = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
        n = max(12, int(way[-1] / 0.07))
        s = np.linspace(0, way[-1], n)
        line = np.stack([np.interp(s, way, points[:, c]) for c in range(3)], -1)
        for c in range(3):
            line[:, c] = np.convolve(np.pad(line[:, c], 4, "edge"), np.ones(9) / 9, "valid")
        line[:, :2] += np.stack([thick * 1.2 * np.sin(s * f + r.uniform(0, 6)) for f in (2.3, 1.7)], -1)
        tubes.append(trees.tube(line, thick * np.linspace(1.1, 0.35, n) * (1 + 0.16 * np.sin(s * 6 + r.uniform(0, 6))), 12, 0.6))
    start = np.cumsum([0] + [len(t[0]) for t in tubes[:-1]])
    o = trees.woods.quads("gripping roots", np.concatenate([t[0] for t in tubes]), np.concatenate([t[1] + s for t, s in zip(tubes, start)]), np.concatenate([t[2] for t in tubes]))
    o.data.materials.append(bark)
    return o


def blocks(name, r, places, material, worn=0.03):
    """Hewn stones: (x, y, z of the middle, its three sizes, turn) each, every edge worn round and no face flat."""
    from mathutils import Vector, noise

    n = 9
    g = np.linspace(-1, 1, n)
    faces_of = []
    u, v = np.meshgrid(g, g, indexing="ij")
    one = np.ones_like(u)
    for a, b, c in ((u, v, one), (v, u, -one), (one, u, v), (-one, v, u), (v, one, u), (u, -one, v)):
        faces_of.append(np.stack([a, b, c], -1).reshape(-1, 3))
    cube = np.concatenate(faces_of)
    i = np.arange(n * n).reshape(n, n)
    quad = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    quad = np.concatenate([quad + k * n * n for k in range(6)])
    verts, faces = [], []
    for k, (x, y, z, sizes, turn) in enumerate(places):
        half = np.asarray(sizes, float) / 2
        p = cube * half
        soft = worn * r.uniform(0.7, 2.0)
        inner = np.clip(p, -(half - soft), half - soft)
        d = p - inner
        far = np.linalg.norm(d, axis=1, keepdims=True)
        p = inner + d / np.maximum(far, 1e-6) * np.minimum(far, soft)
        lump = np.array([noise.noise(Vector(q * 3.1 + k * 1.7)) + 0.5 * noise.noise(Vector(q * 8.0 + k * 2.3)) for q in p])
        p = p * (1 + 0.035 * lump[:, None] / np.maximum(half.min(), 0.1) * 0.35)
        c, s = math.cos(turn), math.sin(turn)
        lean = r.normal(0, 0.012, 2)
        p = np.stack([p[:, 0] * c - p[:, 1] * s, p[:, 0] * s + p[:, 1] * c, p[:, 2] + p[:, 0] * lean[0] + p[:, 1] * lean[1]], -1)
        verts.append(p + [x, y, z])
        faces.append(quad + k * len(cube))
    o = trees.woods.quads(name, np.concatenate(verts), np.concatenate(faces))
    o.data.materials.append(material)
    return o


def water(level, box, deep=(0.0045, 0.0055, 0.0035), rough=0.015):
    """Still dark pond water: a mirror when seen flat, and the dark of the pond when looked down into."""
    x0, x1, y0, y1 = box
    o = trees.woods.quads("water", np.array([[x0, y0, level], [x1, y0, level], [x1, y1, level], [x0, y1, level]], float), np.array([[0, 1, 2, 3]]))
    m = bpy.data.materials.new("water")
    m.use_nodes = True
    t = m.node_tree
    skin = t.nodes["Principled BSDF"]
    skin.inputs["Base Color"].default_value = (*deep, 1)
    skin.inputs["Roughness"].default_value, skin.inputs["IOR"].default_value = rough, 1.333
    swell, lift, where, place = (t.nodes.new("ShaderNode" + n) for n in ("TexNoise", "Bump", "TexCoord", "Mapping"))
    place.inputs["Scale"].default_value = (0.7, 2.2, 1)  # long low ripples, across the view
    swell.inputs["Scale"].default_value, swell.inputs["Detail"].default_value = 1.6, 2
    lift.inputs["Strength"].default_value, lift.inputs["Distance"].default_value = 0.35, 0.006
    t.links.new(where.outputs["Object"], place.inputs[0])
    t.links.new(place.outputs[0], swell.inputs["Vector"])
    t.links.new(swell.outputs[0], lift.inputs["Height"])
    t.links.new(lift.outputs[0], skin.inputs["Normal"])
    o.data.materials.append(m)
    return o
