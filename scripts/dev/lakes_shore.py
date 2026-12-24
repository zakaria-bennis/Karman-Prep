"""A beach of scanned pebbles going down into clear water, with loose stones, boulders and whatever grows on it."""
import importlib
import math

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

lakes = importlib.import_module("lakes-kit")
kit, rng = lakes.kit, lakes.rng


class Beach:
    """`edge`: how far ahead the water begins; it draws back by `out` metres beyond `open_` metres to either side, over `over`
    metres. `dry`: how steep the beach rises toward the camera; `falls`: how fast the bottom drops, evenly and ever faster.
    `look`: the colour of the water over its stones (see lakes-kit.wetted)."""

    def __init__(self, edge, look, open_=7.0, over=11.0, out=13.0, dry=0.085, falls=(0.055, 0.0011), near=6.5, fine=1.0, tint=(1, 1, 1)):
        self.edge, self.open, self.over, self.out, self.dry, self.falls, self.look = edge, open_, over, out, dry, falls, look
        wander = gaussian_filter(rng.normal(size=4096), 60, mode="wrap")
        self.wander = wander / wander.std()
        patch = gaussian_filter(rng.normal(size=(512, 512)), 9, mode="wrap")
        self.patch = np.clip(0.5 + patch / patch.std() * 1.6, 0, 1)
        pebble = lakes.height_picture("ganges_river_pebbles")
        y, across = np.meshgrid(1 / np.linspace(1 / near, 1 / 95, int(1100 * fine)), np.linspace(-1, 1, int(1500 * fine)), indexing="ij")
        x = across * (y * 0.78 + 1.5)
        which = self.patches(x, y, 9)
        one = lakes.lay(pebble, x, y, 2.16)
        c, s = math.cos(0.9), math.sin(0.9)
        two = lakes.lay(pebble, c * x - s * y + 0.7, s * x + c * y, 2.16 * 1.35)
        bottom = lakes.sheet("bed", x, y, self.at(x, y) + ((one * which + two * (1 - which)) - 0.5) * 0.085, [("which", which)])
        p = lakes.Paint("bed")
        turned = p.scan("ganges_river_pebbles", "diff", 2.16 * 1.35, 0.9, False)
        turned.node.inputs[0].links[0].from_node.inputs["Location"].default_value = (0.7 / 2.916, 0, 0)
        own = p.mix(p.number("which"), turned, p.scan("ganges_river_pebbles", "diff", 2.16, 0, False))
        p.put(own if tint == (1, 1, 1) else p.mix(1.0, own, (*tint, 1), "MULTIPLY"), p.body.inputs["Base Color"])
        p.body.inputs["Roughness"].default_value = 0.8
        lakes.wetted(p, look=look)
        bottom.data.materials.append(p.m)
        y, across = np.meshgrid(np.geomspace(94, 9000, 40), np.linspace(-1, 1, 30), indexing="ij")
        lakes.sheet("deep", across * y, y, np.full(y.shape, -9.0)).data.materials.append(p.m)
        self.small = lakes.stones("stone_01", look=look) + lakes.stones("rock_07", look=look) + lakes.stones("rock_09", look=look) + lakes.stones("namaqualand_boulder_05", look=look)
        self.big = [o for a in ("boulder_01", *(f"namaqualand_boulder_0{k}" for k in (2, 3, 4, 6))) for o in lakes.stones(a, look=look)]

    def patches(self, x, y, size):
        return map_coordinates(self.patch, [y * size % 512, x * size % 512], order=1, mode="wrap")

    def water(self, x):
        """How far ahead the water begins."""
        sides = np.clip((np.abs(x + 1) - self.open) / self.over, 0, 1)
        return self.edge + 0.9 * np.interp((x + 60) * 24, np.arange(4096), self.wander) + self.out * sides * sides * (3 - 2 * sides)

    def at(self, x, y):
        """The height of the beach and of the bottom."""
        q = y - self.water(x)
        return np.where(q < 0, -q * self.dry, np.maximum(-self.falls[0] * q - self.falls[1] * q * q, -9.0))

    def strew(self, name, kinds, n, low, high, power, near, far, sink, spread=0.8):
        """Loose stones, most of them small."""
        y = 1 / rng.uniform(1 / far, 1 / near, n)
        x = rng.uniform(-1, 1, n) * (y * spread + 1)
        keep = self.patches(x, y, 14) > rng.uniform(-0.3, 0.9, n)
        x, y = x[keep], y[keep]
        size = low + (high - low) * rng.uniform(size=len(x)) ** power
        kit.scatter(name, kinds, np.stack([x, y, self.at(x, y) - size * sink], -1), size, [1] * len(kinds), 0.25)

    def boulders(self, spots, sink=0.13):
        """The ones that make the picture, placed by hand: (x, y, size, turn)."""
        for k, (x, y, size, turn) in enumerate(spots):
            o = self.big[k % len(self.big)].copy()
            o.location, o.scale, o.rotation_euler = (x, y, float(self.at(np.array(x), np.array(y))) - size * sink), (size,) * 3, (0.05, 0.08, turn)
            bpy.context.scene.collection.objects.link(o)

    def grow(self, name, kinds, often, n, back, low, high, clumps, lean, bare=2.5, near=8.5, far=34):
        """Plants on the dry ground at both sides, at least `back` metres from the water."""
        y = 1 / rng.uniform(1 / far, 1 / near, n)
        x = rng.uniform(-1, 1, n) * (y * 0.72 + 1)
        drifts = lakes.soft((256, 256), (13, 5), len(name))
        keep = (self.water(x) - y > back) & (np.abs(x + 0.8) > bare + rng.exponential(1.2, n))
        keep &= map_coordinates(drifts, [y * 9 % 256, x * 9 % 256], order=1, mode="wrap") > clumps + rng.normal(0, 0.45, n)  # thick here, single there
        x, y = x[keep], y[keep]
        size = rng.uniform(low, high, len(x))
        kit.scatter(name, kinds, np.stack([x, y, self.at(x, y) - 0.02 * size], -1), size, often, lean)
