"""Plants of warm waters that nobody has scanned, modelled at their true size: the giant water lily with its flower, palms, and
the big-leaved plants of a rainforest shore. Each returns a few to scatter, standing on z = 0, in metres."""
import importlib

import numpy as np

lakes = importlib.import_module("lakes-kit")
import lakes_flowers as flowers  # noqa: E402

Heap, way, UP = flowers.Heap, flowers.way, flowers.UP


def pad_skin():
    """The top of a lily leaf: taut quilted skin with a wet shine, the ribs paler, here and there bitten and brown."""
    p = lakes.Paint("lily leaf")
    own = p.node("ShaderNodeAttribute", attribute_name="own").outputs["Color"]
    at = p.node("ShaderNodeTexCoord").outputs["Object"]
    cells = p.node("ShaderNodeTexVoronoi", at, None, 26.0, feature="DISTANCE_TO_EDGE").outputs[0]
    quilt = p.ramp(cells, (0.0, 0.0), (0.16, 1.0))
    stain = p.node("ShaderNodeTexNoise", at, None, 3.4, 8.0, 0.66).outputs[0]
    c = p.mix(p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, quilt), 0.32), own, (0.30, 0.33, 0.14, 1))
    c = p.mix(p.ramp(stain, (0.57, 0.0), (0.67, 0.80)), c, (0.085, 0.060, 0.026, 1))
    c = p.mix(1.0, c, p.ramp(stain, (0.30, 0.72), (0.60, 1.12)), "MULTIPLY")
    p.put(c, p.body.inputs["Base Color"])
    p.put(p.ramp(stain, (0.35, 0.24), (0.65, 0.50)), p.body.inputs["Roughness"])
    p.body.inputs["Specular IOR Level"].default_value = 0.45
    b = p.node("ShaderNodeBump")
    b.inputs["Distance"].default_value, b.inputs["Strength"].default_value = 0.010, 0.70
    p.put(p.sum("ADD", quilt, p.sum("MULTIPLY", stain, 0.6)), b.inputs["Height"])
    p.put(b.outputs[0], p.body.inputs["Normal"])
    through = p.node("ShaderNodeBsdfTranslucent", c)
    p.put(p.node("ShaderNodeMixShader", 0.22, p.body.outputs[0], through.outputs[0]).outputs[0], next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
    return p.m


def pad(name, seed, skin, rim=0.085, young=0.0):
    """A leaf of the giant lily, one metre in radius: flat on the water, its edge turned up like a tray's, cleft at both ends, with
    the red spiny underside showing on the outside. `young`: how much of it is still red and curled."""
    r = np.random.default_rng(seed)
    around, out = 220, np.concatenate([np.linspace(0, 0.90, 46), np.linspace(0.912, 1.0, 9), np.full(9, 1.0)])
    a, _ = np.meshgrid(np.linspace(0, 2 * np.pi, around), out)
    lift = np.concatenate([np.zeros(46), np.linspace(0.02, 1, 9) ** 1.7, np.linspace(1, 0.0, 9)])[:, None]
    wave = sum(r.normal(0, 0.012) * np.cos(k * a + r.uniform(0, 6.3)) for k in range(2, 9))
    cleft = np.exp(-(((a + np.pi) % (2 * np.pi) - np.pi) / 0.045) ** 2) * 0.11 + np.exp(-((a - np.pi) / 0.035) ** 2) * 0.05
    frill = 1 + 0.10 * np.cos(a * 47 + r.uniform(0, 6)) + 0.16 * np.sin(a * 5 + r.uniform(0, 6)) + 0.07 * np.cos(a * 113)
    outer = np.arange(len(out))[:, None] >= 55
    rad = out[:, None] * (1 + wave) * (1 - cleft * out[:, None] ** 3) + lift * (0.012 + 0.03 * young * -1) + outer * 0.010
    ribs = np.exp(-((np.sin(a * 11) / 0.16) ** 2)) * np.clip(out[:, None] * 3, 0, 1) * 0.0035 * ~outer
    swell = 0.006 * np.cos(2 * a + r.uniform(0, 6)) * out[:, None] ** 2
    z = 0.014 + swell - ribs + lift * rim * frill * (1 - 0.7 * np.clip(cleft / 0.11, 0, 1)) - outer * (1 - lift) * 0.02
    x, y = rad * np.cos(a), rad * np.sin(a)
    green = np.array((0.150, 0.195, 0.062)) * (1 - young) + np.array((0.17, 0.12, 0.035)) * young
    pale, red = np.array((0.235, 0.265, 0.095)), np.array((0.165, 0.060, 0.045))
    c = green + (pale - green) * (np.exp(-out[:, None] / 0.12) * 0.7 + 0.35 * np.clip(lift, 0, 1) * ~outer)[..., None]
    c = np.where(outer[..., None], red * r.uniform(0.75, 1.3) + np.array((0.06, 0.09, 0.02)) * (0.5 + 0.5 * np.sin(a * 23))[..., None], c)
    h = Heap(seed)
    h.add(np.stack([x, y, z], -1), np.clip(c * r.uniform(0.85, 1.15), 0, 1))
    o = h.plant(name)
    o.data.materials.clear()
    o.data.materials.append(skin)
    return o


def pads(seed=5):
    skin = pad_skin()
    return [pad(f"pad_{k}", seed + k, skin, rim, young) for k, (rim, young) in enumerate(((0.085, 0.0), (0.105, 0.0), (0.070, 0.1), (0.120, 0.05), (0.095, 0.0), (0.150, 0.75)))]


def bloom(name, seed, pink=0.0):
    """Its flower, a hand and a half wide: white in the first night, rose in the second."""
    h = Heap(seed)
    r = h.r
    for ring, (n, lift, long, wide) in enumerate(((9, 0.12, 0.150, 0.060), (12, 0.36, 0.140, 0.055), (13, 0.66, 0.122, 0.048), (12, 0.98, 0.100, 0.040), (10, 1.28, 0.075, 0.030))):
        for k in range(n):
            a = 2 * np.pi * (k + 0.5 * ring) / n + r.normal(0, 0.07)
            white, rose = np.array((0.80, 0.78, 0.72)), np.array((0.74, 0.24, 0.36))
            c = white + (rose - white) * np.clip(pink + 0.12 * ring * pink, 0, 1)
            h.blade(way(a, 0) * 0.012 * (5 - ring) + UP * 0.10, way(a, lift + r.normal(0, 0.06)), way(a, lift + 1.4), long, wide, c * 0.92, c, droop=-0.22, fold=-0.30, blunt=0.85, rows=6)
    for k in range(5):  # the green sepals under it
        a = 2 * np.pi * k / 5
        h.blade(UP * 0.095, way(a, -0.05), way(a, 1.5), 0.13, 0.055, (0.16, 0.10, 0.04), (0.11, 0.13, 0.04), droop=0.1, fold=-0.2, rows=5)
    h.stalk([(0, 0, -0.3), (0.004, 0, 0.0), (0, 0, 0.10)], 0.022, (0.13, 0.09, 0.03), 7)
    return h.plant(name)


def palm(name, seed, tall=11.0, fronds=15, long=2.9, clump=1, green=(0.062, 0.098, 0.032)):
    """A slender forest palm: ringed gray stem, a green sleeve, and arching feathered leaves; `clump` stems from one foot."""
    h = Heap(seed)
    r = h.r
    for stem in range(clump):
        turn, high = r.uniform(0, 6.3), tall * (1 if stem == 0 else r.uniform(0.5, 0.95))
        lean, foot = way(turn, 0) * r.uniform(0.02, 0.10) * high, way(turn, 0) * 0.35 * (stem > 0)
        spot = lambda t, lean=lean, foot=foot, high=high: foot + lean * t**1.7 + UP * high * t  # noqa: E731
        h.stalk([spot(t) for t in np.linspace(0, 0.93, 14)], 0.15, (0.17, 0.155, 0.13), 9)
        h.stalk([spot(t) for t in np.linspace(0.92, 1.0, 4)], 0.13, (0.11, 0.16, 0.045), 9)
        top = spot(1.0)
        for k in range(fronds):
            a, up = k * 2.4 + r.normal(0, 0.15), np.interp(k, [0, fronds - 1], [1.35, -0.25]) + r.normal(0, 0.08)
            out, size, bend = way(a, up), long * r.uniform(0.8, 1.1), r.uniform(0.45, 0.8)
            rib = lambda t, out=out, size=size, bend=bend: top + out * size * t - UP * bend * size * t * t  # noqa: E731
            h.stalk([rib(t) for t in np.linspace(0, 1, 9)], 0.026, (0.12, 0.15, 0.04), 4)
            tone = np.array(green) * r.uniform(0.75, 1.35) * (1 if k < fronds - 3 else 1.1)
            tip = tone * (1.25, 1.15, 1.0) if k < fronds - 2 else np.array((0.16, 0.11, 0.045))
            for t in np.linspace(0.10, 0.99, 34):
                here, ahead = rib(t), rib(min(t + 0.02, 1.02)) - rib(t - 0.02)
                ahead = ahead / np.linalg.norm(ahead)
                side = np.cross(ahead, UP)
                side = side / max(np.linalg.norm(side), 1e-6)
                for s in (-1, 1):
                    go = side * s + ahead * (0.45 + 0.7 * t) - UP * r.uniform(0.10, 0.40)
                    h.blade(here, go, UP + side * s * 0.3, size * 0.30 * np.sin(np.pi * np.clip(t * 0.86 + 0.10, 0, 1)) ** 0.6 * r.uniform(0.85, 1.1), 0.040, tone, tip, droop=0.30, fold=0.3, blunt=0.8, rows=4)
    return h.plant(name)


def broadleaf(name, seed, high=2.0, leaves=9, wide=0.30, long=1.05, green=(0.075, 0.125, 0.036)):
    """A clump of paddle leaves, as wild banana and heliconia have them, standing and bending over the water."""
    h = Heap(seed)
    r = h.r
    for k in range(leaves):
        a, reach, tall = k * 2.4 + r.normal(0, 0.3), r.uniform(0.05, 0.40) * high, high * r.uniform(0.45, 1.0)
        foot, top = way(a, 0) * 0.10 * high * 0.5, way(a, 0) * reach + UP * tall
        h.stalk([foot, foot * 0.5 + top * 0.5 + UP * 0.08 * tall, top], 0.030, (0.10, 0.15, 0.04), 5)
        tone, up = np.array(green) * r.uniform(0.7, 1.4), r.uniform(-0.1, 0.9)
        h.blade(top, way(a, up), way(a, up + 1.5), long * r.uniform(0.7, 1.2), wide * r.uniform(0.8, 1.15), tone, tone * (1.35, 1.2, 0.9), droop=r.uniform(0.35, 0.8), fold=0.28, blunt=0.75, rows=12)
    return h.plant(name)


def liana(name, seed, long=9.0):
    """Hanging stems with small leaves, their upper end at z = 0."""
    h = Heap(seed)
    r = h.r
    for _ in range(3):
        x, y, reach = *r.normal(0, 0.25, 2), long * r.uniform(0.6, 1.0)
        spot = lambda t, x=x, y=y, reach=reach, a=r.uniform(0, 6), b=r.uniform(0.1, 0.3): np.array([x + b * np.sin(3 * t + a), y + b * np.cos(2 * t + a), -reach * t])  # noqa: E731
        h.stalk([spot(t) for t in np.linspace(0, 1, 14)], 0.024, (0.10, 0.085, 0.055), 5)
        for t in r.uniform(0.05, 1, 40):
            a = r.uniform(0, 6.3)
            h.blade(spot(t), way(a, -0.5), way(a, 1.0), r.uniform(0.09, 0.17), 0.07, (0.055, 0.12, 0.025), droop=0.3, rows=4)
    return h.plant(name)


def without_overlap(n, sizes, spots, r, gap=0.97, tries=60):
    """Lets `n` round leaves of the given radii find room on the water, large ones first: (x, y, radius). `spots()` gives a place."""
    done = np.empty((0, 3))
    for size in np.sort(sizes)[::-1][:n]:
        for _ in range(tries):
            x, y = spots()
            if not len(done) or np.all(np.hypot(done[:, 0] - x, done[:, 1] - y) > (done[:, 2] + size) * gap):
                done = np.vstack([done, (x, y, size)])
                break
    r.shuffle(done)
    return done


def alive(name, objects, x, y, z, size, often, lean, turn_to=None):
    """Like kit.scatter, for things already in `objects`; `turn_to` (radians) sets which way each one faces."""
    at = lakes.kit.scatter(name, objects, np.stack([x, y, z], -1), size, often, lean)
    if turn_to is not None:
        turn = np.empty(len(x) * 3, "f4")
        at.data.attributes["turn"].data.foreach_get("vector", turn)
        turn[2::3] = turn_to
        at.data.attributes["turn"].data.foreach_set("vector", turn)
    return at



def papyrus(name, seed, stems=9, tall=3.0, green=(0.085, 0.130, 0.034)):
    """A clump of papyrus: bare three-sided stems with a mop of a hundred hanging threads on each, and small brown flowers at
    their tips; young heads still closed like brushes."""
    h = Heap(seed)
    r = h.r
    for k in range(stems):
        a, foot = r.uniform(0, 6.3), way(r.uniform(0, 6.3), 0) * r.uniform(0, 0.55)
        high, lean = tall * r.uniform(0.55, 1.12), way(a, 0) * r.uniform(0.02, 0.24) * tall
        spot = lambda t, foot=foot, lean=lean, high=high: foot + lean * t**2 + UP * high * t  # noqa: E731
        tone = np.array(green) * r.uniform(0.8, 1.25)
        h.stalk([spot(t) for t in np.linspace(-0.06, 1, 9)], 0.026, tone * (1, 1, 1), 4)
        top, age = spot(1.0), r.uniform(0.15, 1.0)
        old = r.random() < 0.12
        ray = np.array((0.25, 0.17, 0.065)) if old else tone * (1.35, 1.25, 1.0)
        n, reach = int(75 + 55 * age), (0.16 + 0.17 * age) * r.uniform(0.85, 1.15)
        for j in range(n):
            turn, up = j * 2.39996, np.arccos(1 - (j + 0.5) / n * (0.35 + 1.05 * age))
            out = way(turn, np.pi / 2 - up)
            t = np.linspace(0, 1, 6)[:, None]
            p = top + out * reach * r.uniform(0.75, 1.1) * t - UP * (0.10 + 0.30 * age * r.uniform(0.6, 1.2)) * reach * t**2.4
            side = np.cross(out, UP + 0.01) * 0.0021
            h.add(np.stack([p - side, p + side], 1), ray * r.uniform(0.8, 1.3))
            if age > 0.45 and j % 2 == 0:
                h.blade(p[-2], p[-1] - p[-2], UP, 0.030, 0.009, (0.22, 0.13, 0.05), (0.30, 0.20, 0.08), rows=3)
        for j in range(5):  # the leaves that held the bud
            out = way(j * 1.257 + a, 0.3 - 0.7 * age)
            h.blade(top, out, UP, 0.11, 0.013, tone * 0.9, (0.20, 0.14, 0.06), droop=0.35, rows=5)
    return h.plant(name)


def small_pad(name, seed, skin, tone=(0.11, 0.155, 0.045)):
    """The leaf of a common water lily, a metre in radius before it is sized: flat, wavy, with one deep cut."""
    r = np.random.default_rng(seed)
    a, out = np.meshgrid(np.linspace(0.07, 2 * np.pi - 0.07, 70), np.linspace(0, 1, 14))
    wave = 0.03 * np.cos(3 * a + r.uniform(0, 6)) + 0.012 * np.cos(17 * a)
    rad = out * (1 + wave * out)
    z = 0.02 + 0.03 * out**3 * np.sin(4 * a + r.uniform(0, 6)) + 0.05 * out**4 * np.clip(np.cos(a - r.uniform(0, 6)), 0, 1) ** 3
    h = Heap(seed)
    c = np.array(tone) * r.uniform(0.8, 1.2) + np.array((0.12, 0.02, 0.0)) * (out**3)[..., None] * r.uniform(0, 0.9)
    h.add(np.stack([rad * np.cos(a), rad * np.sin(a), z], -1), np.clip(c, 0, 1))
    o = h.plant(name)
    o.data.materials.clear()
    o.data.materials.append(skin)
    return o


def blue_lily(name, seed):
    """The blue lily of the Nile: a star of narrow petals on its own stem, a hand above the water."""
    h = Heap(seed)
    r = h.r
    high = 0.16
    h.stalk([(0, 0, -0.2), (0.01, 0, high * 0.5), (0, 0, high)], 0.009, (0.14, 0.12, 0.05), 5)
    for ring, (n, lift, long) in enumerate(((8, 0.25, 0.075), (9, 0.62, 0.070), (8, 1.0, 0.060))):
        for k in range(n):
            a = 2 * np.pi * (k + 0.5 * ring) / n + r.normal(0, 0.05)
            h.blade(UP * high, way(a, lift), way(a, lift + 1.4), long, 0.017, (0.62, 0.62, 0.72), (0.24, 0.25, 0.66), droop=-0.1, fold=-0.25, blunt=0.8, rows=5)
    for k in range(26):
        h.blade(UP * (high + 0.004), way(k * 2.4, 1.1 + 0.4 * r.random()), way(k * 2.4, 0), 0.026, 0.004, (0.70, 0.46, 0.06), rows=3)
    return h.plant(name)
