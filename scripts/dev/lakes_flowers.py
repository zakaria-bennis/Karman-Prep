"""Wild flowers of lake shores that nobody has scanned yet, modelled petal by petal at their true size: lupin and paintbrush.
Each returns a few plants to scatter, standing on z = 0, in metres, grown once and turned and sized by the scatter.
"""
import importlib

import bpy
import numpy as np

lakes = importlib.import_module("lakes-kit")


class Heap:
    """Small curved sheets, each a grid of points with a colour on every point, gathered into one plant."""

    def __init__(self, seed):
        self.r, self.co, self.colour, self.faces, self.n = np.random.default_rng(seed), [], [], [], 0

    def add(self, points, colour):
        rows, cols = points.shape[:2]
        i = np.arange(rows * cols).reshape(rows, cols) + self.n
        self.faces.append(np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4))
        self.co.append(points.reshape(-1, 3))
        self.colour.append(np.broadcast_to(colour, points.shape).reshape(-1, 3))
        self.n += rows * cols

    def blade(self, foot, out, up, long, wide, colour, tip=None, droop=0.0, fold=0.25, blunt=1.0, rows=5):
        """A leaf or petal from `foot` along `out`; `up` is the side it shows. `droop` bends it down, `fold` along its rib."""
        out, up = out / np.linalg.norm(out), up / np.linalg.norm(up)
        side = np.cross(out, up)
        up = np.cross(side, out)
        t, s = np.meshgrid(np.linspace(0, 1, rows), (-1, 0, 1), indexing="ij")
        w = wide / 2 * np.sin(np.pi * np.clip(t**blunt * 0.93 + 0.05, 0, 1)) ** 0.8
        p = foot + (t * long)[..., None] * out + (s * w)[..., None] * side + (np.abs(s) * w * fold * 2 - droop * long * t * t)[..., None] * up
        c = np.array(colour) + (np.array(colour if tip is None else tip) - colour) * (t**1.5)[..., None]
        self.add(p, np.clip(c * self.r.uniform(0.82, 1.18), 0, 1))

    def stalk(self, points, thick, colour, sides=5):
        points = np.asarray(points, float)
        a = np.linspace(0, 2 * np.pi, sides + 1)
        ring = np.stack([np.cos(a), np.sin(a), np.zeros_like(a)], -1)
        taper = np.linspace(1, 0.6, len(points))[:, None, None]
        self.add(points[:, None] + ring[None] * thick / 2 * taper, np.array(colour, float))

    def plant(self, name):
        co, faces = np.concatenate(self.co).astype("f4"), np.concatenate(self.faces).astype("i4")
        m = bpy.data.meshes.new(name)
        m.vertices.add(len(co))
        m.vertices.foreach_set("co", co.ravel())
        m.loops.add(faces.size)
        m.loops.foreach_set("vertex_index", faces.ravel())
        m.polygons.add(len(faces))
        m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
        m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
        c = np.concatenate([np.concatenate(self.colour), np.ones((len(co), 1))], 1).astype("f4")
        m.attributes.new("own", "FLOAT_COLOR", "POINT").data.foreach_set("color", c.ravel())
        m.update(calc_edges=True)
        m.materials.append(petals())
        return bpy.data.objects.new(name, m)


_PETALS = []


def petals():
    """Thin living tissue: half of the light goes through it. No two plants have quite one colour."""
    if not _PETALS:
        p = lakes.Paint("petals")
        own = p.node("ShaderNodeAttribute", attribute_name="own").outputs["Color"]
        one = p.node("ShaderNodeObjectInfo").outputs["Random"]
        other = p.sum("FRACT", p.sum("MULTIPLY", one, 7.31))
        own = p.node("ShaderNodeHueSaturation", p.ramp(one, (0.0, 0.484), (1.0, 0.518)), p.ramp(other, (0.0, 0.66), (1.0, 1.0)), p.sum("ADD", 0.76, p.sum("MULTIPLY", p.sum("FRACT", p.sum("MULTIPLY", one, 13.7)), 0.50)), 1.0, own).outputs[0]
        p.put(own, p.body.inputs["Base Color"])
        p.body.inputs["Roughness"].default_value = 0.62
        p.body.inputs["Specular IOR Level"].default_value = 0.25
        through = p.node("ShaderNodeBsdfTranslucent", own)
        both = p.node("ShaderNodeMixShader", 0.42, p.body.outputs[0], through.outputs[0])
        p.put(both.outputs[0], next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
        _PETALS.append(p.m)
    return _PETALS[0]


def way(turn, lift):
    return np.array([np.cos(turn) * np.cos(lift), np.sin(turn) * np.cos(lift), np.sin(lift)])


UP = np.array([0.0, 0.0, 1.0])
GREEN, DUSTY = (0.075, 0.135, 0.032), (0.115, 0.170, 0.070)
#: (the standing petal, its patch, the wings): true lupin colours, blue-violet first
BLUE, VIOLET, ROSE, CREAM = ((0.135, 0.085, 0.50), (0.62, 0.56, 0.78), (0.100, 0.075, 0.52)), ((0.25, 0.075, 0.42), (0.70, 0.52, 0.72), (0.19, 0.06, 0.42)), ((0.62, 0.15, 0.32), (0.86, 0.66, 0.68), (0.55, 0.10, 0.28)), ((0.80, 0.70, 0.44), (0.86, 0.80, 0.55), (0.78, 0.66, 0.36))


def lupin(name, hues, seed, high=0.75, spikes=3, age=0.0):
    """A clump of lupin: hand-shaped leaves below, and spikes whose whorls open from the bottom up. `age`: how far each spike has
    gone over: its lowest whorls turn brown, then to green pods."""
    h = Heap(seed)
    r = h.r
    for _ in range(int(16 * spikes / 3 + 6)):  # the leaves
        turn, reach = r.uniform(0, 2 * np.pi), r.uniform(0.05, 0.24)
        top = np.array([np.cos(turn) * reach, np.sin(turn) * reach, high * r.uniform(0.22, 0.55)])
        h.stalk([top * (0.12, 0.12, 0), top * (0.45, 0.45, 0.6), top], 0.0035, GREEN)
        lean = way(turn, r.uniform(0.9, 1.4))
        for k, a in enumerate(np.linspace(0, 2 * np.pi, r.integers(8, 11), endpoint=False)):
            flat = np.cross(lean, way(turn + 1.3, 0.1))
            flat /= np.linalg.norm(flat)
            out = flat * np.cos(a) + np.cross(lean, flat) * np.sin(a) + lean * 0.38
            h.blade(top, out, lean, r.uniform(0.050, 0.075), 0.015, GREEN, DUSTY, droop=0.12, fold=0.5, blunt=0.75, rows=4)
    for spike in range(spikes):
        turn, reach = r.uniform(0, 2 * np.pi) if spike else 0.3, 0.02 + 0.09 * spike / max(spikes - 1, 1)
        tall, lean = high * r.uniform(0.62, 1.12), r.uniform(0.02, 0.36)
        over, crook = np.clip(age + r.normal(0, 0.12), 0, 0.75) * (age > 0), r.normal(0, 0.05, 2)
        bend = lambda t, turn=turn, reach=reach, lean=lean, tall=tall, crook=crook: np.array([np.cos(turn) * (reach + lean * t**1.8) + crook[0] * np.sin(4 * t), np.sin(turn) * (reach + lean * t**1.8) + crook[1] * np.sin(4 * t), tall * (t - 0.25 * lean * t**3)])  # noqa: E731
        h.stalk([bend(t) for t in np.linspace(0, 0.985, 9)], 0.0065, GREEN, 6)
        flag, eye, wing = (np.array(c) for c in hues[spike % len(hues)])
        # every spike has its own strength of colour, and its older whorls turn paler and rosier
        faint, rosy = r.uniform(0.0, 0.42), np.array((0.62, 0.40, 0.66))
        start, count = r.uniform(0.46, 0.66), int(r.integers(13, 23))
        for k in range(count):
            t = k / (count - 1)
            open_, at = np.clip((0.92 - t) * 2.6, 0, 1), bend(start + (1 - start) * t**0.92)
            worn = np.clip(faint + 0.40 * (1 - t) ** 2, 0, 0.7)
            size = 0.0155 * (0.30 + 0.70 * open_) * r.uniform(0.86, 1.12)
            if t < over:  # gone over: a few brown rags, and pods standing off the stem
                for _ in range(int(r.integers(2, 6))):
                    out = way(r.uniform(0, 6.3), r.uniform(0.3, 1.0))
                    ripe = t < over - 0.18
                    h.blade(at + out * 0.004, out, UP, r.uniform(0.020, 0.032) if ripe else 0.012, 0.007, (0.12, 0.15, 0.06) if ripe else (0.20, 0.12, 0.10), droop=0.15, fold=0.5, rows=4)
                continue
            petals_here = 7 if t < 0.85 else 5
            for j in range(petals_here):
                if r.random() < 0.10:  # not every flower is there
                    continue
                a = 2 * np.pi * (j + 0.5 * (k % 2)) / petals_here + r.normal(0, 0.12)
                out = way(a, 0.25 + 0.9 * (1 - open_) + r.normal(0, 0.1))
                foot = at + out * (0.004 + 0.006 * open_)
                young = (1 - open_) * 0.55
                shade = lambda c, young=young, worn=worn: (c + (rosy - c) * worn) * (1 - young) + np.array((0.12, 0.17, 0.09)) * young  # noqa: E731
                # wings: a closed pouch, held forward; the flag stands up behind it, folded back at its sides
                side = np.cross(out, UP)
                for s in (-1, 1):
                    h.blade(foot + side * s * size * 0.10, out + side * s * 0.10 - UP * 0.05, side * s + UP * 0.45, size * 1.05, size * 0.74, shade(wing), droop=0.12, fold=0.3, blunt=0.8, rows=4)
                if open_ > 0.15:
                    h.blade(foot, UP * (0.95 if open_ > 0.6 else 0.6) + out * 0.42, out, size * 1.05, size * 1.0, shade(eye), shade(flag), droop=-0.22 * 0 + 0.18, fold=-0.42, blunt=0.75, rows=5)
    return h.plant(name)


def paintbrush(name, seed, red=(0.62, 0.030, 0.018), high=0.34, stems=4):
    """Paintbrush: narrow leaves up its stems, and a head of scarlet bracts that hide the green flowers."""
    h = Heap(seed)
    r = h.r
    for stem in range(stems):
        turn, tall = r.uniform(0, 2 * np.pi), high * r.uniform(0.7, 1.1)
        base, lean = way(turn, 0) * 0.018 * stem, way(turn, 0) * r.uniform(0.01, 0.06)
        spot = lambda t, base=base, lean=lean, tall=tall: base + lean * t + UP * tall * t  # noqa: E731
        h.stalk([spot(t) for t in np.linspace(0, 0.95, 6)], 0.0032, (0.10, 0.06, 0.03))
        for k in range(15):
            t, a = 0.05 + 0.68 * k / 14, k * 2.4 + r.normal(0, 0.2)
            h.blade(spot(t), way(a, r.uniform(0.5, 1.0)), way(a, -0.6) * -1, r.uniform(0.030, 0.046), 0.0062, GREEN, (0.10, 0.12, 0.05), droop=0.15, blunt=0.7, rows=4)
        for k in range(34):
            t, a = k / 33, k * 2.4 + r.normal(0, 0.2)
            lift, long = 0.55 + 0.75 * t, 0.026 * (1 - 0.35 * t)
            foot = spot(0.74 + 0.24 * t)
            for split, w in ((-0.42, 0.62), (0.0, 1.0), (0.42, 0.62)):  # each bract has three fingers
                h.blade(foot, way(a + split * (1 - 0.5 * t), lift), way(a, lift + 1.4), long * (0.80 + 0.2 * w), 0.0072 * w, (0.16, 0.10, 0.03), red, droop=0.10, fold=0.35, blunt=1.25, rows=4)
    return h.plant(name)


def lupins(*hues, seed=7, high=0.75, old=False):
    """Several clumps of lupin, one for each colour given and twice for the first. `old`: with others that are fading."""
    hues = hues or (BLUE,)
    first = [lupin(f"lupin_{k}", (c, c, c), seed + k, high * f, n) for k, (c, f, n) in enumerate(zip((*hues, hues[0]), (1.0, 0.92, 1.06, 0.86, 0.95, 1.0), (3, 4, 2, 3, 2, 5)))]
    if not old:
        return first
    # and again as many that are past their best, some of them long
    return first + [lupin(f"lupin_{k + len(first)}", (c, c, c), seed + 40 + k, high * f, n, a) for k, (c, f, n, a) in enumerate(zip((*hues, hues[0]), (0.92, 1.08, 0.80, 1.0, 0.72, 1.1), (4, 2, 3, 5, 3, 2), (0.25, 0.45, 0.15, 0.60, 0.30, 0.20)))]


def paintbrushes(seed=30):
    return [paintbrush(f"paintbrush_{k}", seed + k, red, stems=n) for k, (red, n) in enumerate((((0.62, 0.030, 0.018), 5), ((0.70, 0.075, 0.020), 3), ((0.52, 0.020, 0.030), 4)))]
