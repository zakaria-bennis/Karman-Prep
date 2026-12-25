"""Date palms (Phoenix dactylifera): a trunk armoured with the stumps of old leaves, a round head of feathers that arch out
and hang, a few brown ones below, bunches of dates; young ones at the foot of the old.

`palms(count, seed)` gives Blender objects, `tall` metres of trunk each, standing at the origin."""
import importlib
import math

import numpy as np

poppy = importlib.import_module("deserts-poppy")
quiver = importlib.import_module("deserts-quiver")
desert = importlib.import_module("deserts-kit")


def feather(s, r, at, turn, rise, long, tone, hang, ragged=0.0):
    """One leaf: a rib that bends under its weight, and some ninety stiff leaflets in a V along both its sides."""
    n = 15
    t = np.linspace(0, 1, n)
    angle = rise - hang * t**1.5
    step = long / (n - 1)
    out = np.array([math.cos(turn), math.sin(turn), 0])
    across = np.array([-math.sin(turn), math.cos(turn), 0]) * r.normal(0, 0.10)
    path = at + np.cumsum(np.r_[[np.zeros(3)], [(math.cos(a) * out + [0, 0, math.sin(a)]) * step + across * step * u for a, u in zip(angle[1:], t[1:])]], 0)
    s.strip(path, 0.055 * (1 - 0.85 * t) + 0.004, np.array((0.27, 0.25, 0.11)) * r.uniform(0.8, 1.2))
    way = np.gradient(path, axis=0)
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    side = np.cross(way, [0, 0, 1.0])
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    up = np.cross(side, way)
    m = 74
    where = np.linspace(0.16, 0.995, m) + r.normal(0, 0.004, m)
    at_ = lambda v: np.stack([np.interp(where, t, v[:, k]) for k in range(3)], -1)
    foot, w, a, u = at_(path), at_(way), at_(side), at_(up)
    size = 0.40 * (np.sin(np.clip(where * 1.15 + 0.10, 0, 1) * math.pi) ** 0.55 + 0.12) * long / 4
    for hand in (-1, 1):
        lift = (r.normal(0.38, 0.20, m) - 0.5 * where**3)[:, None]
        lean = (0.75 + 0.55 * where + r.normal(0, 0.10, m))[:, None]
        go = a * hand + u * lift + w * lean
        go /= np.linalg.norm(go, axis=1, keepdims=True)
        tip = foot + go * size[:, None] - np.array([0, 0, 1.0]) * (0.30 * size[:, None] * (1 + r.uniform(-0.6, 1.2, (m, 1))))
        mid = foot + go * size[:, None] * 0.5
        flat = np.cross(go, u)
        flat = flat / (np.linalg.norm(flat, axis=1, keepdims=True) + 1e-9) * 0.021
        grid = np.stack([np.stack([foot - flat * 0.5, foot + flat * 0.5], 1), np.stack([mid - flat, mid + flat], 1), np.stack([tip - flat * 0.1, tip + flat * 0.1], 1)], 1)
        own = tone * r.uniform(0.75, 1.25, (m, 1, 1, 1))
        for k in range(m):
            if r.uniform() > ragged:  # wind and age take some
                s.patch(grid[k], own[k])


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


def palm(seed, tall, long=3.9, leaves=62, skirt=0, bent=1.0):
    """`skirt`: how many dead leaves still hang round the trunk of one that nobody prunes; `bent`: how crooked it grew."""
    import bpy

    r = np.random.default_rng(seed)
    wood, green = poppy.Shape(), poppy.Shape()
    steps = max(6, int(tall * 3))
    t = np.linspace(0, 1, steps)
    lean, turn = r.uniform(0.02, 0.16) * tall * bent, r.uniform(0, math.tau)
    path = np.stack([math.cos(turn) * lean * t**1.6, math.sin(turn) * lean * t**1.6, tall * t - 0.15], -1)
    path[:, :2] += (np.sin(t * 5 + seed) * 0.05 * tall * 0.2)[:, None] * [math.sin(turn), -math.cos(turn)]
    thick = 0.19 * (1 + 0.45 * np.exp(-t * tall / 0.5) + 0.25 * np.clip((t - 0.88) / 0.12, 0, 1))
    points, faces = quiver.limb(path, thick)
    wood.points.append(points), wood.faces.append(faces), wood.tones.append(np.tile((0.17, 0.125, 0.085), (len(points), 1)))
    wood.n = len(points)
    # the stumps, turn over turn; the newest near the top are the longest
    count = int(tall * 34)
    h = (np.arange(count) + 0.5) / count
    for k in range(count):
        q = k * 2.39996
        at = np.array([np.interp(h[k], t, path[:, j]) for j in range(3)])
        wide = np.interp(h[k], t, thick)
        out = np.array([math.cos(q), math.sin(q), 0])
        side = np.array([-math.sin(q), math.cos(q), 0]) * 0.085 * r.uniform(0.8, 1.2)
        new = h[k] ** 6
        reach = r.uniform(0.045, 0.09) + 0.20 * new * r.uniform(0.3, 1)
        foot, top = at + out * wide * 0.93, at + out * (wide + reach) + [0, 0, 0.10 + 0.22 * new]
        tone = np.array((0.23, 0.165, 0.105)) * r.uniform(0.55, 1.3)
        wood.patch(np.stack([np.stack([foot - side, foot + out * 0.02, foot + side]), np.stack([top - side * 0.6, top + out * 0.03, top + side * 0.6])]), tone)
        wood.patch(np.stack([np.stack([top - side * 0.6, top + out * 0.03, top + side * 0.6]), np.stack([top - side * 0.5 - out * reach, top - out * reach, top + side * 0.5 - out * reach])]), tone * 0.7)
    head = path[-1]
    for k in range(leaves):
        old = (k + 0.5) / leaves  # the young stand upright, the old hang
        q = k * 2.39996 + r.normal(0, 0.15)
        rise = math.radians(86 - 118 * old**0.9 + r.normal(0, 11))
        tone = np.array((0.125, 0.165, 0.080)) * r.uniform(0.8, 1.2) * (1.15 - 0.3 * old)
        blown = 0.16 * math.cos(q)  # the wind of all its years came from the left
        if old > 0.90 and r.uniform() < 0.7:
            rise, tone = math.radians(r.uniform(-75, -45)), np.array((0.34, 0.245, 0.135)) * r.uniform(0.7, 1.1)
        feather(green, r, head + [0, 0, 0.35 * (1 - old)], q, rise, long * r.uniform(0.8, 1.08) * (0.6 + 0.4 * min(1, old * 5)) * (1 + blown), tone, r.uniform(0.75, 1.75), 0.05 + 0.25 * old * r.uniform())
    for k in range(skirt):  # the dead ones, hanging close about the trunk, the oldest lowest
        q, down = r.uniform(0, math.tau), r.uniform(0, 1) ** 1.6
        foot = head - [0, 0, 0.15 + down * min(2.6, tall * 0.4)]
        tone = np.array((0.33, 0.245, 0.150)) * r.uniform(0.55, 1.15)
        feather(green, r, foot, q, math.radians(r.uniform(-88, -62) + 30 * (1 - down) * r.uniform()), long * r.uniform(0.45, 0.8), tone, r.uniform(0.0, 0.35), 0.35)
    for _ in range(int(r.integers(3, 7)) if tall > 3 else 0):  # dates
        q = r.uniform(0, math.tau)
        out = np.array([math.cos(q), math.sin(q), 0])
        end = head + out * r.uniform(0.7, 1.1) + [0, 0, -r.uniform(0.2, 0.6)]
        wood.strip(np.stack([head, head + out * 0.5 + [0, 0, 0.12], end]), [0.05, 0.04, 0.03], (0.42, 0.26, 0.06))
        for _ in range(70):
            c = end + r.normal(0, 1, 3) * [0.11, 0.11, 0.22] - [0, 0, 0.25]
            d = 0.02
            wood.patch(np.array([[c + [-d, 0, d], c + [d, 0, d]], [c + [0, -d, -d], c + [0, d, -d]]]), np.array((0.36, 0.15, 0.035)) * r.uniform(0.6, 1.3))
    a, b = wood.done(f"palm wood {seed}", bark()), green.done(f"palm {seed}", poppy.silk())
    # one object with two materials
    m, n = b.data, a.data
    whole = bpy.data.meshes.new(f"date palm {seed}")
    pts = np.concatenate([np.concatenate(wood.points), np.concatenate(green.points)])
    f = np.concatenate([np.concatenate(wood.faces), np.concatenate(green.faces) + wood.n])
    tones = np.concatenate([np.concatenate(wood.tones), np.concatenate(green.tones)])
    whole.vertices.add(len(pts))
    whole.vertices.foreach_set("co", pts.astype("f4").ravel())
    whole.loops.add(f.size)
    whole.loops.foreach_set("vertex_index", f.astype("i4").ravel())
    whole.polygons.add(len(f))
    whole.polygons.foreach_set("loop_start", np.arange(0, f.size, 4, dtype="i4"))
    whole.polygons.foreach_set("material_index", np.r_[np.zeros(len(np.concatenate(wood.faces)), "i4"), np.ones(len(np.concatenate(green.faces)), "i4")])
    whole.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    whole.update(calc_edges=True)
    whole.attributes.new("tone", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[tones, np.ones(len(tones))].astype("f4").ravel())
    whole.materials.append(bark())
    whole.materials.append(poppy.silk())
    bpy.data.objects.remove(a), bpy.data.objects.remove(b)
    bpy.data.meshes.remove(m), bpy.data.meshes.remove(n)
    print("date palm", seed, len(pts), "points", flush=True)
    return bpy.data.objects.new(f"date palm {seed}", whole)


def litter(count, seed=1):
    """Fallen leaves, brown, lying as they fell."""
    made = []
    for k in range(count):
        r = np.random.default_rng(seed * 100 + 40 + k)
        s = poppy.Shape()
        for _ in range(2):
            feather(s, r, np.array([*r.normal(0, 0.4, 2), 0.10]), r.uniform(0, math.tau), 0.10, r.uniform(1.6, 2.8), np.array((0.34, 0.25, 0.155)) * r.uniform(0.6, 1.1), r.uniform(0.12, 0.25), 0.4)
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
