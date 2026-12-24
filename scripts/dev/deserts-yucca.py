"""Soaptree yuccas (Yucca elata) as they stand in the gypsum: a ball of stiff narrow blades, below it a skirt of dead
ones hanging down the trunk, on an old plant a tall stalk with its split pods, and always leaning a little.

`grow(seed, trunk, stalk)` gives one Blender object of true size, standing at the origin."""
import importlib
import math

import numpy as np

limb = importlib.import_module("deserts-quiver").limb


def blades(r, at, way, count, long, rise, bow, tone, spread):
    """Stiff blades that leave `at` every way: `rise` in degrees from the level, lowest and highest."""
    q = r.uniform(0, math.tau, count)
    e = np.radians(np.degrees(np.arcsin(r.uniform(math.sin(math.radians(rise[0])), math.sin(math.radians(rise[1])), count))) + r.normal(0, 4, count))
    out = np.stack([np.cos(q) * np.cos(e), np.sin(q) * np.cos(e), np.sin(e)], -1) + way
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    side = np.cross(out, [0, 0, 1.0])
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    long = long * r.uniform(0.6, 1.1, count)
    steps = np.array([0, 0.3, 0.65, 1.0])
    droop = bow * r.uniform(0.3, 1.4, count)
    path = at + r.normal(0, spread, (count, 1, 3)) + out[:, None] * (long[:, None] * steps)[..., None]
    path[..., 2] -= (droop * long)[:, None] * steps**2
    half = 0.0058 * r.uniform(0.7, 1.2, count)[:, None, None] * np.array([1.2, 1.0, 0.7, 0.05])[:, None]
    points = np.stack([path - side[:, None] * half, path + side[:, None] * half], 2)
    i = np.arange(count * 8).reshape(count, 4, 2)
    faces = np.stack([i[:, :-1, 0], i[:, :-1, 1], i[:, 1:, 1], i[:, 1:, 0]], -1).reshape(-1, 4)
    own = np.array(tone) * r.uniform(0.6, 1.3, (count, 1, 1, 1))
    tones = own * np.array([1.25, 1.0, 1.0, 1.3])[:, None, None] * np.ones((count, 4, 2, 3))
    return points.reshape(-1, 3), faces, tones.reshape(-1, 3)


def grow(seed=1, trunk=0.5, stalk=0.0, heads=1):
    import bpy

    r = np.random.default_rng(seed)
    parts = []

    def tube(path, thick, tone):
        p, f = limb(path, thick)
        parts.append((p, f, np.ones((len(p), 3)) * tone * r.uniform(0.75, 1.2, (len(p), 1))))

    for k in range(heads):
        lean = np.array([r.normal(0, 0.16), r.normal(0, 0.16), 1.0]) + (0 if heads == 1 else 1) * np.array([math.cos(2.4 * k), math.sin(2.4 * k), 0]) * 0.35
        tall = trunk * r.uniform(0.7, 1.1)
        t = np.linspace(0, 1, 7)[:, None]
        path = np.array([0, 0, -0.08]) + t * lean * tall + t**2 * r.normal(0, 0.10, 3) * tall
        tube(path, 0.075 * (1 + 0.4 * np.exp(-t[:, 0] * 6)), (0.17, 0.12, 0.08))
        top = path[-1]
        way = (path[-1] - path[-2]) / np.linalg.norm(path[-1] - path[-2])
        # dead blades first: dense, brown to gray, lying down along the trunk
        for low in np.linspace(0.25, 1.0, 1 + int(tall / 0.10)):
            here = path[0] + (path[-1] - path[0]) * low
            parts.append(blades(r, here, 0 * way, 46, 0.36, (-82, -30), 0.25, (0.34, 0.255, 0.165), 0.02))
        parts.append(blades(r, top, 0 * way, 60, 0.46, (-40, 5), 0.30, (0.40, 0.32, 0.20), 0.02))
        parts.append(blades(r, top, 0.25 * way, 330, 0.60, (-8, 90), 0.06, (0.155, 0.185, 0.085), 0.02))
        if stalk and k == 0:
            t = np.linspace(0, 1, 10)[:, None]
            path = top + t * (way + r.normal(0, 0.05, 3)) * stalk + t**2 * r.normal(0, 0.07, 3) * stalk
            tube(path, np.linspace(0.017, 0.006, 10), (0.36, 0.27, 0.17))
            for _ in range(34):  # short arms with pods, open and dry
                a = r.uniform(0.55, 0.98) * 9
                foot = path[int(a)] + (path[min(9, int(a) + 1)] - path[int(a)]) * (a % 1)
                q = r.uniform(0, math.tau)
                arm = np.array([math.cos(q), math.sin(q), r.uniform(0.1, 0.8)]) * r.uniform(0.06, 0.20) * (1.35 - a / 9)
                tube(foot + np.linspace(0, 1, 3)[:, None] * arm, np.array([0.004, 0.003, 0.003]), (0.33, 0.25, 0.16))
                pod = foot + arm + np.linspace(0, 1, 5)[:, None] * [0, 0, 0.055]
                tube(pod, np.array([0.004, 0.016, 0.019, 0.013, 0.003]), (0.30, 0.215, 0.13))
    base, points, faces, tones = 0, [], [], []
    for p, f, c in parts:
        points.append(p), faces.append(f + base), tones.append(c)
        base += len(p)
    points, faces, tones = map(np.concatenate, (points, faces, tones))
    m = bpy.data.meshes.new(f"yucca {seed}")
    m.vertices.add(len(points))
    m.vertices.foreach_set("co", points.astype("f4").ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    m.update(calc_edges=True)
    m.attributes.new("tone", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[np.clip(tones, 0.01, 0.9), np.ones(len(tones))].astype("f4").ravel())
    m.materials.append(importlib.import_module("deserts-quiver").leaf())
    return bpy.data.objects.new(f"yucca {seed}", m)
