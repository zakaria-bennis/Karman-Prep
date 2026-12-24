"""The sacred lotus as it stands in shallow water in July: round leaves on stems a yard high, others flat on the water, pink and
white flowers above them, buds, and the pods of flowers that are over. Modelled at its true size; each stands on z = 0."""
import importlib

import numpy as np

lakes = importlib.import_module("lakes-kit")
import lakes_flowers as flowers  # noqa: E402

Heap, way, UP = flowers.Heap, flowers.way, flowers.UP


def skin():
    """The leaf: matt and blue-green, for water runs off it, lit through from behind, its two dozen ribs paler and forked."""
    p = lakes.Paint("lotus leaf")
    own = p.node("ShaderNodeAttribute", attribute_name="own").outputs["Color"]
    one = p.node("ShaderNodeObjectInfo").outputs["Random"]
    at = p.node("ShaderNodeNewGeometry").outputs["Position"]
    stain = p.node("ShaderNodeTexNoise", at, None, 5.0, 8.0, 0.65).outputs[0]
    c = p.node("ShaderNodeHueSaturation", None, 0.95, p.ramp(one, (0.0, 0.75), (1.0, 1.2)), 1.0, own).outputs[0]
    c = p.mix(p.ramp(stain, (0.63, 0.0), (0.72, 0.8)), c, (0.15, 0.095, 0.035, 1))
    p.put(c, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.52
    p.body.inputs["Specular IOR Level"].default_value = 0.35
    b = p.node("ShaderNodeBump")
    b.inputs["Distance"].default_value, b.inputs["Strength"].default_value = 0.004, 0.5
    p.put(p.node("ShaderNodeTexNoise", at, None, 38.0, 5.0, 0.6).outputs[0], b.inputs["Height"])
    p.put(b.outputs[0], p.body.inputs["Normal"])
    through = p.node("ShaderNodeBsdfTranslucent", p.mix(1.0, c, (1.30, 1.15, 0.62, 1), "MULTIPLY"))
    p.put(p.node("ShaderNodeMixShader", 0.42, p.body.outputs[0], through.outputs[0]).outputs[0], next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
    return p.m


def leaf(name, seed, material, high=0.8, wide=0.30, cup=0.22, torn=1, age=0.0):
    """A leaf `wide` in radius on its stem, `high` above the water (0: it floats). `cup`: how deep its bowl is; `age`: how far its rim
    has dried."""
    h = Heap(seed)
    r = h.r
    waves = lambda a, many, much: sum(r.normal(0, much) * np.cos(k * a + p) for k, p in zip(many, r.uniform(0, 6.3, len(many))))  # noqa: E731
    a, out = np.meshgrid(np.linspace(0, 2 * np.pi, 264), np.concatenate([np.linspace(0, 0.9, 20), np.linspace(0.93, 1, 5)]))
    rim = 1 + waves(a, (1, 2, 3, 5), 0.035) + waves(a, (9, 14), 0.008)
    for _ in range(torn):
        rim = rim * (1 - r.uniform(0.08, 0.35) * np.exp(-(((a - r.uniform(0, 6.3) + np.pi) % (2 * np.pi) - np.pi) / r.uniform(0.03, 0.12)) ** 2))
    ribs = np.abs(np.cos(a * 11))  # sunk along the ribs, puffed between
    fork = np.abs(np.cos(a * 22))
    line = np.maximum(np.exp(-(((1 - ribs) * out * 9) ** 2)), np.exp(-(((1 - fork) * out * 9) ** 2)) * (out > 0.55))
    if high:
        z = cup * out**1.7 + out**2.2 * waves(a, (2, 3, 4), 0.11) + out**5 * waves(a, (6, 8, 11), 0.045)
    else:
        z = 0.02 + out**4 * waves(a, (3, 5, 7), 0.018)
    z = z - 0.0065 * line * np.clip(out * 3, 0, 1)
    tilt, lean = r.uniform(0.05, 0.55) if high else 0.0, r.uniform(0, 6.3)
    x, y = out * rim * np.cos(a), out * rim * np.sin(a)
    along = x * np.cos(lean) + y * np.sin(lean)
    x, y, z = x + (np.cos(tilt) - 1) * along * np.cos(lean) + z * np.sin(tilt) * np.cos(lean), y + (np.cos(tilt) - 1) * along * np.sin(lean) + z * np.sin(tilt) * np.sin(lean), z * np.cos(tilt) - along * np.sin(tilt)
    green, pale, dry = np.array((0.070, 0.122, 0.070)), np.array((0.150, 0.215, 0.095)), np.array((0.235, 0.165, 0.060))
    c = green + (pale - green) * np.clip(0.55 * line + 0.8 * np.exp(-out / 0.05), 0, 1)[..., None]
    c = c + (dry - c) * np.clip((out - 1.02 + 0.5 * age + waves(a, (2, 3, 5), 0.06) * (age > 0)) * 6, 0, 0.9)[..., None]
    foot = np.array([*r.normal(0, 0.10, 2), 0.0]) * bool(high)
    h.add(np.stack([x * wide, y * wide, z * wide + high], -1), c)
    if high:
        bow = r.normal(0, 0.05, 2)
        h.stalk([foot * (1 - t) + np.array([*(bow * np.sin(np.pi * t)), high * t - 0.15 * (1 - t)]) for t in np.linspace(0, 1, 9)], 0.013, (0.095, 0.130, 0.045), 6)
    return h, material, name


def finish(h, material, name):
    o = h.plant(name)
    o.data.materials.clear()
    o.data.materials.append(material)
    return o


def leaves(seed=11):
    m = skin()
    standing = [finish(*leaf(f"lotus_{k}", seed + k, m, high, wide, cup, torn, age)) for k, (high, wide, cup, torn, age) in enumerate(((0.75, 0.31, 0.24, 1, 0.0), (1.05, 0.34, 0.12, 0, 0.0), (0.55, 0.27, 0.38, 2, 0.0), (0.90, 0.29, 0.02, 1, 0.12), (1.20, 0.26, 0.30, 0, 0.0), (0.42, 0.33, 0.10, 3, 0.25), (0.65, 0.22, 0.55, 0, 0.0)))]
    floating = [finish(*leaf(f"lotus_flat_{k}", seed + 20 + k, m, 0, wide, 0, torn, age)) for k, (wide, torn, age) in enumerate(((0.24, 0, 0.0), (0.18, 1, 0.1), (0.28, 2, 0.0), (0.12, 0, 0.0)))]
    return standing, floating


def flower(name, seed, pink=1.0, open_=0.7, high=1.25):
    """Pink at the tips and along the veins, white at the heart, with its yellow pod inside. `open_`: 0 a bud, 1 its petals lie flat."""
    h = Heap(seed)
    r = h.r
    bow = r.normal(0, 0.06, 2)
    h.stalk([np.array([*(bow * np.sin(np.pi * t)), high * t - 0.15 * (1 - t)]) for t in np.linspace(0, 1, 9)], 0.012, (0.095, 0.130, 0.045), 6)
    top, nod = UP * high, way(r.uniform(0, 6.3), 0) * r.uniform(0, 0.22)
    white, rose = np.array((0.80, 0.74, 0.70)), np.array((0.74, 0.30, 0.42)) * pink + np.array((0.80, 0.76, 0.70)) * (1 - pink)
    for ring, (n, spread, long, wide) in enumerate(((6, 1.0, 0.120, 0.070), (7, 0.78, 0.122, 0.070), (7, 0.55, 0.112, 0.062), (5, 0.34, 0.095, 0.050))):
        for k in range(n):
            a = 2 * np.pi * (k + 0.5 * ring) / n + r.normal(0, 0.12)
            lift = 1.48 - 1.42 * spread * open_ + r.normal(0, 0.09) * open_
            out = way(a, lift) + nod
            h.blade(top + way(a, 0) * 0.014, out, way(a, lift + 1.5), long * r.uniform(0.9, 1.08), wide * r.uniform(0.9, 1.08), white, rose * r.uniform(0.92, 1.05), droop=-0.42 + 0.30 * open_ * spread, fold=-0.40, blunt=1.15, rows=9)
    if open_ > 0.35:
        pod(h, top + UP * 0.012 + nod * 0.02, 0.020, (0.50, 0.42, 0.06))
        for k in range(70):
            a = k * 2.4
            h.blade(top + way(a, 0) * 0.015, way(a, r.uniform(0.5, 1.2)), way(a, 1.4), 0.030, 0.003, (0.72, 0.58, 0.16), (0.70, 0.45, 0.06), rows=3)
    return h.plant(name)


def pod(h, at, wide, colour):
    """The flat-topped cone that holds the seeds."""
    a, t = np.meshgrid(np.linspace(0, 2 * np.pi, 20), np.array([0, 0.3, 0.7, 0.95, 1.0, 1.0, 1.0]))
    ring = np.array([0.25, 0.55, 0.88, 1.0, 0.96, 0.6, 0.0])[:, None]
    dots = 1 - 0.6 * (np.cos(a * 7) > 0.6) * (np.abs(ring - 0.6) < 0.05)
    h.add(at + np.stack([wide * ring * np.cos(a), wide * ring * np.sin(a), wide * 1.3 * t], -1), np.array(colour) * dots[..., None])


def spent(name, seed, high=1.1, dry=False):
    h = Heap(seed)
    bow = h.r.normal(0, 0.10, 2)
    tone = np.array((0.16, 0.10, 0.05) if dry else (0.13, 0.17, 0.05))
    h.stalk([np.array([*(bow * np.sin(np.pi * t)), high * t - 0.15 * (1 - t)]) for t in np.linspace(0, 1, 9)], 0.011, tone * 0.8, 6)
    pod(h, UP * high, 0.045, tone)
    return h.plant(name)


def blooms(seed=60):
    """Flowers, buds and pods, and how often each is seen."""
    return [
        flower("lotus_open", seed, 1.0, 0.72, 1.25),
        flower("lotus_wide", seed + 1, 0.8, 0.98, 1.10),
        flower("lotus_cup", seed + 2, 1.0, 0.45, 1.38),
        flower("lotus_white", seed + 3, 0.05, 0.78, 1.22),
        flower("lotus_bud", seed + 4, 1.15, 0.0, 1.30),
        flower("lotus_young", seed + 5, 0.9, 0.05, 0.95),
        spent("lotus_pod", seed + 6),
        spent("lotus_dry", seed + 7, 0.95, True),
    ], [3, 2, 3, 2, 3, 2, 3, 1]
