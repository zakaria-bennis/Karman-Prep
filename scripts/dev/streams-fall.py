"""Water that falls down a cliff of scanned rock: found by looking at the rock, thrown clear of it, torn into threads."""
import importlib

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates, minimum_filter

s = importlib.import_module("streams-kit")
smooth = s.smooth


class Cliff:
    def __init__(self, objects):
        bpy.context.view_layer.update()
        graph = bpy.context.evaluated_depsgraph_get()
        self.solid = [(BVHTree.FromObject(o, graph), o.matrix_world.copy(), o.matrix_world.inverted()) for o in objects]

    def strike(self, x, y, z, way):
        """Where a ray from here first meets the rock: how far, the point, which way the rock faces."""
        best, start = None, Vector((x, y, z))
        for tree, to, back in self.solid:
            hit, normal, _, _ = tree.ray_cast(back @ start, (back.to_3x3() @ Vector(way)).normalized())
            if hit is not None:
                w = to @ hit
                if best is None or (w - start).length < best[0]:
                    best = ((w - start).length, w, (back.to_3x3().transposed() @ normal).normalized())
        return best

    def ledges(self, n, x0, x1, y0, y1, flat, high=30.0, low=0.4):
        """Places on it where a plant could hold: dropped straight down on the rock."""
        found = []
        for x, y in zip(s.rng.uniform(x0, x1, n), s.rng.uniform(y0, y1, n)):
            hit = self.strike(x, y, high, (0, 0, -1))
            if hit and hit[2].z > flat and hit[1].z > low:
                found.append(tuple(hit[1]))
        return np.array(found).reshape(-1, 3)

    def face(self, x0, x1, z0, z1, deepest):
        """The rock as the falling water meets it, seen from the front."""
        self.fx, self.fz, self.deepest = np.arange(x0, x1, 0.06), np.arange(z0, z1, 0.06), deepest
        front = np.array([[(lambda h: h[1].y if h else 90.0)(self.strike(x, 2.0, z, (0, 1, 0))) for x in self.fx] for z in self.fz])
        self.front = minimum_filter(front, 3)
        tops = [max((z for z, f in zip(self.fz, self.front[:, k]) if f < deepest), default=z1) for k in range(len(self.fx))]
        self.tops = gaussian_filter1d(np.array(tops), 2.0)

    def veil(self, name, middle, wide, begin, throw, seed, cover, spread, material):
        """`begin`: how far below the edge it starts; it widens by `spread` on the way down."""
        r, n, m = np.random.default_rng(seed), 300, 200
        across, t = np.linspace(-1, 1, m), np.linspace(0, 1, n)[:, None]
        sway = gaussian_filter1d(r.normal(size=n), 26)
        x = middle + across * wide * (1 + spread * t**0.8) + (sway / sway.std() * 0.09)[:, None] * t
        lip = np.interp(x[0], self.fx, self.tops) - begin + 0.04
        z = lip * (1 - t**1.35)
        at = [(z - self.fz[0]) / 0.06, (x - self.fx[0]) / 0.06]
        rock = np.minimum(map_coordinates(self.front, at, order=1, mode="nearest"), self.deepest)
        y = rock[2] - 0.03 - throw * np.sqrt(2 * np.maximum(lip - z, 0) / 9.81) * 0.55
        y = np.minimum(y, rock - 0.20 - 0.012 * (seed % 5))
        y = gaussian_filter(np.minimum.accumulate(y, axis=0), (5, 2))
        fields = 0
        for down, side, weight in ((70, 2.6, 0.55), (34, 5.5, 1.0), (90, 13.0, 1.5), (14, 5.0, 0.6)):
            f = gaussian_filter(r.normal(size=(n, m)), (down, side))
            fields = fields + weight * f / f.std() / 2
        rim = 9.6 * gaussian_filter(r.normal(size=(n, m)), (30, 6))
        body = np.clip(cover + 0.34 * fields, 0, 1) * smooth(1.0, 0.45, np.abs(across) + rim) * smooth(0.0, 0.03, t)
        o = s.sheet(name, *np.broadcast_arrays(x, y, z), [("thick", np.broadcast_to(body, (n, m)))])
        o.data.materials.append(material)
        o.pass_index = 8
        return o


def silk():
    """White water, thick where the field "thick" says."""
    p = s.Paint("silk")
    soft, glow = (p.node(f"ShaderNodeBsdf{k}", (0.90, 0.93, 0.95, 1)).outputs[0] for k in ("Diffuse", "Translucent"))
    milk = p.node("ShaderNodeMixShader", 0.5, soft, glow).outputs[0]
    p.put(p.node("ShaderNodeMixShader", 1.0 if s.WHITE else p.sum("MULTIPLY", p.number("thick"), 0.85), p.node("ShaderNodeBsdfTransparent").outputs[0], milk).outputs[0], p.out.inputs[0])
    return p.m
