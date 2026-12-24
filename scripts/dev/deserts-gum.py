"""Ghost gums (Corymbia aparrerinja, central Australia): a trunk as white and smooth as a peeled egg, bent the way sixty
years of wind and drought bent it, parting into long bare limbs; and only at their ends the thin leaves, which hang down
and let the light through.

`grow(seed, tall)` gives one Blender object, about `tall` metres high, standing at the origin."""
import importlib
import math

import numpy as np

desert = importlib.import_module("deserts-kit")
poppy = importlib.import_module("deserts-poppy")
quiver = importlib.import_module("deserts-quiver")
baobab = importlib.import_module("deserts-baobab")


def bark():
    """Chalk white, a little rose where last year's skin has just come off, gray in the folds, with the dark lips of lost
    branches."""
    import bpy

    if bpy.data.materials.get("gum bark"):
        return bpy.data.materials["gum bark"]
    p = desert.Paint("gum bark")
    spot = p.node("TexCoord").outputs["Object"]
    x, y, z = p.node("SeparateXYZ", spot).outputs
    clouds = p.node("TexNoise", spot)
    clouds.inputs["Scale"].default_value, clouds.inputs["Detail"].default_value = 1.1, 7.0
    fine = p.node("TexNoise", p.node("CombineXYZ", x, y, p.sum("MULTIPLY", z, 3.5)).outputs[0])  # wrinkles run round it
    fine.inputs["Scale"].default_value, fine.inputs["Detail"].default_value, fine.inputs["Roughness"].default_value = 5.0, 9.0, 0.7
    skin = p.ramp(clouds.outputs[0], (0.30, (0.56, 0.52, 0.47)), (0.45, (0.76, 0.735, 0.69)), (0.62, (0.80, 0.775, 0.73)), (0.74, (0.74, 0.64, 0.56)))
    skin = p.mix(1.0, skin, p.ramp(fine.outputs[0], (0.28, 0.62), (0.46, 1.0), (0.7, 1.05)), "MULTIPLY")
    eyes = p.node("TexVoronoi", p.node("CombineXYZ", x, y, p.sum("MULTIPLY", z, 1.5)).outputs[0])
    eyes.inputs["Scale"].default_value = 0.85
    skin = p.mix(1.0, skin, p.ramp(eyes.outputs[0], (0.045, 0.16), (0.085, 0.72), (0.12, 1.0)), "MULTIPLY")
    skin = p.mix(1.0, skin, p.ramp(p.sum("DIVIDE", z, 0.9), (0.0, (0.62, 0.36, 0.24)), (1.0, (1.0, 1.0, 1.0))), "MULTIPLY")  # red dust, thrown up by the rain
    p.put(skin, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.55, 0.3
    p.put(p.bump(fine.outputs[0], 0.022, 1.0, p.bump(clouds.outputs[0], 0.10)), p.body.inputs["Normal"])
    return p.m


def grow(seed=1, tall=12.0, stems=1, full=1.0):
    r = np.random.default_rng(seed)
    first, wood, green = [], poppy.Shape(), poppy.Shape()

    def leaves(at, way):
        for _ in range(int(r.integers(14, 30) * full)):
            foot = at + r.normal(0, 0.20, 3)
            fall = np.array([*r.normal(0, 0.45, 2), -1.0]) + way * 0.3
            fall /= np.linalg.norm(fall)
            a, b, down = poppy.frame(fall)
            long, half = r.uniform(0.09, 0.16), r.uniform(0.009, 0.014)
            t = np.linspace(0, 1, 5)[:, None]
            curve = foot + down * long * t + a * long * 0.22 * np.sin(t * 2.6)
            edge = b * half * np.array([0.3, 1.0, 0.9, 0.55, 0.03])[:, None]
            green.patch(np.stack([curve - edge, curve + edge], 1), np.array((0.165, 0.200, 0.095)) * r.uniform(0.6, 1.4) + r.choice([0, 1], p=[0.9, 0.1]) * np.array((0.10, 0.04, 0.0)))

    def branch(at, way, thick, long, level):
        steps = 9
        path, on = [at], way / np.linalg.norm(way)
        drift = r.normal(0, 0.10, 3)
        for k in range(steps - 1):  # each year it grew toward the light again
            on = on + drift * math.sin(k * 0.9 + seed) + r.normal(0, 0.07, 3) + [0, 0, 0.055]
            on /= np.linalg.norm(on)
            path.append(path[-1] + on * long / (steps - 1))
        path = np.array(path)
        slim = thick * np.linspace(1, 0.70, steps) * (1 + 0.05 * np.sin(np.arange(steps) * 1.9 + seed))
        if level <= 2:
            swell = 1 + (0.55 if level else 0.45) * np.exp(-np.arange(steps) / (1.2 if level else 0.7))
            first.append(baobab.closed(*quiver.limb(path, slim * swell), quiver.ROUND))
        elif level <= 4:
            p, f = quiver.limb(path[::2], slim[::2])
            wood.points.append(p), wood.faces.append(f + wood.n), wood.tones.append(np.zeros((len(p), 3)))
            wood.n += len(p)
        else:
            green.strip(path[::2], slim[::2] * 2, np.array((0.30, 0.20, 0.13)) * r.uniform(0.7, 1.2))
        if level >= 5:
            leaves(path[-1], on), leaves(path[4], on)
        if level == 6:
            return
        for k in range(2 if r.uniform() < 0.72 else 3):
            turn = r.normal(0, 0.52, 3) * [1, 1, 0.6]
            branch(path[-1] - on * slim[-1] * 0.5, on + turn, slim[-1] * (0.80 if k == 0 else r.uniform(0.50, 0.70)), long * r.uniform(0.62, 0.88), level + 1)
        if level in (2, 3) and r.uniform() < 0.6:
            branch(path[5], on + r.normal(0, 0.8, 3), slim[5] * 0.42, long * 0.5, level + 2)

    for k in range(stems):
        q = r.uniform(0, math.tau)
        lean = 0.10 if stems == 1 else 0.38
        branch(np.array([math.cos(q), math.sin(q), 0]) * 0.16 * (stems > 1) - [0, 0, 0.25], np.array([math.cos(q) * lean, math.sin(q) * lean, 1.0]), 0.028 * tall * (1 if stems == 1 else 0.72), tall * r.uniform(0.27, 0.34), 0)
    p, f = baobab.grown_together(first, f"gum {seed} wood", 0.030)
    wood.points.insert(0, p), wood.faces.insert(0, f)
    wood.faces[1:] = [g + len(p) for g in wood.faces[1:]]
    wood.tones.insert(0, np.zeros((len(p), 3)))
    return importlib.import_module("deserts-saguaro").joined([wood.done(f"gum {seed}", bark()), green.done(f"gum leaves {seed}", poppy.silk())], f"ghost gum {seed}")
