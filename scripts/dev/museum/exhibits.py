"""The eight exhibits, one for each study. Each shows why the study came out as it did, with the study's own numbers
wherever it has them. build(k) makes exhibit k at its stop and returns pose(t): everything that moves, at second t.
LENGTH says how long each film runs; LOOPS, from which second the ending goes round, for the ones that never rest.

Lengths are meters, in the stop's own frame (hall.py): the exhibit stands around x = 0, its words to the right.
"""
import math
import os
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

from hall import Bay, ROOT, onwall, ball, box, empty, flat, console, fine_frame, gilt, NIGHT, glow, mesh, metal, nodes, node, math_, mapped, noise, bump, ramp, plain, put, rod, stone, stop, turned, wood, words

KEYS = ["retrieval", "spacing", "review", "mixed", "feedback", "tutoring", "steps", "ai"]
LENGTH = [8.4, 12.0, 8.0, 9.6, 8.4, 9.0, 8.0, 8.4]
LOOPS = {2: 1}


def ease(x):
    x = min(1.0, max(0.0, x))
    return x * x * x * (x * (6 * x - 15) + 10)


def span(t, a, b):
    return ease((t - a) / (b - a))


BASE = 0.88  # the sorting machines' table
INK = (0.022, 0.017, 0.013)
CREAMY = (0.90, 0.80, 0.60)  # the lettering in the evening


def say(e, x, z, big, small, y=-0.004, size=0.072, ink=INK, align="CENTER"):
    m = plain(CREAMY if NIGHT else ink, 0.7, name="ink")
    if y == -0.004:  # on the wall itself
        e, x = onwall(e, x), 0
    if big:
        words(big, (x, y, z), size * 1.55, m, e, align)
        z -= size * 1.45
    words(small, (x, y, z), size, m, e, align)


def lamp(e, target=(0, 0, 1.6), power=260, wide=34, at_=(0.5, -2.6, 4.0)):
    d = bpy.data.lights.new("lamp", "SPOT")
    d.energy, d.color, d.spot_size, d.spot_blend, d.shadow_soft_size = power * (1.8 if NIGHT else 1), (1.0, 0.86, 0.68), math.radians(wide), 0.9, 0.15
    o = bpy.data.objects.new("lamp", d)
    bpy.context.scene.collection.objects.link(o)
    o.parent, o.location = e, at_
    o.rotation_euler = (Vector(target) - Vector(at_)).to_track_quat("-Z", "Y").to_euler()
    return o


def oak(**kw):
    """The exhibits' own wood: darker than the room by day, and the room's walnut in the evening."""
    if NIGHT:
        return wood("natural_walnut_veneer", 0.9, (0.40, 0.225, 0.14), 0.38, **kw)
    return wood("natural_walnut_veneer", 0.9, (1.05, 0.72, 0.50), 0.42, **kw)


def walnut(turn=(0, 0, 0)):
    return wood("natural_walnut_veneer", 0.8, (0.88, 0.60, 0.42), 0.42, turn)


def picture_of(path, size, square=(0.5, 0.5, 1.0)):
    """A photograph of one of our own places, given the broad strokes of paint (a Kuwahara filter)."""
    im = bpy.data.images.load(path)
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)[..., :3]
    s = int(min(w, h) * square[2])
    x, y = int((w - s) * square[0]), int((h - s) * square[1])
    a = a[y : y + s, x : x + s]
    k = np.linspace(0, s - 1, size).astype(int)
    a = a[k][:, k]
    r = max(2, size // 190)
    best, low = np.zeros_like(a), np.full(a.shape[:2], 1e9)
    p = np.pad(a, ((2 * r, 2 * r), (2 * r, 2 * r), (0, 0)), "edge")
    c1 = np.pad(np.cumsum(np.cumsum(p, 0), 1), ((1, 0), (1, 0), (0, 0)))
    c2 = np.pad(np.cumsum(np.cumsum(p.astype(np.float64) ** 2, 0), 1), ((1, 0), (1, 0), (0, 0)))
    n = size

    def mean(c, dy, dx):
        y0, x0 = 2 * r + dy, 2 * r + dx
        q = r + 1
        return (c[y0 + q : y0 + q + n, x0 + q : x0 + q + n] - c[y0 : y0 + n, x0 + q : x0 + q + n] - c[y0 + q : y0 + q + n, x0 : x0 + n] + c[y0 : y0 + n, x0 : x0 + n]) / (q * q)

    for dy in (-r, 0):
        for dx in (-r, 0):
            m = mean(c1, dy, dx)
            v = (mean(c2, dy, dx) - m * m).sum(-1)
            pick = v < low
            low[pick], best[pick] = v[pick], m[pick]
    out = np.ones((n, n, 4), np.float32)
    gray = best.mean(-1, keepdims=True)
    out[..., :3] = np.clip((gray + (best - gray) * 0.72) * 0.96 + 0.01, 0, 1)
    o = bpy.data.images.new("painted", n, n)
    o.pixels.foreach_set(out.ravel())
    o.pack()
    return o


def edge(parent, x0, x1, z0, z1, y):
    """A gilded moulding round the edge of a board."""
    f = empty(parent, (0, y, 0))
    b = Bay(bent=False)
    b.frame(gilt(), [(0.002, 0.0), (-0.010, 0.002), (-0.013, 0.009), (-0.006, 0.017), (0.002, 0.019)], x0, x1, z0, z1, 0.0, 2)
    b.done(f, "edge")


# ---------- 1. Recall: two pictures, a hundred tiles each, and a week ----------
def retrieval(e):
    art = picture_of(os.path.join(ROOT, "public/places/zion-valley/still-day.webp"), 900, (0.18, 0.75, 0.94))
    face, t, b = nodes("paint")
    i = node(t, "TexImage")
    i.image = art
    t.links.new(i.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.42
    bump(t, b, noise(t, mapped(t), 300, 4), 0.0006)
    bare = wood("natural_walnut_veneer", 0.7, (0.62, 0.44, 0.32), 0.55)
    n, pitch, size, z0 = 10, 0.08, 0.0772, 1.98
    rnd = random.Random(11)
    tiles = []
    for side, (cx, keep) in enumerate(((-0.5, 56), (0.5, 42))):
        g = onwall(e, cx, z0)
        fine_frame(n * pitch + 0.01, n * pitch + 0.01, g)
        box((n * pitch + 0.02, 0.01, n * pitch + 0.02), (0, -0.006, 0), plain((0.03, 0.024, 0.02), 0.9), g, 0)
        order = list(range(n * n))
        rnd.shuffle(order)
        lost = {c: k / (n * n - keep) for k, c in enumerate(order[: n * n - keep])}
        for c in range(n * n):
            u, w = c % n, c // n
            s, d = size / 2, 0.007
            v = [(x * s, y * d, z * s) for y in (-1, 1) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            o = put(mesh("tile", v, [(0, 1, 2, 3), (5, 4, 7, 6), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]), g)
            o.data.materials.append(face)
            o.data.materials.append(bare)
            for p in o.data.polygons[1:]:
                p.material_index = 1
            uv = o.data.uv_layers.new()
            for l, (x, y) in zip(range(4), ((0, 0), (1, 0), (1, 1), (0, 1))):
                uv.data[l].uv = ((u + 0.02 + 0.96 * x) / n, (w + 0.02 + 0.96 * y) / n)
            b_ = o.modifiers.new("bevel", "BEVEL")
            b_.width, b_.segments, b_.limit_method = 0.0016, 2, "ANGLE"
            o.location = ((u - n / 2 + 0.5) * pitch, -0.052, (w - n / 2 + 0.5) * pitch)
            tiles.append((o, side, (u + (n - 1 - w)) / (2 * n - 2), lost.get(c), rnd.uniform(-0.012, 0.012)))
    say(e, -0.5, 1.34, "56%", "Recalled")
    say(e, 0.5, 1.34, "42%", "Reread")
    lamp(e, (0, 0, 1.55), 300, 44)

    def pose(t):
        for o, side, wave, lost, off in tiles:
            if side == 0:  # hidden, then brought back from memory
                a = span(t, 0.7 + wave * 0.7, 1.3 + wave * 0.7) + span(t, 2.3 + wave * 0.9, 2.9 + wave * 0.9)
            else:  # looked over again: never hidden
                k = (t - 1.2 - wave * 1.4) / 0.9
                a = 0.16 * math.sin(math.pi * k) ** 2 if 0 < k < 1 else 0
            if lost is not None:
                a += span(t, 4.3 + lost * 2.9, 4.9 + lost * 2.9)
            o.rotation_euler = (a * math.pi + off, 0, 0)

    return pose, [x[0] for x in tiles]


# ---------- 2. Spacing: two pendulums, three pushes each ----------
def swing(pushes, end, rate=300, length=1.02, drag=0.203, calm=8.9):
    """The angle of a pendulum over time, pushed at given moments. Real gravity, and the same air for both: with this
    much of it the spread-out one ends 77% wider, as in the study. Then the air is let go, so the ending can go round."""
    w2, a, v, out = 9.81 / length, 0.0, 0.0, []
    todo = sorted(pushes)
    for i in range(int(end * rate) + 1):
        t = i / rate
        if todo and t >= todo[0][0]:
            v += todo.pop(0)[1]
        air = drag * max(0.0, min(1.0, (calm + 0.8 - t) / 0.8))
        v += (-w2 * math.sin(a) - 2 * air * v) / rate
        a += v / rate
        out.append(a)
    return np.array(out)


def spacing(e):
    y, top, L = -0.55, 2.42, 1.02
    T = 2 * math.pi * math.sqrt(L / 9.81)
    wood_, dark = oak(), walnut((0, 0, math.pi / 2))
    # an oak gallows over a stone table, two bobs on brass rods
    for x in (-0.90, 0.90):
        box((0.075, 0.1, top + 0.11 - 0.92), (x, y, 0.92 + (top + 0.11 - 0.92) / 2), wood_, e, 0.006)
    box((2.0, 0.12, 0.1), (0, y, top + 0.11), wood_, e, 0.006)
    box((2.06, 0.15, 0.022), (0, y, top + 0.17), wood_, e, 0.006)
    for x in (-0.90, 0.90):
        for z, h in ((0.955, 0.07), (top + 0.035, 0.03)):
            box((0.083, 0.108, h), (x, y, z), gilt(), e, 0.004)
        turned([(0.03, 0), (0.034, 0.008), (0.014, 0.02), (0.026, 0.045), (0.028, 0.06), (0.018, 0.08), (0.004, 0.092), (0.001, 0.1)], (x, y, top + 0.181), gilt(), e, 40)
    console(e, y, 0.92, 2.02, 0.5)
    brass, dull = metal(rough=0.16, age=0.07), metal((0.6, 0.42, 0.2), 0.36)
    arms, taps = [], []
    # the far push comes back as the swing runs down: three pushes in all, for each
    first = [(0.5, 0.5), (0.5 + T, 0.5), (0.5 + 2 * T, 0.5)]
    then = [(0.5, 0.5), (0.5 + 2 * T, 0.5), (0.5 + 4 * T, 0.5)]
    paths = [swing(first, 14), swing(then, 14)]
    loop = round((LENGTH[1] - T) * 300)
    for side, x in enumerate((-0.43, 0.43)):
        rod((x, y - 0.075, top + 0.03), (x, y + 0.075, top + 0.03), 0.012, dull, e)
        p = empty(e, (x, y - 0.0, top + 0.03))
        rod((0, 0, 0), (0, 0, -L + 0.08), 0.0045, brass, p)
        ball(0.088, (0, 0, -L), brass, p)
        turned([(0.0005, -0.145), (0.012, -0.10), (0.016, -0.08)], (0, 0, -L), brass, p, 24)
        turned([(0.013, 0.07), (0.013, 0.12), (0.009, 0.135)], (0, 0, -L), dull, p, 24)
        arms.append(p)
        # the scale the point swings over
        n, r = 60, L + 0.165
        arc = [(r * math.sin(a), -r * math.cos(a)) for a in np.linspace(-0.40, 0.40, n)] + [((r + 0.05) * math.sin(a), -(r + 0.05) * math.cos(a)) for a in np.linspace(0.40, -0.40, n)]
        s = flat(arc, 0.02, dull, e, 0.001)
        s.location = (x, y + 0.06, top + 0.03)
        for k in range(-8, 9):
            a, d = k * 0.05, 0.026 if k % 4 == 0 else 0.014
            q = box((0.0025, 0.004, d), (x + (r + 0.02) * math.sin(a), y + 0.049, top + 0.03 - (r + 0.02) * math.cos(a)), plain(INK, 0.7), e, 0, (0, -a, 0))
        # the finger that pushes
        h = empty(e, (x - 0.33, y - 0.0, 0.92))
        turned([(0.03, 0), (0.03, 0.012), (0.012, 0.02), (0.009, 0.16)], (0, 0, 0), dull, h, 32)
        f = empty(h, (0, 0, 0.16))
        rod((0, 0, 0), (0.0, 0, 0.30), 0.007, brass, f)
        ball(0.02, (0, 0, 0.30), walnut(), f)
        ball(0.016, (0, 0, 0), dull, f)
        taps.append((f, [q[0] for q in (first, then)[side]]))
    say(e, -0.43, 0.685, None, "All at once", y - 0.189, 0.075, (0.05, 0.04, 0.03))
    say(e, 0.43, 0.685, None, "Spread out", y - 0.189, 0.075, (0.05, 0.04, 0.03))
    lamp(e, (0, y, 1.4), 330, 42)

    def pose(t):
        for p, path in zip(arms, paths):
            i = int(t * 300)
            if i > loop:
                i = loop + (i - loop) % int(round(T * 300))
            p.rotation_euler = (0, -path[min(i, len(path) - 1)], 0)
        for f, when in taps:
            a = -0.42
            for q in when:
                a = max(a, -0.42 + 0.98 * math.exp(-(((t - q) / (0.10 if t < q else 0.22)) ** 2)))
            f.rotation_euler = (0, a, 0)

    return pose, arms + [f for f, _ in taps]


# ---------- 3. Practice tests: ten methods find their height ----------
def review(e):
    y = -0.62
    high, middle, low = metal((0.86, 0.60, 0.26), 0.13, 0.05), metal((0.55, 0.30, 0.18), 0.28, 0.1), metal((0.13, 0.125, 0.12), 0.45, 0.12)
    ends = [2.45] * 2 + [1.88] * 3 + [1.42] * 5
    wire = plain((0.05, 0.045, 0.04), 0.4, name="wire")
    beads = []
    for i, z in enumerate(ends):
        x = -0.78 + i * 0.178
        g = empty(e, (x, y, z))
        ball(0.082, (0, 0, 0), high if i < 2 else middle if i < 5 else low, g)
        turned([(0.008, 0.074), (0.008, 0.092), (0.003, 0.1)], (0, 0, 0), wire, g, 16)
        rod((0, 0, 0.09), (0, 0, 3.4), 0.0016, wire, g)
        beads.append((g, i, z))
    say(e, -0.735, 2.215, None, "Practice tests", size=0.076)
    say(e, -0.735, 2.105, None, "Spaced practice", size=0.076)
    say(e, 0.27, 1.19, None, "Highlighting, rereading", size=0.078)
    lamp(e, (0, 0, 1.6), 300, 46)

    def pose(t):
        for g, i, z in beads:
            swell = 1.95 + 0.30 * math.sin(t * 1.5 - i * 0.62) * (1 - span(t, 2.0, 5.0))
            k = span(t, 2.0 + i * 0.13, 5.6 + i * 0.13)
            g.location.z = swell + (z - swell) * k

    return pose, [b[0] for b in beads]


# ---------- 4. Mixed practice: thirteen shapes, three mouths ----------
def shape(kind, s):
    """A disc, a square or a triangle, about s across."""
    if kind == 0:
        return [(s / 2 * math.cos(a), s / 2 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 48, endpoint=False)]
    if kind == 1:
        h = s * 0.46
        return [(-h, -h), (h, -h), (h, h), (-h, h)]
    return [(0, -s * 0.5), (s * 0.54, s * 0.44), (-s * 0.54, s * 0.44)]


def mixed(e):
    y, S = -0.34, 0.086
    ink = [plain((0.028, 0.10, 0.22), 0.28, 0.6, "blue"), plain((0.42, 0.085, 0.035), 0.3, 0.6, "red"), plain((0.70, 0.57, 0.36), 0.32, 0.6, "cream")]
    brass, dull = metal(rough=0.2, age=0.08), metal((0.6, 0.42, 0.2), 0.36)
    queue = [0, 2, 1, 0, 1, 2, 0, 2, 0, 1, 2, 1, 0]  # five discs, four squares, four triangles, shuffled
    chosen = {0, 1, 2, 4, 6, 7, 9, 11}  # the eight of thirteen (61%) that the mixed one gets right
    console(e, y + 0.02, BASE, 2.0, 0.44)
    top, step, all_ = BASE + 0.90, 0.60, []
    rnd = random.Random(3)
    for side, x in enumerate((-0.46, 0.46)):
        g = empty(e, (x, y, 0))
        box((0.46, 0.03, 2.12), (0, 0.10, BASE + 1.06), oak(turn=(0, math.pi / 2, 0)), g, 0.005)
        edge(g, -0.23, 0.23, BASE + 0.004, BASE + 2.12, 0.085)
        for z0, z1 in ((top + 0.10, BASE + 2.06), (BASE + 0.01, top - 0.19)):
            for sx in (-1, 1):
                box((0.007, 0.03, z1 - z0), (sx * (S * 0.56 + 0.005), 0.0, (z0 + z1) / 2), brass, g, 0.002)
        # the chooser: one block with three mouths, sliding on two brass rods
        for z in (top - 0.115, top - 0.045):
            rod((-0.32, 0.055, z), (0.32, 0.055, z), 0.006, brass, g)
        c = empty(g, (0, 0, top - 0.08))
        d, hw, hh = 0.135, 0.215, 0.075
        out = [(-hw, -hh), (hw, -hh), (hw, hh)]
        for kind, cx in ((2, d), (1, 0.0), (0, -d)):
            r = S * 0.53
            if kind == 0:
                out += [(cx + r * math.cos(a), hh + r * math.sin(a)) for a in np.linspace(0, -math.pi, 25)]
            elif kind == 1:
                out += [(cx + r * 0.94, hh), (cx + r * 0.94, hh - r), (cx - r * 0.94, hh - r), (cx - r * 0.94, hh)]
            else:
                out += [(cx + r * 1.06, hh), (cx, hh - r * 1.9), (cx - r * 1.06, hh)]
        out += [(-hw, hh)]
        flat(out, 0.022, oak(), c, 0.002).location = (0, -0.026, 0)
        flat(out, 0.012, dull, c, 0.001).location = (0, 0.045, 0)
        toks, stack, pile = [], 0, 0
        for i, kind in enumerate(queue):
            o = flat(shape(kind, S * 0.96), 0.03, ink[kind], g, 0.0035)
            hit = (kind == 0) if side == 0 else (i in chosen)
            if hit:
                rest = (0.0, BASE + 0.012 + S * 0.5 + stack * S * 0.985)
                stack += 1
            else:
                way = -1 if pile % 2 else 1
                rest = (way * (0.135 + 0.02 * rnd.random() + 0.035 * (pile // 2 % 2)), BASE + 0.017 + 0.0325 * (pile // 2))
                pile += 1
            toks.append((o, i, kind, hit, rest, rnd.uniform(-0.4, 0.4)))
        all_.append((side, c, toks, d))
    say(e, -0.46, 0.70, "38%", "One type at a time", y - 0.139, 0.066)
    say(e, 0.46, 0.70, "61%", "Mixed", y - 0.139, 0.066)
    lamp(e, (0, 0, 1.5), 330, 44)

    def pose(t):
        now = (t - 0.6) / step
        for side, c, toks, d in all_:
            if side == 0:
                x = d
            else:
                x, i = 0.0, int(max(0, min(12, math.floor(now))))
                want = lambda j: {0: d, 1: 0.0, 2: -d}[queue[j] if j in chosen else (queue[j] + 1) % 3]
                x = want(i)
                if i < 12:  # it moves to the next mouth while the last shape is still falling
                    x += (want(i + 1) - x) * ease((now - i - 0.42) / 0.5)
            c.location.x = x
            for o, i, kind, hit, rest, turn in toks:
                u = now - i
                wait = top + 0.10 + S * 0.55 + (max(0.0, i - max(0.0, math.floor(now)) - 1 + 1 - ease((now - math.floor(now)) / 0.35)) if u < 0 else 0) * S * 1.0
                if u < 0:
                    o.location, o.rotation_euler = (0, 0.012, wait), (0, 0, 0)
                    continue
                s = u * step
                if hit:
                    z0 = top + 0.10 + S * 0.55
                    z = max(rest[1], z0 - 0.5 * 7.5 * s * s)
                    o.location, o.rotation_euler = (0, 0.012, z), (0, 0, 0)
                else:
                    z1, way = top + S * 0.5, math.copysign(1, rest[0])
                    drop = 0.13
                    if s < drop:
                        z = top + 0.10 + S * 0.55 - (0.10 + S * 0.05) * (s / drop) ** 2
                        o.location, o.rotation_euler = (0, 0.012, z), (0, 0, 0)
                    else:
                        q = s - drop
                        z = z1 + 0.75 * q - 0.5 * 8.5 * q * q
                        k = min(1.0, q / 0.62)
                        z = max(z, rest[1])
                        xx = way * 0.30 * math.sin(k * math.pi * 0.62) if z > rest[1] else rest[0]
                        xx = xx + (rest[0] - xx) * ease((k - 0.75) / 0.25)
                        lie = ease((k - 0.45) / 0.55)
                        o.location = (xx, 0.012 - 0.052 * ease(k * 2), z)
                        o.rotation_euler = (math.pi / 2 * lie, way * 2.4 * k * (1 - lie), turn * lie)

    return pose, [c for _, c, _, _ in all_] + [o for _, _, ts, _ in all_ for o, *_ in ts]


# ---------- 5. Feedback: a ring copied from a ring, copied from a ring ----------
def feedback(e):
    n, rings, W = 1400, 25, 0.80
    ys, xs = np.mgrid[0:n, 0:n]
    px, pz = (xs + 0.5) / n * W - W / 2, (ys + 0.5) / n * W - W / 2
    rr, th = np.hypot(px, pz), (np.arctan2(px, pz) / (2 * math.pi)) % 1.0
    k = np.arange(720) / 720
    pens, arts, inks = [], [], []
    for side in (0, 1):
        rng = np.random.default_rng(5)
        line, r0 = np.zeros(720), 0.030
        alpha, when = np.zeros((n, n), np.float32), np.ones((n, n), np.float32) * 9
        path = []
        for i in range(rings):
            slip = sum(rng.normal(0, 0.00085 / m**0.55) * np.cos(2 * math.pi * (m * k) + rng.uniform(0, 6.28)) for m in range(2, 10))
            line = (line * 1.13 + slip * 1.5) if side == 0 else slip * 0.22
            r = r0 + i * 0.0133 + line
            path.append(r)
            here = np.interp(th.ravel(), np.append(k, 1), np.append(r, r[0])).reshape(n, n)
            hand = 0.0024 * (1 + 0.28 * np.interp(th.ravel(), np.append(k, 1), np.append(np.convolve(rng.normal(0, 1, 760), np.ones(41) / 12, "valid"), 0)).reshape(n, n))
            a = np.clip((hand - np.abs(rr - here)) / 0.0006 + 0.5, 0, 1)
            pick = a > alpha
            when[pick] = (i + th[pick]) / rings
            alpha = np.maximum(alpha, a)
        im = bpy.data.images.new("ink", n, n, float_buffer=True)
        im.colorspace_settings.name = "Non-Color"
        q = np.ones((n, n, 4), np.float32)
        q[..., 0], q[..., 1] = alpha, when
        inks.append(q[::-1, :, :2].copy())
        im.pixels.foreach_set(q.ravel())
        im.pack()
        paper, t, b = nodes("paper")
        i = node(t, "TexImage", interpolation="Linear")
        i.image = im
        sep = node(t, "SeparateColor")
        t.links.new(i.outputs[0], sep.inputs[0])
        clock = node(t, "Value")
        wet = math_(t, "MULTIPLY", sep.outputs[0], math_(t, "LESS_THAN", sep.outputs[1], clock.outputs[0]))
        mix = node(t, "Mix", data_type="RGBA")
        t.links.new(wet, mix.inputs["Factor"])
        fiber = noise(t, mapped(t, (1, 1, 1)), 60, 6, 0.7)
        t.links.new(ramp(t, fiber, [(0.3, (0.80, 0.745, 0.64)), (0.7, (0.86, 0.81, 0.71))]), mix.inputs["A"])
        mix.inputs["B"].default_value = (0.012, 0.016, 0.03, 1)
        t.links.new(mix.outputs["Result"], b.inputs["Base Color"])
        b.inputs["Roughness"].default_value = 0.8
        bump(t, b, noise(t, mapped(t), 240, 5, 0.7), 0.0011)
        g = onwall(e, (-0.5, 0.5)[side], 1.98)
        fine_frame(W, W, g)
        h = W / 2
        o = put(mesh("sheet", [(-h, -0.012, -h), (h, -0.012, -h), (h, -0.012, h), (-h, -0.012, h)], [(0, 1, 2, 3)]), g, paper)
        uv = o.data.uv_layers.new()
        for l, c in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
            l.uv = c
        # a brass pen on a sliding arm
        brass, dull = metal(rough=0.18, age=0.08), metal((0.6, 0.42, 0.2), 0.36)
        hold = empty(g, (0, -0.07, h + 0.032))
        turned([(0.03, 0), (0.03, 0.02), (0.012, 0.026), (0.012, 0.045)], (0, 0.012, 0), dull, hold, 40, (math.pi / 2, 0, 0))
        arm = empty(g)
        rod((0, -0.095, -0.02), (0, -0.095, 0.95), 0.0055, brass, arm)
        turned([(0.0008, 0), (0.004, 0.018), (0.009, 0.03), (0.009, 0.115), (0.006, 0.12)], (0, -0.0125, 0), brass, arm, 32, (math.pi / 2, 0, 0))
        pens.append((arm, path, h + 0.032))
        arts.append(clock)
    say(e, -0.5, 1.33, None, "Praised")
    say(e, 0.5, 1.33, None, "Shown the mistake")
    lamp(e, (0, 0, 1.55), 300, 44)

    def pose(t):
        u = min(1.0, max(0.0, (t - 0.5) / 7.0))
        u = 0.5 * u + 0.5 * u ** 0.62 if u < 1 else 1.0
        for (arm, path, top), clock in zip(pens, arts):
            f = min(u * rings, rings - 1e-4)
            i, a = int(f), f - int(f)
            r = float(np.interp(a, np.append(k, 1), np.append(path[i], path[i][0])))
            x, z = r * math.sin(2 * math.pi * a), r * math.cos(2 * math.pi * a)
            away = span(t, 7.6, 8.3)
            z += (0.36 - z) * away
            x += (0.0 - x) * away
            arm.location = (x, -0.03 * away, z)
            arm.rotation_euler = (0, math.atan2(-x, max(0.02, top - z)), 0)
            clock.outputs[0].default_value = u + (0.01 if u >= 1 else 0)

    pose.values, pose.inks = arts, inks
    return pose, [p[0] for p in pens]


# ---------- 6. Tutoring: two climbing plants, one with a stake that keeps pace ----------
def leaf(m, parent, s, rnd):
    """A heart-shaped leaf, folded along its rib and curling at the tip, growing along +x from its stalk."""
    n, w = 10, 7
    v, f = [], []
    curl, fold = rnd.uniform(0.25, 0.75), rnd.uniform(0.12, 0.3)
    for i in range(n + 1):
        u = i / n
        half = 0.52 * (math.sin(math.pi * min(1, u * 1.02) ** 0.62) ** 0.9) * (1 - 0.35 * u) + 0.001
        for j in range(w):
            q = j / (w - 1) * 2 - 1
            back = -0.16 * abs(q) ** 1.6 * max(0, 1 - u * 5)
            z = fold * abs(q) * half - curl * u * u * 0.5 + 0.012 * math.sin(u * 22 + abs(q) * 5) * abs(q)
            v.append(((u + back) * s, q * half * s, z * s))
    for i in range(n):
        for j in range(w - 1):
            a = i * w + j
            f.append((a, a + 1, a + w + 1, a + w))
    o = put(mesh("leaf", v, f), parent, m, smooth=True)
    uv = o.data.uv_layers.new()
    for l in o.data.loops:
        uv.data[l.index].uv = ((l.vertex_index // w) / n, (l.vertex_index % w) / (w - 1))
    return o


def green():
    m, t, b = nodes("leaf")
    c = node(t, "TexCoord")
    s = node(t, "SeparateXYZ")
    t.links.new(c.outputs["UV"], s.inputs[0])
    off = math_(t, "ABSOLUTE", math_(t, "SUBTRACT", s.outputs[1], 0.5))
    rib = math_(t, "LESS_THAN", off, 0.018)
    side = math_(t, "FRACT", math_(t, "SUBTRACT", math_(t, "MULTIPLY", s.outputs[0], 8.0), math_(t, "MULTIPLY", off, 7.0)))
    vein = math_(t, "MAXIMUM", rib, math_(t, "MULTIPLY", math_(t, "LESS_THAN", side, 0.09), 0.6))
    rnd = node(t, "Attribute", attribute_name="rnd")  # every leaf its own (bake.py, flatten)
    base = ramp(t, math_(t, "ADD", math_(t, "MULTIPLY", rnd.outputs["Fac"], 0.7), math_(t, "MULTIPLY", noise(t, mapped(t), 30, 4), 0.3)), [(0.1, (0.022, 0.075, 0.016)), (0.55, (0.045, 0.135, 0.024)), (0.95, (0.10, 0.20, 0.035))])
    mix = node(t, "Mix", data_type="RGBA")
    t.links.new(math_(t, "MULTIPLY", vein, 0.5), mix.inputs["Factor"])
    t.links.new(base, mix.inputs["A"])
    mix.inputs["B"].default_value = (0.24, 0.34, 0.10, 1)
    t.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.42
    b.inputs["Subsurface Weight"].default_value = 0.25
    b.inputs["Subsurface Radius"].default_value = (0.004, 0.008, 0.002)
    bump(t, b, vein, 0.0008, 0.6)
    return m


def tutoring(e):
    y, base = -0.62, 0.90
    rnd = random.Random(8)
    clay, t, b = nodes("clay")
    v = mapped(t)
    t.links.new(ramp(t, noise(t, v, 7, 7, 0.65, 0.5), [(0.3, (0.27, 0.105, 0.055)), (0.55, (0.40, 0.165, 0.085)), (0.78, (0.55, 0.36, 0.25))]), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.88
    bump(t, b, noise(t, mapped(t, (1, 1, 30)), 3, 3), 0.002)
    bump(t, b, noise(t, v, 160, 3), 0.0008)
    soil = plain((0.032, 0.021, 0.014), 0.95, name="soil")
    bump(soil.node_tree, soil.node_tree.nodes["Principled BSDF"], noise(soil.node_tree, mapped(soil.node_tree), 60, 6, 0.8), 0.02)
    console(e, y, base)
    bench = oak()
    stalk, twine = plain((0.10, 0.17, 0.04), 0.6, name="stalk"), plain((0.42, 0.31, 0.18), 0.95, name="twine")
    lf, parts, still = green(), [], []
    curves = []
    for side, x in enumerate((-0.46, 0.46)):
        g = empty(e, (x, y, base))
        turned([(0.088, 0.0), (0.092, 0.004), (0.122, 0.168), (0.134, 0.17), (0.137, 0.176), (0.139, 0.214), (0.133, 0.22), (0.124, 0.216), (0.118, 0.19), (0.115, 0.17)], (0, 0, 0), clay, g, 72)
        turned([(0.118, 0.186), (0.1, 0.192), (0.05, 0.197), (0.004, 0.2)], (0, 0, 0), soil, g, 48)
        if side == 0:  # up as far as it can hold itself, then over the rim and along the bench
            pts = [(0.0, 0, 0.19), (0.01, -0.01, 0.30), (0.035, -0.03, 0.42), (0.085, -0.055, 0.50), (0.15, -0.08, 0.49), (0.20, -0.10, 0.40), (0.215, -0.11, 0.27), (0.225, -0.115, 0.13), (0.26, -0.12, 0.035), (0.33, -0.125, 0.018), (0.40, -0.12, 0.022)]
        else:  # round and round its stake
            pts = [(0.0, 0, 0.19)] + [(0.026 * math.sin(a * 1.0), -0.026 * math.cos(a * 1.0), 0.24 + a / 25.0 * 1.26) for a in np.linspace(0.4, 25, 60)] + [(0.012, -0.03, 1.56), (0.04, -0.035, 1.60)]
        c = bpy.data.curves.new("vine", "CURVE")
        c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u = "3D", 0.0068, 4, 12
        s = c.splines.new("BEZIER")
        s.bezier_points.add(len(pts) - 1)
        for i, (p, q) in enumerate(zip(s.bezier_points, pts)):
            p.co, p.handle_left_type, p.handle_right_type = q, "AUTO", "AUTO"
            p.radius = 1.0 - 0.6 * i / (len(pts) - 1)
        c.bevel_factor_mapping_end = "SPLINE"
        o = put(bpy.data.objects.new("vine", c), g, stalk)
        curves.append(c)
        # leaves, each at its place on the stem
        P = np.array(pts, float)
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        d /= d[-1]
        count = 24 if side == 0 else 74
        for i in range(count):
            u = 0.09 + 0.9 * i / (count - 1)
            pos = [float(np.interp(u, d, P[:, a])) for a in range(3)]
            a = i * 2.4 + rnd.uniform(-0.4, 0.4)
            h = empty(g, pos)
            h.rotation_euler = (0, rnd.uniform(-0.35, 0.25), a)
            size = (0.150 if side else 0.118) * (1.0 - 0.45 * u) * rnd.uniform(0.8, 1.15)
            rod((0, 0, 0), (0.035, 0, 0.012), 0.0016, stalk, h)
            leaf(lf, h, size, rnd).location = (0.033, 0, 0.012)
            parts.append((h, side, u, rnd.uniform(0, 6.28), h.rotation_euler.copy()))
        if side:
            stake = empty(g)
            rod((0, 0, -0.9), (0, 0, 0.0), 0.0085, wood("oak_veneer_01", 0.5, (0.8, 0.66, 0.5), 0.6, (0, math.pi / 2, 0)), stake)
            turned([(0.0085, 0), (0.006, 0.006), (0.0005, 0.008)], (0, 0, 0), bench, stake, 24)
            turned([(0.016, 0.19), (0.018, 0.2), (0.018, 0.25), (0.013, 0.256)], (0, 0, 0), metal((0.6, 0.42, 0.2), 0.36), g, 32)
            low = empty(g)
            rod((0, 0, 0.19), (0, 0, 0.75), 0.0125, metal((0.6, 0.42, 0.2), 0.36), low)
            ties = []
            for z in (0.42, 0.68, 0.94, 1.20, 1.44):
                q = turned([(0.029, -0.005), (0.033, -0.002), (0.033, 0.002), (0.029, 0.005)], (0, 0, z), twine, g, 32, (0.12, 0.1, 0))
                ties.append((q, (z - 0.19) / 1.42))
    say(e, -0.46, base - 0.235, None, "Alone", y - 0.169, 0.078, (0.05, 0.04, 0.03))
    say(e, 0.46, base - 0.235, None, "With a tutor", y - 0.169, 0.078, (0.05, 0.04, 0.03))
    lamp(e, (0, y, 1.6), 380, 44)

    def pose(t):
        k = 0.12 + 0.88 * span(t, 0.2, 7.6) ** 0.9
        slow = 0.12 + 0.88 * span(t, 0.2, 6.6) ** 0.9
        for side, c in enumerate(curves):
            c.bevel_factor_end = k if side else slow
        for h, side, u, ph, r in parts:
            g_ = (k if side else slow) - u
            s = ease(g_ / 0.16)
            h.scale = (max(s, 0.001),) * 3
            sway = 0.035 * math.sin(t * 1.1 + ph)
            h.rotation_euler = (r[0] + sway, r[1] + sway * 0.6 - 0.9 * (1 - s), r[2])
        # the stake stays one step ahead of the plant
        stake.location = (0, 0, 0.80 + 0.86 * max(0.0, min(1.0, (k * 1.52 + 0.19 + 0.05 - 0.80) / 0.86)))
        for q, u in ties:
            q.scale = (max(0.001, ease((k - u) / 0.05)),) * 3

    pose.curves = curves
    return pose, [p[0] for p in parts] + [stake] + [q for q, _ in ties]


# ---------- 7. Small steps: every domino a little taller than the last ----------
def steps(e):
    y, base = -0.66, 0.92
    pale, dark = stone((0.70, 0.63, 0.52), 1.1), oak()
    console(e, y, base, 2.0)
    grow, n, tall = 1.36, 11, 0.62
    h = [tall / grow ** (n - 1 - i) for i in range(n)]
    d = [q * 0.17 for q in h]
    gap = [q * 0.30 for q in h]
    x, left = -0.84, []
    for i in range(n):
        left.append(x)
        x += d[i] + gap[i]
    hold = []
    for i in range(n):  # each turns about its lower right edge
        o = empty(e, (left[i] + d[i], y, base))
        last = i == n - 1
        box((d[i], h[i] * (0.62 if last else 0.56), h[i]), (-d[i] / 2, 0, h[i] / 2), pale if last else wood("natural_walnut_veneer" if i % 2 else "oak_veneer_01", 0.6, (0.88, 0.60, 0.42) if i % 2 else (0.72, 0.60, 0.48), 0.5, (0, math.pi / 2, 0), seed=i * 0.37), o, 0.0035 + h[i] * 0.006)
        hold.append(o)
    # the fall: the front one drops under its own weight, and leans on whatever it meets
    rate, front, th, om, log = 480, 0, 0.0, 0.0, []
    lean = lambda i: math.asin(min(1.0, gap[i] / h[i]))
    start, now = 2.75, [0.0] * n
    for s in range(int(8.4 * rate)):
        t = s / rate
        if t >= start and front < n:
            if om == 0:
                om = 0.9
            om += 1.5 * 9.81 / h[front] * math.sin(max(th - 0.10, 0.02)) * 0.62 / rate
            th += om / rate
            if front < n - 1 and th >= lean(front):
                now[front] = lean(front)
                front, om, th = front + 1, om * h[front] * 0.62 / h[front + 1], 0.0
            elif front == n - 1 and th >= math.pi / 2:
                th, om = math.pi / 2, -om * 0.09
                if abs(om) < 0.06:
                    now[front], front = math.pi / 2, n
            if front < n:
                now[front] = th
        for i in range(min(front, n - 1) - 1, -1, -1):  # those behind keep leaning on the next
            a = now[i + 1]
            lo, hi = now[i], math.pi / 2
            px, rise = gap[i] + d[i + 1], None
            for _ in range(24):  # the corner of i rests on the back of i + 1
                m = (lo + hi) / 2
                cx, cz = h[i] * math.sin(m), h[i] * math.cos(m)
                qx, qz = cx - px, cz
                inside = -(qx * math.cos(a) - qz * math.sin(a)) - d[i + 1]
                if inside > 0:
                    lo = m
                else:
                    hi = m
            now[i] = max(now[i], min(lo, math.pi / 2))
        if s % 8 == 0:
            log.append(list(now))
    log = np.array(log)
    # above, the same tap on one great stone
    shelf = 1.84
    box((0.98, 0.34, 0.05), (-0.36, -0.17, shelf - 0.025), dark, e, 0.006)
    for bx in (-0.72, 0.0):
        box((0.05, 0.26, 0.14), (bx, -0.13, shelf - 0.12), dark, e, 0.006)
    big = box((d[-1], h[-1] * 0.5, h[-1]), (-0.12, -0.17, shelf + h[-1] / 2), pale, e, 0.007)
    brass = metal(rough=0.16, age=0.07)
    wire, taps = plain((0.05, 0.045, 0.04), 0.4, name="wire"), []
    for px, py, pz, r in ((-0.12 - d[-1] / 2, -0.17, shelf + 0.36, 0.026), (left[0], y, base + h[0] * 0.72, 0.026)):
        L = 0.62
        p = empty(e, (px - r - 0.001, py, pz + L))
        ball(r, (0, 0, -L), brass, p)
        rod((0, 0, -L + r), (0, 0, 2.0), 0.0014, wire, p)
        taps.append(p)
    ink = plain(CREAMY if NIGHT else INK, 0.7, name="ink")
    say(e, 0.2, shelf + 0.13, None, "One big goal", size=0.08, align="LEFT")
    words("Small goals", (-0.8, y - 0.169, 0.685), 0.08, ink, e, "LEFT")
    lamp(e, (0, y, 1.4), 380, 44)

    def tap(t, when):
        """Held back, let go, and after the touch a small swing that dies away."""
        w = math.sqrt(9.81 / 0.62)
        q = t - (when - math.pi / 2 / w)
        if q < 0:
            return 0.42
        if t < when:
            return 0.42 * math.cos(w * q)
        return 0.15 * abs(math.sin(w * (t - when))) * math.exp(-1.1 * (t - when))

    def pose(t):
        i = min(len(log) - 1, max(0, int(t * 60)))
        for o, a in zip(hold, log[i]):
            o.rotation_euler = (0, float(a), 0)
        taps[0].rotation_euler = (0, tap(t, 1.05), 0)
        taps[1].rotation_euler = (0, tap(t, start), 0)

    return pose, hold + taps


# ---------- 8. AI: two arches, and what happens when the support goes ----------
def ai(e):
    y, base, r0, r1, deep = -0.62, 0.92, 0.245, 0.375, 0.19
    pale, dark = stone((0.70, 0.63, 0.52), 1.0), oak()
    console(e, y, base, 1.96, 0.48)
    n, moving, falls, forms = 9, [], [], []
    foot = 0.20
    for side, cx in enumerate((-0.45, 0.45)):
        g = empty(e, (cx, y, base))
        for sx in (-1, 1):
            box((r1 - r0 + 0.02, deep + 0.01, foot), (sx * (r0 + r1) / 2, 0, foot / 2), pale, g, 0.006)
        for i in range(n):
            a0, a1 = math.pi - math.pi * i / n, math.pi - math.pi * (i + 1) / n
            trim = 0.012 if side == 0 else 0.0016  # the left one was never cut to hold itself
            am = (a0 + a1) / 2
            pts = [(r * math.cos(a), r * math.sin(a)) for r, a in ((r0 + 0.001, a0 - trim / r0 / 2), (r1, a0 - trim / r1 / 2), (r1, a1 + trim / r1 / 2), (r0 + 0.001, a1 + trim / r0 / 2))]
            mid = ((r0 + r1) / 2 * math.cos(am), (r0 + r1) / 2 * math.sin(am))
            o = flat([(px - mid[0], pz - mid[1]) for px, pz in pts], deep, pale, g, 0.0045)
            o["home"] = (mid[0], 0.0, foot + mid[1])
            # laid from both feet upward, the keystone last
            order = min(i, n - 1 - i) + (0.5 if i > n // 2 else 0)
            # let down on a thin wire, which goes up again
            wire = empty(g)
            rod((0, 0, 0), (0, 0, 4), 0.0013, plain((0.05, 0.045, 0.04), 0.4, name="wire"), wire)
            moving.append((o, side, i, order, wire))
        if side == 0:  # a solid wooden form that carries every stone
            form = empty(g)
            pts = [((r0 - 0.002) * math.cos(a), (r0 - 0.002) * math.sin(a)) for a in np.linspace(0, math.pi, 48)]
            f = flat(pts, deep * 0.8, wood("oak_veneer_01", 0.8, (0.92, 0.80, 0.64), 0.6), form, 0.002)
            f.location = (0, 0, foot)
            for sx in (-1, 1):
                box((0.035, deep * 0.7, foot + 0.34), (sx * 0.13, 0, foot / 2 - 0.17), dark, form, 0.003)
        else:  # a brass line to lay them by
            form = empty(g)
            m = metal(rough=0.18, age=0.08)
            c = bpy.data.curves.new("line", "CURVE")
            c.dimensions, c.bevel_depth, c.bevel_resolution = "3D", 0.0035, 3
            s = c.splines.new("POLY")
            q = [((r0 - 0.012) * math.cos(a), 0, foot + (r0 - 0.012) * math.sin(a)) for a in np.linspace(0.0, math.pi, 60)]
            s.points.add(len(q) - 1)
            for p, w in zip(s.points, q):
                p.co = (*w, 1)
            put(bpy.data.objects.new("line", c), form, m)
            rod((0, 0, -0.34), (0, 0, foot + r0 - 0.012), 0.004, m, form)
        forms.append(form)
    go = 5.0
    # the fall is worked out by the physics engine, once
    fall = collapse([o for o, side, i, *_ in moving if side == 0], foot, r0, r1, deep)
    say(e, -0.45, 0.685, None, "Given the answers", y - 0.179, 0.07, (0.05, 0.04, 0.03))
    say(e, 0.45, 0.685, None, "Given hints", y - 0.179, 0.07, (0.05, 0.04, 0.03))
    lamp(e, (0, y, 1.3), 380, 42)

    def pose(t):
        for o, side, i, order, wire in moving:
            home = Vector(o["home"])
            s = 0.3 + order * 0.72
            k = span(t, s, s + 0.95)
            o.scale = (1, 1, 1) if k > 0 else (0.001,) * 3
            o.location = home + Vector((0, 0, (1 - k) * 1.5))
            o.rotation_euler = (0, 0, 0)
            wire.location = o.location + Vector((0, 0, 0.02 + 3.2 * span(t, s + 1.0, s + 1.9)))
            wire.scale = (1, 1, 1) if 0 < t - s < 1.9 else (0.001,) * 3
            if side == 0 and t > go + 0.12:
                loc, rot = fall[min(len(fall) - 1, int((t - go - 0.12) * 60))][i]
                o.location, o.rotation_euler = loc, rot
        for f in forms:
            f.location = (0, 0, -0.62 * span(t, go, go + (0.55 if f is forms[0] else 1.1)) ** 1.0)

    return pose, [m[0] for m in moving] + [m[4] for m in moving] + forms


def collapse(stones, foot, r0, r1, deep):
    """Lets the stones go in Blender's own physics and writes down where each one lands."""
    s = bpy.context.scene
    bpy.ops.object.select_all(action="DESELECT")
    s.render.fps = 60
    s.frame_start, s.frame_end = 1, 200
    if not s.rigidbody_world:
        bpy.ops.rigidbody.world_add()
    s.rigidbody_world.collection = bpy.data.collections.new("bodies")
    w = s.rigidbody_world
    w.point_cache.frame_start, w.point_cache.frame_end = 1, 200
    w.substeps_per_frame, w.solver_iterations = 12, 30
    made = []

    def body(o, kind):
        w.collection.objects.link(o)
        o.rigid_body.type = kind
        o.rigid_body.collision_shape = "CONVEX_HULL"
        o.rigid_body.friction, o.rigid_body.restitution = 0.72, 0.04
        o.rigid_body.use_margin, o.rigid_body.collision_margin = True, 0.0008

    m = bpy.data.materials.new("x")
    g = empty(None, (0, 0, 60))
    bpy.context.view_layer.update()
    for sx in (-1, 1):
        made.append(box((r1 - r0 + 0.02, deep + 0.01, foot), (sx * (r0 + r1) / 2, 0, 60 + foot / 2), m, None, 0))
    made.append(box((1.02, 0.48, 0.2), (0, 0, 59.9), m, None, 0))
    for o in made:
        body(o, "PASSIVE")
    twins = []
    for o in stones:
        c = bpy.data.objects.new("twin", o.data)
        s.collection.objects.link(c)
        c.location = Vector(o["home"]) + Vector((0, 0, 60))
        body(c, "ACTIVE")
        c.rigid_body.mass = 4
        twins.append(c)
    # a breath of unevenness, or it would fall in perfect symmetry
    twins[3].location.y += 0.004
    twins[6].location.y -= 0.003
    out = []
    for f in range(1, 201):
        s.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        row = []
        for c in twins:
            q = c.evaluated_get(dg).matrix_world
            row.append((q.translation - Vector((0, 0, 60)), q.to_euler()))
        out.append(row)
    bpy.ops.rigidbody.world_remove()
    for o in twins + made + [g]:
        bpy.data.objects.remove(o)
    s.frame_set(1)
    return out


def build(k):
    e = stop(k)
    pose, movers = globals()[KEYS[k - 1]](e)
    pose.movers, pose.root = movers, e
    return pose
