"""Chalk that the wind has carved (White Desert, Farafra, Egypt): a stalk rubbed thin by the sand that flies knee high, a
broad head above its reach, and all of it in level beds, the soft ones worn back, the hard ones left standing as lips.
Overhangs cannot be drawn as a height, so each rock is a solid: a field of numbers, and its skin where they are zero.

`rock(kind, seed, tall)` gives one Blender object standing at the origin: "mushroom", "hen", "stump" or "tent"."""
import importlib

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

desert = importlib.import_module("deserts-kit")


def cloud(shape, size, seed):
    """Noise in space, about -1 to 1, in lumps of `size` cells."""
    r = np.random.default_rng(seed)
    small = tuple(int(np.ceil(n / size * 3)) + 4 for n in shape)
    n = gaussian_filter(r.normal(size=small).astype("f4"), 1.5)
    n /= n.std() * 1.6
    axes = np.meshgrid(*[np.arange(k, dtype="f4") / size * 3 + 1 for k in shape], indexing="ij", copy=False)
    return map_coordinates(n, axes, order=1, mode="nearest")


def beds(z, seed, thick):
    """How hard the chalk is at each height: -1 soft, 1 hard."""
    r = np.random.default_rng(seed)
    edges = np.cumsum(r.uniform(0.35, 1.8, 60)) * thick
    hard = r.uniform(-1, 1, 61)
    return gaussian_filter(hard[np.searchsorted(edges, z)], 1.2)


def rock(kind="mushroom", seed=1, tall=6.0, cell=0.06):
    import bpy
    from skimage.measure import marching_cubes

    r = np.random.default_rng(seed)
    wide = {"mushroom": 1.10, "hen": 1.15, "stump": 1.0, "tent": 0.9}[kind] * tall
    n = (int(wide * 1.5 / cell), int(wide * 1.5 / cell), int(tall * 1.16 / cell))
    ax = [(np.arange(k, dtype="f4") - k / 2) * cell for k in n[:2]] + [np.arange(n[2], dtype="f4") * cell - 0.06 * tall]
    x, y, z = np.meshgrid(*ax, indexing="ij", copy=False)
    h = z / tall
    warp = [cloud(n, 0.30 * tall / cell, seed * 10 + k) * 0.09 * tall for k in range(2)]
    px, py = x + warp[0], y + warp[1]
    lean = r.normal(0, 0.10, 2) * tall
    px, py = px - lean[0] * h, py - lean[1] * h
    long = r.uniform(0.72, 0.95)
    d = np.hypot(px * long, py / long)
    step = lambda a, b: np.clip((h - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((h - a) / (b - a), 0, 1))
    if kind == "mushroom":
        neck, low = r.uniform(0.13, 0.17), r.uniform(0.42, 0.55)
        line = neck + 0.20 * np.exp(-h / 0.07) + (r.uniform(0.34, 0.44) - neck) * step(low, low + 0.20)
        line = line * np.sqrt(np.clip(1 - np.clip((h - 0.72) / 0.29, 0, 1) ** 2.4, 0, 1))
    elif kind == "hen":  # a body on a foot, and a head at one side
        body = 0.12 + 0.18 * np.exp(-h / 0.08) + 0.17 * step(0.22, 0.42)
        line = body * np.sqrt(np.clip(1 - np.clip((h - 0.48) / 0.24, 0, 1) ** 2.2, 0, 1))
        side = np.hypot((x - 0.24 * tall) * 1.05, y * 1.25)
        up = 0.10 * np.sqrt(np.clip(1 - np.clip((h - 0.80) / 0.17, 0, 1) ** 2.2, 0, 1)) * (h > 0.40) + 0.02 * (h < 0.8)
        d = np.minimum(d - line * tall, side + 0.18 * tall * np.clip(0.62 - h, 0, 1) - up * tall)
        line = np.zeros_like(h)
    elif kind == "stump":
        line = (0.40 + 0.12 * np.exp(-h / 0.12) - 0.10 * h) * np.sqrt(np.clip(1 - np.clip((h - 0.62) / 0.38, 0, 1) ** 2.6, 0, 1))
    else:
        line = 0.46 * np.clip(1 - h, 0, 1) ** 0.72
    field = d - line * tall
    hard = beds(ax[2] + 0.0, seed + 3, 0.036 * tall)[None, None]
    tilt = cloud(n, 0.5 * tall / cell, seed * 10 + 5)
    field -= 0.030 * tall * hard * (0.6 + 0.5 * np.clip(tilt, -1, 1))  # beds
    field += 0.022 * tall * cloud(n, 0.085 * tall / cell, seed * 10 + 6)
    pits = cloud(n, 0.030 * tall / cell, seed * 10 + 7)
    field += 0.010 * tall * np.clip(pits, 0, 1.5) + 0.005 * tall * cloud(n, 0.014 * tall / cell, seed * 10 + 8)
    cracks = np.abs(cloud(n, 0.20 * tall / cell, seed * 10 + 9))
    field += 0.030 * tall * np.exp(-((cracks / 0.035) ** 2)) * np.clip(tilt + 0.6, 0, 1)
    field = np.maximum(field, -(z + 0.05 * tall))
    v, f, _, _ = marching_cubes(gaussian_filter(field, 0.6), 0.0)
    v = v * cell + [ax[0][0], ax[1][0], ax[2][0]]
    m = bpy.data.meshes.new(f"chalk {kind} {seed}")
    m.vertices.add(len(v))
    m.vertices.foreach_set("co", v.astype("f4").ravel())
    m.loops.add(f.size)
    m.loops.foreach_set("vertex_index", f[:, ::-1].astype("i4").ravel())
    m.polygons.add(len(f))
    m.polygons.foreach_set("loop_start", np.arange(0, f.size, 3, dtype="i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    m.update(calc_edges=True)
    m.materials.append(skin())
    print("chalk", kind, seed, len(v), "points", flush=True)
    return bpy.data.objects.new(m.name, m)


def skin():
    """Chalk: nearly white, cream where iron came down in the rain, with a floury grain; gray lichen of dust on level beds."""
    import bpy

    if bpy.data.materials.get("chalk"):
        return bpy.data.materials["chalk"]
    p = desert.Paint("chalk")
    where = p.node("NewGeometry")
    spot = where.outputs["Position"]
    big, fine = p.node("TexNoise", spot), p.node("TexNoise", spot)
    big.inputs["Scale"].default_value, big.inputs["Detail"].default_value = 0.7, 8.0
    fine.inputs["Scale"].default_value, fine.inputs["Detail"].default_value, fine.inputs["Roughness"].default_value = 7.0, 9.0, 0.72
    x, y, z = p.node("SeparateXYZ", spot).outputs
    layer = p.node("TexNoise", p.node("CombineXYZ", p.sum("MULTIPLY", x, 0.05), p.sum("MULTIPLY", y, 0.05), z).outputs[0])
    layer.inputs["Scale"].default_value, layer.inputs["Detail"].default_value = 3.2, 7.0
    c = p.ramp(big.outputs[0], (0.30, (0.68, 0.62, 0.53)), (0.46, (0.80, 0.78, 0.735)), (0.64, (0.86, 0.85, 0.825)))
    c = p.mix(1.0, c, p.ramp(layer.outputs[0], (0.36, (0.84, 0.77, 0.67)), (0.50, (1.0, 1.0, 1.0))), "MULTIPLY")
    c = p.mix(1.0, c, p.ramp(fine.outputs[0], (0.30, 0.70), (0.50, 1.0), (0.70, 1.05)), "MULTIPLY")
    p.put(p.mix(1.0, c, p.ramp(where.outputs["Pointiness"], (0.42, (0.66, 0.58, 0.48)), (0.50, (1.0, 1.0, 1.0))), "MULTIPLY"), p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.92, 0.15
    p.put(p.bump(fine.outputs[0], 0.035, 1.0, p.bump(p.scan("rock_face_03", "disp", 2.4, 0.3, True), 0.07)), p.body.inputs["Normal"])
    return p.m
