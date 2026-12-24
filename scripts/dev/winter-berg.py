"""Icebergs of the open sea, shaped by numbers alone: broken off, rolled over, and melted smooth by waves (for blue-iceberg-scene.py).
The noise, cups and splinters come from lakes_ice.py."""
import importlib
import math

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d, label, map_coordinates

import lakes_ice

w = importlib.import_module("winter-kit")


def curve(x, points):
    """A smooth line through (x, value) pairs."""
    px, pv = np.array(points, "f4").T
    fine = np.linspace(px[0], px[-1], 600)
    return np.interp(x, fine, gaussian_filter1d(np.interp(fine, px, pv), 14, mode="nearest")).astype("f4")


def soft_max(a, b, k):
    h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1)
    return b * (1 - h) + a * h + k * h * (1 - h)


def berg(name, seed, material, step, high, deep, holes=(), under=9.0, tilt=(0.10, -0.05), old=((0.26, 0.03, 0.02), (0.5, 0.05, 0.02)), shrink=1.0):
    """One iceberg, floating at z = 0. `high`: how tall it stands along its length, as (x, metres) pairs; `deep`: how thick it
    is there; `holes`: arches the sea has worn through, as (x, half width, height, lean); `tilt`: how its layers lie since it
    last rolled; `old`: earlier waterlines, as (height as a share, slope along, slope across);
    `shrink`: carved large and then made so many times smaller, for the crumbs."""
    from skimage.measure import marching_cubes

    r = np.random.default_rng(seed)
    left, right = high[0][0], high[-1][0]
    top, thick = max(v for _, v in high), max(v for _, v in deep)
    axes = [np.arange(left - 6 * step - 2, right + 6 * step + 2, step), np.arange(-thick * 0.75, thick * 0.75, step), np.arange(-under, top * 1.12 + 4 * step, step)]
    x, y, z = (a.astype("f4") for a in np.meshgrid(*axes, indexing="ij", sparse=True))
    shape = (len(axes[0]), len(axes[1]), len(axes[2]))
    m = lambda metres: max(metres / step, 2.0)  # noqa: E731
    slow = [lakes_ice.noise(r, shape, m(s)) for s in (24, 24, 11)]
    u = x + 1.3 * slow[0] + 0.45 * slow[2]
    v = y + 1.5 * slow[1] + 0.35 * slow[2]
    H, D = curve(u, high), curve(u, deep)
    share = np.clip(z / np.maximum(H, 1.0), -1, 1)
    side = np.abs(v - 0.10 * D * np.sin(u / 9.0)) - D * 0.5 * (1.05 - 0.55 * np.clip(share, 0, 1) ** 1.6 + 0.25 * np.clip(-share, 0, 1))
    solid = soft_max(side * 0.9, z + 0.18 * v - H, 2.6)
    solid = soft_max(solid, np.maximum(left - u, u - right), 2.0)
    for at, half, tall, lean in holes:
        a = (u - at - lean * z) / half
        ring = np.sqrt(a * a + (np.maximum(z, -1.5) / tall) ** 2 + 1e-6) - 1 - 0.10 * (np.abs(v) / (thick * 0.5)) ** 2  # wider at its mouths
        solid = soft_max(solid, -ring * min(half, tall) * 0.8, 1.6)
        del a, ring
    del H, D, side
    # where the sea has washed it, it is smooth and fluted; above the oldest waterline it is broken and rough
    lines = [(top * k + a * x + b * y) for k, a, b in old]
    washed = 1 / (1 + np.exp(np.clip((z - lines[-1] - 1.2 * slow[2]) / 0.7, -20, 20)))
    p = np.stack(np.broadcast_arrays(x, y, z), -1).astype("f4")
    bowls = lakes_ice.cups(r, p + 0.5 * slow[2][..., None], 3.4)
    solid += washed * (0.50 * (0.45 - bowls))
    del bowls
    solid += washed * 0.20 * (0.45 - lakes_ice.cups(r, p * np.array([1, 1, 0.42], "f4"), 1.2))
    broken = 1.35 * lakes_ice.splinters(r, p, 7.5) + 0.62 * lakes_ice.splinters(r, p, 2.6) + 0.26 * lakes_ice.splinters(r, p, 0.95)
    solid += (1 - washed) * broken * 0.95
    # long cracks, where the next piece will go
    crack = np.minimum(np.abs(lakes_ice.noise(r, shape, m(13)) + 0.10 * slow[2]), np.abs(lakes_ice.noise(r, shape, m(19)) + 0.10 * slow[2]))
    solid += 0.55 * np.exp(-((crack / 0.035) ** 2)) * np.clip(1.3 - washed, 0.25, 1)
    del broken, p, crack
    for k in lines:  # the notch each waterline has cut
        solid += 0.75 * np.exp(-(((z - k + 0.3 * slow[2]) / 0.55) ** 2)) * (1 if k is lines[0] else 0.7)
    solid += 1.5 * np.exp(-((np.maximum(z - 0.1, 0) / 1.0) ** 1.5) - (np.minimum(z, 0) / 1.6) ** 2)  # and the one of today
    layers = z + tilt[0] * x + tilt[1] * y + 0.55 * slow[0]  # in metres, across the old snow's years
    for k in range(3):
        np.moveaxis(solid, k, 0)[[0, -1]] = 1
    whole, _ = label(solid < 0)  # nothing floats loose in the air
    solid = np.where((whole > 0) & (whole != np.bincount(whole.ravel())[1:].argmax() + 1), np.abs(solid) + 0.01, solid)
    del whole
    co, f, _, _ = marching_cubes(solid, 0.0, spacing=(step,) * 3)
    at = (co / step).T
    on = lambda field: map_coordinates(np.broadcast_to(field, shape), at, order=1, mode="nearest").astype("f4")  # noqa: E731
    fields = {"washed": on(washed), "layers": on(layers), "hollow": on(gaussian_filter(solid, 0.7 / step)) / 0.7}
    co = co + [axes[0][0], axes[1][0], axes[2][0]]
    data = bpy.data.meshes.new(name)
    data.vertices.add(len(co))
    data.vertices.foreach_set("co", (co / shrink).astype("f4").ravel())
    data.loops.add(f.size)
    data.loops.foreach_set("vertex_index", f[:, ::-1].astype("i4").ravel())
    data.polygons.add(len(f))
    data.polygons.foreach_set("loop_start", np.arange(0, f.size, 3, dtype="i4"))
    data.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    for key, values in fields.items():
        data.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", values)
    data.update(calc_edges=True)
    data.materials.append(material)
    print(name, len(co), "points", flush=True)
    return bpy.data.objects.new(name, data)


def ice(scale=1.0):
    """White and full of air where it is old snow; blue and clear in the seams where meltwater froze again, and wherever the
    sea has washed the crust away. Light goes in and comes out blue."""
    p = w.Paint("berg")
    seam = p.node("ShaderNodeCombineXYZ", 0.0, 0.0, p.sum("MULTIPLY", p.number("layers"), 1.0 / scale)).outputs[0]
    where = p.node("ShaderNodeNewGeometry").outputs["Position"]
    level = p.node("ShaderNodeSeparateXYZ", where).outputs[2]
    up = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Normal"]).outputs[2]
    wide = p.node("ShaderNodeTexNoise", seam, None, 0.34, 7.0, 0.72).outputs[0]
    thin = p.node("ShaderNodeTexNoise", seam, None, 2.1, 4.0, 0.7).outputs[0]
    patch = p.node("ShaderNodeTexNoise", where, None, 0.16 / scale, 6.0, 0.6).outputs[0]
    fine = p.node("ShaderNodeTexNoise", where, None, 2.3 / scale, 8.0, 0.7).outputs[0]
    bands = p.sum("MAXIMUM", p.ramp(wide, (0.54, 0.0), (0.60, 1.0)), p.sum("MULTIPLY", p.ramp(thin, (0.62, 0.0), (0.67, 1.0)), 0.7))
    bare = p.sum("ADD", p.sum("MULTIPLY", p.number("washed"), 0.55), p.sum("MULTIPLY", p.sum("SUBTRACT", patch, 0.5), 1.4))
    bare = p.sum("ADD", bare, p.sum("MULTIPLY", p.number("hollow"), 0.35))
    blue = p.ramp(bare, (0.20, 0.0), (0.95, 0.75))
    blue = p.sum("MAXIMUM", blue, p.sum("MULTIPLY", p.sum("MULTIPLY", bands, p.ramp(fine, (0.36, 0.55), (0.62, 1.0))), p.ramp(patch, (0.36, 0.12), (0.60, 0.95))))  # clear here, clouded there
    snow = p.ramp(p.sum("ADD", up, p.sum("MULTIPLY", p.sum("SUBTRACT", fine, 0.5), 0.6)), (0.50, 0.0), (0.72, 1.0))  # new snow on its shoulders
    blue = p.sum("MULTIPLY", blue, p.sum("SUBTRACT", 1.0, p.sum("MULTIPLY", snow, p.ramp(level, (2.0, 0.0), (5.0, 0.9)))))
    c = p.mix(blue, (0.82, 0.838, 0.845), (0.30, 0.50, 0.60))
    c = p.mix(p.ramp(level, (-0.3 * scale, 1.0), (0.6 * scale, 0.0)), c, (0.42, 0.50, 0.52))  # wet at the water
    p.set(Base_Color=c, IOR=1.31, Specular_IOR_Level=0.5)
    p.set(Roughness=p.sum("SUBTRACT", 0.62, p.sum("MULTIPLY", blue, 0.42)))
    p.set(Subsurface_Weight=0.40, Subsurface_Scale=0.35 * scale)
    p.body.inputs["Subsurface Radius"].default_value = (0.45, 0.8, 1.0)
    crystals = p.node("ShaderNodeTexVoronoi", where, None, 7.0 / scale).outputs[0]
    p.set(Normal=p.bump(p.sum("ADD", fine, p.sum("MULTIPLY", crystals, 0.35)), 0.22 * scale, 1.0))
    return p.m
