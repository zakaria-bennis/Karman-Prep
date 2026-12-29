# The floor of the valley where the village stands, and the lane through it. valley-bake.py lays this floor into the
# valley's own land; the rest of this folder stands the houses, the fences and our cabin on it.
# World units are the valley's own (x across, y along, z up); the village itself is in metres from our cabin's front
# door, x right, y up, z back toward the home page's view. The same lane is in src/lib/valley/village/paint.ts.
import numpy as np

from kit import fbm

M = 1 / 40.0  # one metre
SX, SY, SZ = 0.10, 11.0, -0.98  # the cabin's door in the valley


def sm(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def mid(y):
    """The middle of the valley at y (land.ts, middle)."""
    return 0.9 * np.sin(y * 0.16 + 0.4)


def lane(z):
    """Where the middle of the lane is, in metres."""
    return 11 + 9 * np.sin((z + 20) * 0.0125) + 3 * np.sin(z * 0.041 + 1) - 0.03 * z - 7 * sm((-z - 10) / 50)


def level(wx, wy):
    """How much of a place is village floor, 0 to 1. It ends well short of the footer's lake (y 23 and on)."""
    off = np.abs(wx - mid(wy) - 0.15 * np.sin(wy * 0.9)) / (1 + 0.10 * np.sin(wy * 1.7 + 1))
    return (1 - sm((off - 2.35) / 1.9)) * sm((wy - 1.2) / 3.2) * (1 - sm((wy - 15.5) / 5))


def height(wx, wy):
    """The floor's own height: nearly flat, a little rolling, with our cabin on a low rise so its window looks over
    the lane and the roofs."""
    x = wx - mid(wy)
    knoll = -3.4 * M * sm((np.hypot((wx - SX) / M, (SY - wy) / M + 2.5) - 7.5) / 20)
    roll = 0.05 * (fbm(wx * 1.1 + 5, wy * 1.1 + 9, 3) - 0.5)
    return SZ + 0.055 * np.clip(np.abs(x) / 2.3, 0, 2) ** 2 + 0.0042 * (wy - SY) + roll + knoll
