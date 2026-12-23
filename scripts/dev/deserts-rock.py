"""Cliffs for the deserts as solid rock. A metre survey sees them from above, so a wall is a handful of points from top
to bottom, and looks like clay. Here the measured land becomes a block of small cubes, and scanned rock is pushed in and
out of it as deep as the real thing: tall joints, blocks, ledges. Used by the scenes of red-buttes and red-arches."""
import hashlib
import importlib
import os

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

desert = importlib.import_module("deserts-kit")

# scan, metres from left to right, how deep, how much taller than wide it is laid (below 1: flat beds), how sharp its hollows
JOINTED = (("marble_cliff_04", 88, 5.6, 3.4, 1.5), ("marble_cliff_02", 47, 4.2, 4.6, 1.7), ("Rock026", 21, 1.9, 2.2, 1.0), ("marble_cliff_03", 9, 0.8, 0.9, 1.0))  # fmt: skip
BEDDED = (("cliff_side", 44, 2.6, 0.40, 1.0), ("marble_cliff_03", 23, 1.7, 0.5, 1.2), ("rock_face_03", 11, 0.8, 0.8, 1.0))


def carve(name, height, x0, x1, y0, y1, low, cell, split=None, walls=JOINTED, skirts=BEDDED, soft=8.0):
    """Points and faces of the land between x0..x1 and y0..y1 (metres from the eye), `height(x, y)` above `low`.
    Walls above the height `split` get `walls`, everything steep below it `skirts`."""
    given = repr((name, x0, x1, y0, y1, low, cell, split, walls, skirts, soft)).encode()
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
    near = np.argwhere(np.abs(d) < 9.0)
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
    d[tuple(near.T)] -= np.clip(push, -8, 8)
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
        m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.asarray(values, "f4").ravel())
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    return o
