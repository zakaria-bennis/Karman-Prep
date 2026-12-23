"""Cliffs for the deserts as solid rock. A metre survey sees them from above, so a wall is a handful of points from top
to bottom, and looks like clay. Here the measured land becomes a block of small cubes, and scanned rock is pushed in and
out of it as deep as the real thing: tall joints, blocks, ledges. Used by the scenes of red-buttes and red-arches."""
import hashlib
import importlib
import os

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, label, map_coordinates

desert = importlib.import_module("deserts-kit")

# scan, metres from left to right, how deep, how much taller than wide it is laid (below 1: flat beds), how sharp its hollows
JOINTED = (("marble_cliff_04", 88, 1.7, 1.5, 1.5), ("marble_cliff_02", 47, 0.8, 1.2, 1.4), ("Rock026", 21, 0.75, 1.1, 1.0), ("marble_cliff_03", 9, 0.5, 0.9, 1.0))  # fmt: skip
BEDDED = (("cliff_side", 44, 2.6, 0.40, 1.0), ("marble_cliff_03", 23, 1.7, 0.5, 1.2), ("rock_face_03", 11, 0.8, 0.8, 1.0))


def slabs(x, y, z, size, seed=3):
    """A wall breaks along upright joints into slabs of very unequal width. Each stands out or back as a whole, some have
    lost their upper or lower part, and a deep crack runs between most of them. In metres, outward."""
    from scipy.spatial import cKDTree

    r = np.random.default_rng(seed)
    x0, y0, wide, long = x.min(), y.min(), np.ptp(x), np.ptp(y)
    n = int(wide * long / size**2) + 4
    spots = np.stack([x0 + r.uniform(0, wide, n), y0 + r.uniform(0, long, n)], -1)
    away, who = cKDTree(spots).query(np.stack([x, y], -1), 2, workers=-1)
    gap, who = away[:, 1] - away[:, 0], who[:, 0]
    out = r.normal(0, 0.105, n)[who] * size
    low, high = z.min(), z.max()
    broken = low + r.uniform(0.15, 0.95, n)[who] * (high - low) + 1.5 * np.sin(x / 3.1 + who) + 1.5 * np.sin(y / 2.3)
    out -= np.clip((z - broken) / 1.2, 0, 1) * (np.abs(r.normal(0, 0.11, n)) * (r.uniform(size=n) < 0.55))[who] * size
    # few cracks run deep; most joints are a mere line
    deep = (0.015 + 0.17 * r.uniform(size=n) ** 3)[who] * size
    return out - deep * np.clip(1 - gap / ((0.03 + 0.09 * r.uniform(size=n) ** 2)[who] * size), 0, 1) ** 0.7


def carve(name, height, x0, x1, y0, y1, low, cell, split=None, walls=JOINTED, skirts=BEDDED, soft=8.0, joints=(66, 21)):
    """Points and faces of the land between x0..x1 and y0..y1 (metres from the eye), `height(x, y)` above `low`.
    Walls above the height `split` get `walls`, everything steep below it `skirts`."""
    given = repr((name, x0, x1, y0, y1, low, cell, split, walls, skirts, soft, joints)).encode()
    mark = hashlib.sha1(open(__file__, "rb").read() + given).hexdigest()[:10]
    kept = f"{desert.ASSETS}/land/rock-{name}-{mark}.npz"
    if os.path.exists(kept):
        got = np.load(kept)
        return got["points"], got["faces"]
    from skimage.measure import marching_cubes

    xs, ys = np.arange(x0, x1, cell), np.arange(y0, y1, cell)
    h = np.stack([height(xs, np.full(len(xs), y)) for y in ys], 1).astype("f4")
    zs = np.arange(low, h.max() + 6, cell)
    inside = h[..., None] > zs[None, None]
    d = distance_transform_edt(~inside).astype("f4") - distance_transform_edt(inside).astype("f4")
    del inside
    d = gaussian_filter(d, 0.7) * cell
    near = np.argwhere(np.abs(d) < 9.5)
    big = gaussian_filter(d, 2.5)
    face = np.abs(np.stack([np.gradient(big, axis=k)[tuple(near.T)] for k in range(3)], -1))
    del big
    face /= np.linalg.norm(face, axis=1, keepdims=True) + 1e-9
    steep = np.clip((0.90 - face[:, 2]) / 0.42, 0, 1)  # 0 on slopes one could walk, 1 on walls
    side = face[:, :2] ** 3
    side /= side.sum(1, keepdims=True) + 1e-9
    x, y, z = xs[near[:, 0]], ys[near[:, 1]], zs[near[:, 2]]
    above = np.ones(len(z)) if split is None else np.clip((z - split) / soft + 0.5, 0, 1)
    push = np.zeros(len(near), "f4")
    for recipe, share, slope in ((walls, above, steep), (skirts, 1 - above, np.clip(steep * 1.6 + 0.12, 0, 1))):
        for asset, metres, deep, tall, sharp in recipe:
            img = np.clip(desert.relief(asset, 2048), -1.2, 1.2)
            img = np.where(img < 0, img * sharp, img)
            n = len(img)

            def lay(u):
                return map_coordinates(img, [(-z / (metres * tall) * n) % n, (u / metres * n) % n], order=1, mode="grid-wrap")

            push += share * slope * deep * (side[:, 0] * lay(y + 13) + side[:, 1] * lay(x))
    wall = np.clip(above * steep * 1.3, 0, 1)
    tall = wall > 0.05
    for size in joints:
        push[tall] += wall[tall] * slabs(x[tall], y[tall], z[tall], size, seed=int(size))
    d[tuple(near.T)] -= np.clip(push, -8.5, 8.5)
    # crumbs cut loose from the rock would hang in the air
    parts, _ = label(d < 0)
    d[(d < 0) & (parts != np.bincount(parts[parts > 0]).argmax())] = cell
    del parts
    points, faces, _, _ = marching_cubes(d, 0.0, spacing=(cell,) * 3)
    points = (points + [x0, y0, low]).astype("f4")
    np.savez(kept, points=points, faces=faces.astype("i4"))
    print(name, "carved", len(points), "points", flush=True)
    return points, faces


def solid(name, points, faces, fields=()):
    """The carved rock as a thing in the scene, with numbers on every point for its material."""
    import bpy

    m = bpy.data.meshes.new(name)
    m.vertices.add(len(points))
    m.vertices.foreach_set("co", points.ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", np.asarray(faces, "i4").ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 3, dtype="i4"))
    m.update(calc_edges=True)
    m.shade_smooth()
    for key, values in fields:
        if np.ndim(values) == 2:  # a colour
            m.attributes.new(key, "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[values, np.ones(len(values))].astype("f4").ravel())
        else:
            m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.asarray(values, "f4").ravel())
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    return o


def beds(seed=5, low=-140.0, high=320.0, thin=0.25, thick=2.6):
    """Layers of rock of very unequal thickness, some hard and some soft: `step(z)` gives the height a slope weathers to
    (level on a hard bed, steep in front of it), `tone(z)` how dark or pale the bed is, about 0.6 to 1.4."""
    r = np.random.default_rng(seed)
    tops = low + np.cumsum(thin + (thick - thin) * r.uniform(size=2000) ** 2.6)
    tops = tops[tops < high]
    hard, pale = r.uniform(0.15, 0.95, len(tops)), np.clip(r.normal(1.0, 0.20, len(tops)), 0.55, 1.5)

    def parts(z):
        i = np.clip(np.searchsorted(tops, z), 1, len(tops) - 1)
        return i, tops[i - 1], tops[i] - tops[i - 1]

    def step(z):
        i, foot, deep = parts(z)
        f = np.clip((z - foot) / deep, 0, 1)
        k = hard[i]
        # most of the climb happens in a short riser, the rest is tread
        up = np.where(f < 1 - 0.8 * k, f * (1 - k) / (1 - 0.8 * k), (1 - k) + (f - 1 + 0.8 * k) / 0.8)
        return foot + np.clip(up, 0, 1) * deep

    return step, lambda z: pale[parts(z)[0]]


def washes(z, step):
    """Where water would run over a grid of heights: metres of ground that drain through each point, as a logarithm."""
    from numba import njit
    from scipy.ndimage import grey_closing

    z = gaussian_filter(grey_closing(z.astype("f8"), 5), 1.0)

    @njit(cache=False)
    def flow(z, order, reach):
        rows, cols = z.shape
        for k in order:
            i, j = k // cols, k % cols
            best, to = 0.0, -1
            for a in range(-2, 3):
                for b in range(-2, 3):
                    u, v = i + a, j + b
                    if (a or b) and 0 <= u < rows and 0 <= v < cols:
                        fall = (z[i, j] - z[u, v]) / (a * a + b * b) ** 0.5
                        if fall > best:
                            best, to = fall, u * cols + v
            if to >= 0:
                reach[to // cols, to % cols] += reach[i, j]
        return reach

    reach = flow(z, np.argsort(-z.ravel()), np.ones_like(z))
    return np.log10(reach * step * step).astype("f4")
