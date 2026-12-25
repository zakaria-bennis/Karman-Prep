"""An umbrella thorn (Vachellia tortilis), grown in code, since no free scan of one exists: branches reach for flat plates
of leaf, every branch as thick as all it carries. The bark and the feathery leaf are a scanned jacaranda's
(Poly Haven, CC0), the leaf at a third of its size.

    trees = [importlib.import_module("meadows-acacia").acacia(m, seed) for seed in range(5)]
"""
import math

import numpy as np
from scipy.spatial import cKDTree

# the three leaves in the picture: where the stalk starts, along the leaf, across it (shares of the picture, from its top left)
LEAVES = [((0.16, 0.24), (0.84, 0.0), (0.0, 0.235)), ((0.0, 0.49), (0.43, 0.0), (0.0, 0.19)), ((1.0, 0.785), (-0.75, 0.0), (0.0, 0.205))]


def grow(seed, tall=8.0, wide=7.0, stems=1, bare=0.0):
    """The skeleton: points, each one's parent, thickness; and which are twigs' ends."""
    r = np.random.default_rng(seed)
    want = []
    plates = int(r.integers(12, 27))
    # no two alike: a flat crown or a domed one, blown to one side, in one storey or two, with a piece torn out
    dome, blown, low = r.uniform(0.07, 0.36), r.normal(0, 0.16, 2) * wide, r.uniform(0.0, 0.5)
    torn, wound = r.uniform(0, math.tau), r.uniform(0.0, 0.9)
    for k in range(plates):  # plates of leaf, the highest in the middle, all nearly flat
        d, a = wide * 0.88 * math.sqrt((k + 0.3) / plates), k * 2.39996 + r.normal(0, 0.5)
        if k > 3 and abs((a - torn + math.pi) % math.tau - math.pi) < wound and d > wide * 0.3:
            continue
        big = wide * r.uniform(0.13, 0.34)
        n = int(125 * (big / (wide * 0.24)) ** 2)
        q, t = big * np.sqrt(r.uniform(size=n)), r.uniform(0, math.tau, n)
        high = tall * (1 - dome * (d / wide) ** 2) - r.uniform(0.02, 0.30) * tall * (r.uniform() < low)
        x, y = blown[0] + d * math.cos(a) * r.uniform(0.85, 1.15) + q * np.cos(t), blown[1] + d * math.sin(a) + q * np.sin(t)
        want.append(np.stack([x, y, high + 0.045 * tall * (1 - (q / big) ** 2) + r.normal(0, 0.10, n)], -1))
    want = np.concatenate(want)
    want = want[r.uniform(size=len(want)) > bare]
    step = 0.21
    at, parent = [np.zeros(3)], [-1]
    side = r.normal(0, 0.16, 2)
    fork = tall * r.uniform(0.05, 0.34)
    while at[-1][2] < fork:
        side = side * 0.93 + r.normal(0, 0.05, 2)
        d = np.array([*side, 1.0])
        parent.append(len(at) - 1)
        at.append(at[-1] + d / np.linalg.norm(d) * step)
    base = len(at) - 1
    turn = r.uniform(0, math.tau)
    limbs = int(r.integers(2, 6))
    for k in range(limbs):  # the limbs leave the trunk like the ribs of an umbrella, and bend as they go
        a, rise = turn + k * math.tau / limbs + r.normal(0, 0.28), r.uniform(0.95, 1.7)
        last, d = max(base - int(r.integers(0, 4)), 1), np.array([math.cos(a), math.sin(a), rise])
        for _ in range(int(tall * r.uniform(0.28, 0.42) / step)):
            d = d / np.linalg.norm(d) + r.normal(0, 0.085, 3) + [0, 0, 0.03]
            parent.append(last)
            at.append(at[last] + d / np.linalg.norm(d) * step)
            last = len(at) - 1
    at, parent, left = np.array(at), list(parent), want
    heading = np.vstack([[0, 0, 1.0], at[1:] - at[np.array(parent[1:])]]) / step
    for _ in range(170):
        far, near = cKDTree(at).query(left)
        keep = far > 0.33
        left, near = left[keep], near[keep]
        if len(left) < 6:
            break
        pull = np.zeros_like(at)
        to = left - at[near]
        np.add.at(pull, near, to / np.linalg.norm(to, axis=1, keepdims=True))
        who = np.unique(near)
        d = pull[who] / np.maximum(np.linalg.norm(pull[who], axis=1, keepdims=True), 1e-6) + heading[who] * 0.45 + r.normal(0, 0.24, (len(who), 3))
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        new = at[who] + d * step
        fresh = cKDTree(at).query(new)[0] > step * 0.45
        if not fresh.any():
            break
        at, heading = np.vstack([at, new[fresh]]), np.vstack([heading, d[fresh]])
        parent += who[fresh].tolist()
    parent = np.array(parent)
    carried = np.zeros(len(at))
    children = np.bincount(parent[1:], minlength=len(at))
    carried[children == 0] = 0.011**2.02
    for k in range(len(at) - 1, 0, -1):
        carried[parent[k]] += carried[k] + 0.0021**2.02
    thick = carried ** (1 / 2.02)
    thick[:4] *= [1.5, 1.22, 1.08, 1.02]  # the foot spreads
    for _ in range(2):  # no zigzag in old wood
        at[1:] = np.where((children[1:] == 1)[:, None], at[1:] * 0.6 + at[parent[1:]] * 0.4, at[1:])
    # the finest twigs: every thin branch carries short side shoots, some of them dead stubs lower down
    thin = np.flatnonzero((thick < 0.030) & (at[:, 2] > fork))
    root = np.repeat(thin, r.poisson(2.6, len(thin)))
    turn, long = r.uniform(0, math.tau, len(root)), r.uniform(0.10, 0.34, len(root))
    out = np.stack([np.cos(turn), np.sin(turn), r.normal(0.28, 0.45, len(root))], -1)
    shoots = at[root] + out / np.linalg.norm(out, axis=1, keepdims=True) * long[:, None]
    old = np.flatnonzero((thick > 0.035) & (at[:, 2] > fork * 0.8))
    stub = r.choice(old, min(len(old), int(r.integers(5, 16))), replace=False) if len(old) else old
    turn = r.uniform(0, math.tau, len(stub))
    stubs = at[stub] + np.stack([np.cos(turn), np.sin(turn), r.uniform(-0.3, 0.9, len(stub))], -1) * r.uniform(0.15, 0.75, len(stub))[:, None]
    # old wood is never a pipe: knots, swellings, a bend at every parting
    knots = np.convolve(r.normal(0, 1, len(at) + 4), np.ones(5) / 5, "valid")
    thick = thick * (1 + np.clip(knots * 0.30, -0.22, 0.38) * (thick > 0.03))
    at, parent = np.vstack([at, shoots, stubs]), np.concatenate([parent, root, stub])
    thick = np.concatenate([thick, np.full(len(root), 0.0045), np.full(len(stub), 0.011)])
    children = np.concatenate([children + 0, np.zeros(len(root), int), np.full(len(stub), 9)])
    return at, parent, thick, children


def acacia(m, seed, leaf=1.0, dead=False, small=False, hue=0.500, sides=9, **shape):
    """A tree as one Blender object. `m`: the family kit. `dead`: no leaves. `small`: a young bushy one. `leaf`: how many leaves."""
    import bpy

    r = np.random.default_rng(seed + 900)
    if small:
        shape = dict(tall=3.4, wide=2.7, **shape)
    at, parent, thick, children = grow(seed, **shape)
    # ---- wood: a tube from every point to its parent
    k = np.arange(1, len(at))
    if dead:
        k = k[thick[1:] > 0.02]
    a, b = at[parent[k]], at[k]
    along = (b - a) / np.maximum(np.linalg.norm(b - a, axis=1, keepdims=True), 1e-6)
    aside = np.cross(along, np.where(np.abs(along[:, 2:]) > 0.9, [[1.0, 0, 0]], [[0, 0, 1.0]]))
    aside /= np.linalg.norm(aside, axis=1, keepdims=True)
    third = np.cross(along, aside)
    t = np.arange(sides) / sides * math.tau
    ring = np.cos(t)[None, :, None] * aside[:, None] + np.sin(t)[None, :, None] * third[:, None]
    low = np.minimum(thick[parent[k]], thick[k] * 2.2)
    low = np.where(children[parent[k]] == 1, thick[parent[k]], low)
    uneven = 1 + 0.16 * np.sin(t * 2 + 1.3)[None, :, None] + 0.09 * np.sin(t * 3 + 0.4)[None, :, None]
    pts = np.concatenate([a[:, None] - along[:, None] * thick[k][:, None, None] * 0.4 + ring * low[:, None, None] * uneven, b[:, None] + ring * thick[k][:, None, None] * uneven], 1)
    i = np.arange(sides)
    quad = np.stack([i, (i + 1) % sides, (i + 1) % sides + sides, i + sides], -1)
    faces = (quad[None] + (np.arange(len(k)) * 2 * sides)[:, None, None]).reshape(-1, 4)
    deep = np.zeros(len(at))
    for j in range(1, len(at)):  # how far along the wood, for its bark
        deep[j] = deep[parent[j]] + 0.21
    u0, u1 = np.tile(i / sides, (len(k), 1)), np.tile((i + 1) / sides, (len(k), 1))
    v0, v1 = np.repeat(deep[parent[k]][:, None], sides, 1), np.repeat(deep[k][:, None], sides, 1)
    round_ = np.maximum(np.round(thick[k] * 5), 1)[:, None]
    uv = np.stack([np.stack([u0 * round_, v0], -1), np.stack([u1 * round_, v0], -1), np.stack([u1 * round_, v1], -1), np.stack([u0 * round_, v1], -1)], 2).reshape(-1, 2)
    points, corners, uvs, slot = [pts.reshape(-1, 3)], [faces.ravel()], [uv], [np.zeros(len(faces), "i4")]
    own = [np.full(pts.shape[0] * pts.shape[1], 0.5)]
    # ---- leaves: small feathers in tufts on every thin twig, lying nearly flat
    if not dead:
        twig = np.flatnonzero((thick < 0.022) & (children < 9) & (at[:, 2] > at[:, 2].max() * (0.3 if small else 0.6)))
        n = r.poisson(np.where(children[twig] == 0, 4.6, 1.6) * leaf)
        root = np.repeat(twig, n)
        n = len(root)
        turn, tip, roll = r.uniform(0, math.tau, n), r.normal(0.12, 0.42, n), r.normal(0, 0.6, n)
        long = r.uniform(0.07, 0.19, n)
        e = np.stack([np.cos(turn) * np.cos(tip), np.sin(turn) * np.cos(tip), np.sin(tip)], -1)
        f = np.cross(e, [0, 0, 1.0])
        f /= np.linalg.norm(f, axis=1, keepdims=True)
        g = np.cross(f, e)
        f = f * np.cos(roll)[:, None] + g * np.sin(roll)[:, None]
        o = at[root] + r.normal(0, 0.055, (n, 3))
        which = r.integers(0, 3, n)
        which[which == 1] = np.where(r.uniform(size=(which == 1).sum()) < 0.5, 0, 2)  # the thin one is rare
        stalk, run, half = (np.array([q[c] for q in LEAVES])[which] for c in range(3))
        breadth = long * half[:, 1] / np.abs(run[:, 0])
        quad = np.stack([o - f * breadth[:, None], o + e * long[:, None] - f * breadth[:, None], o + e * long[:, None] + f * breadth[:, None], o + f * breadth[:, None]], 1)
        spot = np.stack([stalk - half, stalk + run - half, stalk + run + half, stalk + half], 1)
        spot[..., 1] = 1 - spot[..., 1]
        start = len(points[0])
        points.append(quad.reshape(-1, 3))
        corners.append(np.arange(n * 4) + start)
        uvs.append(spot.reshape(-1, 2))
        slot.append(np.ones(n, "i4"))
        lump = np.sin(at[root][:, 0] * 1.7 + seed) * np.sin(at[root][:, 1] * 1.9 + seed * 2)
        own.append(np.repeat(np.clip(0.5 + lump * 0.3 + r.normal(0, 0.16, n), 0, 1), 4))
    corners = np.concatenate(corners)
    me = bpy.data.meshes.new(f"acacia {seed}")
    m.fill(me, np.concatenate(points).astype("f4"), corners.astype("i4"), np.arange(0, len(corners), 4, dtype="i4"))
    me.materials.append(bark(m, dead))
    me.materials.append(m.leaves("jacaranda_tree", hue=hue, sat=0.78, value=0.80, through=0.40, dry=0.07, straw=(0.30, 0.22, 0.10), patches=False, part="leaves_"))
    me.polygons.foreach_set("material_index", np.concatenate(slot))
    me.polygons.foreach_set("use_smooth", np.concatenate(slot) == 0)
    me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.concatenate(uvs).astype("f4").ravel())
    me.attributes.new("own", "FLOAT", "POINT").data.foreach_set("value", np.concatenate(own).astype("f4"))
    me.update(calc_edges=True)
    print(me.name, f"{len(at)} twigs, {len(me.polygons) / 1e6:.2f}M faces", flush=True)
    return bpy.data.objects.new(me.name, me)


def bark(m, dead):
    p = m.Paint("dead wood" if dead else "acacia bark")
    uv = p.node("ShaderNodeUVMap").outputs[0]
    file = m.scanned("jacaranda_tree", "branches_diff")
    c = p.picture(file, uv).outputs[0]
    p.put(p.mix(1.0, p.tone(c, 0.5, 0.25 if dead else 0.55, 2.3 if dead else 1.55), p.ramp(p.node("ShaderNodeRGBToBW", c).outputs[0], (0.02, 0.35), (0.10, 1.15)), "MULTIPLY"), p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.9, 0.15
    bump = p.node("ShaderNodeBump", 0.8)
    bump.inputs["Distance"].default_value = 0.03
    p.put(c, bump.inputs["Height"])
    p.put(bump.outputs[0], p.body.inputs["Normal"])
    return p.m
