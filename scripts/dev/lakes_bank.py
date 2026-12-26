"""Low wooded land round a still lake, strip behind strip, with brush down to the water so that no bare bank shows."""
import importlib

import numpy as np

lakes = importlib.import_module("lakes-kit")
kit = lakes.kit
_BUMPS, _BRUSH = [], []


def brush():
    if not _BRUSH:
        _BRUSH.extend(kit.grab("shrub_02", [f"shrub_02_{k}_LOD2" for k in "abcd"]))
        lakes.tone(_BRUSH, 0.8, 0.6, (0.80, 1.0, 0.62))
    return _BRUSH


class Bank:
    """A strip of land beginning at `start` metres, between x0 and x1; its back, `reach` metres farther, rises to `high`."""

    def __init__(self, name, start, reach, x0, x1, high, seed, colour=(0.011, 0.015, 0.006)):
        if not _BUMPS:
            _BUMPS.append(lakes.soft((600, 600), (26, 10, 4), 8))
        self.name, self.start, self.wide, self.r = name, start, x1 - x0, np.random.default_rng(seed)
        across, back = np.meshgrid(np.linspace(0, 1, 240), np.linspace(0, 1, 60), indexing="ij")
        x = x0 + (x1 - x0) * across
        taper = np.clip(np.minimum(across, 1 - across) * 5, 0, 1) if x1 - x0 < start * 1.5 else np.ones_like(x)
        i = (across * 599).astype(int)
        y = start + reach * 0.35 * _BUMPS[0][i, 40 * seed % 600] + reach * back
        lump = _BUMPS[0][i, (back * 120 + 60 * seed).astype(int) % 600]
        z = -0.5 + taper * (np.minimum(back * reach * 0.12, 1.4) + high * back**1.3 * (0.8 + 0.25 * lump))
        self.x, self.y, self.z = x, y, z
        ground = lakes.plain(name + " ground", colour, look=dict(left=((0.0, (1, 1, 1)), (0.1, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (1.0, 0.0))))
        lakes.sheet(name, x, y, z).data.materials.append(ground)

    def spots(self, n, spread=1.0, low=0.15, deep=60):
        """Places on it above `low`: the larger `spread`, the more of them at the water; `deep`: how far back, of 60."""
        r = self.r
        i, j = r.integers(0, 240, n), ((deep - 0.1) * r.uniform(size=n) ** spread).astype(int)
        keep = self.z[i, j] > low
        i, j = i[keep], j[keep]
        return self.x[i, j] + r.uniform(-1, 1, len(i)) * self.wide / 480, self.y[i, j] + r.uniform(-0.5, 0.5, len(i)), self.z[i, j]

    def trees(self, kinds, n, size, spread=1.4, uneven=0.0):
        x, y, z = self.spots(n, spread)
        tall = size * np.clip(np.exp(self.r.normal(0, 0.30, len(x))), 0.4, 1.7)
        if uneven:  # stands of old and of young trees along the shore
            along = (x - self.x.min()) / self.wide * 599
            tall *= np.clip(1 + uneven * _BUMPS[0][along.astype(int) % 600, 77 * int(self.start) % 600], 0.45, 1.6)
        kit.scatter(self.name + " trees", kinds, np.stack([x, y, z - 0.3], -1), tall, [1] * len(kinds), 0.03)

    def brush(self, n):
        """Bilberry and young growth at the water."""
        x, y, z = self.spots(n, 1.5, -0.12, 22)
        kit.scatter(self.name + " brush", brush(), np.stack([x, y, np.maximum(z, 0) - 0.1], -1), self.r.uniform(0.7, 1.9, len(x)) * (1 + self.start / 500), [1] * 4, 0.08)
