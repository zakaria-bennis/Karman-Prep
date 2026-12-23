"""The river gorge's walls (scripts/dev/river-scene.py): scanned cliffs bent onto one winding wall. Each scan keeps its
own shape, pictures and grain; its torn edge is pressed back so the neighbours cover it, so no gap or shell shows."""
import math

import bpy
import numpy as np
from scipy.ndimage import binary_closing, distance_transform_edt, gaussian_filter, map_coordinates

CELL = 0.12  # metres: how finely a scan's front is mapped


def read(o):
    m = o.data
    v = np.empty(len(m.vertices) * 3, "f4")
    m.vertices.foreach_get("co", v)
    return v.reshape(-1, 3)


class Scan:
    """One scanned cliff, front toward -y: how proud each place stands of its own general run, and how far it is from
    the torn edge."""

    def __init__(self, near, far, wave=2.2, press=1.7, rim=1.7):
        self.meshes = {"near": near.data, "far": far.data}
        self.points, self.weights = {}, {}
        v = read(near)
        lo, hi = v.min(0), v.max(0)
        self.centre = (lo + hi) / 2
        self.wide, self.tall = hi[0] - lo[0], hi[2] - lo[2]
        shape = (int(self.wide / CELL) + 3, int(self.tall / CELL) + 3)
        ij = ((v[:, [0, 2]] - lo[[0, 2]]) / CELL + 1).astype(int)
        front = np.full(shape, np.inf)
        np.minimum.at(front, (ij[:, 0], ij[:, 1]), v[:, 1])
        there = binary_closing(np.isfinite(front), iterations=2) | np.isfinite(front)
        front[~np.isfinite(front)] = 0
        some = (front != 0).astype(float)
        s = wave / CELL
        run = gaussian_filter(front * some, s) / np.maximum(gaussian_filter(some, s), 1e-3)
        edge = distance_transform_edt(there) * CELL
        for key, o in (("near", near), ("far", far)):
            v = read(o)
            at = ((v[:, [0, 2]] - lo[[0, 2]]) / CELL + 1).T
            pull = map_coordinates(run, at, order=1, mode="nearest")
            e = np.clip(map_coordinates(edge, at, order=1, mode="nearest") / rim, 0, 1)
            e = e * e * (3 - 2 * e)
            proud = -(v[:, 1] - 0.9 * pull) - (1 - e) * press
            self.points[key] = np.stack([v[:, 0] - self.centre[0], v[:, 2] - self.centre[2], proud], -1)
            self.weights[key] = e


class Gorge:
    """middle(y): the river's middle; half(y, side): how far the wall's foot is from it; back(h, y, side): how far the
    wall has stepped away at height h."""

    def __init__(self, middle, half, back, rng):
        self.middle, self.half, self.back, self.rng = middle, half, back, rng
        self.found = []  # places flat enough to grow on: x, y, z, how flat
        self.count = 0

    def bend(self, side, t, h, proud):
        slope = (self.middle(t + 0.05) - self.middle(t - 0.05)) / 0.1
        k = 1 / np.sqrt(1 + slope**2)
        off = self.half(t, side) + self.back(h, t, side) - proud
        return np.stack([self.middle(t) + side * off * k, t - side * off * slope * k, h], -1)

    def hang(self, scan, side, t, h, size, roll, flip, level):
        p = scan.points[level] * size
        x = p[:, 0] * (-1 if flip else 1)
        c, s = math.cos(roll), math.sin(roll)
        run, up = c * x - s * p[:, 1], s * x + c * p[:, 1]
        at = self.bend(side, t + run, h + up, p[:, 2])
        m = scan.meshes[level].copy()
        m.vertices.foreach_set("co", at.astype("f4").ravel())
        if m.has_custom_normals:  # they belong to the straight scan
            m.attributes.remove(m.attributes["custom_normal"])
        # keep the outside out: a scan seen in a mirror is inside out
        if flip == (side > 0):
            m.flip_normals()
        m.update()
        o = bpy.data.objects.new("wall", m)
        bpy.context.scene.collection.objects.link(o)
        self.count += 1
        n = np.empty(len(m.vertices) * 3, "f4")
        m.vertices.foreach_get("normal", n)
        n = n.reshape(-1, 3)
        good = (n[:, 2] > 0.60) & (scan.weights[level] > 0.7) & (at[:, 2] > 0.9)
        share = 0.5 if level == "near" else 1.0
        good &= self.rng.random(len(good)) < share * 0.25
        self.found.append(np.concatenate([at[good], n[good, 2:]], 1))
        return o

    def build(self, scans, side, start, end, low, high, near, chance):
        """Scans laid like slates, about twice over, from `start` to `end` along the river."""
        names = list(scans)
        p = np.array([chance[n] for n in names], float)
        h = low
        while h < 40:
            t = start + self.rng.uniform(-4, 2)
            tallest = 0
            while t < end:
                if h > high(t):
                    t += 5
                    continue
                name = names[self.rng.choice(len(names), p=p / p.sum())]
                scan, size = scans[name][0], self.rng.uniform(*scans[name][1])
                wide, tall = scan.wide * size, scan.tall * size
                self.hang(scan, side, t + wide * 0.4, h + tall * 0.36 + self.rng.uniform(-1.2, 1.2), size,
                          self.rng.normal(0, 0.07), self.rng.random() < 0.5, "near" if 5 < t < near else "far")
                tallest += (tall * 0.55 - tallest) * 0.3 if tallest else tall * 0.55
                t += wide * 0.52
            h += max(2.4, tallest)
