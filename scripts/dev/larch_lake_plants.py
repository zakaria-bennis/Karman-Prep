"""What grows and lies at a Siberian lake in September, made in code for scripts/dev/larch-lake-scene.py: larches in gold, Siberian
pines, birches, dead trees, boulders, fallen trunks, sedge. Each takes its colour from the number `tone` of the point it stands on
(red_tundra_plants.py, whose spruces stand here too). Trees are one metre tall."""
import math

import bpy
import numpy as np

import red_tundra_plants as kin

gen = np.random.default_rng(52)
_thing, _cards, _sticks, _paint, _bark = kin._thing, kin._cards, kin._sticks, kin._paint, kin._bark


def _trunk(bend, top, thick, steps=9):
    z = np.linspace(0, top, steps)
    line = np.stack([bend[0] * z**2 + bend[2] * np.sin(z * 5), bend[1] * z**2 + bend[3] * np.sin(z * 4), z], -1)
    wide = thick * (1.06 - z[:-1] / top)
    return np.concatenate([_sticks(line[:-1], line[1:], wide) for _ in range(3)])


def _root(bend, z):
    return np.stack([bend[0] * z**2 + bend[2] * np.sin(z * 5), bend[1] * z**2 + bend[3] * np.sin(z * 4), z], -1)


def larches(each):
    """Young cones, tall slender ones, and old ones with a broad ragged crown, a bent or flat top and bare lower limbs. The needles
    hang in tufts along every bough and the light comes through."""
    paints = [_paint("larch needles", 0.42, 0.55, 1.45), _bark("larch wood", (0.120, 0.088, 0.066))]
    found = []
    for t in range(each):
        old = gen.uniform() ** 1.2  # 0 young, 1 very old
        wide = gen.uniform(0.105, 0.15) + 0.085 * old * gen.uniform(0.4, 1.3)
        foot = gen.uniform(0.04, 0.16) + 0.26 * old * gen.uniform(0.3, 1.2)
        n = int(gen.integers(58, 92))
        up = np.sort(foot + (0.985 - foot) * gen.uniform(0, 1, n) ** 0.88)
        s = (up - foot) / (1 - foot)
        # from a cone to a column with a round top
        belly = (1 - old) * np.interp(s, [0, 0.10, 0.6, 1], [0.75, 1.0, 0.40, 0.03]) + old * np.interp(s, [0, 0.2, 0.55, 0.85, 1], [0.60, 1.0, 0.90, 0.50, 0.12])
        turn, heavy = gen.uniform(0, math.tau, n), gen.uniform(0, math.tau)
        long = wide * belly * gen.uniform(0.55, 1.30, n) * (1 + 0.30 * np.cos(turn - heavy))
        hole = np.sin(up * gen.uniform(8, 19) + 2 * turn + gen.uniform(0, 6)) > gen.uniform(0.72, 1.0)
        long = np.where(hole, long * 0.35, long)
        bend = np.concatenate([gen.normal(0, 0.03 + 0.03 * old, 2), gen.normal(0, 0.006, 2)])
        root = _root(bend, up)
        rise = gen.uniform(-0.25, 0.15) + 0.35 * s
        end = root + np.stack([long * np.cos(turn), long * np.sin(turn), rise * long], -1)
        each_ = 34
        of = np.repeat(np.arange(n), each_)
        part = np.tile(np.linspace(0.10, 1.03, each_), n) + gen.normal(0, 0.04, n * each_)
        at = root[of] + (end - root)[of] * part[:, None]
        spray = 0.15 * long[of] * (1.15 - 0.7 * part)  # twigs to both sides of a bough
        side = np.stack([-np.sin(turn[of]), np.cos(turn[of]), np.zeros(len(of))], -1)
        at += side * (gen.normal(size=len(of)) * spray)[:, None] + gen.normal(size=at.shape) * 0.007
        at[:, 2] -= 0.05 * long[of] * gen.uniform(0, 1.4, len(of))
        size = (0.009 + 0.065 * long[of]) * gen.uniform(0.6, 1.5, len(of))
        face = np.stack([0.7 * np.cos(turn[of]), 0.7 * np.sin(turn[of]), np.full(len(of), 0.8)], -1) + gen.normal(size=at.shape) * 0.6
        tip = _root(bend, gen.uniform(0.9, 1.0, 46)) + gen.normal(size=(46, 3)) * (0.012, 0.012, 0.008)
        leaves = np.concatenate([_cards(at, face, size, 0.75), _cards(tip, gen.normal(size=tip.shape), gen.uniform(0.010, 0.022, 46))])
        bare = int(9 * old)
        low = foot * gen.uniform(0.35, 1.0, bare)
        way = gen.uniform(0, math.tau, bare)
        reach = wide * gen.uniform(0.2, 0.6, bare)
        a = _root(bend, low)
        limbs = _sticks(a, a + np.stack([reach * np.cos(way), reach * np.sin(way), -0.15 * reach], -1), np.full(bare, 0.0016))
        wood = np.concatenate([_trunk(bend, 0.985, 0.0095), _sticks(root, end, np.full(n, 0.0019)), limbs])
        found.append(_thing(f"larch {t:02d}", leaves, wood, paints))
    return found


def pines(each):
    """Siberian pines: broad, dense, blue green, their boughs turned up at the ends; several tops when old."""
    paints = [_paint("pine needles", 0.10, 0.45, 1.55), _bark("pine wood", (0.105, 0.080, 0.062))]
    found = []
    for t in range(each):
        old, foot = gen.uniform(), gen.uniform(0.06, 0.30)
        wide = gen.uniform(0.13, 0.20) + 0.05 * old
        bend = np.concatenate([gen.normal(0, 0.03, 2), gen.normal(0, 0.005, 2)])
        n = int(gen.integers(46, 70))
        up = np.sort(foot + (0.96 - foot) * gen.uniform(0, 1, n))
        s = (up - foot) / (1 - foot)
        long = wide * np.interp(s, [0, 0.18, 0.6, 0.9, 1], [0.6, 0.95, 0.85, 0.45, 0.2]) * gen.uniform(0.6, 1.25, n)
        turn = gen.uniform(0, math.tau, n)
        root = _root(bend, up)
        end = root + np.stack([long * np.cos(turn), long * np.sin(turn), 0.38 * long], -1)
        many = 24
        of = np.repeat(np.arange(n), many)
        part = gen.uniform(0.35, 1.05, len(of))
        lump = 0.20 * long[of] * part
        at = root[of] + (end - root)[of] * part[:, None] + gen.normal(size=(len(of), 3)) * lump[:, None] * (1, 1, 0.75)
        face = gen.normal(size=at.shape) * 0.7 + np.stack([np.cos(turn[of]), np.sin(turn[of]), np.ones(len(of))], -1) * 0.6
        size = (0.010 + 0.12 * long[of]) * gen.uniform(0.6, 1.4, len(of))
        found.append(_thing(f"pine {t:02d}", _cards(at, face, size, 0.6), np.concatenate([_trunk(bend, 0.94, 0.011), _sticks(root, end, np.full(n, 0.0026))]), paints))
    return found


def birches(each):
    """Birches and willows by the water: several thin stems, loose round crowns."""
    paints = [_paint("birch leaves", 0.40, 0.55, 1.45), _bark("birch bark", (0.42, 0.39, 0.34))]
    found = []
    for t in range(each):
        stems = int(gen.integers(1, 4))
        foot = gen.uniform(0.12, 0.35)
        at, face, size, wood = [], [], [], []
        for _ in range(stems):
            bend = np.concatenate([gen.normal(0, 0.10, 2), gen.normal(0, 0.01, 2)])
            n = int(34 / stems) + 8
            up = np.sort(foot + (0.97 - foot) * gen.uniform(0, 1, n))
            long = gen.uniform(0.11, 0.19) * np.sin(np.pi * np.clip((up - foot) / (1 - foot) * 0.86 + 0.12, 0, 1)) * gen.uniform(0.5, 1.4, n)
            turn = gen.uniform(0, math.tau, n)
            root = _root(bend, up)
            end = root + np.stack([long * np.cos(turn), long * np.sin(turn), 0.7 * long], -1)
            of = np.repeat(np.arange(n), 20)
            part = gen.uniform(0.35, 1.1, len(of))
            p = root[of] + (end - root)[of] * part[:, None] + gen.normal(size=(len(of), 3)) * 0.020
            at.append(p)
            face.append(gen.normal(size=p.shape) + (0, 0, 0.5))
            size.append(gen.uniform(0.012, 0.032, len(of)))
            wood += [_trunk(bend, 0.95, 0.006), _sticks(root, end, np.full(n, 0.0016))]
        found.append(_thing(f"birch {t:02d}", _cards(np.concatenate(at), np.concatenate(face), np.concatenate(size), 0.8), np.concatenate(wood), paints))
    return found


def snags(each):
    """Dead larches: silver gray, some broken off."""
    paints = [_bark("dead wood", (0.30, 0.27, 0.24))] * 2
    found = []
    for t in range(each):
        top, bend = (gen.uniform(0.45, 0.8) if t % 3 == 0 else 1.0), np.concatenate([gen.normal(0, 0.05, 2), gen.normal(0, 0.008, 2)])
        n = int(gen.integers(14, 34))
        up = gen.uniform(0.25, 0.95, n) * top
        turn, long = gen.uniform(0, math.tau, n), gen.uniform(0.03, 0.12, n) * (1.15 - up)
        root = _root(bend, up)
        end = root + np.stack([long * np.cos(turn), long * np.sin(turn), gen.uniform(-0.5, 0.3, n) * long], -1)
        found.append(_thing(f"snag {t:02d}", _sticks(root, end, np.full(n, 0.0022)), _trunk(bend, top, 0.010), paints))
    return found


def fallen(each):
    """Trunks that fell into the water and lie there bleached, a stump of root at one end, stubs of boughs along them; along x."""
    paints = [_bark("driftwood", (0.36, 0.325, 0.285))] * 2
    found = []
    for t in range(each):
        x = np.linspace(0, 1, 8)
        line = np.stack([x, 0.03 * np.sin(x * gen.uniform(1, 4)) * gen.choice([-1, 1]), 0.02 + 0.02 * x], -1)
        trunk = np.concatenate([_sticks(line[:-1], line[1:], 0.013 * (1.1 - x[:-1])) for _ in range(4)])
        n = int(gen.integers(6, 22))
        u, side = gen.uniform(0.2, 0.98, n), gen.choice([-1, 1], n)
        a = np.stack([u, np.interp(u, x, line[:, 1]), np.full(n, 0.035)], -1)
        b = a + np.stack([gen.uniform(0.02, 0.09, n), side * gen.uniform(0.02, 0.10, n), gen.uniform(-0.01, 0.07, n)], -1)
        r = 7
        roots = _sticks(np.zeros((r, 3)) + (0, 0, 0.03), np.stack([gen.uniform(-0.05, 0, r), gen.normal(0, 0.04, r), gen.uniform(-0.01, 0.08, r)], -1), np.full(r, 0.006))
        found.append(_thing(f"fallen {t:02d}", _sticks(a, b, np.full(n, 0.003)), np.concatenate([trunk, roots]), paints))
    return found


def boulders(each):
    """Stones of the ice age, worn at their corners: about a metre across."""
    import bmesh

    paint = _paint("boulder", 0.0, 0.8, 1.15)
    found = []
    for t in range(each):
        p = gen.normal(size=(int(gen.integers(18, 34)), 3))
        p = p / np.linalg.norm(p, axis=1, keepdims=True) * gen.uniform(0.40, 0.55, (len(p), 1)) * gen.uniform((0.7, 0.6, 0.45), (1.1, 0.95, 0.75))
        b = bmesh.new()
        for q in p:
            b.verts.new(q)
        found_hull = bmesh.ops.convex_hull(b, input=b.verts)
        bmesh.ops.delete(b, geom=[v for v in found_hull["geom_interior"] if isinstance(v, bmesh.types.BMVert)], context="VERTS")
        me = bpy.data.meshes.new(f"boulder {t:02d}")
        b.to_mesh(me)
        b.free()
        me.materials.append(paint)
        found.append(bpy.data.objects.new(me.name, me))
    return found


def sedge(each):
    """A tussock of sedge or reed, half a metre to a metre high: many thin leaning blades."""
    paints = [_paint("sedge", 0.35, 0.55, 1.4)] * 2
    found = []
    for t in range(each):
        n = 90
        turn, out = gen.uniform(0, math.tau, n), 0.45 * np.sqrt(gen.uniform(0, 1, n))
        a = np.stack([out * np.cos(turn), out * np.sin(turn), np.zeros(n)], -1)
        lean = gen.normal(0, 0.28, (n, 2))
        b = a + np.concatenate([lean, gen.uniform(0.5, 1.0, (n, 1))], 1)
        blades = _sticks(a, b, np.full(n, 0.035))
        found.append(_thing(f"sedge {t:02d}", blades[: n // 2], blades[n // 2 :], paints))
    return found
