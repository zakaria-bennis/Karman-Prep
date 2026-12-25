"""Old farmhouses under deep snow, built post by post for a camera some 40 m away and more (for snow-village-scene.py)."""
import importlib
import math

import bpy
import numpy as np

w = importlib.import_module("winter-kit")
swell = w.gaussian_filter(w.relief("snow_field_aerial"), 5, mode="wrap")


PIPES = {}  # where the smoke leaves each house, in its own frame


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


def pane(bright, dark=0.40):
    """A window with a lamp behind it, brighter low in the middle, its curtain drawn half way or not at all; the share `dark` of them is."""
    p = w.Paint("pane")
    u, v, each = p.number("u"), p.number("v"), p.number("board")
    glow = p.sum("SUBTRACT", 1.0, p.sum("MULTIPLY", p.sum("ADD", p.sum("MULTIPLY", u, u), p.sum("MULTIPLY", v, v)), 0.42))
    curtain = p.ramp(p.sum("SUBTRACT", p.node("ShaderNodeMath", u, operation="ABSOLUTE").outputs[0], p.sum("MULTIPLY", each, 0.9)), (0.0, 1.0), (0.06, 0.45))
    on = p.ramp(each, (dark, 0.0), (dark + 0.01, 1.0))
    power = p.sum("MULTIPLY", p.sum("MULTIPLY", p.sum("MULTIPLY", glow, curtain), on), p.sum("MULTIPLY", p.sum("ADD", 0.05, p.sum("MULTIPLY", 1.5, p.sum("POWER", p.sum("FRACT", p.sum("MULTIPLY", each, 23.7)), 2.6))), bright))
    p.set(Base_Color=(0.012, 0.014, 0.018, 1), Roughness=0.06, Emission_Color=p.mix(p.ramp(p.sum("FRACT", p.sum("MULTIPLY", each, 7.3)), (0.35, 0.0), (1.0, 1.0)), (1.0, 0.43, 0.13), (1.0, 0.80, 0.56)), Emission_Strength=power)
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

    def window(self, x, y, z, wide, tall, along, shutters=True, paper=False):
        """In a long wall (`along` 0, facing y) or a gable (1, facing x): frame, cross bars, shutters, a sill with snow on it."""
        side = np.sign(y if along == 0 else x)
        put = lambda a, d, h: (x + a, y + side * d, z + h) if along == 0 else (x + side * d, y + a, z + h)  # noqa: E731
        s, t = wide / 2, tall / 2
        self.quads([put(-s, 0.035, -t), put(s, 0.035, -t), put(s, 0.035, t), put(-s, 0.035, t)], [(0, 1, 2, 3)], 4, None, np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)]))
        for a, b in (((-s - 0.08, 0.0, -t - 0.08), (-s, 0.09, t + 0.08)), ((s, 0.0, -t - 0.08), (s + 0.08, 0.09, t + 0.08)), ((-s, 0.0, t), (s, 0.09, t + 0.08)), ((-s, 0.0, -t - 0.08), (s, 0.09, -t)), ((-0.025, 0.03, -t), (0.025, 0.07, t)), ((-s, 0.03, t * 0.25), (s, 0.07, t * 0.25 + 0.045))):
            self.box(put(*a), put(*b), 3)
        if paper:  # a lattice of thin laths before the paper
            for k in range(1, 5):
                self.box(put(-s + wide * k / 5 - 0.012, 0.03, -t), put(-s + wide * k / 5 + 0.012, 0.055, t), 3)
            for k in range(1, 6):
                self.box(put(-s, 0.03, -t + tall * k / 6 - 0.012), put(s, 0.055, -t + tall * k / 6 + 0.012), 3)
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


def straw():
    """A thatch of reeds a man's arm thick, cut off square at the eaves, grey and mossed on its face."""
    p = w.Paint("thatch")
    at = p.node("ShaderNodeTexCoord").outputs["Object"]
    stalks = p.node("ShaderNodeTexNoise", p.node("ShaderNodeMapping", at, None, None, (16, 16, 3)).outputs[0], None, 1.0, 6.0, 0.75).outputs[0]
    stain = p.node("ShaderNodeTexNoise", at, None, 0.7, 6.0, 0.65).outputs[0]
    c = p.mix(p.ramp(stalks, (0.30, 0.0), (0.72, 1.0)), (0.050, 0.038, 0.025), (0.330, 0.262, 0.175))
    # laid course upon course: cut across, it shows them all
    course = p.node("ShaderNodeTexNoise", p.node("ShaderNodeMapping", at, None, None, (0.25, 1.6, 9.0)).outputs[0], None, 1.0, 4.0, 0.7).outputs[0]
    lies = p.sum("ABSOLUTE", p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Normal"]).outputs[2])
    cut = p.ramp(lies, (0.18, 1.0), (0.36, 0.0))  # on the face only the reeds themselves, running down it, bleached and mossed
    c = p.mix(p.sum("MULTIPLY", cut, p.ramp(course, (0.40, 0.75), (0.56, 0.0))), c, (0.050, 0.038, 0.027))
    c = p.mix(p.sum("MULTIPLY", 0.6, p.sum("SUBTRACT", 1.0, cut)), c, (0.135, 0.110, 0.082))
    p.set(Base_Color=p.mix(p.ramp(stain, (0.45, 0.0), (0.75, 0.5)), c, (0.085, 0.090, 0.050)), Roughness=0.95, Normal=p.bump(p.sum("ADD", stalks, p.sum("MULTIPLY", cut, course)), 0.09, 1.0))
    return p.m


def thatched(name, seed, materials, long=13.0, broad=9.0, low=2.9, pitch=58, snow=0.45, floors=3, holds=1.0):
    """A farmhouse as in the snow country of Honshu: low dark walls with white panels, and over them a roof of thatch as steep as
    hands in prayer, whose gables hold two or three storeys of paper windows. Its ridge runs along x. Slot 6: the thatch.
    `holds`: how well snow stays on the roof; at 3 none has slid. A flatter pitch and no floors make a barn or a storehouse."""
    h = House(seed)
    r = h.r
    a, b, start = long / 2, broad / 2, 0.55
    t = math.tan(math.radians(pitch))
    top = start + low
    h.box((-a, -b, -2.5), (a, b, start), 1)
    h.box((-a, -b, start), (a, b, top), 1)
    for side in (-1, 1):  # posts, rails, and boards between some of them
        for x in np.linspace(-a, a, int(long / 1.5) + 1):
            h.box((x - 0.09, side * b, start - 0.2), (x + 0.09, side * (b + 0.05), top), 0)
            if r.uniform() < 0.55 and x < a - 1:
                for k in range(6):
                    h.box((x + 0.10 + 0.22 * k, side * (b + 0.01), start), (x + 0.30 + 0.22 * k, side * (b + 0.035 + r.uniform(0, 0.01)), start + low * 0.98), 0)
            elif x < a - 1:
                h.window(x + 0.75, side * b, start + low * 0.52, r.uniform(0.9, 1.25), 1.45, 0, False, True)
        for y in np.linspace(-b, b, int(broad / 1.5) + 1):
            h.box((side * a, y - 0.09, start - 0.2), (side * (a + 0.05), y + 0.09, top), 0)
        for y in np.linspace(-b + 1.3, b - 1.3, 4):
            h.window(side * a, y, start + low * 0.52, 1.1, r.uniform(1.2, 1.5), 1, False, True)
        for z in (start + 0.03, start + low * 0.93):
            h.box((-a, side * b, z), (a, side * (b + 0.06), z + 0.14), 0)
            h.box((side * a, -b, z), (side * (a + 0.06), b, z + 0.14), 0)
    ridge = top + b * t
    for side in (-1, 1):  # the gable, set back under the thatch: boards, and paper windows storey over storey
        y = -b
        while y < b:
            wide = min(r.uniform(0.18, 0.30), b - y)
            h.box((side * (a - 0.3), y + 0.006, top), (side * (a - 0.26 + r.uniform(0, 0.012)), y + wide - 0.006, top + (b - abs(y + wide / 2)) * t), 0)
            y += wide + 1e-6
        for k in range(floors):
            z = top + 1.05 + k * (b * t - 1.6) / floors
            half = (b - (z + 0.6 - top) / t) - 0.5
            for y in np.arange(-half + 0.55, half, 1.25):
                if r.uniform() < 0.8:
                    h.window(side * (a - 0.26), y + r.normal(0, 0.1), z, r.uniform(0.7, 1.05), r.uniform(0.75, 1.05), 1, False, True)
            h.box((side * (a - 0.3), -half - 0.5, z - 0.72), (side * (a + 0.1), half + 0.5, z - 0.62), 0)
    # the thatch: two thick slabs that lean on each other, a little hollow in their faces, frayed at the edge
    over, eave, thick = 0.75, 0.85, 0.95
    n, m = 60, 40
    for side in (-1, 1):
        x, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(0, 1, m), indexing="ij")
        out = v * (b + eave)
        X = x * (a + over + 0.25 * (1 - v))
        sag = 0.16 * np.sin(np.pi * v) + 0.05 * w.lay(swell, X + seed, out * 2, 5.0)
        up = ridge + thick / math.cos(math.radians(pitch)) - out * t - sag
        down = ridge - out * t - 0.10 * w.lay(swell, X * 3 + seed, out * 3 + 50 * side, 4.0)  # frayed
        i = np.arange(n * m).reshape(n, m)
        f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
        f = f if side < 0 else f[:, ::-1]
        h.quads(np.stack([X, side * out, up], -1).reshape(-1, 3), f, 6, 0.5)
        h.quads(np.stack([X, side * out, down], -1).reshape(-1, 3), f[:, ::-1], 6, 0.5)
        for e in (0, n - 1):  # the square cut at the gables
            q = np.concatenate([np.stack([X[e], side * out[e], up[e]], -1), np.stack([X[e], side * out[e], down[e]], -1)])
            h.quads(q, [(k, k + 1, m + k + 1, m + k) for k in range(m - 1)], 6, 0.5)
        q = np.concatenate([np.stack([X[:, -1], side * out[:, -1], up[:, -1]], -1), np.stack([X[:, -1], side * out[:, -1], down[:, -1]], -1)])
        h.quads(q, [(k, k + 1, n + k + 1, n + k) for k in range(n - 1)], 6, 0.5)
    # and the snow on it: deep over the ridge, thinner down the steep, gone in patches where it has slid
    n, m = 120, 110
    x, y = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m), indexing="ij")
    X, Y = x * (a + over + 0.42), y * (b + eave + 0.26)
    v = np.abs(Y) / (b + eave)
    base = ridge + thick / math.cos(math.radians(pitch)) - np.sqrt(Y**2 + 0.12) * t - 0.16 * np.sin(np.pi * np.clip(v, 0, 1)) - 0.05 * w.lay(swell, X + seed, np.abs(Y) * 2, 5.0)
    edge = np.minimum((a + over + 0.42) - np.abs(X), (b + eave + 0.26) - np.abs(Y))
    lump = w.lay(swell, X + 31 * seed, Y * 2 + 17 * seed, 14, 0.0) * 1.0 + 0.30 * w.lay(swell, X + 5 * seed, Y * 2, 5.5, 0.0) + 0.05 * w.lay(swell, X, Y * 2 + 9 * seed, 1.8, 0.0)
    slid = np.clip((w.lay(swell, X + 13 * seed, Y * 0.4 + 7 * seed, 19, 0.0) + r.uniform(-0.10, 0.10)) * 6 + holds + 1.6 * w.lay(swell, X + seed, Y + 3, 4.2, 0.0) + 1.0 * w.lay(swell, X * 2, Y * 2, 2.6, 0.0), 0, 1)
    deep = snow / math.cos(math.radians(pitch)) * (0.72 + 0.45 * np.exp(-((v / 0.12) ** 2)) + 0.38 * lump) * np.sqrt(np.clip(1 - (1 - np.clip(edge / (snow * 0.8), 0, 1)) ** 2, 0, 1)) * (1 - (1 - slid) * np.clip((v - 0.34 - 0.34 * w.lay(swell, X * 1.3 + 3 * seed, Y * 0.5, 6.0, 0.0)) / 0.10, 0, 1))
    i = np.arange(n * m).reshape(n, m)
    h.quads(np.stack([X, Y, base + deep - 0.12], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4), 5, 0.5)
    # a hundred winters: the ridge hangs a little in the middle, and the whole roof leans its own way
    hang, askew = r.uniform(0.10, 0.45), r.normal(0, 0.10)
    for q, m_ in zip(h.v, h.m):
        if m_[0] in (5, 6) and len(q) > 300:
            q[:, 2] += askew * q[:, 0] / a - hang * np.clip(1 - (q[:, 0] / a) ** 2, 0, 1)
    print(name, h.n, "points", flush=True)
    return h.object(name, materials)


def yard(name, seed, materials, long, broad, low=2.9, lives=True):
    """What a hand put there, which tells how large a farmhouse is: a door with a little roof and steps, split wood stacked
    along the wall, a ladder, a snow shovel, persimmons drying on strings. In the house's own frame; the gable at -x is its front.
    Slots: 0 grey wood, 1 split wood, 2 paper lantern, 3 persimmons, 4 the pane, 5 snow. `lives`: someone does (not in a barn)."""
    h = House(seed)
    r = h.r
    a, b, start = long / 2, broad / 2, 0.55
    roofed, out_, half = lives and r.uniform() < 0.6, r.uniform(1.1, 1.9), r.uniform(0.95, 1.7)  # the little roof
    f = -a - 0.05
    # the door, half paper, its small roof on two posts, and three steps down into the snow
    h.box((f - 0.05, -0.62, start), (f, 0.62, start + 1.95), 0)
    h.quads([(f - 0.055, -0.5, start + 0.85), (f - 0.055, 0.5, start + 0.85), (f - 0.055, 0.5, start + 1.8), (f - 0.055, -0.5, start + 1.8)], [(0, 1, 2, 3)], 4, None, np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)]))
    for k in range(6):
        h.box((f - 0.08, -0.5 + 0.2 * k - 0.012, start + 0.85), (f - 0.055, -0.5 + 0.2 * k + 0.012, start + 1.8), 0)
    for k in range(4):
        h.box((f - 0.08, -0.5, start + 0.85 + 0.31 * k), (f - 0.055, 0.5, start + 0.875 + 0.31 * k), 0)
    for side in (-1, 1) if roofed else ():
        h.box((f - out_ + 0.3, side * (half - 0.4) - 0.05, -1.0), (f - out_ + 0.4, side * (half - 0.4) + 0.05, start + 2.0), 0)
    n = 14
    x, y = np.meshgrid(np.linspace(-out_, 0.05, n), np.linspace(-half, half, n), indexing="ij")
    fall = start + 2.0 + 0.42 * (x + out_)
    i = np.arange(n * n).reshape(n, n)
    q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    rim = np.minimum(np.minimum(x + out_, half - np.abs(y)) / 0.28, 1)
    if roofed:
        h.quads(np.stack([f + x, y, fall], -1).reshape(-1, 3), q, 0, 0.4)
        h.quads(np.stack([f + x, y, fall + 0.03 + (0.30 + 0.07 * w.lay(swell, x + seed, y, 3.0)) * np.sqrt(1 - (1 - np.clip(rim, 0, 1)) ** 2)], -1).reshape(-1, 3), q, 5, 0.5)
        h.box((f - out_, -half, start + 1.92), (f - out_ + 0.05, half, start + 2.03), 0)
    for k in range(4):
        h.box((f - 0.30 * (k + 1), -0.7, -1.0), (f - 0.30 * k, 0.7, start - 0.02 - 0.17 * k), 0)
        h.box((f - 0.30 * (k + 1), -0.68, start - 0.02 - 0.17 * k), (f - 0.30 * k - 0.02, -0.68 + r.uniform(0.3, 0.5), start + 0.05 - 0.17 * k), 5)
    if roofed and r.uniform() < 0.6:  # a paper lantern under it
        h.box((f - 1.0, 0.58, start + 1.45), (f - 0.76, 0.82, start + 1.82), 2)
    # split wood, dry under the eaves, its pale ends to us, on both long sides toward the front
    turn = np.linspace(0, math.tau, 7)[:-1]
    for side in ((-1, 1), (-1,), (1,), ())[int(r.integers(0, 4))]:
        wide, high, x0 = r.uniform(1.6, 5.5), r.uniform(0.7, 1.6), -a + r.uniform(0.2, 0.35 * long)
        for k, z in enumerate(np.arange(0.35, 0.35 + high, 0.135)):
            for x in np.arange(x0 + 0.075 * (k % 2), x0 + wide - 0.05 * k * r.uniform(), 0.155):
                size, out = r.uniform(0.060, 0.082) * r.uniform(0.85, 1.12, 6), b + r.uniform(0.44, 0.52)
                c = np.stack([x + size * np.cos(turn + k), 0 * turn, z + size * np.sin(turn + k)], -1)
                ends = np.concatenate([c + [0, side * out, 0], c + [0, side * (b + 0.08), 0]])
                j = np.arange(6)
                h.quads(ends[:6], [(0, 1, 2, 3), (0, 3, 4, 5)], 1)
                h.quads(ends, np.stack([j, (j + 1) % 6, 6 + (j + 1) % 6, 6 + j], -1), 0)
        h.box((x0 - 0.1, side * (b + 0.05), 0.35 + high + 0.02), (x0 + wide + 0.05, side * (b + 0.58), 0.35 + high + 0.07), 0)
        h.box((x0 - 0.1, side * (b + 0.32), 0.35 + high + 0.07), (x0 + wide + 0.05, side * (b + 0.58), 0.35 + high + r.uniform(0.12, 0.2)), 5)
    # a ladder up to the first loft, and a shovel left beside the door
    if r.uniform() < 0.6:
        y0, tall = r.choice((-1, 1)) * b * 0.62, r.uniform(4.0, 5.0)
        lean = lambda z: f - 0.10 - 0.9 * (1 - z / tall)  # noqa: E731
        for y in (y0 - 0.21, y0 + 0.21):
            q = [(lean(z) + d, y + e, z) for z in (-0.3, tall) for d, e in ((-0.03, -0.03), (0.03, -0.03), (0.03, 0.03), (-0.03, 0.03))]
            h.quads(q, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], 0)
        for z in np.arange(0.2, tall - 0.1, 0.32):
            h.box((lean(z) - 0.02, y0 - 0.21, z - 0.02), (lean(z) + 0.02, y0 + 0.21, z + 0.02), 0)
    h.box((f - 0.22, -1.33, 0.1), (f - 0.19, -1.30, 1.65), 1)
    h.box((f - 0.24, -1.48, -0.1), (f - 0.17, -1.15, 0.38), 0)
    # what was built on later: a lean-to along one side, a stovepipe through the roof
    if r.uniform() < 0.75:
        side, deep, tall = r.choice((-1, 1)), r.uniform(1.8, 3.4), r.uniform(1.9, 2.5)
        x0 = r.uniform(-a + 0.4, 0.1 * a)
        x1 = min(x0 + r.uniform(0.35, 0.9) * long, a - 0.2)
        h.box((x0, side * (b - 0.1), -1.5), (x1, side * (b + deep), tall - 0.35), 0)
        for x in np.arange(x0, x1, r.uniform(0.5, 1.1)):
            h.box((x, side * (b + deep), -1.0), (x + 0.09, side * (b + deep + 0.05), tall - 0.35), 1)
        if r.uniform() < 0.7:
            h.window((x0 + x1) / 2, side * (b + deep), 1.15, 0.9, 0.8, 0, False, False)
        x, y = np.meshgrid(np.linspace(x0 - 0.35, x1 + 0.35, 24), np.linspace(-0.2, deep + 0.5, 16), indexing="ij")
        i = np.arange(24 * 16).reshape(24, 16)
        q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
        roof = tall + 0.65 - 0.42 * y
        rim = np.clip(np.minimum(np.minimum(x - x.min(), x.max() - x), y.max() - y) / 0.35, 0, 1)
        h.quads(np.stack([x, side * (b + y), roof], -1).reshape(-1, 3), q, 0, 0.3)
        h.quads(np.stack([x, side * (b + y), roof + 0.04 + (0.42 + 0.14 * w.lay(swell, x + seed, y, 5.0)) * np.sqrt(1 - (1 - rim) ** 2)], -1).reshape(-1, 3), q, 5, 0.5)
    if lives:
        x, y, up = r.uniform(-0.5, 0.5) * a, r.choice((-1, 1)) * r.uniform(0.25, 0.5) * b, start + low + b * 1.25 + r.uniform(0.9, 1.7)
        h.box((x - 0.13, y - 0.13, start + low), (x + 0.13, y + 0.13, up), 0)
        h.box((x - 0.24, y - 0.24, up + 0.12), (x + 0.24, y + 0.24, up + 0.16), 0)
        h.box((x - 0.22, y - 0.22, up + 0.16), (x + 0.22, y + 0.22, up + 0.34), 5)
        PIPES[name] = (x, y, up)
    # persimmons, peeled and strung in autumn, still hang under the first floor's beam
    if lives and r.uniform() < 0.45:
        z0 = start + low + 0.10
        y1, y2 = sorted(r.uniform(-0.85, 0.85, 2) * b)
        y2 = max(y2, y1 + 1.4)
        h.box((f - 0.16, y1 - 0.1, z0), (f - 0.12, y2 + 0.1, z0 + 0.04), 0)
        for y in np.arange(y1, y2, 0.17):
            for k in range(int(r.integers(5, 9))):
                c, s = np.array([f - 0.14, y + r.normal(0, 0.008), z0 - 0.10 - 0.125 * k]), r.uniform(0.036, 0.047)
                v = [c + s * np.array(d) for d in ((1, 0, 0.3), (0, 1, 0.3), (-1, 0, 0.3), (0, -1, 0.3), (0.55, 0, -0.9), (0, 0.55, -0.9), (-0.55, 0, -0.9), (0, -0.55, -0.9))]
                h.quads(v, [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0), (4, 7, 6, 5)], 3)
    return h.object(name, materials)
