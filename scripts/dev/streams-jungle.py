"""What a rainforest needs and nobody has scanned: tree ferns, hanging roots and vines, put together from scans.

A tree fern is a rough dark trunk with a scanned fern's crown on it, and last year's fronds hanging brown below.
"""
import importlib
import math

import bpy
import numpy as np

s = importlib.import_module("streams-kit")
kit, rng, smooth = s.kit, s.rng, s.smooth
FERNS = [f"fern_02_{k}" for k in "abcd"]


def tube(name, line, thick, sides=9, rough=0.0, seed=0):
    """A round stem along `line` (n x 3), `thick` at each point."""
    line, thick = np.asarray(line, float), np.asarray(thick, float)
    way = np.gradient(line, axis=0)
    way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-9
    side = np.cross(way, [0.31, 0.95, 0.05])
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    other = np.cross(way, side)
    a = np.linspace(0, math.tau, sides, endpoint=False)
    r = thick[:, None] * (1 + rough * np.random.default_rng(seed).normal(size=(len(line), sides)))
    verts = line[:, None] + r[..., None] * (np.cos(a)[None, :, None] * side[:, None] + np.sin(a)[None, :, None] * other[:, None])
    i, j = np.meshgrid(np.arange(len(line) - 1), np.arange(sides), indexing="ij")
    k = lambda i, j: i * sides + j % sides  # noqa: E731
    faces = np.stack([k(i, j), k(i, j + 1), k(i + 1, j + 1), k(i + 1, j)], -1).reshape(-1, 4)
    o = kit.mesh(name, verts.reshape(-1, 3), faces)
    o.data.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    return o


def bark(name, tone=(0.075, 0.052, 0.036), moss=0.0):
    p = s.Paint(name)
    p.put(p.mix(0.35, (*tone, 1), p.tone(p.scan("bark_brown_02", "diff", 0.5, 0.0, True), 0.6, 0.30)), p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.85
    p.put(p.bump(p.scan("bark_brown_02", "disp", 0.5, 0.0, True), 0.03, 1.0), p.body.inputs["Normal"])
    if moss:
        s.mossy(p, moss, metres=0.4, tint=(0.75, 0.75, 0.45), wander=2.5)
    return p.m


class TreeFerns:
    def __init__(self):
        self.green = s.leaves(s.tinted(kit.grab("fern_02", FERNS), (0.70, 0.90), (0.65, 1.0), (0.465, 0.492)))
        self.brown = s.leaves(s.tinted(kit.grab("fern_02", FERNS[:2]), 0.7, 0.55, 0.40))
        self.bark = bark("tree fern", (0.030, 0.020, 0.013), 0.36)

    def at(self, x, y, z, tall, crown=2.0, lean=(0.0, 0.0), seed=0):
        """One of them, its foot at x, y, z. `crown`: how large its fronds are beside the scanned fern's."""
        r = np.random.default_rng(1000 + seed)
        t = np.linspace(0, 1, 60)
        line = np.stack([x + lean[0] * tall * t**1.6, y + lean[1] * tall * t**1.6, z + tall * t], -1)
        thick = 0.085 * (1 + 0.9 * np.exp(-t * tall / 0.35)) + 0.012 * np.sin(t * tall * 42)  # rings where fronds once sat
        tube("trunk", line, thick, 22, 0.10, seed).data.materials.append(self.bark)
        for k in range(3):
            o = s.link(self.green[(seed + k) % 4].copy())
            o.location, o.scale = line[-1] + [0, 0, -0.03 + 0.03 * k], (crown * r.uniform(0.85, 1.1),) * 3
            o.rotation_euler = (*r.normal(0, 0.14, 2), r.uniform(0, math.tau))
        for k in range(2):  # the dead ones hang down against the trunk
            o = s.link(self.brown[k].copy())
            o.location, o.scale = line[-3] + [0, 0, -0.02], (crown * 0.62,) * 3
            o.rotation_euler = (math.pi + r.normal(0, 0.12), r.normal(0, 0.12), r.uniform(0, math.tau))


def hanging(name, tops, low, high, material, leaves=None, thick=0.006, seed=5):
    """Roots or vines let down from `tops` (n x 3), each a little bent, some with small leaves along them."""
    r = np.random.default_rng(seed)
    spots = []
    for k, top in enumerate(tops):
        long, n = r.uniform(low, high), 40
        t = np.linspace(0, 1, n)
        sway = np.cumsum(r.normal(0, 0.010, (n, 2)), 0) * long * 0.35
        line = np.column_stack([top[0] + sway[:, 0], top[1] + sway[:, 1], top[2] - long * t])
        tube(f"{name} {k}", line, thick * r.uniform(0.5, 1.6) * (1 - 0.5 * t), 5).data.materials.append(material)
        if leaves and r.uniform() < 0.6:
            pick = r.integers(2, n, int(long * 26))
            spots.append(line[pick] + r.normal(0, 0.02, (len(pick), 3)))
    if spots:
        q = np.concatenate(spots)
        s.plant(name + " leaves", leaves, q[:, 0], q[:, 1], q[:, 2], 0.5, 1.1, None, 1.0)
