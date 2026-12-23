"""Icebergs for the glacier lagoon, carved as a glacier's lake carves them: broken along flat faces, melted into cups,
undercut at the waterline, with old waterlines left tilted by their rolling, and the glacier's dirt in bands.
"""
import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, zoom


def noise(r, shape, size):
    n = gaussian_filter(r.normal(size=[max(8, s // max(1, int(size / 2))) for s in shape]), 2.0, mode="wrap")
    n = zoom(n, [a / b for a, b in zip(shape, n.shape)], order=1)[: shape[0], : shape[1], : shape[2]]
    return (n / n.std()).astype("f4")


def cups(r, p, size):
    """Rounded hollows about `size` metres wide with sharp rims between them, 0 in the middle to 1 at a rim."""
    from scipy.spatial import cKDTree

    low, high = p.reshape(-1, 3).min(0) - size, p.reshape(-1, 3).max(0) + size
    n = int(np.prod((high - low) / size) * 1.1) + 8
    seeds = r.uniform(low, high, (n, 3))
    d = cKDTree(seeds).query(p.reshape(-1, 3), workers=-1)[0].reshape(p.shape[:-1])
    return np.clip(d / size / 0.75, 0, 1.2).astype("f4") ** 2


def splinters(r, p, size):
    """Broken faces about `size` metres wide, each flat and leaning its own way, with sharp edges where they meet."""
    from scipy.spatial import cKDTree

    low, high = p.reshape(-1, 3).min(0) - size, p.reshape(-1, 3).max(0) + size
    seeds = r.uniform(low, high, (int(np.prod((high - low) / size) * 1.0) + 8, 3)).astype("f4")
    lean, step = r.normal(0, 0.55, seeds.shape).astype("f4"), r.uniform(-0.5, 0.5, len(seeds)).astype("f4")
    flat = p.reshape(-1, 3)
    k = cKDTree(seeds).query(flat, workers=-1)[1]
    return (step[k] + ((flat - seeds[k]) * lean[k]).sum(-1) / size).reshape(p.shape[:-1])


def berg(name, seed, long, deep, tall, parts, material, fine=1.0, ragged=1.0, dirty=0.5):
    """One iceberg, `long` by `deep` metres and `tall` above the water, floating at z = 0. `parts`: how many blocks it has
    broken into; `ragged`: how far melting has eaten it; `dirty`: how much of the glacier's rubble it carries."""
    from skimage.measure import marching_cubes

    r = np.random.default_rng(seed)
    step = max(long, deep, tall * 1.6) / (150 * fine)
    under = tall * 0.35 + step * 4
    half = np.array([long * 0.64 + step * 5, deep * 0.72 + step * 5])
    axes = [np.arange(-half[0], half[0], step), np.arange(-half[1], half[1], step), np.arange(-under, tall * 1.3, step)]
    p = np.stack(np.meshgrid(*axes, indexing="ij"), -1).astype("f4")
    shape = p.shape[:3]
    bend = np.stack([noise(r, shape, 60) for _ in range(3)], -1) * tall * 0.022 + np.stack([noise(r, shape, 22) for _ in range(3)], -1) * tall * 0.006
    q = p + bend * ragged
    solid = np.full(shape, 1e3, "f4")
    for k in range(parts):
        share = r.uniform(0.35, 0.7) if parts > 1 else 1.0
        middle = np.array([r.uniform(-0.5, 0.5) * long * (1 - share), r.uniform(-0.5, 0.5) * deep * 0.3, 0])
        size = np.array([long * share / 2, deep * r.uniform(0.65, 1.0) / 2, tall * (1.0 if k == 0 else r.uniform(0.25, 0.75))])
        block = np.full(shape, -1e3, "f4")
        for i in range(15):
            a = r.uniform(0, 2 * np.pi) if i > 5 else i * np.pi / 3 + r.uniform(-0.4, 0.4)
            up = r.uniform(-0.15, 0.45) if i < 10 else r.uniform(0.6, 1.6)
            n = np.array([np.cos(a), np.sin(a), up])
            n /= np.linalg.norm(n)
            reach = np.linalg.norm(n * size) * r.uniform(0.78, 1.0)
            block = np.maximum(block, ((q - middle) @ n.astype("f4")) - reach)
        lean = r.normal(0, 0.16, 2)
        block = np.maximum(block, q[..., 2] - size[2] * r.uniform(0.85, 1) - (q[..., :2] - middle[:2]) @ lean.astype("f4"))
        solid = np.minimum(solid, block)
    # wedges that have fallen out
    for _ in range(parts + 1):
        a, at = r.uniform(0, np.pi), r.uniform(-0.35, 0.35) * long
        side = (q[..., 0] - at) * np.cos(a) + q[..., 1] * np.sin(a) * 0.8
        floor = tall * r.uniform(0.15, 0.7)
        gap = np.maximum(np.abs(side) - (q[..., 2] - floor) * r.uniform(0.12, 0.5), floor - q[..., 2])
        solid = np.maximum(solid, -gap)
    big, small = cups(r, q, tall * 0.24), cups(r, q + bend, tall * 0.085)
    rough = noise(r, shape, 9)
    # melted into cups in some places, freshly split in the rest
    melt = np.clip(0.38 + 0.9 * noise(r, shape, 46), 0, 1)
    solid += ragged * tall * melt * (0.026 * (0.5 - big) + 0.012 * (0.5 - small)) + tall * 0.005 * rough
    split = 0.150 * splinters(r, p, tall * 0.50) + 0.060 * splinters(r, p, tall * 0.18) + 0.022 * splinters(r, p, tall * 0.07)
    solid += tall * (1 - 0.75 * melt) * split
    # the lake has eaten a notch at the water, and older ones stand tilted above it
    z = p[..., 2]
    solid += tall * 0.17 * np.exp(-((np.maximum(z - 0.02 * tall, 0) / (0.075 * tall)) ** 1.4))
    tip = r.normal(0, 0.10, 2)
    old = z + p[..., :2] @ tip.astype("f4") + bend[..., 0] * 0.3
    for k in range(3):
        solid += tall * 0.016 * np.exp(-(((old - tall * r.uniform(0.15, 0.6)) / (0.018 * tall)) ** 2))
    for k in range(3):  # closed on every side
        np.moveaxis(solid, k, 0)[[0, -1]] = 1
    v, f, _, _ = marching_cubes(solid, 0.0, spacing=(step,) * 3)
    where = v / step
    v = v + [axes[0][0], axes[1][0], axes[2][0]]

    def on(field):
        return map_coordinates(field, where.T, order=1, mode="nearest").astype("f4")

    hollow = on(gaussian_filter(solid, 3.5)) / (tall * 0.03)  # below zero on a rim, above it in a hollow
    layers = r.normal(size=1200) + 0.9 * gaussian_filter(r.normal(size=1200), 25, mode="wrap") * 9
    layers = gaussian_filter(layers, 1.1, mode="wrap")
    layers = layers / layers.std()
    tilt = r.normal(0, 0.35, 2)
    band = np.interp((v[:, 2] + v[:, :2] @ tilt) / tall * 260 + 500 + on(bend[..., 1]) / tall * 500, np.arange(1200), layers)
    dirt = np.clip((band - 1.7 + 1.3 * dirty) * 2.5, 0, 1) * np.clip(0.6 + 0.6 * on(noise(r, shape, 14)), 0, 1)
    dirt = np.maximum(dirt, np.clip(dirty - 0.75 + 0.5 * on(noise(r, shape, 30)), 0, 0.6))
    clear = np.clip(1.6 * on(noise(r, shape, 34)) - 0.9, 0, 1) * (1 - on(melt))
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(v))
    m.vertices.foreach_set("co", v.astype("f4").ravel())
    m.loops.add(f.size)
    m.loops.foreach_set("vertex_index", f[:, ::-1].astype("i4").ravel())
    m.polygons.add(len(f))
    m.polygons.foreach_set("loop_start", np.arange(0, f.size, 3, dtype="i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    for key, values in (("hollow", hollow), ("dirt", dirt), ("clear", clear)):
        m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", values)
    m.update(calc_edges=True)
    m.validate()
    o = bpy.data.objects.new(name, m)
    m.materials.append(material)
    return o


def ice(Paint, scale=1.0):
    """White and grainy where the sun has worked on it, blue in the hollows and near the water, rubble in bands."""
    p = Paint("ice")
    b = p.body
    geo = p.node("ShaderNodeNewGeometry")
    level = p.node("ShaderNodeSeparateXYZ", geo.outputs["Position"]).outputs[2]
    up = p.node("ShaderNodeSeparateXYZ", geo.outputs["Normal"]).outputs[2]
    patch = p.node("ShaderNodeTexNoise", geo.outputs["Position"], None, 0.9 / scale, 6.0, 0.6).outputs[0]
    crust = p.sum("ADD", p.sum("MULTIPLY", up, 0.55), p.sum("MULTIPLY", patch, 1.0))
    crust = p.sum("SUBTRACT", crust, p.sum("MULTIPLY", p.number("hollow"), 0.16))
    white = p.ramp(crust, (0.38, 0.0), (0.72, 1.0))
    c = p.mix(white, (0.40, 0.51, 0.555, 1), (0.70, 0.76, 0.765, 1))
    # windows of clear old ice, deep blue, crossed by white cracks
    warp = p.node("ShaderNodeTexNoise", geo.outputs["Position"], None, 1.3 / scale, 5.0, 0.65).outputs[1]
    there = p.node("ShaderNodeVectorMath", geo.outputs["Position"], p.node("ShaderNodeVectorMath", warp, (1.6 * scale,) * 3, operation="MULTIPLY").outputs[0]).outputs[0]
    stretch = p.node("ShaderNodeMapping", there)
    stretch.inputs["Scale"].default_value, stretch.inputs["Rotation"].default_value = (0.9 / scale, 0.5 / scale, 1.9 / scale), (0.4, 0.3, 0.6)
    cell = p.node("ShaderNodeTexVoronoi", stretch.outputs[0], None, 0.8, feature="DISTANCE_TO_EDGE").outputs[0]
    crack = p.sum("MULTIPLY", p.ramp(cell, (0.0, 1.0), (0.022, 0.0)), p.ramp(patch, (0.42, 0.0), (0.60, 1.0)))
    glass = p.mix(p.sum("MULTIPLY", crack, 0.55), (0.105, 0.235, 0.30, 1), (0.62, 0.72, 0.76, 1))
    window = p.sum("MULTIPLY", p.ramp(p.number("clear"), (0.30, 0.0), (0.55, 1.0)), 0.9)
    c = p.mix(window, c, glass)
    wet = p.ramp(p.sum("DIVIDE", level, 0.5 * scale), (0.12, 1.0), (0.9, 0.0))
    c = p.mix(p.sum("MULTIPLY", wet, 0.75), c, (0.13, 0.21, 0.23, 1))
    grit = p.node("ShaderNodeTexNoise", geo.outputs["Position"], None, 7.0 / scale, 8.0, 0.75).outputs[0]
    dusty = p.sum("MULTIPLY", p.ramp(up, (0.35, 0.0), (0.95, 0.6)), p.ramp(patch, (0.50, 0.0), (0.66, 1.0)))
    dirt = p.sum("MULTIPLY", p.sum("ADD", p.number("dirt"), dusty), p.ramp(grit, (0.36, 0.15), (0.60, 1.0)))
    c = p.mix(p.ramp(dirt, (0.05, 0.0), (0.85, 0.92)), c, p.mix(grit, (0.055, 0.056, 0.055, 1), (0.20, 0.19, 0.175, 1)))
    c = p.mix(p.sum("MULTIPLY", white, 0.8), c, p.mix(1.0, c, p.ramp(grit, (0.34, 0.72), (0.58, 1.04)), "MULTIPLY"))
    p.put(c, b.inputs["Base Color"])
    bare = p.sum("MAXIMUM", window, p.sum("SUBTRACT", 1.0, white))  # clear ice, wet and shining; the white crust is dull
    p.put(p.sum("SUBTRACT", 0.5, p.sum("MAXIMUM", p.sum("MULTIPLY", wet, 0.42), p.sum("MULTIPLY", bare, 0.40))), b.inputs["Roughness"])
    p.put(p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, p.ramp(dirt, (0.05, 0.0), (0.6, 1.0))), 0.8), b.inputs["Subsurface Weight"])
    b.inputs["Subsurface Radius"].default_value = (0.55, 0.82, 1.0)
    b.inputs["Subsurface Scale"].default_value = 0.30 * scale
    b.inputs["IOR"].default_value = 1.31
    bump = p.node("ShaderNodeBump")
    bump.inputs["Distance"].default_value, bump.inputs["Strength"].default_value = 0.16 * scale, 1.0
    crystals = p.node("ShaderNodeTexVoronoi", geo.outputs["Position"], None, 26.0 / scale).outputs[0]
    p.put(p.sum("ADD", p.sum("ADD", grit, p.sum("MULTIPLY", patch, 1.5)), p.sum("MULTIPLY", crystals, 0.35)), bump.inputs["Height"])
    p.put(bump.outputs[0], b.inputs["Normal"])
    return p.m
