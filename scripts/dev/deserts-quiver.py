"""Quiver trees (Aloidendron dichotomum), grown fork by fork: every branch parts in two, again and again, until each ends
in one rosette of thick blue-green leaves and all of them together make the round crown. The trunk is broad at its foot
and its golden bark splits into plates with sharp edges; the limbs are smooth and pale, as if powdered. The scanned ones
are young, with a single tuft.

`grow(seed, tall)` gives one Blender object, `tall` metres high, standing at the origin."""
import importlib
import math

import numpy as np

desert = importlib.import_module("deserts-kit")
ROUND = 20


def around(way):
    side = np.cross(way, [0.31, 0.95, 0.07])
    side /= np.linalg.norm(side)
    return side, np.cross(way, side)


def limb(path, thick):
    """A tube along `path` with its own thickness at every point, a little uneven."""
    points, n = [], len(path)
    ways = np.gradient(path, axis=0)
    a, b = around(ways[0] / np.linalg.norm(ways[0]))
    for k in range(n):
        way = ways[k] / np.linalg.norm(ways[k])
        a = a - way * (a @ way)
        a /= np.linalg.norm(a)
        b = np.cross(way, a)
        q = np.arange(ROUND) / ROUND * math.tau
        wide = thick[k] * (1 + 0.05 * np.sin(3 * q + 1.3 * k) + 0.03 * np.sin(5 * q - 0.8 * k))
        points.append(path[k] + wide[:, None] * (np.cos(q)[:, None] * a + np.sin(q)[:, None] * b))
    i = np.arange(n * ROUND).reshape(n, ROUND)
    j = np.roll(i, -1, 1)
    faces = np.stack([i[:-1], j[:-1], j[1:], i[1:]], -1).reshape(-1, 4)
    return np.concatenate(points), faces


def rosette(r, at, way, size):
    """Leaves in a spiral: the young ones upright in the middle, the old ones arching out and down, a few of them dry."""
    a, b = around(way)
    points, faces, tones = [], [], []
    n = int(r.integers(20, 28))
    for k in range(n):
        old = k / n
        q = k * 2.39996 + r.normal(0, 0.12)
        out = math.cos(q) * a + math.sin(q) * b
        rise = math.radians(80 - 86 * old + r.normal(0, 6))
        long = size * r.uniform(0.75, 1.1) * (0.6 + 0.4 * math.sin(math.pi * min(1, old + 0.25)))
        wide = size * 0.085
        steps = np.linspace(0, 1, 6)
        bow = rise - steps * (0.35 + 0.7 * old)
        path = at + np.cumsum(np.r_[[np.zeros(3)], [(math.cos(e) * out + math.sin(e) * way) * long / 5 for e in bow[1:]]], 0)
        across = np.cross(way, out)
        half = wide * np.array([1.0, 1.05, 0.95, 0.75, 0.45, 0.03])[:, None]
        keel = np.stack([-math.sin(e) * out + math.cos(e) * way for e in bow]) * half * 0.55
        ring = np.stack([path - across * half + keel * 0.5, path - keel, path + across * half + keel * 0.5, path + keel * 0.1], 1)
        i = len(points) * 24 + np.arange(24).reshape(6, 4)
        j = np.roll(i, -1, 1)
        points.append(ring.reshape(-1, 3))
        faces.append(np.stack([i[:-1], j[:-1], j[1:], i[1:]], -1).reshape(-1, 4))
        tone = np.array((0.115, 0.165, 0.105)) * r.uniform(0.75, 1.3)
        if old > 0.86:
            tone = np.array((0.30, 0.21, 0.12)) * r.uniform(0.6, 1.1)
        fade = steps[:, None, None] ** 3 * 0.55
        tones.append((np.ones((6, 4, 1)) * tone * (1 - fade) + fade * np.array((0.25, 0.15, 0.07))).reshape(-1, 3))
    return np.concatenate(points), np.concatenate(faces), np.concatenate(tones)


def tree(seed, forks=6):
    r = np.random.default_rng(seed)
    parts, tips = [], []

    def branch(at, way, thick, long, level, plane):
        steps = 10
        path, on, to = [at], way, r.normal(0, 0.012 if level == 0 else 0.045, 3)
        for _ in range(steps - 1):
            on = on + to + [0, 0, 0.014 * level]
            on = on / np.linalg.norm(on)
            path.append(path[-1] + on * long / (steps - 1))
        path = np.array(path)
        share = np.linspace(0, 1, steps)
        wide = thick * (1 - 0.20 * share)
        if level == 0:  # the foot spreads over the rock
            wide = wide * (1 + 0.75 * np.exp(-share * long / 0.22))
        else:  # a limb leaves its parent as thick as that is, and slims within a hand or two
            wide = wide * (1 + 0.30 * np.exp(-share * long / (1.1 * thick)))
        wide[-1] *= 1.04  # and every fork is a little swollen
        bark = np.maximum(0, 1 - 0.34 * (level - 1 + np.clip(share * 1.6, 0, 1))) if level else np.ones(steps)
        parts.append((*limb(path, wide), np.repeat(bark, ROUND)))
        if level == forks or (level > 3 and r.uniform() < 0.10):
            tips.append((path[-1], on))
            return
        a, b = around(on)
        plane = plane + math.pi / 2 + r.normal(0, 0.45)
        side = math.cos(plane) * a + math.sin(plane) * b
        spread = math.radians(r.uniform(27, 41) * (1.12 if level == 0 else 1))
        for s in (1, -1) if level or r.uniform() < 0.5 else (1, -1, 0.1):
            lean = spread * s * r.uniform(0.8, 1.2)
            turn = on * math.cos(lean) + side * math.sin(lean)
            branch(path[-1] - on * thick * 0.35, turn / np.linalg.norm(turn), wide[-1] * r.uniform(0.70, 0.78), long * (0.52 if level == 0 else r.uniform(0.74, 0.92)), level + 1, plane)

    branch(np.array([0, 0, -0.12]), np.array([r.normal(0, 0.03), r.normal(0, 0.03), 1.0]), 0.31, 1.75, 0, r.uniform(0, 6))
    return parts, tips, r


def grow(seed=1, tall=5.0, forks=6):
    import bpy

    parts, tips, r = tree(seed, forks)
    points, faces, bark, tones, kinds, base = [], [], [], [], [], 0
    for p, f, old in parts:
        points.append(p), faces.append(f + base), bark.append(old), tones.append(np.zeros((len(p), 3))), kinds.append(np.zeros(len(f), "i4"))
        base += len(p)
    for at, way in tips:
        p, f, tone = rosette(r, at, way, r.uniform(0.27, 0.36))
        points.append(p), faces.append(f + base), bark.append(np.zeros(len(p))), tones.append(tone), kinds.append(np.ones(len(f), "i4"))
        base += len(p)
    points, faces, kinds = np.concatenate(points), np.concatenate(faces), np.concatenate(kinds)
    points = points * tall / points[:, 2].max()
    m = bpy.data.meshes.new(f"quiver {seed}")
    m.vertices.add(len(points))
    m.vertices.foreach_set("co", points.astype("f4").ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    m.polygons.foreach_set("material_index", kinds)
    m.update(calc_edges=True)
    m.attributes.new("bark", "FLOAT", "POINT").data.foreach_set("value", np.concatenate(bark).astype("f4"))
    m.attributes.new("tone", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[np.concatenate(tones), np.ones(len(points))].astype("f4").ravel())
    m.materials.append(wood())
    m.materials.append(leaf())
    print("quiver tree", seed, len(tips), "crowns", flush=True)
    return bpy.data.objects.new(f"quiver {seed}", m)


def wood():
    import bpy

    if "quiver wood" in bpy.data.materials:
        return bpy.data.materials["quiver wood"]
    p = desert.Paint("quiver wood")
    spot = p.node("TexCoord").outputs["Object"]
    place = p.node("Mapping", spot, vector_type="TEXTURE")
    place.inputs["Scale"].default_value = (0.13, 0.13, 0.24)
    bent = p.node("TexNoise", spot)
    bent.inputs["Scale"].default_value = 5.0
    shift = p.node("VectorMath", place.outputs[0], p.node("VectorMath", bent.outputs[1], (0.9, 0.9, 0.9), operation="MULTIPLY").outputs[0], operation="ADD").outputs[0]
    edge = p.node("TexVoronoi", shift, feature="DISTANCE_TO_EDGE").outputs["Distance"]
    plate = p.node("TexVoronoi", shift).outputs["Color"]
    old = p.number("bark")
    gold = p.mix(plate, (0.36, 0.215, 0.095), (0.60, 0.42, 0.20))
    gold = p.mix(1.0, gold, p.ramp(edge, (0.0, (0.22, 0.17, 0.13)), (0.07, (1.0, 1.0, 1.0))), "MULTIPLY")
    pale = p.mix(1.0, (0.44, 0.375, 0.285), p.ramp(bent.outputs[0], (0.35, (0.82, 0.78, 0.74)), (0.65, (1.1, 1.08, 1.06))), "MULTIPLY")
    grain = p.shade(p.scan("rock_face_03", "diff", 0.7, 0.2, True), 0.485, 0.7, 1.0)
    colour = p.mix(0.22, p.mix(p.ramp(old, (0.12, 0.0), (0.55, 1.0)), pale, gold), grain)
    p.put(colour, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.72
    p.body.inputs["Specular IOR Level"].default_value = 0.3
    fine = p.bump(p.scan("rock_face_03", "disp", 0.5, 0.4, True), 0.006)
    p.put(p.bump(p.ramp(edge, (0.0, 0.0), (0.06, 1.0)), 0.014, old, fine), p.body.inputs["Normal"])
    return p.m


def leaf():
    import bpy

    if "quiver leaf" in bpy.data.materials:
        return bpy.data.materials["quiver leaf"]
    p = desert.Paint("quiver leaf")
    p.put(p.colour("tone"), p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.5, 0.35
    p.body.inputs["Subsurface Weight"].default_value = 0.0
    return p.m
