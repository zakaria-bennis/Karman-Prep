"""Old timber houses under deep snow, built board by board for a camera some 40 m away and more (for snow-village-scene.py)."""
import importlib
import math

import bpy
import numpy as np

w = importlib.import_module("winter-kit")
swell = w.gaussian_filter(w.relief("snow_field_aerial"), 5, mode="wrap")


def wood(name, dark, pale, grain=1.0):
    """Boards the sun has burnt: darker under the eaves, silver where rain reaches them, each a little its own."""
    p = w.Paint(name)
    at = p.node("ShaderNodeTexCoord").outputs["Object"]
    own = p.node("ShaderNodeObjectInfo").outputs["Random"]
    streak = p.node("ShaderNodeTexNoise", p.node("ShaderNodeMapping", at, None, None, (7, 7, 0.6)).outputs[0], None, 2.0 * grain, 7.0, 0.7).outputs[0]
    stain = p.node("ShaderNodeTexNoise", at, None, 0.45, 5.0, 0.6).outputs[0]
    each = p.number("board")
    much = p.sum("ADD", p.sum("MULTIPLY", streak, 0.55), p.sum("ADD", p.sum("MULTIPLY", stain, 0.55), p.sum("MULTIPLY", p.sum("SUBTRACT", each, 0.5), 0.35)))
    c = p.mix(p.ramp(much, (0.34, 0.0), (0.76, 1.0)), dark, pale)
    p.set(Base_Color=p.tone(c, 1.0, p.sum("ADD", 0.78, p.sum("MULTIPLY", own, 0.44))), Roughness=0.86, Specular_IOR_Level=0.25)
    p.set(Normal=p.bump(streak, 0.012, 0.8))
    return p.m


def plaster():
    p = w.Paint("plaster")
    at = p.node("ShaderNodeTexCoord").outputs["Object"]
    stain = p.node("ShaderNodeTexNoise", at, None, 0.8, 8.0, 0.68).outputs[0]
    p.set(Base_Color=p.mix(p.ramp(stain, (0.35, 0.0), (0.75, 1.0)), (0.62, 0.58, 0.51), (0.40, 0.37, 0.33)), Roughness=0.92, Normal=p.bump(stain, 0.02, 0.6))
    return p.m


def pane(bright):
    """A window with a lamp behind it, brighter low in the middle, its curtain drawn half way or not at all; some are dark."""
    p = w.Paint("pane")
    u, v, each = p.number("u"), p.number("v"), p.number("board")
    glow = p.sum("SUBTRACT", 1.0, p.sum("MULTIPLY", p.sum("ADD", p.sum("MULTIPLY", u, u), p.sum("MULTIPLY", v, v)), 0.42))
    curtain = p.ramp(p.sum("SUBTRACT", p.node("ShaderNodeMath", u, operation="ABSOLUTE").outputs[0], p.sum("MULTIPLY", each, 0.9)), (0.0, 1.0), (0.06, 0.45))
    on = p.ramp(each, (0.40, 0.0), (0.41, 1.0))
    power = p.sum("MULTIPLY", p.sum("MULTIPLY", p.sum("MULTIPLY", glow, curtain), on), p.sum("MULTIPLY", p.sum("ADD", 0.12, p.sum("MULTIPLY", each, each)), bright))
    p.set(Base_Color=(0.012, 0.014, 0.018, 1), Roughness=0.06, Emission_Color=p.mix(p.ramp(p.sum("FRACT", p.sum("MULTIPLY", each, 7.3)), (0.2, 0.0), (0.9, 1.0)), (1.0, 0.40, 0.10), (1.0, 0.62, 0.30)), Emission_Strength=power)
    return p.m


def thick_snow():
    p = w.Paint("roof snow")
    where = p.node("ShaderNodeNewGeometry").outputs["Position"]
    fine = p.node("ShaderNodeTexNoise", where, None, 6.0, 8.0, 0.65).outputs[0]
    p.set(Base_Color=(0.83, 0.86, 0.90, 1), Roughness=0.65, Specular_IOR_Level=0.3, Subsurface_Weight=0.2, Subsurface_Scale=0.06)
    p.body.inputs["Subsurface Radius"].default_value = (0.35, 0.65, 1.0)
    p.set(Normal=p.bump(fine, 0.05, 0.7))
    return p.m


class House:
    """Collects boxes and sheets, with a number for every board, into one mesh."""

    def __init__(self, seed):
        self.r = np.random.default_rng(seed)
        self.v, self.f, self.m, self.k, self.uv, self.n = [], [], [], [], [], 0

    def quads(self, v, f, material, each=None, uv=None):
        self.v.append(np.asarray(v, "f4"))
        self.f.append(np.asarray(f) + self.n)
        self.m.append(np.full(len(f), material))
        self.k.append(np.full(len(v), self.r.uniform() if each is None else each))
        self.uv.append(np.zeros((len(v), 2)) if uv is None else uv)
        self.n += len(v)

    def box(self, a, b, material, turn=None, each=None):
        """From corner a to corner b; `turn`: (axis point, angle) about the ridge's own direction."""
        a, b = np.minimum(a, b), np.maximum(a, b)
        v = np.array([[(a, b)[i][0], (a, b)[j][1], (a, b)[k][2]] for i in (0, 1) for j in (0, 1) for k in (0, 1)])
        if turn:
            (y0, z0), angle = turn
            y, z = v[:, 1] - y0, v[:, 2] - z0
            v[:, 1], v[:, 2] = y0 + y * math.cos(angle) - z * math.sin(angle), z0 + y * math.sin(angle) + z * math.cos(angle)
        self.quads(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], material, each)

    def window(self, x, y, z, wide, tall, along, shutters=True):
        """In a long wall (`along` 0, facing y) or a gable (1, facing x): frame, cross bars, shutters, a sill with snow on it."""
        side = np.sign(y if along == 0 else x)
        put = lambda a, d, h: (x + a, y + side * d, z + h) if along == 0 else (x + side * d, y + a, z + h)  # noqa: E731
        s, t = wide / 2, tall / 2
        self.quads([put(-s, 0.035, -t), put(s, 0.035, -t), put(s, 0.035, t), put(-s, 0.035, t)], [(0, 1, 2, 3)], 4, None, np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)]))
        for a, b in (((-s - 0.08, 0.0, -t - 0.08), (-s, 0.09, t + 0.08)), ((s, 0.0, -t - 0.08), (s + 0.08, 0.09, t + 0.08)), ((-s, 0.0, t), (s, 0.09, t + 0.08)), ((-s, 0.0, -t - 0.08), (s, 0.09, -t)), ((-0.025, 0.03, -t), (0.025, 0.07, t)), ((-s, 0.03, t * 0.25), (s, 0.07, t * 0.25 + 0.045))):
            self.box(put(*a), put(*b), 3)
        self.box(put(-s - 0.14, 0.0, -t - 0.13), put(s + 0.14, 0.20, -t - 0.08), 0)
        self.box(put(-s - 0.10, 0.02, -t - 0.08), put(s + 0.10, 0.19, -t - 0.08 + self.r.uniform(0.03, 0.10)), 5)
        if shutters and wide < 1.1:
            for a in (-1, 1):
                self.box(put(a * (s + 0.10), 0.03, -t), put(a * (s + 0.10 + s * 0.95), 0.07, t), 2)

    def object(self, name, materials):
        data = bpy.data.meshes.new(name)
        data.from_pydata(np.concatenate(self.v).tolist(), [], np.concatenate(self.f).tolist())
        data.polygons.foreach_set("material_index", np.concatenate(self.m).astype("i4"))
        data.polygons.foreach_set("use_smooth", np.concatenate(self.m) == 5)
        data.attributes.new("board", "FLOAT", "POINT").data.foreach_set("value", np.concatenate(self.k).astype("f4"))
        uv = np.concatenate(self.uv).astype("f4")
        for k, key in enumerate("uv"):
            data.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", uv[:, k])
        for m in materials:
            data.materials.append(m)
        data.update(calc_edges=True)
        return bpy.data.objects.new(name, data)


def house(name, seed, materials, long=11.0, broad=8.0, low=2.6, high=2.3, pitch=33, stone=True, snow=0.55, shutters=True):
    """One house, its ridge along x. `low`: the plastered floor, `high`: the wooden one over it, both in metres.
    Returns it and where its chimney ends."""
    h = House(seed)
    r = h.r
    a, b, top = long / 2, broad / 2, 0.4 + low + high
    t = math.tan(math.radians(pitch))
    h.box((-a, -b, -2.5), (a, b, 0.4 + low if stone else 0.4), 1)
    if stone:
        h.box((-a - 0.12, -b - 0.12, 0.4 + low - 0.12), (a + 0.12, b + 0.12, 0.4 + low + 0.10), 0)
    start = 0.4 + low + 0.1 if stone else 0.4
    for side in (-1, 1):  # boards, standing, a shade apart
        x = -a
        while x < a:
            wide = min(r.uniform(0.15, 0.27), a - x)
            h.box((x + 0.008, side * (b - 0.02), start), (x + wide - 0.008, side * (b + 0.03 + r.uniform(0, 0.012)), top + 0.2), 0)
            x += wide + 1e-6
        y = -b
        while y < b:
            wide = min(r.uniform(0.15, 0.27), b - y)
            m = y + wide / 2
            h.box((side * (a - 0.02), y + 0.008, start), (side * (a + 0.03 + r.uniform(0, 0.012)), y + wide - 0.008, top + (b - abs(m)) * t), 0)
            y += wide + 1e-6
    h.box((-a + 0.05, -b + 0.05, start), (a - 0.05, b - 0.05, top), 2)
    over, eave, ridge = 0.95, 0.90, top + b * t
    for side in (-1, 1):  # rafters under wide eaves, and the roof on them
        for x in np.arange(-a - over + 0.2, a + over, 0.85):
            reach = (b + eave) / math.cos(math.radians(pitch))
            h.box((x, 0, -0.22), (x + 0.12, side * reach, -0.04), 0, None)
            v = h.v[-1]
            down = np.abs(v[:, 1]) * math.sin(math.radians(pitch))
            v[:, 1] *= math.cos(math.radians(pitch))
            v[:, 2] += ridge - down
        e = b + eave
        h.quads([(-a - over, 0, ridge), (a + over, 0, ridge), (a + over, side * e, ridge - e * t), (-a - over, side * e, ridge - e * t)], [(0, 1, 2, 3)], 0)
        for x in (-a - over, a + over):  # barge boards
            h.quads([(x, 0, ridge + 0.04), (x, 0, ridge - 0.26), (x, side * e, ridge - e * t - 0.26), (x, side * e, ridge - e * t + 0.04)], [(0, 1, 2, 3)], 0)
    # the snow on it, as thick as it has fallen, round at every edge and curling a little over the eaves
    n, m = 90, 70
    x, y = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m), indexing="ij")
    X, Y = x * (a + over + 0.12), y * (b + eave + 0.16)
    edge = np.minimum((a + over + 0.12) - np.abs(X), (b + eave + 0.16) - np.abs(Y))
    lump = w.lay(swell, X + 31 * seed, Y + 17 * seed, 13, 0.0) * 0.8 + 0.75 * w.lay(swell, X + 5 * seed, Y, 4.1, 0.0)
    deep = snow * (1 + 0.45 * lump) * np.sqrt(np.clip(1 - (1 - np.clip(edge / (snow * 0.75), 0, 1)) ** 2, 0, 1))
    base = ridge - np.sqrt(Y**2 + 0.10) * t
    z = base + deep + 0.03
    z -= 0.13 * np.exp(-((b + eave + 0.16 - np.abs(Y)) / 0.22))
    i = np.arange(n * m).reshape(n, m)
    faces = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    h.quads(np.stack([X, Y, z], -1).reshape(-1, 3), faces, 5, 0.5)
    h.quads(np.stack([X, Y, base + 0.015 - 0.10 * np.exp(-((b + eave + 0.16 - np.abs(Y)) / 0.22))], -1).reshape(-1, 3), faces[:, ::-1], 5, 0.5)
    # windows: some lit, some not
    for side in (-1, 1):
        for x in np.linspace(-a + 1.6, a - 1.6, int(long / r.uniform(2.1, 3.3))):
            x += r.normal(0, 0.18)
            if r.uniform() < 0.72:
                h.window(x, side * b, 0.4 + low * 0.56, r.uniform(0.6, 1.05), r.uniform(0.8, 1.3), 0, shutters)
            if high > 1.6 and r.uniform() < 0.72:
                h.window(x, side * (b + 0.03), 0.4 + low + 0.15 + high * 0.52, r.uniform(0.6, 1.0), r.uniform(0.75, 1.1), 0, shutters)
        for y in np.linspace(-b + 1.7, b - 1.7, 3):
            h.window(side * a, y, 0.4 + low * 0.56, 0.95, 1.2, 1, shutters)
            if high > 1.6:
                h.window(side * (a + 0.03), y, 0.4 + low + 0.15 + high * 0.52, 0.9, 1.05, 1, shutters)
        h.window(side * (a + 0.03), 0.0, top + 0.75, 0.8, 0.85, 1)
        if high > 1.6:  # a balcony across the gable
            z = 0.4 + low + 0.12
            h.box((side * a, -b + 0.3, z - 0.1), (side * (a + 1.05), b - 0.3, z), 0)
            h.box((side * (a + 0.98), -b + 0.3, z + 0.85), (side * (a + 1.06), b - 0.3, z + 0.95), 0)
            h.box((side * (a + 0.95), -b + 0.3, z + 0.95), (side * (a + 1.09), b - 0.3, z + 1.05), 5)
            for y in np.arange(-b + 0.32, b - 0.3, 0.17):
                h.box((side * (a + 1.0), y, z), (side * (a + 1.035), y + 0.115, z + 0.86), 0)
    # a door with its steps swept, wood stacked along the wall, a shed leaning on it
    h.box((a * 0.05, -b - 0.06, 0.1), (a * 0.05 + 1.0, -b + 0.02, 2.3), 2)
    for k in range(3):
        h.box((a * 0.05 - 0.2, -b - 0.35 - 0.3 * k, -0.6), (a * 0.05 + 1.2, -b, 0.28 - 0.17 * k), 1)
    for k in range(int(r.integers(60, 150))):
        x_, z_ = -a * 0.85 + 0.17 * (k % 16) + r.normal(0, 0.02), 0.25 + 0.15 * (k // 16)
        h.box((x_, -b - 0.62, z_), (x_ + 0.14, -b - 0.08 + r.normal(0, 0.03), z_ + 0.13), 0)
    # chimney
    x, y = r.uniform(-0.55, 0.55) * a, r.choice((-1, 1)) * b * 0.28
    end = ridge + 0.95
    h.box((x - 0.36, y - 0.36, top), (x + 0.36, y + 0.36, end), 1)
    h.box((x - 0.46, y - 0.46, end), (x + 0.46, y + 0.46, end + 0.09), 1)
    k, j = np.meshgrid(np.linspace(-1, 1, 14), np.linspace(-1, 1, 14), indexing="ij")
    cap = 0.24 * np.clip(1 - k**4, 0, 1) ** 0.5 * np.clip(1 - j**4, 0, 1) ** 0.5
    i = np.arange(196).reshape(14, 14)
    h.quads(np.stack([x + 0.44 * k, y + 0.44 * j, end + 0.095 + cap], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4), 5)
    print(name, h.n, "points", flush=True)
    return h.object(name, materials), (x, y, end + 0.3)
