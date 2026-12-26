"""Clay hills as rain makes them, for land measured at 1 m: runnels finer than the survey sees, cut by water that really
runs down the measured slopes and joins on its way, and the level beds of colour those slopes cut through.
blue-mesa-scene.py. In UTM metres, rows running south."""
import hashlib
import os

import numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter, map_coordinates


@njit(parallel=True)
def _downhill(z, cell, luck):
    h, w = z.shape
    to, run = np.arange(h * w).reshape(h, w), np.full((h, w), cell, "f4")
    for r in prange(1, h - 1):
        for c in range(1, w - 1):
            best = 0.0
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    if dr or dc:
                        d = cell * (1.41421 if dr and dc else 1.0)
                        fall = (z[r, c] - z[r + dr, c + dc]) / d
                        if fall > 0:  # not always the steepest way, or all runnels follow the grid's eight directions
                            fall *= luck[(r * 7919 + c * 104729 + dr * 31 + dc * 17) % len(luck)]
                        if fall > best:
                            best, to[r, c], run[r, c] = fall, (r + dr) * w + c + dc, d
    return to.ravel(), run.ravel()


@njit
def _gather(order, to, cell):
    """How many square metres drain through every place."""
    a = np.full(len(to), cell * cell, "f4")
    for k in range(len(order) - 1, -1, -1):
        i = order[k]
        if to[i] != i:
            a[to[i]] += a[i]
    return a


@njit
def _cut(z, order, to, run, a, much, least):
    for i in order:  # from the lowest up, so that every place knows how deep the one below it is by now
        j = to[i]
        if j != i:
            f = much[i] * max(min(a[i], 900.0) - least[i], 0.0) ** 0.45 / run[i]
            z[i] = (z[i] + f * z[j]) / (1 + f)


def rained(z, cell, rounds=16, power=0.075, seed=3, keep=2.6):
    """The same land after rain: `keep` metres and more across, it stays as it was measured. Also returns how much
    water passes each place (the square metres above it)."""
    rng = np.random.default_rng(seed)
    first = z.copy()
    # clay is not the same everywhere: soft and hard patches, so no two slopes are cut alike
    soft = sum(gaussian_filter(rng.normal(size=z.shape).astype("f4"), s / cell) * s for s in (2.0, 7.0, 22.0))
    soft = np.exp(0.85 * soft / soft.std())
    # and water must gather before it cuts: here from a single square metre, there from thirty
    least = sum(gaussian_filter(rng.normal(size=z.shape).astype("f4"), s / cell) * s for s in (5.0, 16.0))
    least = 3.5 * np.exp(1.0 * least / least.std()).ravel().astype("f4")
    rough = sum(gaussian_filter(rng.normal(size=z.shape).astype("f4"), s) * s * k for s, k in ((0.8, 0.10), (2.4, 0.22), (6, 0.30)))
    z = z + rough * cell / 0.25 * 0.5
    for k in range(rounds):
        to, run = _downhill(z, cell, rng.uniform(0.55, 1.0, 1000003).astype("f4"))
        flat = z.ravel().copy()
        order = np.argsort(flat, kind="stable")
        a = _gather(order, to, cell)
        _cut(flat, order, to, run, a, (power * soft).ravel().astype("f4"), least)
        z = flat.reshape(z.shape)
        z += gaussian_filter(first - z, keep / cell)  # the hill itself does not wear away
        z = z * 0.55 + gaussian_filter(z, 1.0) * 0.45  # and the ribs between the runnels are round
    return z.astype("f4"), a.reshape(z.shape)


class Clay:
    """The rained-on land inside `box`, `cell` metres to a place, faded into the survey round its edge."""

    def __init__(self, name, survey, box, whole, cell=0.25, **how):
        """`survey`: heights at 1 m over `whole` (west, south, east, north)."""
        root = os.path.join(os.path.realpath(os.environ["PLACE_ASSETS"]), "land")
        kept = f"{root}/{name}-{hashlib.md5(repr((box, cell, how, 3)).encode()).hexdigest()[:8]}.npz"
        self.box, self.cell = box, cell
        if not os.path.exists(kept):
            shape = round((box[3] - box[1]) / cell), round((box[2] - box[0]) / cell)
            r, c = np.arange(shape[0], dtype="f4"), np.arange(shape[1], dtype="f4")
            r, c = np.meshgrid(whole[3] - box[3] + (r + 0.5) * cell - 0.5, box[0] - whole[0] + (c + 0.5) * cell - 0.5, indexing="ij")
            z = map_coordinates(gaussian_filter(survey, 0.7), [r, c], order=3).astype("f4")
            low = float(z.min())
            z, a = rained(z - low, cell, **how)
            np.savez(kept, z=z + low, a=np.log1p(a).astype("f2"))
        got = np.load(kept)
        self.z, self.a = got["z"], got["a"].astype("f4")
        h, w = self.z.shape
        r, c = np.minimum(np.arange(h), np.arange(h)[::-1]), np.minimum(np.arange(w), np.arange(w)[::-1])
        self.edge = lambda at: np.clip(np.minimum(np.interp(at[0], np.arange(h), r), np.interp(at[1], np.arange(w), c)) * cell / 40, 0, 1)

    def where(self, e, n):
        return [(self.box[3] - n) / self.cell - 0.5, (e - self.box[0]) / self.cell - 0.5]

    def over(self, e, n, z):
        """The rained-on height where there is one, `z` elsewhere."""
        at = self.where(e, n)
        k = self.edge(at)
        return z * (1 - k) + k * map_coordinates(self.z, at, order=1, mode="nearest")

    def water(self, e, n):
        """0 on a rib, 1 where the runnels of a whole slope have joined."""
        at = self.where(e, n)
        return np.clip(map_coordinates(self.a, at, order=1, mode="nearest") / 6.5, 0, 1) * self.edge(at)
