"""Wheat, grown in code since no free scan of it exists: a stem, a nodding ear with its awns, two or three leaves that dry from
below. Made to be seen from thirty metres and more, where an ear is a few dots: what counts there is that no two square
metres are alike, that the ears lean with the wind, and that light comes through them.

    wheat = importlib.import_module("meadows-wheat")
    wheat.patch(m, name, material, wide, thick, close, seed)      # close: 1 near, 2 from a hundred metres, 3 far off
"""
import math

import bpy
import numpy as np


def stalk(r, close):
    """One plant: (quads, how high up each corner lies, what it is: 0 stem or leaf, 1 ear, 2 awn)."""
    tall, nod, turn = r.uniform(0.78, 1.0), float(np.clip(r.normal(0.85, 0.45), 0.05, 1.9)), r.normal(0, 0.6)
    lean = np.array([math.cos(turn), math.sin(turn), 0])  # with the wind, more or less
    side = np.array([-lean[1], lean[0], 0])
    quads, marks, kinds = [], [], []

    def strip(points, widths, across, kind):
        for i in range(len(points) - 1):
            a, b = across * widths[i], across * widths[i + 1]
            quads.append([points[i] - a, points[i] + a, points[i + 1] + b, points[i + 1] - b])
            marks.append([points[i][2], points[i][2], points[i + 1][2], points[i + 1][2]])
            kinds.append([kind] * 4)

    neck = lean * 0.05 + np.array([0, 0, tall - 0.09])
    fat = (1.0, 1.35, 2.2)[close - 1]
    strip([np.zeros(3), neck], [0.0022 * fat, 0.0016 * fat], side, 0)
    way = lean * math.sin(nod) + np.array([0, 0, math.cos(nod)])
    long = r.uniform(0.095, 0.145)
    droop = np.array([0, 0, -0.022 * math.sin(nod)])
    end = neck + way * long + lean * 0.010 + droop
    for across in (side, np.cross(way, side)) if close < 3 else (side,):
        points = [neck, neck + way * long * 0.4, end]
        strip(points, [0.0055 * fat, 0.0088 * fat, 0.0035 * fat], across, 1)
    if close < 3:
        for k in range((7, 3)[close - 1]):  # awns: a fan of hairs that catches the light
            a, s = r.uniform(0, math.tau), r.uniform(0.10, 0.34)
            out = side * math.cos(a) + np.cross(way, side) * math.sin(a)
            start = neck + way * long * r.uniform(0.2, 0.95)
            strip([start, start + (way + out * s) * r.uniform(0.055, 0.095)], [0.0007 * fat * close, 0.0003 * fat * close], np.cross(out, way), 2)
    for k in range((3, 2, 1)[close - 1]):
        a, high = r.uniform(0, math.tau), tall * r.uniform(0.35, 0.80)
        out, across = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
        l, up = r.uniform(0.13, 0.24), r.uniform(0.2, 0.9)
        t = np.linspace(0, 1, 4 if close == 1 else 3)
        spine = [np.array([0, 0, high]) + out * l * u * 0.8 + np.array([0, 0, l * (up * u - 1.15 * u * u)]) for u in t]
        strip(spine, list(0.0062 * fat * (1 - t**2 * 0.85)), across, 0)
    return np.array(quads), np.array(marks), np.array(kinds)


def patch(m, name, material, wide, thick, close, seed=0, rows=0.0):
    """A round patch, `wide` metres in radius, `thick` plants to a square metre, thinner at the rim so that patches melt together."""
    r = np.random.default_rng(seed * 13 + close)
    kinds = [stalk(r, close) for _ in range((90, 50, 24)[close - 1])]
    n = int(thick * math.pi * wide**2)
    out, a = wide * np.sqrt(r.uniform(0, 1, n)), r.uniform(0, math.tau, n)
    ok = r.uniform(size=n) < np.clip((1.02 - out / wide) / 0.30, 0, 1)
    x, y = (out * np.cos(a))[ok], (out * np.sin(a))[ok]
    lump = m.soft(9, seed + 50, 128)
    high = 1 + 0.045 * m.over(lump, x, y, 5.0) + r.normal(0, 0.04, len(x))
    which, turn, own = r.integers(0, len(kinds), len(x)), r.normal(0, 0.35, len(x)), r.uniform(0, 1, len(x))
    points, up, part, mine = [], [], [], []
    for k, (q, u, b) in enumerate(kinds):
        me = np.flatnonzero(which == k)
        c, s, h = np.cos(turn[me])[:, None, None], np.sin(turn[me])[:, None, None], high[me][:, None, None]
        points.append(np.stack([(c * q[None, ..., 0] - s * q[None, ..., 1]) * h + x[me][:, None, None], (s * q[None, ..., 0] + c * q[None, ..., 1]) * h + y[me][:, None, None], q[None, ..., 2] * h], -1).reshape(-1, 3))
        up.append(np.tile(u.ravel(), len(me))), part.append(np.tile(b.ravel(), len(me))), mine.append(np.repeat(own[me], u.size))
    points = np.concatenate(points)
    mesh = bpy.data.meshes.new(name)
    m.fill(mesh, points, np.arange(len(points)), np.arange(0, len(points), 4))
    mesh.polygons.foreach_set("use_smooth", np.zeros(len(points) // 4, bool))
    for key, values in (("up", up), ("part", part), ("own", mine)):
        mesh.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.concatenate(values).astype("f4"))
    mesh.materials.append(material)
    mesh.update(calc_edges=True)
    print(name, f"{len(points) / 4e6:.2f}M faces", flush=True)
    return bpy.data.objects.new(name, mesh)
