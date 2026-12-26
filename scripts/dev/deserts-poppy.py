"""Small flowers of the Californian spring, grown petal by petal: poppies (four silky petals in a cup, over feathery gray
green leaves) and lupines (spires of violet). By night a poppy rolls itself shut.

`poppies(count, seed, shut)` and `lupines(count, seed)` give Blender objects, each one plant at its true size."""
import importlib
import math

import numpy as np

desert = importlib.import_module("deserts-kit")


class Shape:
    """Pieces of surface with a colour on every point, put together as one mesh."""

    def __init__(self):
        self.points, self.faces, self.tones, self.n = [], [], [], 0

    def patch(self, grid, tone):
        """`grid`: rows x columns x 3 points; `tone`: a colour, or one for every point."""
        a, b = grid.shape[:2]
        i = np.arange(a * b).reshape(a, b) + self.n
        self.faces.append(np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4))
        self.points.append(grid.reshape(-1, 3))
        self.tones.append(np.broadcast_to(tone, grid.shape).reshape(-1, 3))
        self.n += a * b

    def strip(self, path, wide, tone):
        """A blade or a stem along `path`, seen from every side: two strips crossed."""
        way = np.gradient(path, axis=0)
        for side in (np.cross(way, [0.3, 0.1, 1.0]), None):
            side = np.cross(way, first) if side is None else side
            side = side / (np.linalg.norm(side, axis=1, keepdims=True) + 1e-9)
            first = side
            half = side * np.asarray(wide)[:, None] / 2
            self.patch(np.stack([path - half, path + half], 1), tone)

    def done(self, name, silky):
        import bpy

        points, faces, tones = map(np.concatenate, (self.points, self.faces, self.tones))
        m = bpy.data.meshes.new(name)
        m.vertices.add(len(points))
        m.vertices.foreach_set("co", points.astype("f4").ravel())
        m.loops.add(faces.size)
        m.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
        m.polygons.add(len(faces))
        m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
        m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
        m.update(calc_edges=True)
        m.attributes.new("tone", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[tones, np.ones(len(tones))].astype("f4").ravel())
        m.materials.append(silky)
        return bpy.data.objects.new(name, m)


def silk():
    """Thin living stuff: about as much light comes through a petal as back from it."""
    import bpy

    if bpy.data.materials.get("petal"):
        return bpy.data.materials["petal"]
    p = desert.Paint("petal")
    tone = p.colour("tone")
    p.put(tone, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.55
    p.body.inputs["Specular IOR Level"].default_value = 0.25
    through, both = p.node("BsdfTranslucent"), p.node("MixShader")
    p.put(p.shade(tone, 0.5, 1.05, 1.15), through.inputs[0])
    both.inputs[0].default_value = 0.45
    p.put(p.body.outputs[0], both.inputs[1])
    p.put(through.outputs[0], both.inputs[2])
    p.put(both.outputs[0], next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
    return p.m


def frame(way):
    way = way / np.linalg.norm(way)
    a = np.cross(way, [0.31, 0.95, 0.07])
    a /= np.linalg.norm(a)
    return a, np.cross(way, a), way


def orange(r, age=0.0):
    """No two of one orange: from a deep one to nearly yellow, and paler and browner with age."""
    hue = np.array((0.88, 0.205, 0.002)) * r.uniform(0.74, 1.08) + [0, np.clip(r.normal(-0.005, 0.045), -0.08, 0.14), 0]
    return hue + (np.array((0.52, 0.20, 0.05)) - hue) * age


def furled(s, r, at, way, size):
    """A poppy in the evening: its petals rolled round each other into a narrow point."""
    a, b, up = frame(way)
    u, hue, start = np.linspace(0, 1, 9)[:, None], orange(r) * 0.92, r.uniform(0, math.tau)
    fat = size * r.uniform(0.16, 0.23)
    for k in range(3):  # each lies a little inside the last, and all of them turn one way toward the tip
        v = np.linspace(0, 1, 6)[None]
        around = start + k * math.tau / 3 + v * 3.0 + u * 1.5
        wide = fat * (0.42 + 1.75 * u - 2.05 * u**2 + 0.10 * (1 - v) + 0.06 * k * u)
        high = size * (1.12 * u - 0.05 * v * u + 0.04 * k * u)
        grid = at + wide[..., None] * (np.cos(around)[..., None] * a + np.sin(around)[..., None] * b) + (high * np.ones_like(v))[..., None] * up
        tone = hue * r.uniform(0.85, 1.05) * (0.74 + 0.30 * v[..., None]) * (1 - 0.25 * (1 - u[..., None]))
        s.patch(grid, np.broadcast_to(tone, grid.shape))


def cup(s, r, at, way, size, open_, age=0.0):
    """Four petals, each a fan that bends out as the flower opens (0: a deep cup, 1: a flat bowl). `age`: one that is
    over hangs its petals, creased and browning."""
    a, b, up = frame(way)
    u, v = np.linspace(0, 1, 7)[:, None], np.linspace(-1, 1, 9)[None]
    start, hue = r.uniform(0, math.tau), orange(r, age)
    for k in range(4 if r.uniform() > 0.10 + 0.5 * age else int(r.integers(2, 4))):  # some have lost a petal
        q = start + k * math.tau / 4 + r.normal(0, 0.12)
        out = math.radians(r.normal(8 + 62 * open_, 7 + 22 * age))  # how far it leans away from the middle
        reach = size * r.uniform(0.90, 1.08) * (0.25 * u + 0.75 * u**0.9) * (1 - 0.13 * v**4 * u)
        lean = out * (1.30 - 0.62 * u) if open_ > 0.2 else out * (0.55 + 0.75 * u)  # out from the stem, then up again: a bowl
        around = q + v * (0.93 if open_ > 0.2 else 1.5) * np.minimum(1, 0.35 + 1.2 * u) * (1 - 0.10 * u**4)
        frill = size * u**3 * (0.045 * np.sin(v * 7 + r.uniform(0, 6)) + (0.05 + 0.16 * age) * np.sin(v * 3 + r.uniform(0, 6)))
        frill = frill + size * u**1.5 * 0.018 * np.sin(v * 19 + r.uniform(0, 6))  # creased like silk
        wide = reach * np.sin(lean) + 0.12 * size * u * (1 - open_) + 0.02 * size + 0.02 * size * (k % 2)
        high = reach * np.cos(lean) * (1 - 0.10 * v**2 * u) + frill
        grid = at + wide[..., None] * (np.cos(around)[..., None] * a + np.sin(around)[..., None] * b) + high[..., None] * up
        tone = hue * r.uniform(0.86, 1.10) * (1 - 0.30 * (1 - u[..., None]) ** 2 * np.array((0.2, 1.0, 1.0))) * (1 + np.array((0.04, 0.30, 0.10)) * u[..., None] ** 3)
        tone = tone * (1 + 0.13 * np.sin(v * 23 + r.uniform(0, 6)) * u + 0.10 * np.sin(v * 5 + r.uniform(0, 6)))[..., None]  # veins, and folds
        s.patch(grid, np.broadcast_to(np.clip(tone, 0.001, 0.95), grid.shape))
    if open_ > 0.3:
        for _ in range(9):  # its stamens
            q = r.uniform(0, math.tau)
            tip = at + (0.13 * (math.cos(q) * a + math.sin(q) * b) + 0.30 * up) * size * r.uniform(0.7, 1.1)
            s.strip(np.linspace(at + 0.03 * size * up, tip, 3), [0.02 * size, 0.03 * size, 0.035 * size], (0.90, 0.42, 0.02))


def poppies(count, seed=1, shut=False):
    made = []
    for k in range(count):
        r = np.random.default_rng(seed * 100 + k)
        s = Shape()
        for _ in range(int(r.integers(26, 40))):  # leaves, cut into threads
            q, long = r.uniform(0, math.tau), r.uniform(0.07, 0.17)
            t = np.linspace(0, 1, 5)[:, None]
            out = np.array([math.cos(q), math.sin(q), 0]) * long * r.uniform(0.5, 1.1)
            path = r.normal(0, 0.012, 3) * [1, 1, 0] + out * t + np.array([0, 0, long]) * (t * 1.1 - 0.35 * t**2)
            tone = np.array((0.120, 0.170, 0.105)) * r.uniform(0.7, 1.3)
            s.strip(path, [0.002, 0.002, 0.002, 0.0015, 0.0005], tone)
            for f in (0.45, 0.62, 0.78, 0.9):
                foot = path[0] + (path[-1] - path[0]) * f
                foot[2] = np.interp(f, t[:, 0], path[:, 2])
                for side in (-1, 1):
                    w = q + side * r.uniform(0.5, 1.0)
                    way = np.array([math.cos(w), math.sin(w), r.uniform(0.3, 1.0)]) * r.uniform(0.015, 0.035)
                    s.strip(foot + np.linspace(0, 1, 3)[:, None] * way, [0.002, 0.0022, 0.0006], tone * r.uniform(0.9, 1.15))
        for _ in range(int(r.integers(2, 12))):
            q, tall = r.uniform(0, math.tau), r.uniform(0.15, 0.31)
            lean = r.uniform(0.02, 0.35)
            t = np.linspace(0, 1, 6)[:, None]
            path = r.normal(0, 0.02, 3) * [1, 1, 0] + np.array([math.cos(q) * lean, math.sin(q) * lean, 1.0]) * tall * t
            path[:, :2] += np.array([math.cos(q), math.sin(q)]) * lean * tall * 0.5 * t**2
            s.strip(path, np.full(6, 0.0022), np.array((0.20, 0.21, 0.09)) * r.uniform(0.8, 1.2))
            way = path[-1] - path[-2]
            way = way / np.linalg.norm(way) + r.normal(0, 0.26, 3)
            if r.uniform() < 0.28:  # still a bud, or already a pod
                ring = np.linspace(0, math.tau, 7)
                a, b, up = frame(way)
                long, fat = r.uniform(0.018, 0.045), 0.004
                h = np.linspace(0, 1, 5)
                grid = path[-1] + (np.sin(h * 2.7 + 0.35) * fat)[:, None, None] * (np.cos(ring)[:, None] * a + np.sin(ring)[:, None] * b) + (h * long)[:, None, None] * up
                s.patch(grid, np.array((0.24, 0.22, 0.09)))
                continue
            size = r.uniform(0.016, 0.040)
            if shut:
                furled(s, r, path[-1], way, size)
            else:
                age = r.uniform(0.3, 1.0) if r.uniform() < 0.10 else 0.0
                cup(s, r, path[-1], way, size, np.clip(r.normal(0.40, 0.24), 0.05, 1.0), age)
        made.append(s.done(f"poppy {seed}.{k}", silk()))
    return made


def fallen(count, seed=1):
    """Petals on the ground, curled and going brown."""
    made = []
    for k in range(count):
        r = np.random.default_rng(seed * 100 + 80 + k)
        s, g = Shape(), np.linspace(-1, 1, 4)
        for _ in range(3):
            at, q = np.array([*r.normal(0, 0.05, 2), 0.004]), r.uniform(0, math.tau)
            a, b = np.array([math.cos(q), math.sin(q), 0]), np.array([-math.sin(q), math.cos(q), 0])
            grid = at + 0.012 * (a * g[:, None, None] + b * g[None, :, None]) + np.array([0, 0, 0.006]) * (g[:, None, None] ** 2 + g[None, :, None] ** 2)
            s.patch(grid, np.array((0.60, 0.17, 0.02)) * r.uniform(0.35, 1.1))
        made.append(s.done(f"fallen {seed}.{k}", silk()))
    return made


def lupines(count, seed=1):
    made = []
    for k in range(count):
        r = np.random.default_rng(seed * 100 + 50 + k)
        s = Shape()
        for _ in range(int(r.integers(14, 22))):  # leaves like small hands
            q, out = r.uniform(0, math.tau), r.uniform(0.03, 0.13)
            foot = np.array([math.cos(q) * out, math.sin(q) * out, r.uniform(0.06, 0.16)])
            tone = np.array((0.095, 0.155, 0.055)) * r.uniform(0.7, 1.3)
            s.strip(np.linspace([0, 0, 0], foot, 4), np.full(4, 0.002), tone)
            for f in range(7):
                w = f / 7 * math.tau + q
                way = np.array([math.cos(w), math.sin(w), 0.45]) * r.uniform(0.02, 0.032)
                s.strip(foot + np.linspace(0, 1, 4)[:, None] * way, [0.002, 0.007, 0.007, 0.001], tone)
        for _ in range(int(r.integers(3, 7))):
            q, tall, lean = r.uniform(0, math.tau), r.uniform(0.20, 0.34), r.uniform(0, 0.28)
            top = np.array([math.cos(q) * lean, math.sin(q) * lean, 1.0]) * tall
            s.strip(np.linspace([0, 0, 0], top, 5), np.full(5, 0.003), (0.15, 0.18, 0.08))
            for j in range(46):  # its florets, whorl over whorl, smaller to the top
                h = 0.42 + 0.58 * (j / 46)
                w, size = j * 2.39996, 0.0125 * (1.15 - 0.85 * (h - 0.42) / 0.58)
                at, way = top * h, np.array([math.cos(w), math.sin(w), 0.45])
                a, b, up = frame(way)
                tone = np.array((0.105, 0.085, 0.33)) * r.uniform(0.7, 1.25)
                tone = tone * 0.5 + 0.35 if r.uniform() < 0.12 else tone
                g = np.linspace(-1, 1, 3)
                grid = at + up * size * np.array([0.25, 0.8, 1.1])[:, None, None] + (a * g[:, None] * size * 0.55)[None] + (b * size * np.array([-0.3, 0.1, 0.6])[:, None])[:, None]
                s.patch(grid, tone)
        made.append(s.done(f"lupine {seed}.{k}", silk()))
    return made
