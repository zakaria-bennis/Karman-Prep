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


def build(cell=0.03):
    """The arch, made once and kept until this file changes."""
    import hashlib
    import os

    kept = f"{desert.ASSETS}/land/arch-{cell}-{hashlib.sha1(open(__file__, 'rb').read()).hexdigest()[:8]}.npz"
    if not os.path.exists(kept):
        points, faces = shape(cell)
        np.savez(kept, points=points.astype("f4"), faces=faces.astype("i4"))
    got = np.load(kept)
    return got["points"], got["faces"]


def shape(cell):
    xs, ys, zs = np.arange(-9.5, 9.5, cell), np.arange(1.6, 12.6, cell), np.arange(-4.2, 5.4, cell)
    x, y, z = np.meshgrid(xs, ys, zs, indexing="ij", sparse=True)
    r = np.random.default_rng(12)

    def wave(v, size, power):
        n = gaussian_filter(r.normal(size=423), size / 0.045)  # the same, however fine the arch is cut
        return np.interp(v, np.linspace(v[0], v[-1], 423), n / n.std() * power)

    bend, top, under = wave(xs, 2.4, 0.3)[:, None, None], wave(xs, 1.5, 0.20)[:, None, None], wave(xs, 1.0, 0.09)[:, None, None]
    middle = 8.3 + bend + 0.012 * x * x
    away = y - middle
    thick = 1.40 + 0.16 * np.abs(x) - 0.05 * z
    fin = np.maximum(np.abs(away) - thick, z - (3.75 + top - 0.012 * x * x - 0.10 * away * away))
    flare = 1 + 0.10 * away * away
    wide, tall = 4.35 * flare, 2.6 * flare
    across, up = (x - 0.15) / wide, (z + 0.55 + 0.05 * x + under) / tall
    hole = ((np.abs(across) ** 2.5 + np.abs(up) ** 2.5 + 1e-9) ** (1 / 2.5) - 1) * 2.6
    rock = smooth_max(fin, -hole, 0.95)
    ledge = np.maximum(z - (-2.0 - 0.05 * (y - 6) + 0.05 * np.abs(x) + 0.6 * top), away - 1.5 - 0.3 * bend)
    rock = -smooth_max(-rock, -ledge, 0.5)
    rock = np.asarray(rock, "f4")

    # which way each bit of surface faces, for laying the scans on it
    soft = gaussian_filter(rock[::4, ::4, ::4], 2.0)
    face = np.stack(np.gradient(soft), -1)
    face = np.abs(face) ** 3
    face /= face.sum(-1, keepdims=True) + 1e-9
    near = np.argwhere(np.abs(rock) < 0.62).astype("i4")
    from scipy.spatial import cKDTree

    corner, room = np.array([-9.5, 1.6, -4.2]), np.array([19.0, 11.0, 9.6])
    scans = [(desert.relief(asset, 2048), *rest) for asset, *rest in (("Rock056", 7.4, 0.17, 1.3), ("marble_cliff_03", 5.2, 0.13, 0.4), ("rock_face_03", 2.3, 0.045, 2.2), ("rock_face", 1.3, 0.02, 0.0))]
    # the roof has shed plates: flat broken faces at different depths, with sharp steps between them
    plates = []
    for size, deep, crack in ((1.9, 0.085, 0.035), (0.6, 0.016, 0.008)):
        n = int(np.prod(room) / size**3 * 0.5) + 8
        seeds = corner + r.uniform(size=(n, 3)) * room
        # they lie along the beds: wide and thin
        plates.append((seeds, cKDTree(seeds * [1, 1, 2.6]), r.normal(0, 0.07, (n, 3)), r.normal(0, deep, n), crack * (r.uniform(size=n) < 0.5)))
    # beds a hand to a metre thick, the soft ones worn back, dipping a little
    tops = np.cumsum(0.12 + 0.95 * r.uniform(size=60) ** 1.8) - 6
    back, seam = r.normal(0, 0.034, 61), 0.055 * (r.uniform(size=61) < 0.45)

    def pushed(near):
        spot = np.stack([xs[near[:, 0]], ys[near[:, 1]], zs[near[:, 2]]], -1).astype("f4")
        at = spot.T
        share = np.stack([map_coordinates(face[..., k], near.T / 4, order=1, mode="nearest") for k in range(3)], -1)
        push = np.zeros(len(near), "f4")
        for img, metres, depth, shift in scans:
            n = len(img)

            def lay(u, v):
                return map_coordinates(img, [(-v / metres * n) % n, ((u + shift) / metres * n) % n], order=1, mode="grid-wrap")

            push += depth * (share[:, 0] * lay(at[1], at[2]) + share[:, 1] * lay(at[0], at[2]) + 0.45 * share[:, 2] * lay(at[0], at[1]))
        for seeds, tree, lean, own, crack in plates:
            away, who = tree.query(spot * [1, 1, 2.6], 2, workers=-1)
            gap, who = away[:, 1] - away[:, 0], who[:, 0]
            depth = own[who] + ((spot - seeds[who]) * lean[who]).sum(1) - crack[who] * np.clip(1 - gap / 0.05, 0, 1)
            push += depth * np.clip(1.15 - share[:, 2] * (at[2] < -1.2), 0, 1)
        level = at[2] + 0.06 * at[0] - 0.03 * at[1] + 0.05 * np.sin(at[0] * 0.9)
        bed = np.clip(np.searchsorted(tops, level), 1, 59)
        edge = np.minimum(level - tops[bed - 1], tops[bed] - level)
        return push + (1 - share[:, 2]) * (back[bed] - seam[bed] * np.clip(1 - edge / 0.035, 0, 1))

    for part in np.array_split(near, len(near) // 2_000_000 + 1):
        rock[tuple(part.T)] -= np.clip(pushed(part), -0.56, 0.56)
    del near
    # nothing hangs in the air
    from scipy.ndimage import label
    from skimage.measure import marching_cubes

    parts, _ = label(rock < 0)
    rock[(rock < 0) & (parts != np.bincount(parts[parts > 0]).argmax())] = cell
    del parts

    rock = gaussian_filter(rock, 0.55)  # or the cubes show as little steps; the scans put the fine edges back
    points, faces, _, _ = marching_cubes(rock, 0.0, spacing=(cell,) * 3)
    return finer(points + [xs[0], ys[0], zs[0]], faces[:, ::-1])


def finer(points, faces):
    """Every face turned to the eye becomes four, and the scans push the new points in and out once more: the camera
    stands so close that it sees centimetres. `faces` turn outward."""
    a, b, c = (points[faces[:, k]] for k in range(3))
    seen = (np.cross(b - a, c - a) * (a - 0)).sum(1) < 0
    rest, faces = faces[~seen], faces[seen]
    edges = np.sort(np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]), 1)
    key, back = np.unique(edges[:, 0].astype("i8") * len(points) + edges[:, 1], return_inverse=True)
    middle = (points[key // len(points)] + points[key % len(points)]) / 2
    m = back.reshape(3, -1).T + len(points)
    faces = np.concatenate([np.stack(q, -1) for q in ((faces[:, 0], m[:, 0], m[:, 2]), (m[:, 0], faces[:, 1], m[:, 1]), (m[:, 2], m[:, 1], faces[:, 2]), (m[:, 0], m[:, 1], m[:, 2]))])
    points = np.concatenate([points, middle])
    way = np.zeros_like(points)
    face = np.cross(points[faces[:, 1]] - points[faces[:, 0]], points[faces[:, 2]] - points[faces[:, 0]])
    for k in range(3):
        np.add.at(way, faces[:, k], face)
    way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-12
    share = np.abs(way) ** 3
    share /= share.sum(1, keepdims=True) + 1e-9
    push = np.zeros(len(points))
    for asset, metres, deep in (("rock_face_03", 0.95, 0.030), ("rock_face", 0.62, 0.011)):
        img = desert.relief(asset, 2048)
        n = len(img)
        lay = lambda u, v: map_coordinates(img, [(-v / metres * n) % n, (u / metres * n) % n], order=1, mode="grid-wrap")
        push += deep * (share[:, 0] * lay(points[:, 1], points[:, 2]) + share[:, 1] * lay(points[:, 0], points[:, 2]) + share[:, 2] * lay(points[:, 0], points[:, 1]))
    points = points + way * push[:, None]
    # where the fine surface meets the plain one, no slit may open
    once = np.bincount(back, minlength=len(key)) == 1
    n = len(points) - len(key)
    points[n:][once] = (points[key[once] // n] + points[key[once] % n]) / 2
    return points, np.concatenate([faces, rest])
