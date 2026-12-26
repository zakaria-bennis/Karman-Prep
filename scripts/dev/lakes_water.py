"""Still water seen from above: hundreds of real wave lengths moved as shape, never a painted ripple. Near the camera they break
the mirror, far off they only dull it. After the coasts' recipe (black-sand-scene.py).
"""
import importlib

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

lakes = importlib.import_module("lakes-kit")


def waves(wind, shortest, longest, toward, count=260, seed=5):
    """(kx, ky, height, phase, length), one row a wave. `wind`: their mean square slope, 0.0005 for a near mirror and 0.02 for a
    breeze; `toward`: the way they run, in radians from straight ahead."""
    r = np.random.default_rng(seed)
    length = np.exp(r.uniform(np.log(shortest), np.log(longest), count))
    way = toward + r.normal(0, 0.35 + 0.35 * np.clip(np.log(longest / length) / 3, 0, 1))
    high = length**0.95 * np.abs(r.normal(size=count)) * np.minimum(1, (longest * 0.6 / length) ** 1.3)
    k = 2 * np.pi / length
    high *= np.sqrt(max(wind, 1e-12) / np.sum((k * high) ** 2 / 2))
    return np.stack([k * np.sin(way), k * np.cos(way), high, r.uniform(0, 2 * np.pi, count), length], 1)


def still(eye, half, steepest, wind=0.0012, shortest=0.25, longest=14.0, toward=0.6, breath=60.0, calm=0.05, rows=1100, cols=1100, far=0.004, murk=None):
    """The surface at z = 0. `steepest`: how far below level the view reaches, in degrees; `breath`: how wide the patches are in which
    the wind touches the water, in metres, with lanes as smooth as `calm` between them. `murk`:
    (colour, share, from, to) what floats in it shows its own colour, more of it from one distance to another.
    `wind=0`: a perfect mirror, for a place whose shader breaks it live (`broken` in lib/places/lake/water.ts)."""
    r = np.radians
    down = np.concatenate([np.linspace(r(steepest), r(steepest * 0.12), rows * 2 // 3), np.geomspace(r(steepest * 0.12), r(far), rows // 3 + 1)[1:]])
    if far > steepest * 0.12:  # a lake that ends well below the horizon
        down = np.linspace(r(steepest), r(far), rows)
    ahead = eye / np.tan(down)
    y = np.repeat(ahead[:, None], cols, 1)
    x = np.linspace(-1.15, 1.15, cols)[None] * np.tan(r(half)) * y
    fine = np.maximum(np.abs(np.gradient(ahead))[:, None] * 2.4, y * 2.3 * np.tan(r(half)) / cols * 2.4)
    # breaths of wind lie across the view in long streaks, wider the farther one looks
    patch = np.zeros_like(x)
    for size, share, seed in ((breath, 0.55, 16), (breath * 0.22, 0.30, 17), (breath * 5.0, 0.40, 18)):
        q = gaussian_filter(np.random.default_rng(seed).normal(size=(512, 512)), 14, mode="wrap")
        q /= q.std()
        patch += share * map_coordinates(q, [y / size * 14 % 512, x / size / 3.0 * 14 % 512], order=1, mode="wrap")
    gust = np.clip(0.75 + patch, calm, 2.2)
    w = waves(wind, shortest, longest, toward)
    z, lost = np.zeros(x.shape), np.zeros(x.shape)
    for kx, ky, high, phase, length in w:
        keep = np.clip((length / fine - 2.2) * 0.45, 0, 1)  # a wave the mesh can only draw in corners is roughness
        lost += (high * 2 * np.pi / length) ** 2 / 2 * (1 - keep**2)
        some = np.flatnonzero(keep.max(1) > 0)
        if len(some):
            s = slice(some[0], some[-1] + 1)
            z[s] += np.cos(kx * x[s] + ky * y[s] + phase) * high * keep[s]
    rough = np.clip(np.sqrt(np.sqrt(np.maximum(lost, 1e-9)) * np.sqrt(gust)) * 0.75, 0.010 if wind else 0.0, 0.22 if wind else 0.0)
    colour, share, start, end = murk or ((0, 0, 0), 0, 0, 1)
    thick = share * np.clip((y - start) / (end - start), 0, 1) * np.clip(1 - 0.30 * patch, 0.45, 1.3)
    water = lakes.sheet("water", x, y, z * gust, [("rough", rough), ("murk", thick)])
    p = lakes.Paint("water")
    dull = p.number("rough")
    mirror, clear = p.node("ShaderNodeBsdfAnisotropic", (1, 1, 1, 1), dull), p.node("ShaderNodeBsdfRefraction", (1, 1, 1, 1), 0.0, 1.333)
    surface = p.node("ShaderNodeMixShader", p.node("ShaderNodeFresnel", 1.333).outputs[0], clear.outputs[0], mirror.outputs[0]).outputs[0]
    if murk:
        surface = p.node("ShaderNodeMixShader", p.number("murk"), surface, p.node("ShaderNodeBsdfDiffuse", (*colour, 1)).outputs[0]).outputs[0]
    shadow = p.node("ShaderNodeLightPath").outputs["Is Shadow Ray"]
    surface = p.node("ShaderNodeMixShader", shadow, surface, p.node("ShaderNodeBsdfTransparent").outputs[0]).outputs[0]
    p.put(surface, next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
    water.data.materials.append(p.m)
    return water
