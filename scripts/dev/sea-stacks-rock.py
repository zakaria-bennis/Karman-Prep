"""The sea stacks as solid rock, for sea-stacks-scene.py: real ones, cut out of the one metre survey of Washington's
Olympic coast (U.S. Geological Survey, 3D Elevation Program, public domain) and kept at their true size. The survey sees
them from above; their walls get their ledges and cracks from scanned rock, pushed in and out as deep as it would be.

    python scripts/dev/sea-stacks-rock.py        fetches the two pieces of coast, once
"""
import importlib
import os

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, label, map_coordinates, zoom

desert = importlib.import_module("deserts-kit")
SURVEY = "WA_Olympic_Peninsula_Lidar_2017_B17"
COASTS = {"arches": ("10_x37y535", 372600, 5343900), "second": ("10_x37y531", 376200, 5306200)}  # tile, west, south
# a point inside each stack: rows south and columns east from the corner of its piece of coast, in metres
STACKS = {"needle": ("arches", 452, 825), "twin": ("arches", 350, 745), "spike": ("arches", 147, 580), "low": ("arches", 430, 730),
          "haystack": ("second", 845, 625), "island": ("second", 390, 880), "tooth": ("second", 581, 305)}  # fmt: skip


def coast(name):
    kept = f"{desert.ASSETS}/land/stacks-{name}.npy"
    if not os.path.exists(kept):
        import rasterio
        from rasterio.windows import from_bounds

        tile, west, south = COASTS[name]
        with rasterio.open(desert.SURVEY.format(tile, SURVEY)) as d:
            z = d.read(1, window=from_bounds(west, south, west + 2000, south + 2000, d.transform)).astype("f4")
        z[z < -1000] = np.nan
        os.makedirs(os.path.dirname(kept), exist_ok=True)
        np.save(kept, z)
    return np.load(kept)


def height(name):
    """One stack alone: its heights above the sea, a metre apart, south at the bottom."""
    where, row, col = STACKS[name]
    z = coast(where)
    sea = float(np.nanpercentile(z[z < 3.2], 30))
    z = np.nan_to_num(z, nan=sea) - sea
    parts, _ = label(z > 1.6)
    near = parts[row - 12 : row + 13, col - 12 : col + 13]
    mine = parts == np.bincount(near[near > 0]).argmax()
    rows, cols = np.where(mine.any(1))[0], np.where(mine.any(0))[0]
    part = np.where(mine, z, 0)[rows[0] : rows[-1] + 1, cols[0] : cols[-1] + 1]
    return np.pad(part, 9)[::-1]


def carve(name, cell, deep=1.0):
    """Points and faces of a stack, its middle at the origin and the sea at 0; `cell` is the finest it can show."""
    import hashlib

    from skimage.measure import marching_cubes

    mark = hashlib.sha1(open(__file__, "rb").read()).hexdigest()[:8]  # carved once, until this file changes
    kept = f"{desert.ASSETS}/land/carved-{name}-{cell}-{deep}-{mark}.npz"
    if os.path.exists(kept):
        return (got := np.load(kept))["points"], got["faces"]
    h = height(name)
    fine = np.maximum(zoom(h, 1 / cell, order=1), 0)
    ny, nx = fine.shape
    low = -5.0
    zs = np.arange(low, h.max() + 4, cell, dtype="f4")
    foot = gaussian_filter((fine > 1.0).astype("f4"), 1.2 / cell) > 0.5  # below the sea its walls go straight down
    inside = np.where(zs[None, None] < 1.0, foot[..., None], fine[..., None] > zs[None, None])
    d = (distance_transform_edt(~inside) - distance_transform_edt(inside)).astype("f4") * cell
    d = gaussian_filter(d, 0.45 / cell)
    face = np.abs(np.stack(np.gradient(gaussian_filter(d, 1.3 / cell)), -1)) ** 3
    face /= face.sum(-1, keepdims=True) + 1e-9
    near = np.argwhere(np.abs(d) < 3.4)
    y, x, z = near[:, 0] * cell, near[:, 1] * cell, zs[near[:, 2]]
    share = face[tuple(near.T)]
    push = np.zeros(len(near), "f4")
    # beds of rock dip to one side, as they do on that coast; big blocks, then ledges, then broken edges
    for asset, metres, much, lean in (("marble_cliff_03", 31, 2.6, 0.22), ("Rock026", 13, 1.5, 0.35), ("coast_land_rocks_01", 7.5, 0.55, 0.0), ("rock_face_03", 3.4, 0.22, 0.0)):
        img = desert.relief(asset, 2048)
        n = len(img)

        def lay(u, v):
            return map_coordinates(img, [(-(v + lean * u) / metres * n) % n, (u / metres * n) % n], order=1, mode="grid-wrap")

        push += deep * much * (share[:, 0] * lay(x, z) + share[:, 1] * lay(y + 7, z) + 0.6 * share[:, 2] * lay(x, y))
    d[tuple(near.T)] -= push
    points, faces, _, _ = marching_cubes(d, 0.0, spacing=(cell,) * 3)
    points = points[:, [1, 0, 2]] - [nx * cell / 2, ny * cell / 2, -low]
    np.savez(kept, points=points.astype("f4"), faces=faces.astype("i4"))
    return points.astype("f4"), faces


if __name__ == "__main__":
    for key in STACKS:
        print(key, height(key).shape, round(float(height(key).max()), 1), "m")
