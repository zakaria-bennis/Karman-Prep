"""The skin of still water: hundreds of small ripples as a real net, never a painted bump. For the ponds."""
import importlib
import math

import numpy as np

s = importlib.import_module("streams-kit")
smooth = s.smooth


def waves(x, y, cell, wind=0.9, steep=0.0052, calm=0.22, seed=3):
    """Ripples of every length in a light breeze, gone in the lanes where the air is still. `cell`: how fine the net is
    there; what is too short for it is left to the mirror's roughness."""
    r, z = np.random.default_rng(seed), np.zeros_like(x)
    breeze = smooth(-0.7, 0.9, s.Wander(9, 51)(x, y * 0.45) + 0.4 * s.Wander(3, 52)(x, y * 0.6))
    for long in np.geomspace(0.07, 2.6, 130):
        way = wind + r.normal(0, 0.75)
        near = smooth(2.0, 5.0, long / cell)
        z += near * steep * (0.5 if long > 0.8 else 1.0) * long / math.tau * np.sin((x * math.cos(way) + y * math.sin(way)) * math.tau / long + r.uniform(0, math.tau))
    return z * (calm + (1 - calm) * breeze)


def pond(eye, spread, level, near=0.9, far=95.0, n=1500, **ripple):
    """The water before the camera, its rows evenly spaced by the angle one looks down at them."""
    row = eye / np.tan(np.linspace(math.atan(eye / near), math.atan(eye / far), n))
    y, x = np.meshgrid(row, np.linspace(-1, 1, n), indexing="ij")
    x = x * (y * spread + 1.2)
    cell = np.maximum(np.gradient(y, axis=0), np.gradient(x, axis=1))
    water = s.sheet("water", x, y, waves(x, y, cell, **ripple))
    water.data.materials.append(s.water_material(level, ridge=0, ripple=0.00012, tint=(0.80, 0.93, 0.88), roughness=0.012))
    return water
