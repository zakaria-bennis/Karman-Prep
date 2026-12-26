"""Plants of the Sonora desert in spring: the saguaro (a pleated green column that grows arms after its seventieth year and
flowers at the tips), brittlebush (a silver cushion under a cloud of yellow daisies), ocotillo (a sheaf of canes with
red tips) and cholla.

Each function gives one Blender object of life size, standing at the origin."""
import importlib
import math

import numpy as np

desert = importlib.import_module("deserts-kit")
poppy = importlib.import_module("deserts-poppy")
quiver = importlib.import_module("deserts-quiver")


def flesh():
    """Waxy green skin, paler on the ribs where the spines sit, brown and corky low on an old trunk."""
    import bpy

    if bpy.data.materials.get("saguaro"):
        return bpy.data.materials["saguaro"]
    p = desert.Paint("saguaro")
    spot = p.node("TexCoord").outputs["Object"]
    stain = p.node("TexNoise", p.node("Mapping", spot).outputs[0])
    stain.inputs["Vector"].links[0].from_node.inputs["Scale"].default_value = (3, 3, 1)
    stain.inputs["Scale"].default_value, stain.inputs["Detail"].default_value = 1.6, 8.0
    tone = p.mix(1.0, p.colour("tone"), p.ramp(stain.outputs[0], (0.30, (0.45, 0.42, 0.40)), (0.47, (0.92, 0.92, 0.92)), (0.60, (1.06, 1.05, 1.0)), (0.74, (1.55, 1.38, 1.10))), "MULTIPLY")
        # woodpeckers' holes with a gray callus round them, and scars of frost
    x, y, z = p.node("SeparateXYZ", spot).outputs
    holes = p.node("TexVoronoi", spot)
    holes.inputs["Scale"].default_value = 1.3
    tone = p.mix(p.ramp(holes.outputs[0], (0.075, 1.0), (0.10, 0.0)), tone, (0.16, 0.135, 0.11))
    tone = p.mix(p.ramp(holes.outputs[0], (0.035, 1.0), (0.050, 0.0)), tone, (0.006, 0.005, 0.004))
    p.put(tone, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.58, 0.3
    p.put(p.bump(stain.outputs[0], 0.02), p.body.inputs["Normal"])
    return p.m


def still():
    """The same thin stuff under another name, for what no wind moves: the scene's map of the wind tells them apart by it."""
    import bpy

    return bpy.data.materials.get("petal still") or named(poppy.silk().copy(), "petal still")


def named(thing, name):
    thing.name = name
    return thing


def column(s, spines, r, path, thick, ribs, old, fine):
    """A pleated tube along `path`, rounded at its end; `old`: how far up its foot has turned to cork (metres)."""
    n = len(path)
    ways = np.gradient(path, axis=0)
    ways /= np.linalg.norm(ways, axis=1, keepdims=True)
    a, b = quiver.around(ways[0])
    round_ = ribs * 6
    q = np.arange(round_ + 1) / round_ * math.tau
    wave = np.abs(np.sin(q * ribs / 2)) ** 0.8  # 1 on a rib, 0 between two
    grid, tones = np.zeros((n, round_ + 1, 3)), np.zeros((n, round_ + 1, 3))
    scar = r.uniform(0.75, 1.15, ribs + 1)
    for k in range(n):
        a = a - ways[k] * (a @ ways[k])
        a /= np.linalg.norm(a)
        b = np.cross(ways[k], a)
        wide = thick[k] * (0.80 + 0.20 * wave) * (1 + 0.02 * np.sin(3 * q + k * 0.3))
        grid[k] = path[k] + wide[:, None] * (np.cos(q)[:, None] * a + np.sin(q)[:, None] * b)
        cork = np.clip(1 - path[k][2] / max(old, 0.01) + 0.25 * np.sin(q * 5 + k * 0.4), 0, 1)[:, None] if old else 0
        green = np.array((0.098, 0.118, 0.062)) * (0.42 + 0.75 * wave[:, None]) + np.array((0.13, 0.112, 0.080)) * wave[:, None] ** 5
        green = green * scar[(np.arange(round_ + 1) // 6) % (ribs + 1)][:, None] ** 0.4
        tones[k] = green * (1 - cork) + np.array((0.21, 0.165, 0.125)) * (0.5 + 0.6 * wave[:, None]) * cork
        if fine and k % fine == 0 and k < n - 1:  # a star of spines on every rib
            for j in range(ribs):
                at = grid[k][j * 6 + 3]
                out = at - path[k]
                out /= np.linalg.norm(out)
                for _ in range(5):
                    go = out + r.normal(0, 0.75, 3)
                    go /= np.linalg.norm(go)
                    spines.strip(np.stack([at, at + go * r.uniform(0.025, 0.055)]), [0.0032, 0.0008], np.array((0.62, 0.55, 0.43)) * r.uniform(0.6, 1.1))
    s.patch(grid, tones)


def bloom(s, r, at, up, wide, shut):
    """The crown of an arm in late April: a crowd of buds, and among them white flowers, wide open in the morning. They open at
    night and close for good the next afternoon, so in the evening (`shut`) there are only buds and yesterday's, folded."""
    r = np.random.default_rng(int(r.integers(1 << 30)))  # its own dice: open or shut, the cactus below stays the same
    a, b, way = poppy.frame(up)
    ring = np.linspace(0, math.tau, 21)
    for _ in range(int(r.integers(9, 34))):
        q, far = r.uniform(0, math.tau), wide * r.uniform(0.25, 1.15)
        out = math.cos(q) * a + math.sin(q) * b
        foot = at + out * far - way * wide * 0.62 * (far / wide) ** 2
        go = way * 0.8 + out * (0.25 + 0.75 * far / wide) + r.normal(0, 0.14, 3)
        u, v, go = poppy.frame(go)
        circle = np.cos(ring)[:, None] * u + np.sin(ring)[:, None] * v
        kind, long = r.uniform(), r.uniform(0.045, 0.095)
        h, wides = np.array([0, 0.4, 0.75, 1.0]), np.array([0.011, 0.014, 0.018, 0.016])
        green = np.array([(0.17, 0.21, 0.09), (0.22, 0.27, 0.12), (0.29, 0.33, 0.16), (0.36, 0.38, 0.21)])[:, None] * r.uniform(0.8, 1.15)
        s.patch(foot + h[:, None, None] * long * go + wides[:, None, None] * circle, green)
        tip = foot + long * go
        if kind < 0.40 or shut and kind < 0.62:  # a bud, round and pale green
            h = np.array([0, 0.45, 0.8, 1.0])
            s.patch(tip + h[:, None, None] * 0.030 * go + np.array([0.016, 0.017, 0.010, 0.001])[:, None, None] * circle, np.array((0.42, 0.44, 0.27)))
        elif shut:  # over: the petals have folded into a limp, brownish tuft
            h = np.array([0, 0.5, 1.0])
            bent = go + np.array([0, 0, -0.5]) * h[:, None]
            s.patch(tip + (h[:, None] * 0.045 * bent)[:, None] + np.array([0.015, 0.012, 0.005])[:, None, None] * circle, np.array((0.40, 0.34, 0.22)) * r.uniform(0.6, 1.0))
        else:  # open: a waxy white trumpet, its petals bent back, and a thick yellow brush of stamens
            size = r.uniform(0.031, 0.043)
            lobes = 1 + 0.22 * np.sin(ring * 10)
            cup = tip + np.array([0.0, 0.020, 0.027, 0.018])[:, None, None] * go + np.array([0.35, 0.62, 0.90, 1.12])[:, None, None] * size * np.stack([lobes**0, lobes**0.3, lobes, lobes])[..., None] * circle
            s.patch(cup, np.array([(0.66, 0.68, 0.46), (0.84, 0.83, 0.74), (0.90, 0.89, 0.84), (0.86, 0.85, 0.79)])[:, None] * r.uniform(0.9, 1.0))
            s.patch(tip + 0.018 * go + np.array([0.0, 0.52])[:, None, None] * size * circle + np.array([0.008, 0.0])[:, None, None] * go, np.array((0.78, 0.58, 0.16)))


def saguaro(seed, tall=8.0, arms=4, near=False, lean_=0.02, shut=False):
    """One tree-high cactus. `near`: with its spines. `shut`: its flowers are closed, for the evening."""
    r = np.random.default_rng(seed)
    s, spines, white = poppy.Shape(), poppy.Shape(), poppy.Shape()
    step = 0.05 if near else 0.14
    ribs = int(r.integers(17, 23))
    n = max(12, int(tall / step))
    h = np.linspace(0, 1, n)
    end = lambda left, wide: np.sqrt(np.clip(1 - np.clip(1 - left / wide, 0, 1) ** 2, 0.0, 1))  # a round top
    wide = r.uniform(0.20, 0.27) * (tall / 8) ** 0.35
    lean = r.normal(0, lean_, 2) * tall
    path = np.stack([h**1.6 * lean[0] + 0.05 * np.sin(h * 5 + seed), h**1.6 * lean[1] + 0.05 * np.cos(h * 4), h * (tall + 0.2) - 0.2], -1)
    body = wide * (0.80 + 0.30 * np.sin(np.clip(h * 1.15, 0, 1) * math.pi) ** 0.7)
    for _ in range(int(r.integers(1, 4))):  # dry years left it narrower
        body *= 1 - r.uniform(0.04, 0.12) * np.exp(-(((h - r.uniform(0.2, 0.9)) * tall / 0.22) ** 2))
    column(s, spines, r, path, np.maximum(body * end((1 - h) * tall, wide * 1.1), 0.004), ribs, r.uniform(0.18, 0.36) * tall, 2 if near else 0)
    bloom(white, r, path[-1], np.array([0, 0, 1.0]), wide * 0.75, shut)
    for k in range(arms):
        q, low = r.uniform(0, math.tau) if k else r.uniform(-0.6, 0.6), r.uniform(0.32, 0.62)
        foot = np.array([np.interp(low, h, path[:, j]) for j in range(3)])
        out = np.array([math.cos(q), math.sin(q), 0])
        reach, rise = r.uniform(0.42, 0.80), r.uniform(0.12, 0.55) * tall * (1 - low) * 1.6
        droop = r.uniform(-0.10, 0.18)
        t = np.linspace(0, 1, 9)[:, None] * math.pi / 2
        bend = foot + out * reach * np.sin(t) + np.array([0, 0, 1.0]) * (reach * 0.8 * (1 - np.cos(t)) - droop * np.sin(2 * t))
        wander = out * r.normal(0.03, 0.07) + np.array([-out[1], out[0], 0]) * r.normal(0, 0.07)
        if r.uniform() < 0.12:  # a hard frost once bent this one down, and it has turned up again since
            droop, rise = r.uniform(0.25, 0.50), rise * 0.6
            bend = foot + out * reach * 1.25 * np.sin(t) + np.array([0, 0, 1.0]) * (reach * 0.8 * (1 - np.cos(t)) - droop * np.sin(2 * t))
        up = bend[-1] + np.linspace(0, 1, 9)[1:, None] * (np.array([0, 0, 1.0]) + wander) * rise
        rough = np.concatenate([bend, up])
        long = np.r_[0, np.cumsum(np.linalg.norm(np.diff(rough, axis=0), axis=1))]
        m = max(10, int(long[-1] / step))
        at = np.linspace(0, long[-1], m)
        arm = np.stack([np.interp(at, long, rough[:, j]) for j in range(3)], -1)
        for _ in range(3):
            arm[1:-1] = (arm[:-2] + arm[1:-1] * 2 + arm[2:]) / 4
        thin = wide * r.uniform(0.62, 0.85)
        swell = thin * (0.48 + 0.52 * np.clip(at / 0.6, 0, 1) ** 0.7) * (1 + 0.08 * np.sin(at * 1.7 + k))
        column(s, spines, r, arm, np.maximum(swell * end(long[-1] - at, thin * 1.1), 0.004), int(ribs * 0.72), 0, 2 if near else 0)
        bloom(white, r, arm[-1], arm[-1] - arm[-3], thin * 0.75, shut)
        if r.uniform() < 0.25 and rise > 0.8:  # an arm of the arm
            a = m * 2 // 3
            side = np.array([-out[1], out[0], 0]) * r.choice([-1, 1])
            t = np.linspace(0, 1, 9)[:, None]
            bud = arm[a] + side * thin * (0.6 + 1.6 * np.sin(t * math.pi / 2)) + np.array([0, 0, 1.0]) * 0.55 * t**1.6
            column(s, spines, r, bud, thin * 0.62 * np.maximum(end((1 - t[:, 0]) * 0.55, 0.2), 0.02), 12, 0, 2 if near else 0)
    parts = [s.done(f"saguaro {seed}", flesh())]
    if near:
        parts.append(spines.done(f"spines {seed}", still()))
    parts.append(white.done(f"flowers {seed}", still()))
    return joined(parts, f"saguaro {seed}")


def ribs_of_wood(seed):
    """One that died standing: the green is gone, and a cage of gray wooden rods is left, splayed and broken."""
    r = np.random.default_rng(seed)
    s, tall = poppy.Shape(), r.uniform(3.0, 5.5)
    for k in range(17):
        q, high = k / 17 * math.tau + r.normal(0, 0.05), tall * r.uniform(0.35, 1.0)
        t = np.linspace(0, 1, 12)[:, None]
        out = np.array([math.cos(q), math.sin(q), 0])
        path = out * (0.17 + 0.25 * t**3 * r.uniform(0, 2.2)) + np.array([0, 0, 1.0]) * high * t + r.normal(0, 0.03, 3) * np.sin(t * 5)
        p, f = quiver.limb(path, np.linspace(0.030, 0.014, 12))
        s.points.append(p), s.faces.append(f + s.n), s.tones.append(np.tile(np.array((0.30, 0.25, 0.20)) * r.uniform(0.6, 1.2), (len(p), 1)))
        s.n += len(p)
    return s.done(f"dead saguaro {seed}", still())


def joined(parts, name):
    """Several objects as one, each keeping its own material."""
    import bpy

    for o in parts:
        bpy.context.scene.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = parts[0]
    bpy.context.scene.collection.objects.unlink(o)
    o.name = name
    print(name, len(o.data.vertices), "points", flush=True)
    return o


def brittlebush(seed):
    """A cushion of silver leaves, and over it on bare stalks the yellow daisies."""
    r = np.random.default_rng(seed)
    s = poppy.Shape()
    wide, tall = r.uniform(0.38, 0.62), r.uniform(0.32, 0.50)
    for _ in range(620):
        q, e = r.uniform(0, math.tau), math.asin(r.uniform(0.02, 1))
        out = np.array([math.cos(q) * math.cos(e), math.sin(q) * math.cos(e), math.sin(e)])
        at = out * [wide, wide, tall] * r.uniform(0.72, 1.0)
        a, b, up = poppy.frame(out + r.normal(0, 0.5, 3))
        long, half = r.uniform(0.035, 0.07), r.uniform(0.011, 0.019)
        g = np.array([0.25, 1.0, 0.8, 0.05])[:, None, None] * half * np.array([-1.0, 1.0])[None, :, None] * b
        s.patch(at + np.linspace(0, 1, 4)[:, None, None] * long * (a * 0.8 + up * 0.5) + g, np.array((0.29, 0.31, 0.225)) * r.uniform(0.6, 1.25))
    for _ in range(26):
        q = r.uniform(0, math.tau)
        out = np.array([math.cos(q), math.sin(q), 0]) * wide * r.uniform(0, 0.8)
        s.strip(np.stack([[0, 0, 0], out * 0.6 + [0, 0, tall * 0.5], out + [0, 0, tall * 0.85]]), [0.012, 0.007, 0.004], (0.24, 0.20, 0.155))
    for _ in range(int(r.integers(70, 150))):
        q, far = r.uniform(0, math.tau), math.sqrt(r.uniform()) * 1.08
        out = np.array([math.cos(q), math.sin(q), 0])
        low = out * wide * far * 0.85 + [0, 0, tall * math.sqrt(max(0.05, 1 - (far * 0.85) ** 2)) * 0.95]
        top = low + out * 0.10 * far + np.array([0, 0, r.uniform(0.10, 0.24)]) + r.normal(0, 0.02, 3)
        s.strip(np.stack([low, (low + top) / 2, top]), [0.0028, 0.0022, 0.0018], (0.22, 0.22, 0.10))
        a, b, up = poppy.frame(np.array([0, 0, 1.0]) + out * 0.5 * far + r.normal(0, 0.25, 3))
        size, ring = r.uniform(0.014, 0.022), np.linspace(0, math.tau, 17)
        reach = size * (1 - 0.28 * np.abs(np.sin(ring * 4)))
        rim = top + reach[:, None] * (np.cos(ring)[:, None] * a + np.sin(ring)[:, None] * b) - up * 0.003
        mid = top + 0.36 * size * (np.cos(ring)[:, None] * a + np.sin(ring)[:, None] * b) + up * 0.002
        s.patch(np.stack([rim, mid]), np.array((0.80, 0.50, 0.012)) * r.uniform(0.8, 1.1))
        s.patch(np.stack([mid, np.repeat((top + up * 0.004)[None], 17, 0)]), np.array((0.50, 0.24, 0.02)))
    return s.done(f"brittlebush {seed}", poppy.silk())


def ocotillo(seed):
    r = np.random.default_rng(seed)
    s = poppy.Shape()
    for _ in range(int(r.integers(14, 26))):
        q, e, long = r.uniform(0, math.tau), r.uniform(0.10, 0.62), r.uniform(2.2, 4.2)
        t = np.linspace(0, 1, 14)[:, None]
        out = np.array([math.cos(q), math.sin(q), 0])
        path = out * 0.05 + (out * math.sin(e) + np.array([0, 0, math.cos(e)])) * long * t + r.normal(0, 0.10, 3) * np.sin(t * 5) + out * 0.25 * t**3
        s.strip(path, np.linspace(0.034, 0.012, 14), np.array((0.20, 0.185, 0.13)) * r.uniform(0.8, 1.2))
        for u in r.uniform(0.08, 0.97, 150):  # small leaves all along, for it has rained
            at = np.array([np.interp(u, t[:, 0], path[:, j]) for j in range(3)])
            go = r.normal(0, 1, 3)
            go /= np.linalg.norm(go)
            s.strip(np.stack([at, at + go * 0.014, at + go * 0.034]), [0.004, 0.011, 0.002], np.array((0.13, 0.20, 0.05)) * r.uniform(0.7, 1.3))
        for _ in range(46):
            at = path[-1] + (path[-1] - path[-2]) / np.linalg.norm(path[-1] - path[-2]) * r.uniform(-0.02, 0.20)
            go = r.normal(0, 1, 3) + [0, 0, 0.6]
            s.strip(np.stack([at, at + go / np.linalg.norm(go) * 0.035]), [0.010, 0.006], np.array((0.62, 0.060, 0.022)) * r.uniform(0.7, 1.2))
    return s.done(f"ocotillo {seed}", poppy.silk())


def prickly_pear(seed):
    """Flat pads standing on each other's edges, with yellow flowers and red buds along the rims."""
    r = np.random.default_rng(seed)
    s, white = poppy.Shape(), poppy.Shape()
    ring = np.linspace(0, math.tau, 21)

    def pad(at, way, level):
        long = r.uniform(0.15, 0.25)
        a, b, way = poppy.frame(way)
        turn = r.uniform(0, math.pi)
        face, side = math.cos(turn) * a + math.sin(turn) * b, math.cos(turn) * b - math.sin(turn) * a
        up = 0.5 - 0.5 * np.cos(ring)
        rim = at + up[:, None] * long * way + (np.sin(ring) * (0.55 + 0.30 * up) * long * 0.62)[:, None] * side
        mid = at + way * long * 0.52
        share, deep = np.array([1.0, 0.86, 0.45, 0.0]), np.array([0.0, 0.7, 1.0, 1.05]) * 0.016
        tone = np.array((0.155, 0.200, 0.095)) * r.uniform(0.75, 1.25) + np.array((0.05, 0.0, 0.0)) * r.uniform(0, 1)
        for way_ in (1, -1):
            s.patch(mid + share[:, None, None] * (rim - mid) + (deep * way_)[:, None, None] * face, tone)
        for _ in range(26):
            p = mid + r.uniform(0, 0.95) * (rim[r.integers(20)] - mid)
            for way_ in (1, -1):
                go = face * way_ + r.normal(0, 0.5, 3)
                white.strip(np.stack([p + face * way_ * 0.014, p + face * way_ * 0.014 + go * r.uniform(0.012, 0.03)]), [0.0022, 0.0006], (0.62, 0.56, 0.42))
        if level < 3:
            for _ in range(int(r.integers(1, 4)) if level else 3):
                k = int(r.integers(6, 15))
                go = (rim[k] - mid) / np.linalg.norm(rim[k] - mid) + r.normal(0, 0.25, 3) + [0, 0, 0.35]
                pad(rim[k] - 0.012 * go, go, level + 1)
        if level > 1:
            for k in r.integers(5, 16, int(r.integers(0, 5))):
                out = (rim[k] - mid) / np.linalg.norm(rim[k] - mid)
                u, v, go = poppy.frame(out)
                circle = np.cos(ring)[:, None] * u + np.sin(ring)[:, None] * v
                white.patch(rim[k] + np.array([0, 0.03])[:, None, None] * go + np.array([0.008, 0.012])[:, None, None] * circle, (0.24, 0.13, 0.07))
                if r.uniform() < 0.6:
                    white.patch(rim[k] + np.array([0.03, 0.05, 0.045])[:, None, None] * go + np.array([0.012, 0.028, 0.036])[:, None, None] * circle * (1 + 0.15 * np.sin(ring * 7))[:, None], np.array((0.82, 0.60, 0.05)) * r.uniform(0.8, 1.05))

    for _ in range(int(r.integers(4, 9))):
        q = r.uniform(0, math.tau)
        pad(np.array([math.cos(q), math.sin(q), 0]) * r.uniform(0, 0.45) + [0, 0, -0.03], np.array([0, 0, 1.0]) + r.normal(0, 0.35, 3) * [1, 1, 0], 0)
    return joined([s.done(f"pear {seed}", flesh()), white.done(f"pear thorns {seed}", still())], f"pear {seed}")


def cholla(seed):
    """A small tree of jointed stems so thick with straw-coloured spines that it seems to have fur."""
    r = np.random.default_rng(seed)
    s, fur = poppy.Shape(), poppy.Shape()

    def joint(at, way, level):
        long, thick = r.uniform(0.13, 0.24), 0.030 if level > 1 else 0.042
        end = at + way * long
        t = np.linspace(0, 1, 5)
        p, f = quiver.limb(at + t[:, None] * way * long, thick * np.array([0.7, 1, 1.05, 0.9, 0.3]))
        s.points.append(p), s.faces.append(f + s.n), s.tones.append(np.tile((0.16, 0.18, 0.09) if level > 1 else (0.10, 0.075, 0.055), (len(p), 1)))
        s.n += len(p)
        for _ in range(130 if level > 1 else 40):
            foot = at + way * long * r.uniform(0, 1.02)
            go = np.cross(way, r.normal(0, 1, 3))
            go = go / (np.linalg.norm(go) + 1e-6) + way * r.uniform(-0.2, 0.5)
            fur.strip(np.stack([foot + go * thick * 0.8, foot + go * (thick + r.uniform(0.018, 0.034))]), [0.0040, 0.0010], np.array((0.66, 0.57, 0.36)) * r.uniform(0.7, 1.15))
        if level < 6:
            for _ in range(1 if level < 2 else int(r.integers(1, 4))):
                go = way + r.normal(0, 0.75, 3) + [0, 0, 0.25]
                joint(end, go / np.linalg.norm(go), level + 1)

    joint(np.array([0, 0, -0.03]), np.array([0, 0, 1.0]), 0)
    return joined([s.done(f"cholla {seed}", flesh()), fur.done(f"fur {seed}", still())], f"cholla {seed}")
