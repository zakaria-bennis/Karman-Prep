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
    skin = p.ramp(clouds.outputs[0], (0.32, (0.42, 0.37, 0.32)), (0.46, (0.74, 0.71, 0.66)), (0.62, (0.80, 0.775, 0.73)), (0.74, (0.74, 0.64, 0.56)))
    skin = p.mix(1.0, skin, p.ramp(fine.outputs[0], (0.28, 0.62), (0.46, 1.0), (0.7, 1.05)), "MULTIPLY")
    eyes = p.node("TexVoronoi", p.node("CombineXYZ", x, y, p.sum("MULTIPLY", z, 1.5)).outputs[0])
    eyes.inputs["Scale"].default_value = 0.85
    skin = p.mix(1.0, skin, p.ramp(eyes.outputs[0], (0.060, 0.10), (0.105, 0.55), (0.16, 1.0)), "MULTIPLY")
    skin = p.mix(1.0, skin, p.ramp(p.sum("DIVIDE", z, 0.9), (0.0, (0.62, 0.36, 0.24)), (1.0, (1.0, 1.0, 1.0))), "MULTIPLY")  # red dust, thrown up by the rain
    p.put(skin, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.55, 0.3
    p.put(p.bump(fine.outputs[0], 0.022, 1.0, p.bump(clouds.outputs[0], 0.10)), p.body.inputs["Normal"])
    return p.m


def grow(seed=1, tall=12.0, stems=1, full=1.0):
    r = np.random.default_rng(seed)
    first, wood, green = [], poppy.Shape(), poppy.Shape()

    def leaves(at, way):
        """A spray: thin hanging twigs, and on each of them its leaves, two by two."""
        for _ in range(int(r.integers(3, 7) * full)):
            go = way * 0.6 + r.normal(0, 0.55, 3)
            go /= np.linalg.norm(go)
            t = np.linspace(0, 1, 6)[:, None]
            long = r.uniform(0.28, 0.62)
            twig = at + go * long * t - np.array([0, 0, 1.0]) * long * 0.55 * t**2
            green.strip(twig, np.linspace(0.008, 0.003, 6), np.array((0.34, 0.22, 0.13)) * r.uniform(0.7, 1.2))
            for u in np.linspace(0.18, 1.0, int(r.integers(6, 13))):
                foot = np.array([np.interp(u, t[:, 0], twig[:, j]) for j in range(3)])
                fall = np.array([*r.normal(0, 0.50, 2), -1.0]) + go * 0.35
                a, b, down = poppy.frame(fall / np.linalg.norm(fall))
                size, half = r.uniform(0.09, 0.17), r.uniform(0.009, 0.015)
                v = np.linspace(0, 1, 5)[:, None]
                curve = foot + down * size * v + a * size * 0.22 * np.sin(v * 2.6)
                edge = b * half * np.array([0.25, 1.0, 0.9, 0.55, 0.03])[:, None]
                green.patch(np.stack([curve - edge, curve + edge], 1), np.array((0.165, 0.200, 0.095)) * r.uniform(0.6, 1.4) + r.choice([0, 1], p=[0.92, 0.08]) * np.array((0.10, 0.04, 0.0)))

    def branch(at, way, thick, long, level):
        steps = 9
        path, on = [at], way / np.linalg.norm(way)
        drift = r.normal(0, 0.10, 3)
        for k in range(steps - 1):  # each year it grew toward the light again
            on = on + drift * math.sin(k * 0.9 + seed) + r.normal(0, 0.07, 3) + [0, 0, 0.055]
            on /= np.linalg.norm(on)
            path.append(path[-1] + on * long / (steps - 1))
        path = np.array(path)
        slim = thick * np.linspace(1, 0.70, steps) * (1 + 0.025 * np.sin(np.arange(steps) * 1.3 + seed))
        if level <= 2:
            swell = 1 + (0.45 if level else 0.85) * np.exp(-np.arange(steps) / (1.2 if level else 0.55))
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


def shed(seed):
    """What a gum lets fall: curled ribbons of bark, a few leaves, a twig."""
    r = np.random.default_rng(seed)
    s = poppy.Shape()
    for _ in range(int(r.integers(2, 5))):
        q, long, half = r.uniform(0, math.tau), r.uniform(0.15, 0.70), r.uniform(0.012, 0.038)
        t = np.linspace(0, 1, 10)[:, None]
        way, side = np.array([math.cos(q), math.sin(q), 0]), np.array([-math.sin(q), math.cos(q), 0])
        mid = np.array([*r.normal(0, 0.22, 2), 0.012]) + way * long * (t - 0.5) + side * long * 0.15 * np.sin(t * r.uniform(1, 4)) + np.array([0, 0, 1.0]) * (0.02 + 0.05 * r.uniform() * np.sin(t * math.pi * r.uniform(0.6, 2)) ** 2)
        v = np.linspace(-1, 1, 5)
        curl = r.uniform(0.6, 2.4)
        grid = mid[:, None] + (side * half)[None, None] * np.sin(v * curl)[None, :, None] / curl + np.array([0, 0, half])[None, None] * (1 - np.cos(v * curl))[None, :, None] / curl
        s.patch(grid, np.array(((0.50, 0.40, 0.31), (0.34, 0.22, 0.15), (0.60, 0.53, 0.45))[int(r.integers(3))]) * r.uniform(0.6, 1.1))
    for _ in range(9):
        q = r.uniform(0, math.tau)
        a, b = np.array([math.cos(q), math.sin(q), 0]), np.array([-math.sin(q), math.cos(q), 0])
        at, t = np.array([*r.normal(0, 0.3, 2), 0.008]), np.linspace(0, 1, 5)[:, None]
        curve, edge = at + a * 0.13 * t + b * 0.03 * np.sin(t * 2.6), b * 0.011 * np.array([0.2, 1, 0.9, 0.5, 0.03])[:, None]
        s.patch(np.stack([curve - edge, curve + edge + [0, 0, 0.004]], 1), np.array((0.36, 0.23, 0.12)) * r.uniform(0.5, 1.3))
    return s.done(f"shed {seed}", poppy.silk())


def fallen(seed, long=4.0):
    """A limb the last storm broke off, gray by now, lying on its own branches."""
    r = np.random.default_rng(seed)
    s = poppy.Shape()

    def lie(at, q, long, thick, level):
        t = np.linspace(0, 1, 11)[:, None]
        way, side = np.array([math.cos(q), math.sin(q), 0]), np.array([-math.sin(q), math.cos(q), 0])
        path = at + way * long * t + side * long * 0.12 * np.sin(t * r.uniform(2, 5) + r.uniform(0, 3)) + np.array([0, 0, 1.0]) * (0.10 * long * np.sin(t * math.pi) * r.uniform(0, 1) + 0.10 * long * level * t * r.uniform(-0.3, 1))
        path[:, 2] = np.maximum(path[:, 2], thick * 0.6)
        p, f = quiver.limb(path, thick * np.linspace(1, 0.35, 11))
        s.points.append(p), s.faces.append(f + s.n), s.tones.append(np.tile(np.array((0.40, 0.355, 0.31)) * r.uniform(0.75, 1.1), (len(p), 1)))
        s.n += len(p)
        if level < 4:
            for _ in range(int(r.integers(2, 4))):
                k = int(r.integers(3, 10))
                lie(path[k], q + r.choice([-1, 1]) * r.uniform(0.35, 1.0), long * r.uniform(0.35, 0.6), thick * 0.5, level + 1)

    lie(np.zeros(3), 0.0, long, 0.022 * long, 0)
    return s.done(f"fallen limb {seed}", poppy.silk())
