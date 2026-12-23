"""The arch itself, for red-arches-scene.py: a thin fin of rock with a hole worn through it, as Mesa Arch is, and the
ledge it stands on. Its surface is scanned rock pushed in and out by as much as the scans were (ambientCG and Poly
Haven, CC0); only the plan of it, how wide the hole is and how thick the fin, is drawn here.

All in metres from the eye: x right, y ahead, z up. `build()` gives points and faces."""
import importlib

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

desert = importlib.import_module("deserts-kit")


def smooth_max(a, b, k):
    h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1)
    return b + (a - b) * h + k * h * (1 - h)


def build(cell):
    xs, ys, zs = np.arange(-9.5, 9.5, cell), np.arange(1.6, 12.6, cell), np.arange(-4.2, 5.4, cell)
    x, y, z = np.meshgrid(xs, ys, zs, indexing="ij", sparse=True)
    r = np.random.default_rng(12)

    def wave(v, size, power):
        n = gaussian_filter(r.normal(size=len(v)), size / cell)
        return n / n.std() * power

    bend, top, under = wave(xs, 2.4, 0.3)[:, None, None], wave(xs, 1.5, 0.20)[:, None, None], wave(xs, 1.0, 0.09)[:, None, None]
    middle = 8.3 + bend + 0.012 * x * x
    away = y - middle
    thick = 1.05 + 0.16 * np.abs(x) - 0.05 * z
    fin = np.maximum(np.abs(away) - thick, z - (3.75 + top - 0.012 * x * x - 0.10 * away * away))
    flare = 1 + 0.10 * away * away
    wide, tall = 4.35 * flare, 2.6 * flare
    across, up = (x - 0.15) / wide, (z + 0.55 + 0.05 * x + under) / tall
    hole = ((np.abs(across) ** 2.5 + np.abs(up) ** 2.5 + 1e-9) ** (1 / 2.5) - 1) * 2.6
    rock = smooth_max(fin, -hole, 0.45)
    ledge = np.maximum(z - (-2.0 - 0.05 * (y - 6) + 0.05 * np.abs(x) + 0.6 * top), away - 1.5 - 0.3 * bend)
    rock = -smooth_max(-rock, -ledge, 0.5)
    rock = np.asarray(rock, "f4")

    # which way each bit of surface faces, for laying the scans on it
    soft = gaussian_filter(rock[::4, ::4, ::4], 2.0)
    face = np.stack(np.gradient(soft), -1)
    face = np.abs(face) ** 3
    face /= face.sum(-1, keepdims=True) + 1e-9
    near = np.argwhere(np.abs(rock) < 0.75)
    at = [xs[near[:, 0]], ys[near[:, 1]], zs[near[:, 2]]]
    share = np.stack([map_coordinates(face[..., k], near.T / 4, order=1, mode="nearest") for k in range(3)], -1)
    push = np.zeros(len(near), "f4")
    for asset, metres, depth, shift in (("Rock056", 7.4, 0.40, 1.3), ("marble_cliff_03", 5.2, 0.15, 0.4), ("rock_face_03", 2.3, 0.075, 2.2), ("rock_face", 1.3, 0.02, 0.0)):
        img = desert.relief(asset, 2048)
        n = len(img)

        def lay(u, v):
            return map_coordinates(img, [(-v / metres * n) % n, ((u + shift) / metres * n) % n], order=1, mode="grid-wrap")

        push += depth * (share[:, 0] * lay(at[1], at[2]) + share[:, 1] * lay(at[0], at[2]) + 0.45 * share[:, 2] * lay(at[0], at[1]))
    rock[tuple(near.T)] -= push
    from skimage.measure import marching_cubes

    points, faces, _, _ = marching_cubes(rock, 0.0, spacing=(cell,) * 3)
    return points + [xs[0], ys[0], zs[0]], faces
