"""Plants of warm waters that nobody has scanned, modelled at their true size: the giant water lily with its flower, palms, and
the big-leaved plants of a rainforest shore. Each returns a few to scatter, standing on z = 0, in metres."""
import importlib

import bpy
import numpy as np

lakes = importlib.import_module("lakes-kit")
import lakes_flowers as flowers  # noqa: E402

Heap, way, UP = flowers.Heap, flowers.way, flowers.UP


def veins(n=2048):
    """The leaf of the giant lily from above, 2.2 radii wide: how near a rib lies (red), how near a cross-rib (green). The ribs run
    out from the middle and fork again and again; the quilt between them stands up."""
    v = (np.arange(n) + 0.5) / n * 2.2 - 1.1
    x, y = np.meshgrid(v, v)
    r = np.hypot(x, y)
    bend = lakes.soft((n // 8, n // 8), (14, 5), 7).repeat(8, 0).repeat(8, 1)
    a = np.arctan2(y, x) + np.pi + 0.018 * bend
    rib, cross = np.zeros((n, n), "f4"), np.zeros((n, n), "f4")
    for start, end, count in ((0.0, 0.13, 12), (0.13, 0.30, 24), (0.30, 0.60, 48), (0.60, 2.0, 96)):
        here = (r >= start) & (r < end)
        width = 2 * np.pi / count
        u = a[here] / width % count
        s = np.clip((r[here] - start) / 0.10, 0, 1) ** 0.8 if start else 1.0  # the new rib leaves its elder and swings out
        w = u % 2
        away = np.minimum(np.minimum(np.abs(w), np.abs(w - 2)), np.abs(w - s)) * width * r[here]
        rib[here] = np.exp(-((away / 0.0065) ** 2))
        sector = np.floor(u).astype(int)
        shift = np.random.default_rng(count).uniform(0, 1, count + 1)[sector]
        ring = (r[here] / 0.052 + shift + 0.25 * bend[here]) % 1
        cross[here] = np.exp(-((np.minimum(ring, 1 - ring) * 0.052 / 0.005) ** 2)) * np.interp(r[here], [0.80, 0.95], [1.0, 0.35])
    every = np.stack([rib, cross, 0 * rib, 0 * rib + 1], -1).astype("f4")
    image = bpy.data.images.new("lily veins", n, n, is_data=True)
    image.pixels.foreach_set(every.ravel())
    image.pack()
    return image


def pad_skin():
    """The skin of a lily leaf: gray-green and quilted, water standing on it here and there, no two leaves quite one green."""
    p = lakes.Paint("lily leaf")
    own = p.node("ShaderNodeAttribute", attribute_name="own").outputs["Color"]
    at = p.node("ShaderNodeTexCoord").outputs["Object"]
    place = p.node("ShaderNodeMapping", at)
    place.inputs["Scale"].default_value, place.inputs["Location"].default_value = (1 / 2.2,) * 3, (0.5, 0.5, 0)
    seen = p.node("ShaderNodeSeparateColor", p.node("ShaderNodeTexImage", place.outputs[0], image=veins()).outputs[0])
    rib, cross = seen.outputs[0], seen.outputs[1]
    one = p.node("ShaderNodeObjectInfo").outputs["Random"]
    world = p.node("ShaderNodeNewGeometry").outputs["Position"]
    stain = p.node("ShaderNodeTexNoise", world, None, 2.1, 8.0, 0.66).outputs[0]
    pool = p.ramp(p.node("ShaderNodeTexNoise", world, None, 1.3, 3.0, 0.5).outputs[0], (0.50, 0.0), (0.56, 1.0))
    line = p.node("ShaderNodeMath", rib, p.sum("MULTIPLY", cross, 0.55), operation="MAXIMUM").outputs[0]
    c = p.node("ShaderNodeHueSaturation", None, 0.92, p.ramp(one, (0.0, 0.78), (1.0, 1.18)), 1.0, own).outputs[0]
    c = p.mix(p.sum("MULTIPLY", one, 0.22), c, (0.165, 0.150, 0.055, 1))
    c = p.mix(p.sum("MULTIPLY", line, 0.38), c, (0.235, 0.255, 0.125, 1))
    c = p.mix(p.ramp(stain, (0.62, 0.0), (0.70, 0.85)), c, (0.080, 0.050, 0.022, 1))
    c = p.mix(1.0, c, p.ramp(stain, (0.30, 0.78), (0.60, 1.10)), "MULTIPLY")
    p.put(c, p.body.inputs["Base Color"])
    p.put(p.mix(pool, p.ramp(stain, (0.35, 0.26), (0.65, 0.48)), (0.05, 0.05, 0.05, 1)), p.body.inputs["Roughness"])
    p.body.inputs["Specular IOR Level"].default_value = 0.5
    b = p.node("ShaderNodeBump")
    b.inputs["Distance"].default_value = 0.012
    p.put(p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, p.sum("MULTIPLY", pool, 0.85)), 0.75), b.inputs["Strength"])
    p.put(p.sum("ADD", p.sum("SUBTRACT", 1.0, line), p.sum("MULTIPLY", stain, 0.5)), b.inputs["Height"])
    p.put(b.outputs[0], p.body.inputs["Normal"])
    through = p.node("ShaderNodeBsdfTranslucent", c)
    p.put(p.node("ShaderNodeMixShader", 0.24, p.body.outputs[0], through.outputs[0]).outputs[0], next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
    return p.m


def pad(name, seed, skin, rim=0.17, young=0.0, torn=2):
    """A leaf of the giant lily, one metre in radius: a tray flat on the water, its wall leaning out and cleft at both ends; the ribs
    of the underside show on the wall, ochre and rose. `young`: how much of it is still red and curled in. `torn`: pieces out of the lip."""
    r = np.random.default_rng(seed)
    flat, up, down = 44, 14, 16
    around, out = 960, np.concatenate([np.linspace(0, 0.915, flat), np.linspace(0.925, 1.0, up), np.full(down, 1.0)])
    a, _ = np.meshgrid(np.linspace(0, 2 * np.pi, around), out)
    lift = np.concatenate([np.zeros(flat), np.linspace(0.02, 1, up) ** 1.35, np.linspace(1, 0.0, down)])[:, None]
    waves = lambda many, much: sum(r.normal(0, much) * np.cos(k * a + r.uniform(0, 6.3)) for k in many)  # noqa: E731
    wave = waves(range(2, 7), 0.016)
    split = lambda at, wide: np.exp(-(((a - at + np.pi) % (2 * np.pi) - np.pi) / wide) ** 4)  # noqa: E731
    cleft = np.maximum(split(0, 0.055), 0.85 * split(np.pi + r.normal(0, 0.06), 0.045))
    lip = 1 + waves((2, 3, 4), 0.09) + waves((6, 7, 9), 0.045) + waves((15, 19, 26), 0.018)
    for _ in range(torn):
        lip = lip * (1 - r.uniform(0.25, 0.7) * split(r.uniform(0, 6.3), r.uniform(0.03, 0.10)))
    lip = np.clip(lip, 0.2, 1.5) * (1 - 0.93 * cleft)
    outer = np.arange(len(out))[:, None] >= flat + up
    ribs = np.exp(-((np.sin(a * 48) / 0.42) ** 2))
    lean = (0.075 + waves((2, 3, 5), 0.030)) * (1 - 1.9 * young)
    rad = out[:, None] * (1 + wave) * (1 - 0.10 * cleft * out[:, None] ** 4) + lift**1.4 * lean * lip
    rad = rad + outer * (0.008 + 0.007 * ribs * (0.7 + 0.3 * np.cos(lift * 40)))
    swell = 0.008 * np.cos(2 * a + r.uniform(0, 6)) * out[:, None] ** 2
    z = 0.012 + swell + lift * rim * lip - outer * (1 - lift) * 0.05
    x, y = rad * np.cos(a), rad * np.sin(a)
    green = np.array((0.125, 0.172, 0.078)) * (1 - young) + np.array((0.17, 0.12, 0.045)) * young
    inner, ochre, rose = np.array((0.155, 0.215, 0.052)), np.array((0.285, 0.190, 0.060)), np.array((0.300, 0.115, 0.095))
    c = green + (inner - green) * np.clip(lift * 2, 0, 1)[..., None]
    blush = np.clip(r.uniform(0.0, 0.8) + waves((1, 2, 3), 0.14) + 0.35 * lift, 0, 1)[..., None]
    wall = ochre + (rose - ochre) * blush
    wall = wall + (np.array((0.42, 0.34, 0.15)) - wall) * (0.55 * ribs)[..., None]
    wall = wall * (0.45 + 0.55 * np.clip(lift * 3, 0, 1))[..., None]  # dark where it is wet
    c = np.where(outer[..., None], wall * r.uniform(0.8, 1.15), c)
    h = Heap(seed)
    h.add(np.stack([x, y, z], -1), np.clip(c, 0, 1))
    o = h.plant(name)
    o.data.materials.clear()
    o.data.materials.append(skin)
    return o


def pads(seed=5):
    skin = pad_skin()
    kinds = ((0.17, 0.0, 2), (0.20, 0.0, 4), (0.13, 0.1, 1), (0.22, 0.05, 3), (0.15, 0.0, 6), (0.24, 0.8, 0), (0.18, 0.0, 1), (0.10, 0.0, 5))
    return [pad(f"pad_{k}", seed + k, skin, *kind) for k, kind in enumerate(kinds)]


def bloom(name, seed, pink=0.0):
    """Its flower, two hands wide, a full cup of broad petals: white in the first night, rose in the second."""
    h = Heap(seed)
    r = h.r
    for ring, (n, lift, long, wide) in enumerate(((8, 0.30, 0.155, 0.098), (10, 0.62, 0.150, 0.092), (11, 0.92, 0.138, 0.080), (10, 1.16, 0.118, 0.064), (8, 1.38, 0.092, 0.046))):
        for k in range(n):
            a = 2 * np.pi * (k + 0.5 * ring) / n + r.normal(0, 0.09)
            white, rose = np.array((0.76, 0.75, 0.68)), np.array((0.70, 0.27, 0.36))
            c = white + (rose - white) * np.clip(pink + 0.12 * ring * pink, 0, 1)
            h.blade(way(a, 0) * 0.011 * (5 - ring) + UP * 0.045, way(a, lift + r.normal(0, 0.08)), way(a, lift + 1.4), long * r.uniform(0.9, 1.08), wide, c * 0.90, c, droop=-0.30, fold=-0.34, blunt=0.70, rows=8)
    for k in range(4):  # the dark sepals under it
        a = 2 * np.pi * k / 4 + 0.3
        h.blade(UP * 0.040, way(a, 0.10), way(a, 1.6), 0.165, 0.090, (0.11, 0.045, 0.030), (0.13, 0.11, 0.045), droop=-0.10, fold=-0.25, blunt=0.75, rows=7)
    h.stalk([(0, 0, -0.3), (0.004, 0, 0.0), (0, 0, 0.045)], 0.022, (0.13, 0.09, 0.03), 7)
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



def papyrus(name, seed, stems=9, tall=3.0, green=(0.082, 0.116, 0.044)):
    """A clump of papyrus: bare stems, and on each a mop of some two hundred fine threads that hangs over to the side it leans to;
    young heads still stand like brushes, old ones hang down closed, straw-coloured. Brown sheaths at the foot, a stem or two broken."""
    h = Heap(seed)
    r = h.r
    STRAW = np.array((0.235, 0.180, 0.085))
    for _ in range(stems):
        a, foot = r.uniform(0, 6.3), way(r.uniform(0, 6.3), 0) * r.uniform(0, 0.55)
        high, lean = tall * r.uniform(0.55, 1.12), way(a, 0) * r.uniform(0.04, 0.34) * tall
        spot = lambda t, foot=foot, lean=lean, high=high: foot + lean * t**2 + UP * high * (t - 0.10 * t**4)  # noqa: E731
        tone = np.array(green) * r.uniform(0.75, 1.25)
        for j in range(4):  # the sheaths at its foot, dry and split
            h.blade(foot - UP * 0.05 + way(a + j * 1.6, 0) * 0.012, UP + way(a + j * 1.6, 0) * r.uniform(0.05, 0.35), way(a + j * 1.6, 0), r.uniform(0.18, 0.42), 0.040, (0.080, 0.050, 0.030), (0.155, 0.110, 0.062), fold=0.6, rows=5)
        old, broken = r.random() < 0.05, r.random() < 0.09
        if broken:
            knee = spot(r.uniform(0.35, 0.7))
            tip = knee + (way(a + r.normal(0, 0.8), 0) * r.uniform(0.3, 0.8) - UP * r.uniform(0.5, 0.95)) * (knee[2] * 0.95)
            h.stalk([foot - UP * 0.05, (foot + knee) / 2 + way(a, 0) * 0.02, knee], 0.024, STRAW * 0.9, 6)
            h.stalk([knee, (knee + tip) / 2, tip], 0.020, STRAW, 6)
            continue
        h.stalk([spot(t) for t in np.linspace(-0.06, 1, 11)], 0.034, tone * (0.95, 0.95, 0.9), 6)
        top, age = spot(1.0), 1.0 if old else np.clip(r.normal(0.72, 0.28), 0.12, 1.0)
        ray = STRAW if old else tone * (1.40, 1.30, 1.15)
        n, reach = 90 if old else int(110 + 120 * age), (0.20 + 0.28 * age) * r.uniform(0.85, 1.15)
        over = way(a + r.normal(0, 0.5), 0) * (0.25 + 0.35 * age)  # the side it hangs to
        t = np.linspace(0, 1, 9)[:, None]
        for j in range(n):
            up = np.arccos(1 - (j + 0.5) / n * (0.30 + 0.95 * age))
            out = way(j * 2.39996 + r.normal(0, 0.12), np.pi / 2 - up) * (0.62 if old else 1.0) + over * 0.5
            long = reach * r.uniform(0.70, 1.15)
            hang = (0.12 + 1.05 * age**1.4) * r.uniform(0.7, 1.25) * (1.2 if old else 1.0)
            curl = r.normal(0, 0.05, 3)
            p = top + long * (out * (t - 0.30 * age * t**2.6) - UP * hang * t**2.1 + curl * np.sin(3 * t))
            side = np.cross(out, UP + 0.01)
            side *= 0.0015 / (np.linalg.norm(side) + 1e-6)
            h.add(np.stack([p - side, p + side], 1), ray * r.uniform(0.7, 1.3) + (STRAW - ray) * np.clip(t - 0.75, 0, 1)[..., None] * 1.4)
        for j in range(5):  # the leaves that held the bud
            h.blade(top, way(j * 1.257 + a, 0.3 - 0.7 * age), UP, 0.12, 0.013, (0.17, 0.12, 0.05), (0.20, 0.14, 0.06), droop=0.35, rows=5)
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


def blue_lily(name, seed, shut=0.0):
    """The blue lily of the Nile: a star of narrow petals on its own stem, a hand above the water. `shut`: 1 is a bud."""
    h = Heap(seed)
    r = h.r
    high = 0.16
    h.stalk([(0, 0, -0.2), (0.01, 0, high * 0.5), (0, 0, high)], 0.009, (0.14, 0.12, 0.05), 5)
    for ring, (n, lift, long) in enumerate(((8, 0.25, 0.075), (9, 0.62, 0.070), (8, 1.0, 0.060))):
        for k in range(n):
            a = 2 * np.pi * (k + 0.5 * ring) / n + r.normal(0, 0.05)
            h.blade(UP * high, way(a, lift + (1.42 - lift) * shut), way(a, lift + (1.42 - lift) * shut + 1.4), long * r.uniform(0.88, 1.1), 0.017, (0.66, 0.66, 0.72), (0.36, 0.38, 0.62), droop=-0.1, fold=-0.25, blunt=0.8, rows=5)
    for k in range(int(26 * (1 - shut))):
        h.blade(UP * (high + 0.004), way(k * 2.4, 1.1 + 0.4 * r.random()), way(k * 2.4, 0), 0.026, 0.004, (0.70, 0.46, 0.06), rows=3)
    return h.plant(name)
