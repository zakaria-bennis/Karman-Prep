"""Baobabs (Adansonia grandidieri, western Madagascar): a gray column as wide as a room, a little swollen and never quite
round, with folds, scars and pegs in its skin; and only at the very top a flat crown of crooked limbs.

`grow(seed, tall, wide)` gives one Blender object, `tall` metres to where the limbs begin, standing at the origin."""
import importlib
import math

import numpy as np

desert = importlib.import_module("deserts-kit")
quiver = importlib.import_module("deserts-quiver")
poppy = importlib.import_module("deserts-poppy")


def unrolled():
    """The bark of a real one, taken off its photograph (the avenue near Morondava, Pexels 32265190; kept out of the
    repository): the round trunk is rolled out flat and the light and shade of its roundness taken away."""
    import os

    from PIL import Image
    from scipy.ndimage import gaussian_filter, map_coordinates

    made = f"{desert.ASSETS}/near/baobab-bark.png"
    if os.path.exists(made):
        return made
    photo = Image.open(f"{desert.ASSETS}/near/baobab-32265190.jpg").convert("RGB")
    w, h = photo.size
    c = np.asarray(photo.crop((int(w * 0.70), int(h * 0.15), int(w * 0.93), int(h * 0.85))), "f4") / 255
    k = c.shape[1] / 1000
    down = np.linspace(460, 1880, 2048)[:, None]  # its two edges run straight
    left, right = 385 - (down - 450) * 0.1766, 612 - (down - 450) * 0.0876
    q = np.radians(np.linspace(-60, 20, 1100))[None]
    axis = np.array([-0.132, 1.0]) / np.hypot(0.132, 1)
    out = (right - left) / 2 * 0.985 * np.sin(q)
    px, py = (left + right) / 2 + out * axis[1], down - out * axis[0]
    flat = np.stack([map_coordinates(c[..., i], [py * k, px * k], order=1) for i in range(3)], -1)
    light = flat.mean(-1)
    round_ = gaussian_filter(np.median(light, 0), 25)[None]
    flat = flat / round_[..., None]
    broad = gaussian_filter(flat, (260, 200, 0), mode="nearest")
    flat = np.clip(flat / broad**0.75 * 0.62, 0, 1)
    def close(a, n):
        """Its end runs over into its beginning, in `n` rows."""
        f = np.linspace(0, 1, n)[:, None, None]
        return np.concatenate([a[-n:] * (1 - f) + a[:n] * f, a[n:-n]])

    flat = close(flat, 160)
    other = np.roll(flat[:, ::-1], 777, 0)  # a second strip beside it, so that nothing stands opposite its own likeness
    f = np.linspace(0, 1, 120)[None, :, None]
    both = np.concatenate([flat[:, :-120], flat[:, -120:] * (1 - f) + other[:, :120] * f, other[:, 120:]], 1)
    flat = close(both.swapaxes(0, 1), 120).swapaxes(0, 1)
    Image.fromarray((flat * 255).astype("u1")).save(made)
    return made


def bark(tall):
    """That bark round a trunk `tall` metres high; the limbs above it have only its colour and a grain."""
    import bpy

    p = desert.Paint(f"baobab bark {tall}")
    spot = p.node("TexCoord").outputs["Object"]
    x, y, z = p.node("SeparateXYZ", spot).outputs
    across = p.sum("DIVIDE", p.sum("ARCTAN2", y, x), math.tau / 2)
    img = bpy.data.images.load(unrolled(), check_existing=True)
    n = p.node("TexImage", p.node("CombineXYZ", across, p.sum("DIVIDE", z, 8.8), 0.0).outputs[0], image=img, interpolation="Cubic")
    grain = p.node("TexNoise", spot)
    grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value, grain.inputs["Roughness"].default_value = 9.0, 9.0, 0.75
    patches = p.node("TexNoise", spot)
    patches.inputs["Scale"].default_value, patches.inputs["Detail"].default_value = 0.6, 5.0
    limbs = p.mix(1.0, (0.47, 0.38, 0.31), p.ramp(grain.outputs[0], (0.32, 0.45), (0.50, 1.0), (0.68, 1.35)), "MULTIPLY")
    high = p.ramp(p.sum("DIVIDE", z, tall), (0.93, 0.0), (1.0, 1.0))
    skin = p.mix(high, p.shade(n.outputs[0], 0.5, 0.72, 1.0), limbs)
    skin = p.mix(1.0, skin, p.ramp(patches.outputs[0], (0.34, (0.62, 0.62, 0.64)), (0.62, (1.05, 1.02, 0.98))), "MULTIPLY")
    skin = p.mix(1.0, skin, p.ramp(p.sum("DIVIDE", z, 1.4), (0.0, (0.62, 0.48, 0.38)), (1.0, (1.0, 1.0, 1.0))), "MULTIPLY")  # splashed with soil
    # rain has run down from the forks, and here and there a branch, a peg or a woodpecker has left a hole
    run = p.node("TexNoise", p.node("CombineXYZ", p.sum("MULTIPLY", x, 1.0), p.sum("MULTIPLY", y, 1.0), p.sum("MULTIPLY", z, 0.09)).outputs[0])
    run.inputs["Scale"].default_value, run.inputs["Detail"].default_value = 2.4, 6.0
    stain = p.sum("MULTIPLY", p.ramp(run.outputs[0], (0.52, 0.0), (0.66, 0.75)), p.ramp(p.sum("DIVIDE", z, tall), (0.15, 0.15), (0.85, 1.0)))
    skin = p.mix(stain, skin, p.mix(1.0, skin, (0.42, 0.38, 0.36), "MULTIPLY"))
    holes = p.node("TexVoronoi", p.node("CombineXYZ", x, y, p.sum("MULTIPLY", z, 0.7)).outputs[0])
    holes.inputs["Scale"].default_value = 1.15
    skin = p.mix(1.0, skin, p.ramp(holes.outputs[0], (0.05, 0.18), (0.075, 1.0)), "MULTIPLY")
    p.put(p.mix(1.0, skin, (0.66, 0.565, 0.48), "MULTIPLY"), p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.62, 0.3
    p.put(p.bump(n.outputs[0], 0.16, p.sum("SUBTRACT", 1.0, high), p.bump(grain.outputs[0], 0.035)), p.body.inputs["Normal"])
    return p.m


def column(r, tall, wide):
    """The trunk: rings of 160 points, folded and dented more toward the foot."""
    around, up = 160, int(tall * 12)
    q, h = np.arange(around) / around * math.tau, np.linspace(0, 1, up)
    dents = desert.soft((up, around), (up / 16, 6), int(r.integers(1e6)))
    folds = desert.soft((up, around), (up / 3, 3.2), int(r.integers(1e6)))
    fine = desert.soft((up, around), (2.2, 1.6), int(r.integers(1e6)))
    shape = 1 + 0.10 * np.sin(h * math.pi) ** 2 + 0.30 * np.exp(-h * tall / 0.7) - 0.22 * h**2
    shape *= 1 - 0.42 * np.clip((h - 0.84) / 0.16, 0, 1) ** 1.8  # it draws in below the limbs
    foot = np.exp(-h * tall / 2.2)[:, None]
    lobes = 0.05 * np.sin(3 * q + r.uniform(0, 6)) + 0.04 * np.sin(5 * q + r.uniform(0, 6)) + foot * 0.07 * np.sin(5 * q + r.uniform(0, 6)) + np.exp(-h * tall / 0.8)[:, None] * 0.10 * np.sin(7 * q + r.uniform(0, 6))
    ring = wide / 2 * (shape[:, None] * (1 + lobes) + 0.018 * dents + (0.020 + 0.03 * foot) * folds + 0.0045 * fine)
    for _ in range(int(r.integers(26, 48))):  # pegs and scars, where bark was cut
        a, b = r.uniform(0, math.tau), r.uniform(0.02, 0.9)
        off = (q - a + math.pi) % math.tau - math.pi
        ring += r.choice([-1, 1]) * r.uniform(0.03, 0.09) * np.exp(-((off * wide / 2 / r.uniform(0.10, 0.28)) ** 2) - (((h[:, None] - b) * tall / r.uniform(0.10, 0.35)) ** 2))
    lean = r.normal(0, 0.028, 2) * tall
    points = np.stack([ring * np.cos(q) + (h**1.5 * lean[0])[:, None], ring * np.sin(q) + (h**1.5 * lean[1])[:, None], np.repeat(h[:, None], around, 1) * tall - 0.2], -1)
    i = np.arange(up * around).reshape(up, around)
    j = np.roll(i, -1, 1)
    return points.reshape(-1, 3), np.stack([i[:-1], j[:-1], j[1:], i[1:]], -1).reshape(-1, 4), np.array([*lean, tall - 0.2]), ring[-1].mean()


def closed(points, faces, around):
    """The same tube with a lid at each end, so that it has an inside."""
    n = len(points)
    lids = np.stack([points[:around].mean(0), points[-around:].mean(0)])
    i = np.arange(around)
    j = np.roll(i, -1)
    foot = np.stack([j, i, np.full(around, n), np.full(around, n)], -1)[::1]
    top = np.stack([n - around + i, n - around + j, np.full(around, n + 1), np.full(around, n + 1)], -1)
    return np.r_[points, lids], np.concatenate([faces, foot, top])


def grown_together(parts, name, voxel=0.055):
    """Trunk and first limbs as one skin: where they meet, the wood swells from one into the other."""
    import bpy

    pts, fs, base = [], [], 0
    for a, b in parts:
        pts.append(a), fs.append(b + base)
        base += len(a)
    pts, fs = np.concatenate(pts), np.concatenate(fs)
    m = bpy.data.meshes.new(name)
    m.from_pydata(pts.tolist(), [], [f[:3] if f[2] == f[3] else f for f in fs.tolist()])
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    melt = o.modifiers.new("melt", "REMESH")
    melt.mode, melt.voxel_size, melt.use_smooth_shade = "VOXEL", voxel, True
    calm = o.modifiers.new("calm", "SMOOTH")
    calm.factor, calm.iterations = 0.6, 9
    whole = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    v = np.empty(len(whole.vertices) * 3, "f4")
    whole.vertices.foreach_get("co", v)
    size = np.empty(len(whole.polygons), "i4")
    whole.polygons.foreach_get("loop_total", size)
    f = np.empty(len(whole.loops), "i4")
    whole.loops.foreach_get("vertex_index", f)
    if (size != 4).any():
        raise ValueError("not all quads")
    bpy.data.meshes.remove(whole)
    return v.reshape(-1, 3), f.reshape(-1, 4)


def grow(seed=1, tall=13.0, wide=3.0, leafy=0.3):
    import bpy

    r = np.random.default_rng(seed)
    points, faces, top, girth = column(r, tall, wide)
    wood, green, first = [], poppy.Shape(), [closed(points, faces, 160)]

    def leaves(at, way):
        for _ in range(int(r.integers(3, 8))):
            foot = at + r.normal(0, 0.16, 3)
            tone = np.array((0.120, 0.135, 0.050)) * r.uniform(0.65, 1.45)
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
        if level == 0:
            swell = 1 + 0.8 * np.exp(-np.arange(steps) / 1.6)
            first.append(closed(*quiver.limb(path, thick * swell * np.linspace(1, 0.62, steps)), quiver.ROUND))
        elif level >= 5:
            green.strip(path[::2], thick * 2 * np.linspace(1, 0.4, 4), np.array((0.20, 0.165, 0.135)) * r.uniform(0.7, 1.2))
        else:
            wood.append(quiver.limb(path, thick * np.linspace(1, 0.62, steps)))
        if level >= 4 and r.uniform() < leafy:
            leaves(path[-1], on)
        if level >= 6:
            return
        for k in range(int(r.choice([2, 3], p=[0.6, 0.4]))):
            turn = r.normal(0, 0.62, 3) * [1, 1, 0.55]
            branch(path[-1] - on * thick * 0.4, on + turn, thick * (0.62 if k == 0 else r.uniform(0.40, 0.56)), long * r.uniform(0.60, 0.85), level + 1)
        if level < 3:  # and one from the middle
            branch(path[3], on + r.normal(0, 0.8, 3) * [1, 1, 0.6], thick * 0.36, long * 0.55, level + 2)

    arms = int(r.integers(5, 8))
    for k in range(arms):
        q = k / arms * math.tau + r.normal(0, 0.25)
        out = np.array([math.cos(q), math.sin(q), r.uniform(0.10, 0.75)])
        branch(top + np.array([math.cos(q), math.sin(q), 0]) * girth * 0.35 - [0, 0, r.uniform(0.0, 0.12) * tall * 0.6], out, r.uniform(0.30, 0.46) * wide / 3, r.uniform(2.2, 3.4), 0)
    wood.insert(0, grown_together(first, f"baobab {seed} skin"))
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
    m.materials.append(bark(tall))
    m.materials.append(poppy.silk())
    print("baobab", seed, len(pts), "points", flush=True)
    return bpy.data.objects.new(f"baobab {seed}", m)
