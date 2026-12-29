"""Date palms (Phoenix dactylifera), no two alike: trunks armoured with the stumps of old leaves, straight, bent or lying and
risen again; heads of forty to seventy feathers with real, folded leaflets, the old ones hanging dry about the trunk where nobody
prunes; whole families on one root; young ones at the foot of the old.

`grove(seed)` gives them all, each a Blender object standing at the origin, with what it is good for."""
import importlib
import math

import numpy as np

poppy = importlib.import_module("deserts-poppy")
quiver = importlib.import_module("deserts-quiver")
desert = importlib.import_module("deserts-kit")
GREEN, GOLD, STRAW = np.array((0.182, 0.204, 0.126)), np.array((0.26, 0.235, 0.085)), np.array((0.40, 0.285, 0.150))
SIDES = 92  # leaflets along each side of a leaf


def blades(s, foot, go, flat, size, wide, drop, tone):
    """Many leaflets at once, each two folded quads long: narrow at the foot, widest before the middle, a fine point."""
    n, points = len(foot), []
    for u, w, d in ((0, 0.45, 0), (0.42, 1.0, 0.16), (0.78, 0.72, 0.56), (1.0, 0.06, 1.0)):
        at = foot + go * (size * u)[:, None] - np.array([0, 0, 1.0]) * (drop * size * d)[:, None]
        half = flat * (wide * w / 2)[:, None]
        points.append(np.stack([at - half, at + half], 1))
    grid = np.stack(points, 1)  # n x 4 x 2 x 3
    i = np.arange(n * 8).reshape(n, 4, 2) + s.n
    s.faces.append(np.stack([i[:, :-1, 0], i[:, :-1, 1], i[:, 1:, 1], i[:, 1:, 0]], -1).reshape(-1, 4))
    s.points.append(grid.reshape(-1, 3))
    s.tones.append(np.repeat(tone, 8, 0))
    s.n += n * 8


def feather(s, r, at, turn, rise, long, tone, hang, ragged=0.0, dry=0.0):
    """One leaf: a rib that bends under its weight, bare and thorny at its foot, then leaflets in a loose V along both sides.
    `dry`: 0 green, 1 dead, its leaflets fallen together."""
    n = 14
    t = np.linspace(0, 1, n)
    angle = rise - hang * t**1.45
    step = long / (n - 1)
    out, over = np.array([math.cos(turn), math.sin(turn), 0]), np.array([-math.sin(turn), math.cos(turn), 0])
    swing = r.normal(0, 0.16)
    path = at + np.cumsum(np.r_[[np.zeros(3)], [(math.cos(a) * out + [0, 0, math.sin(a)]) * step + over * step * u * swing for a, u in zip(angle[1:], t[1:])]], 0)
    rib = GOLD * 1.05 * (1 - dry) + STRAW * 0.9 * dry
    s.strip(path, 0.062 * (1 - 0.88 * t) + 0.004, rib * r.uniform(0.8, 1.2))
    way = np.gradient(path, axis=0)
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    side = np.cross(way, [0, 0, 1.0]) + over * 1e-3
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    up = np.cross(side, way)
    twist = r.normal(0, 0.30) * t  # no leaf hangs quite level
    side, up = side * np.cos(twist)[:, None] + up * np.sin(twist)[:, None], up * np.cos(twist)[:, None] - side * np.sin(twist)[:, None]
    m = SIDES
    for hand in (-1, 1):
        where = np.clip(np.linspace(0.15, 0.995, m) + r.normal(0, 0.006, m), 0.12, 1)
        keep = r.uniform(size=m) > ragged
        # wind breaks a gap here and there, not a leaflet at a time
        for _ in range(r.poisson(0.7 + 3 * ragged)):
            keep &= np.abs(where - r.uniform(0.2, 1)) > r.uniform(0.004, 0.03)
        where = where[keep]
        on = lambda v: np.stack([np.interp(where, t, v[:, k]) for k in range(3)], -1)
        foot, w, a, u = on(path), on(way), on(side), on(up)
        k = len(where)
        size = long * 0.118 * (0.30 + 0.95 * np.sin(np.clip(where * 1.02 + 0.10, 0, 1) * math.pi) ** 0.6) * r.normal(1, 0.10, k)
        # leaflets of a date palm stand in several planes, in twos and threes
        lift = np.where(np.arange(k) % 3 == 0, 0.62, 0.20) + r.normal(0, 0.17, k) - 0.75 * dry
        lean = 0.62 + 0.75 * where**2 + r.normal(0, 0.11, k) + 0.9 * dry
        go = a * hand + u * lift[:, None] + w * lean[:, None]
        go /= np.linalg.norm(go, axis=1, keepdims=True)
        flat = np.cross(go, u)
        flat /= np.linalg.norm(flat, axis=1, keepdims=True) + 1e-9
        roll = r.normal(0, 0.55 + 0.5 * dry, k)[:, None]
        flat = flat * np.cos(roll) + np.cross(go, flat) * np.sin(roll)
        own = tone * r.uniform(0.78, 1.24, (k, 1))
        gone = np.clip(r.normal(0.02 + 0.5 * dry, 0.10, k), 0, 1)[:, None]  # single leaflets go dry before the rest
        own = own * (1 - gone) + STRAW * r.uniform(0.7, 1.15, (k, 1)) * gone
        blades(s, foot, go, flat, size, 0.036 * r.uniform(0.75, 1.2, k) * (1 - 0.45 * dry), r.uniform(0.02, 0.22, k) + 0.35 * dry, own)


def bark():
    import bpy

    if bpy.data.materials.get("palm bark"):
        return bpy.data.materials["palm bark"]
    p = desert.Paint("palm bark")
    grain = p.shade(p.scan("rock_face_03", "diff", 0.8, 0.2, True), 0.49, 0.6, 1.0)
    p.put(p.mix(0.75, grain, p.mix(1.0, p.colour("tone"), p.ramp(p.shade(grain, 0.5, 0.0, 1.0), (0.05, 0.5), (0.5, 1.35)), "MULTIPLY")), p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.9
    p.put(p.bump(p.scan("rock_face_03", "disp", 0.4, 0.3, True), 0.02), p.body.inputs["Normal"])
    return p.m


def stem(wood, r, foot, tall, wide, lean, turn, curl, snaky):
    """A trunk from `foot`: `lean` metres out at its top, `curl` above 1: it lies first and rises later; its stumps turn over
    turn. Gives its head and the way it points."""
    steps = max(7, int(tall * 3))
    t = np.linspace(0, 1, steps)
    off = t ** (1 / curl) if curl > 1 else t**1.7
    path = np.stack([math.cos(turn) * lean * off, math.sin(turn) * lean * off, tall * t - 0.18], -1) + foot
    path[:, :2] += (np.sin(t * r.uniform(3, 6.5) + r.uniform(0, 6)) * snaky * t)[:, None] * [math.sin(turn), -math.cos(turn)]
    thick = wide * (1 + 0.60 * np.exp(-t * tall / 0.40) + 0.30 * np.clip((t - 1 + 0.9 / tall) * tall / 0.9, 0, 1) + 0.07 * np.sin(t * tall * 1.9 + r.uniform(0, 6)))
    down = path[0] - path[1]  # it goes on into the ground, or one that leans shows its sawn end
    points, faces = quiver.limb(np.r_[[path[0] + down / np.linalg.norm(down) * 0.9 - [0, 0, 0.75]], path], np.r_[thick[0] * 1.15, thick])
    tint = r.uniform(0.75, 1.2) * np.array((1, r.uniform(0.94, 1.04), r.uniform(0.88, 1.1)))
    wood.points.append(points), wood.faces.append(faces + wood.n), wood.tones.append(np.tile(np.array((0.150, 0.110, 0.078)) * tint, (len(points), 1)))
    wood.n += len(points)
    count = int(tall * 30)
    h = (np.arange(count) + 0.5) / max(count, 1)
    worn = r.uniform(0.15, 1.0)  # an old, smooth foot on one, stumps down to the sand on another
    for k in range(count):
        q = k * 2.39996
        at = np.array([np.interp(h[k], t, path[:, j]) for j in range(3)])
        thick_ = np.interp(h[k], t, thick)
        out = np.array([math.cos(q), math.sin(q), 0])
        side = np.array([-math.sin(q), math.cos(q), 0]) * 0.105 * r.uniform(0.75, 1.25)
        new = h[k] ** 5
        reach = (r.uniform(0.03, 0.11) * (worn + (1 - worn) * h[k]) + 0.26 * new * r.uniform(0.3, 1))
        low, top = at + out * thick_ * 0.93, at + out * (thick_ + reach) + [0, 0, 0.10 + 0.26 * new]
        tone = np.array((0.235, 0.170, 0.108)) * r.uniform(0.5, 1.35) * tint
        wood.patch(np.stack([np.stack([low - side, low + out * 0.02, low + side]), np.stack([top - side * 0.6, top + out * 0.03, top + side * 0.6])]), tone)
        wood.patch(np.stack([np.stack([top - side * 0.6, top + out * 0.03, top + side * 0.6]), np.stack([top - side * 0.5 - out * reach, top - out * reach, top + side * 0.5 - out * reach])]), tone * 0.7)
    return path[-1], path[-1] - path[-2]


def crown(wood, green, r, head, tall, long, leaves, skirt, droop, bare=0.0, gold=0.2, dates=True):
    """`skirt`: dead leaves round the trunk; `droop`: 0.6 a stiff brush, 1.5 a weeping one; `bare`: the share of the round
    where a storm took the leaves; `gold`: how yellow it is."""
    gap = r.uniform(0, math.tau)
    own = (GREEN * (1 - 0.35 * gold) + GOLD * 0.35 * gold) * r.uniform(0.80, 1.22) * np.array((1, 1, r.uniform(0.75, 1.35)))
    for k in range(leaves):
        old = (k + 0.5) / leaves  # the young stand upright, the old hang
        q = k * 2.39996 + r.normal(0, 0.28)
        if math.cos(q - gap) > 1 - 2 * bare and old > 0.25 and r.uniform() < 0.85:
            continue
        rise = math.radians(84 - (92 + 22 * droop) * old**0.85 + r.normal(0, 12))
        tone = own * r.uniform(0.80, 1.22) * (1.12 - 0.22 * old)
        yellow = np.clip((old - 0.72) / 0.28, 0, 1) * r.uniform(0, 1)
        tone = tone * (1 - yellow) + GOLD * 0.95 * yellow
        reach = long * r.uniform(0.76, 1.08) * (0.52 + 0.48 * min(1, old * 4.5))
        feather(green, r, head + [0, 0, 0.45 * (1 - old)], q, rise, reach, tone, r.uniform(0.55, 1.35) * droop, 0.03 + 0.22 * old * r.uniform(), 0.35 * yellow)
    for k in range(skirt):  # hanging close about the trunk, the oldest lowest
        q, down = r.uniform(0, math.tau), r.uniform(0, 1) ** 1.5
        foot = head - [0, 0, 0.05 + down * min(3.4, tall * 0.42)]
        rise = math.radians(-34 - 48 * min(1, down * 2 + r.uniform(0, 0.5)) + r.normal(0, 6))
        feather(green, r, foot, q, rise, long * r.uniform(0.55, 0.95), STRAW * r.uniform(0.55, 1.15) * (1 - 0.3 * down), r.uniform(0.25, 0.75), 0.25, r.uniform(0.75, 1.0))
    for _ in range(int(r.integers(3, 8)) if dates else 0):
        q = r.uniform(0, math.tau)
        out = np.array([math.cos(q), math.sin(q), 0])
        end = head + out * r.uniform(0.8, 1.3) + [0, 0, -r.uniform(0.3, 0.9)]
        wood.strip(np.stack([head, head + out * 0.55 + [0, 0, 0.15], end]), [0.05, 0.04, 0.03], (0.46, 0.28, 0.05))
        ripe = r.uniform(0.6, 1.3) * np.array((0.42, 0.17, 0.03))
        for _ in range(110):
            c = end + r.normal(0, 1, 3) * [0.13, 0.13, 0.27] - [0, 0, 0.28]
            d = 0.024
            wood.patch(np.array([[c + [-d, 0, d], c + [d, 0, d]], [c + [0, -d, -d], c + [0, d, -d]]]), ripe * r.uniform(0.6, 1.3))


def whole(name, wood, green):
    """One object with two materials: bark first, leaves second."""
    import bpy

    bark_, silk = bark(), poppy.silk()
    m = bpy.data.meshes.new(name)
    a, b = np.concatenate(wood.faces) if wood.n else np.zeros((0, 4), int), np.concatenate(green.faces)
    pts, f, tones = np.concatenate(wood.points + green.points), np.concatenate([a, b + wood.n]), np.concatenate(wood.tones + green.tones)
    m.vertices.add(len(pts))
    m.vertices.foreach_set("co", pts.astype("f4").ravel())
    m.loops.add(f.size)
    m.loops.foreach_set("vertex_index", f.astype("i4").ravel())
    m.polygons.add(len(f))
    m.polygons.foreach_set("loop_start", np.arange(0, f.size, 4, dtype="i4"))
    m.materials.append(bark_), m.materials.append(silk)
    m.polygons.foreach_set("material_index", np.r_[np.zeros(len(a), "i4"), np.ones(len(b), "i4")])
    m.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    m.update(calc_edges=True)
    m.attributes.new("tone", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[tones, np.ones(len(tones))].astype("f4").ravel())
    print(name, len(pts), "points", flush=True)
    return bpy.data.objects.new(name, m)


# one line a palm. trunk (metres), how thick, metres it leans, curl, how snaky, a leaf's length, leaves, dead ones, droop, bare, gold
ALONE = {
    "tended": (9.5, 0.21, 0.5, 0, 0.10, 4.1, 58, 6, 1.0, 0, 0.1),
    "wild": (7.0, 0.23, 0.9, 0, 0.12, 4.3, 60, 58, 1.15, 0, 0.3),
    "giant": (15.5, 0.19, 1.6, 0, 0.35, 3.6, 44, 20, 0.9, 0, 0.5),
    "stooping": (8.0, 0.22, 4.6, 1.9, 0.15, 4.0, 50, 26, 1.1, 0, 0.2),
    "stout": (3.4, 0.29, 0.2, 0, 0.04, 4.6, 70, 34, 1.0, 0, 0),
    "weeping": (10.5, 0.20, 1.0, 0, 0.22, 4.4, 54, 40, 1.55, 0, 0.6),
    "brush": (6.0, 0.20, 0.4, 0, 0.08, 3.5, 40, 3, 0.55, 0, 0),
    "torn": (11.5, 0.19, 1.4, 0, 0.30, 3.8, 48, 14, 1.0, 0.36, 0.7),
    "snake": (9.0, 0.18, 2.6, 0, 0.75, 3.7, 46, 22, 1.2, 0, 0.3),
    "thin": (13.0, 0.155, 1.0, 0, 0.25, 3.1, 30, 9, 0.8, 0.15, 0.8),
    "shaggy": (5.0, 0.25, 0.5, 0, 0.07, 4.2, 56, 70, 1.3, 0, 0.4),
    "leaning": (12.0, 0.20, 4.4, 0, 0.20, 3.9, 52, 28, 1.0, 0, 0.3),
    "low": (1.7, 0.27, 0.15, 0, 0.02, 4.0, 54, 16, 0.9, 0, 0),
    "lopsided": (7.6, 0.22, 1.2, 0, 0.18, 4.2, 52, 36, 1.25, 0.22, 0.2),
}  # fmt: skip
# trunks on one root: (metres, how far out it leans) for each
KIN = {"pair": ((10.5, 2.2), (7.0, 2.0)), "three": ((12.0, 1.4), (8.5, 3.2), (4.0, 1.6)), "family": ((9.0, 1.2), (6.5, 2.6), (11.0, 3.0), (3.0, 1.5), (1.4, 1.2)), "fan": ((6.0, 2.4), (7.5, 2.9), (5.0, 2.1), (2.2, 1.2))}


def suckers(green, r, count, reach=0.7):
    """Young shoots about the foot of an old one: upright, narrow brushes."""
    for _ in range(count):
        q, far = r.uniform(0, math.tau), reach * r.uniform(0.5, 1.3)
        at, size = np.array([math.cos(q) * far, math.sin(q) * far, 0.02]), r.uniform(0.35, 1.0)
        for k in range(int(r.integers(6, 13))):
            feather(green, r, at, k * 2.4 + r.normal(0, 0.3), math.radians(r.uniform(48, 86)), 3.2 * size * r.uniform(0.6, 1), GREEN * r.uniform(0.95, 1.35), r.uniform(0.5, 1.5), 0.10)


def grove(seed=1, only=None):
    """name -> object: every palm of the two lists, and `young 1` to `young 4`."""
    made = {}
    for i, (name, (tall, wide, lean, curl, snaky, long, leaves, skirt, droop, bare, gold)) in enumerate(ALONE.items()):
        if only and name not in only:
            continue
        r = np.random.default_rng(seed * 100 + i)
        wood, green = poppy.Shape(), poppy.Shape()
        head, _ = stem(wood, r, np.zeros(3), tall, wide, lean, r.uniform(0, math.tau), curl, snaky)
        crown(wood, green, r, head, tall, long, leaves, skirt, droop, bare, gold, tall > 3)
        if i % 3 == 1:
            suckers(green, r, int(r.integers(2, 5)))
        made[name] = whole(f"palm {name}", wood, green)
    for i, (name, trunks) in enumerate(KIN.items()):
        if only and name not in only:
            continue
        r = np.random.default_rng(seed * 100 + 50 + i)
        wood, green = poppy.Shape(), poppy.Shape()
        turn = r.uniform(0, math.tau)
        for tall, lean in trunks:
            turn += math.tau / len(trunks) + r.normal(0, 0.35)
            foot = np.array([math.cos(turn), math.sin(turn), 0]) * r.uniform(0.25, 0.55)
            head, _ = stem(wood, r, foot, tall, r.uniform(0.17, 0.24), lean, turn, 1.35, 0.10 + 0.02 * tall)
            crown(wood, green, r, head, tall, r.uniform(3.2, 4.2), int(r.integers(34, 56)), int(r.integers(8, 44)), r.uniform(0.75, 1.4), 0, r.uniform(0, 0.6), tall > 5)
        suckers(green, r, 3, 1.0)
        made[name] = whole(f"palms {name}", wood, green)
    for k in range(4):
        if only and f"young {k + 1}" not in only:
            continue
        r = np.random.default_rng(seed * 100 + 80 + k)
        wood, green = poppy.Shape(), poppy.Shape()
        crown(wood, green, r, np.array([0, 0, 0.12 + 0.2 * k]), 1, 1.8 + 0.5 * k, 16 + 7 * k, 2 * k, r.uniform(0.7, 1.1), 0, 0, False)
        made[f"young {k + 1}"] = whole(f"palm young {k + 1}", wood, green)
    return made


def litter(count, seed=1):
    """Fallen leaves, brown, lying as they fell."""
    made = []
    for k in range(count):
        r = np.random.default_rng(seed * 100 + 40 + k)
        s = poppy.Shape()
        for _ in range(2):
            feather(s, r, np.array([*r.normal(0, 0.4, 2), 0.10]), r.uniform(0, math.tau), 0.10, r.uniform(1.6, 2.8), STRAW * r.uniform(0.5, 1.0), r.uniform(0.12, 0.25), 0.35, 0.9)
        made.append(s.done(f"litter {seed}.{k}", poppy.silk()))
    return made


def reeds(count, seed=1):
    """A clump of rushes at the water's edge, most green, some straw, a few with plumes."""
    made = []
    for k in range(count):
        r = np.random.default_rng(seed * 100 + k)
        s = poppy.Shape()
        dead, full = r.uniform(0.15, 0.75), r.uniform(0.7, 1.15)  # each clump has its own age
        for _ in range(int(r.integers(45, 130))):
            q, far = r.uniform(0, math.tau), 0.50 * math.sqrt(r.uniform())
            tall, lean = r.uniform(0.5, 1.9) * full * (1 - 0.5 * far), abs(r.normal(0.10, 0.25))
            t = np.linspace(0, 1, 5)
            foot = np.array([math.cos(q) * far, math.sin(q) * far, -0.1])
            out = np.array([math.cos(q + r.normal(0, 0.8)), math.sin(q + r.normal(0, 0.8)), 0])
            path = foot + np.outer(t, [0, 0, tall]) + np.outer(t**2 * lean * tall, out)
            tone = np.array((0.36, 0.285, 0.14)) if r.uniform() < dead else np.array((0.125, 0.175, 0.055))
            s.strip(path, np.array([0.009, 0.012, 0.010, 0.006, 0.001]) * r.uniform(0.8, 1.6), tone * r.uniform(0.7, 1.3))
            if r.uniform() < 0.10:
                tip = path[-1]
                for _ in range(14):
                    d = out * 0.10 + r.normal(0, 0.05, 3) + [0, 0, 0.05]
                    s.strip(np.stack([tip - [0, 0, 0.12], tip, tip + d]), [0.004, 0.012, 0.003], np.array((0.46, 0.38, 0.26)) * r.uniform(0.8, 1.2))
        made.append(s.done(f"reeds {seed}.{k}", poppy.silk()))
    return made
