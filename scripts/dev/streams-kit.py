"""What the five small waters share (forest-stream, reed-pond, waterfall-pool, boulder-creek, autumn-brook): ground laid
from scanned pictures, scanned rocks with real moss on them, leaves cut from scans, and running water worked out over
the true bed (streams-water.py). Everything stands on places/scene_kit.py.

World: metres, x right, y ahead of the camera, z up. In a stream the water comes toward the camera.
"""
import hashlib
import importlib
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, grey_closing, grey_opening, label, map_coordinates

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

rng = kit.rng
KEPT = os.path.join(kit.ASSETS, "_kept")
# "day-white", "night-white": the same view with water as a white sheet, which tells how much light white water gets
WHITE = len(sys.argv) > 1 and sys.argv[1].endswith("-white")


def link(o):
    bpy.context.scene.collection.objects.link(o)
    return o


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Wander:
    """Smooth chance over the ground: about 0 on average and 1 strong, `size` metres across."""

    def __init__(self, size, seed):
        n = gaussian_filter(np.random.default_rng(seed).normal(size=(256, 256)), 4, mode="wrap")
        self.n, self.k = n / n.std(), 9 / size

    def __call__(self, x, y):
        x, y = np.broadcast_arrays(x, y)
        at = [np.atleast_1d(y) * self.k % 256, np.atleast_1d(x) * self.k % 256]
        return map_coordinates(self.n, at, order=1, mode="grid-wrap").reshape(x.shape)


# ---- surfaces and their materials


def sheet(name, x, y, z, fields=(), keep=None):
    """A surface from a grid of points, with numbers on every point for its material. `keep`: which cells exist."""
    m = bpy.data.meshes.new(name)
    rows, cols = x.shape
    i = np.arange(rows * cols).reshape(rows, cols)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    if keep is not None:
        faces = faces[keep[:-1, :-1].ravel()]
    m.vertices.add(x.size)
    m.vertices.foreach_set("co", np.stack([x, y, z], -1).astype("f4").ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    for key, values in fields:
        m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.asarray(values).astype("f4").ravel())
    m.update(calc_edges=True)
    return link(bpy.data.objects.new(name, m))


KINDS = {"diff": ("_diff", "_Color"), "disp": ("_disp", "_Displacement"), "nor": ("_nor_gl", "_NormalGL"), "alpha": ("_Opacity",)}


def scan_file(asset, what):
    for folder in (f"{kit.ASSETS}/{asset}/textures", f"{kit.ASSETS}/{asset}"):
        for f in sorted(os.listdir(folder)) if os.path.isdir(folder) else ():
            if any(k in f for k in KINDS[what]) and f.endswith((".jpg", ".png", ".exr")):
                return f"{folder}/{f}"
    raise FileNotFoundError(f"{asset} has no {what}")


class Paint:
    """A material, one node at a time."""

    def __init__(self, name, material=None):
        self.m = material or bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree

    def node(self, kind, *into, **settings):
        n = self.t.nodes.new(kind)
        for k, v in settings.items():
            setattr(n, k, v)
        for k, v in enumerate(into):
            self.put(v, n.inputs[k])
        return n

    def put(self, v, socket):
        if v is None:
            return
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, socket)
        else:
            socket.default_value = v

    def sum(self, op, *v):
        return self.node("ShaderNodeMath", *v, operation=op).outputs[0]

    def mix(self, f, a, b, how="MIX"):
        n = self.node("ShaderNodeMix", data_type="RGBA", blend_type=how)
        for v, key in ((f, 0), (a, 6), (b, 7)):
            self.put(v, n.inputs[key])
        return n.outputs[2]

    def ramp(self, v, *stops):
        n = self.node("ShaderNodeValToRGB", v)
        while len(n.color_ramp.elements) < len(stops):
            n.color_ramp.elements.new(0.5)
        for e, (p, c) in zip(n.color_ramp.elements, stops):
            e.position, e.color = p, (*c, 1) if isinstance(c, tuple) else (c, c, c, 1)
        return n.outputs[0]

    def step(self, v, a, b, to=0.0, end=1.0):
        return self.node("ShaderNodeMapRange", v, a, b, to, end, interpolation_type="SMOOTHSTEP").outputs[0]

    def tone(self, colour, saturation=1.0, value=1.0, hue=0.5):
        return self.node("ShaderNodeHueSaturation", hue, saturation, value, 1.0, colour).outputs[0]

    def number(self, key):
        return self.node("ShaderNodeAttribute", attribute_name=key).outputs["Fac"]

    @property
    def spot(self):
        return self.node("ShaderNodeNewGeometry").outputs["Position"]

    @property
    def height(self):
        return self.node("ShaderNodeSeparateXYZ", self.spot).outputs[2]

    def scan(self, asset, what, metres, turn=0.0, box=False):
        """A scanned picture laid over the world, `metres` wide; `box` for steep things."""
        img = bpy.data.images.load(scan_file(asset, what), check_existing=True)
        if what != "diff":
            img.colorspace_settings.name = "Non-Color"
        place = self.node("ShaderNodeMapping", self.spot)
        place.inputs["Rotation"].default_value = (0, 0, turn)
        place.inputs["Scale"].default_value = (1 / metres,) * 3
        n = self.node("ShaderNodeTexImage", place.outputs[0], image=img)
        if box:
            n.projection, n.projection_blend = "BOX", 0.3
        return n.outputs[0]

    @property
    def body(self):
        return next(n for n in self.t.nodes if n.type == "BSDF_PRINCIPLED")

    @property
    def out(self):
        return next(n for n in self.t.nodes if n.type == "OUTPUT_MATERIAL")

    def current(self, key):
        """What an input is now: the wire into it, or its number."""
        s = self.body.inputs[key]
        if s.links:
            return s.links[0].from_socket
        return tuple(s.default_value) if s.type in ("RGBA", "VECTOR") else s.default_value

    def bump(self, height, metres, strength=1.0, under=None):
        n = self.node("ShaderNodeBump")
        n.inputs["Distance"].default_value = metres
        self.put(strength, n.inputs["Strength"])
        self.put(height, n.inputs["Height"])
        self.put(under, n.inputs["Normal"])
        return n.outputs[0]


def height_picture(asset, size=2048):
    """A scan's heights, 0 to 1 about its middle half."""
    img = bpy.data.images.load(scan_file(asset, "disp"))
    img.colorspace_settings.name = "Non-Color"
    w, h = img.size
    img.scale(size, max(1, round(size * h / w)))
    a = np.array(img.pixels[:], "f4").reshape(img.size[1], img.size[0], 4)[..., 0]
    low, high = np.percentile(a, [2, 98])
    return (a - low) / max(high - low, 1e-5)


def lay(picture, x, y, metres):
    n, w = len(picture), picture.shape[1]
    return map_coordinates(picture, [y / metres * w % n, x / metres * w % w], order=1, mode="grid-wrap")


def view_grid(near, far, rows, cols, spread, extra=1.0, bend=1.0):
    """Points spread as the eye sees them: fine near, wide far."""
    y = np.linspace((1 / near) ** bend, (1 / far) ** bend, rows) ** (-1 / bend)
    y, across = np.meshgrid(y, np.linspace(-1, 1, cols), indexing="ij")
    return across * (y * spread + extra), y


# ---- a picture of numbers laid over the ground (the water's level, its foam)


class Map:
    """Numbers on a ground grid: x from `x0`, y from `y0`, `cell` metres apart; up to four fields."""

    def __init__(self, name, fields, x0, y0, cell):
        self.x0, self.y0, self.cell = x0, y0, cell
        fields = [np.asarray(f, "f4") for f in fields]
        self.fields = fields
        rows, cols = fields[0].shape
        px = np.ones((rows, cols, 4), "f4")
        for k, f in enumerate(fields):
            px[..., k] = f
        self.img = bpy.data.images.new(name, cols, rows, alpha=True, float_buffer=True, is_data=True)
        self.img.alpha_mode = "CHANNEL_PACKED"
        self.img.pixels.foreach_set(px.ravel())
        self.img.update()
        self.size = cols * cell, rows * cell

    def at(self, k, x, y):
        f = self.fields[k]
        return map_coordinates(f, [(np.asarray(y) - self.y0) / self.cell, (np.asarray(x) - self.x0) / self.cell], order=1, mode="nearest")

    def read(self, p):
        """The four numbers in a material: sockets R, G, B and the last."""
        place = p.node("ShaderNodeMapping", p.spot)
        place.inputs["Location"].default_value = (-(self.x0 - self.cell / 2) / self.size[0], -(self.y0 - self.cell / 2) / self.size[1], 0)
        place.inputs["Scale"].default_value = (1 / self.size[0], 1 / self.size[1], 1)
        n = p.node("ShaderNodeTexImage", place.outputs[0], image=self.img, interpolation="Cubic", extension="EXTEND")
        split = p.node("ShaderNodeSeparateColor", n.outputs[0])
        return [*split.outputs[:3], n.outputs[1]]


# ---- rocks


class Rocks:
    """Scanned rocks placed one by one, remembered so the water can run around them."""

    TUFT = 10  # strands of moss that grow as one

    def __init__(self):
        self.kinds, self.placed, self.whole = {}, [], []

    def kind(self, asset, name=None):
        key = name or asset
        if key not in self.kinds:
            with bpy.data.libraries.load(f"{kit.ASSETS}/{asset}/{asset}.blend") as (there, _):
                names = list(there.objects)
            pick = next(n for n in (name, f"{asset}_LOD0", asset) if n in names)
            o = kit.grab(asset, [pick])[0]
            co = np.empty(len(o.data.vertices) * 3, "f4")
            o.data.vertices.foreach_get("co", co)
            co = co.reshape(-1, 3) * np.array(o.scale)
            low, high = co.min(0), co.max(0)
            co = (co - [*((low + high) / 2)[:2], low[2]]) / max(high - low)
            o.data.vertices.foreach_set("co", co.astype("f4").ravel())
            o.data.update()
            o.scale, o.rotation_euler, o.parent = (1, 1, 1), (0, 0, 0), None
            self.kinds[key] = (o, co)
        return self.kinds[key]

    def put(self, asset, x, y, z, size, turn, name=None, tilt=(0.0, 0.0), squash=1.0):
        from mathutils import Euler

        o, co = self.kind(asset, name)
        o = link(o.copy())
        o.location, o.scale, o.rotation_euler = (x, y, z), (size, size, size * squash), (*tilt, turn)
        spin = np.array(Euler((*tilt, turn)).to_matrix())
        few = co[:: max(1, int(len(co) / min(len(co), 600 + (size / 0.03) ** 2 * 7)))]  # enough to stop the water
        self.whole.append((o, spin))
        self.placed.append(((few * [size, size, size * squash]) @ spin.T + [x, y, z]).astype("f4"))
        return o

    def moss(self, name, n, within, level, high=(0.7, 1.5), bare=0.0, wander=0.55, seed=21):
        """Real moss: single scanned strands, `n` of them, standing on whatever faces the sky on the stones nearer than
        `within` metres, thick in some places and gone in others, and never where the water runs."""
        r, where, at, share = np.random.default_rng(seed), Wander(wander, seed), [], []
        fine = Wander(0.09, seed + 1)
        for o, spin in self.whole:
            far = math.hypot(*o.location[:2])
            if far > within:
                continue
            m = o.data
            m.calc_loop_triangles()
            tri = np.empty(len(m.loop_triangles) * 3, "i4")
            m.loop_triangles.foreach_get("vertices", tri)
            co = np.empty(len(m.vertices) * 3, "f4")
            m.vertices.foreach_get("co", co)
            p = (co.reshape(-1, 3) * np.array(o.scale)) @ spin.T + np.array(o.location)
            a, b, c = (p[tri[k::3]] for k in range(3))
            cross = np.cross(b - a, c - a)
            area = np.linalg.norm(cross, axis=1) / 2 + 1e-12
            up = cross[:, 2] / area / 2
            ok = area * smooth(0.05, 0.75, up) / max(far, 2.5) ** 1.5
            if ok.sum() <= 0:
                continue
            share.append(ok.sum())
            at.append((a, b, c, ok / ok.sum(), up))
        total = sum(share)
        found = []
        for (a, b, c, w, up), part in zip(at, share):
            k = r.choice(len(a), max(1, int(n * part / total)), p=w)
            u, v = r.uniform(size=(2, len(k), 1))
            u, v = np.where(u + v > 1, 1 - u, u), np.where(u + v > 1, 1 - v, v)
            q = a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * v
            thick = where(q[:, 0] + q[:, 2], q[:, 1] - q[:, 2]) + 0.45 * fine(q[:, 0] + q[:, 2], q[:, 1]) + 1.1 * (up[k] - 0.55)
            found.append(q[thick > bare])
        q = np.concatenate(found)
        q = q[q[:, 2] > level.at(0, q[:, 0], q[:, 1]) + 0.05]
        strands = [f"moss_strand_{k}_LOD0" for k in ("tall_a", "tall_b", *"abcdefghij")]
        kinds = tinted(kit.grab("moss_01", strands), (0.6, 0.85), (0.42, 0.82), (0.46, 0.495))
        q = q[:: self.TUFT]
        return plant(name, tufts(kinds, self.TUFT, 0.022), q[:, 0], q[:, 1], q[:, 2] - 0.003, *high, None, 0.35)

    def over(self, ground, x0, y0, cell):
        """The ground's heights with the rocks standing on it."""
        out = np.full(ground.shape, -99.0, "f4")
        for p in self.placed:
            j, i = np.round((p[:, 0] - x0) / cell).astype(int), np.round((p[:, 1] - y0) / cell).astype(int)
            ok = (i >= 0) & (j >= 0) & (i < out.shape[0]) & (j < out.shape[1])
            np.maximum.at(out, (i[ok], j[ok]), p[ok, 2])
        return np.maximum(ground, grey_closing(out, 5))

    @property
    def materials(self):
        return {m for o, _ in self.kinds.values() for m in o.data.materials if m}


class Bed:
    """A stream's bed packed with stones, as a real one is: big ones first, then smaller ones in the room that is left.
    `middle(y)` and `half(y)`: where the water runs and half its width."""

    def __init__(self, rocks, ground, middle, half, kinds):
        self.rocks, self.ground, self.middle, self.half, self.kinds = rocks, ground, middle, half, kinds
        self.taken = np.zeros((0, 3))

    def stone(self, x, y, size, sink, tilt=0.22, kind=None, turn=None):
        kind = kind or self.kinds[rng.integers(len(self.kinds))]
        turn = rng.uniform(0, 6.3) if turn is None else turn
        self.taken = np.vstack([self.taken, (x, y, size * 0.36)])
        z = float(self.ground(np.array(x), np.array(y))) - size * sink
        return self.rocks.put(kind, x, y, z, size, turn, None, tuple(rng.normal(0, tilt, 2)))

    def pack(self, n, low, high, near, far, inner, outer, close, sink, kinds=None, chutes=()):
        """As many of `n` stones as find room, from `inner` to `outer` metres beyond the water's edge."""
        y = rng.uniform(near, far, n * 6)
        x = self.middle(y) + rng.choice([-1, 1], n * 6) * np.maximum(0, self.half(y) + rng.uniform(inner, outer, n * 6))
        done = 0
        for px, py in zip(x, y):
            size, t = rng.uniform(low, high), self.taken
            if (np.hypot(t[:, 0] - px, t[:, 1] - py) < (t[:, 2] + size * 0.36) * close).any():
                continue
            if any(abs(py - at) < 0.7 and abs(px - self.middle(np.array(py)) - to) < wide for at, to, wide in chutes):
                continue  # the way the water takes over each step
            kind = None if kinds is None else kinds[rng.integers(len(kinds))]
            self.stone(float(px), float(py), size, sink * rng.uniform(0.6, 1.3), kind=kind)
            done += 1
            if done == n:
                break
        print("stones", low, done, flush=True)


def varied(p, saturation=(0.3, 0.7), value=(0.5, 1.0), hue=(0.49, 0.51)):
    """Every stone its own: lighter or darker, grayer or browner than the scan it came from."""
    p.put(p.tone(p.current("Base Color"), *each(p, saturation, value, hue)), p.body.inputs["Base Color"])


def each(p, *ranges):
    """A number between two for every copy of a thing, or the same one for all if only one is given."""
    r = p.node("ShaderNodeObjectInfo").outputs["Random"]
    more = lambda k, a, b: p.sum("ADD", a, p.sum("MULTIPLY", p.sum("FRACT", p.sum("MULTIPLY", r, k)), b - a))  # noqa: E731
    return [more(k, *v) if isinstance(v, tuple) else v for k, v in zip((7.31, 1.0, 13.7), ranges)]


def of_many(p, scans, metres=0.8, strength=0.75):
    """Stones of different rock: each takes the veins and stains of one of `scans`, chosen by chance."""
    r = p.node("ShaderNodeObjectInfo").outputs["Random"]
    pick = p.sum("MULTIPLY", p.sum("FRACT", p.sum("MULTIPLY", r, 23.17)), len(scans))
    base, c = p.current("Base Color"), None
    gray = p.tone(base, 0.0, 1.0)
    for k, name in enumerate(scans):
        one = p.mix(1.0, p.scan(name, "diff", metres * (0.8 + 0.3 * k), 0.7 * k, True), p.mix(0.5, (1, 1, 1, 1), p.tone(gray, 0.0, 2.4)), "MULTIPLY")
        c = one if c is None else p.mix(p.sum("GREATER_THAN", pick, float(k)), c, one)
    p.put(p.mix(strength, base, c), p.body.inputs["Base Color"])
    under = p.body.inputs["Normal"].links[0].from_socket if p.body.inputs["Normal"].links else None
    p.put(p.bump(p.scan(scans[0], "disp", metres, 0.7, True), 0.02, 0.7, under), p.body.inputs["Normal"])


def grained(p, scan="Rock030", metres=0.9, strength=0.6):
    """Close detail for a rock scan that is soft when seen from near: a second scan's cracks and grain over it."""
    tall = p.scan(scan, "disp", metres, 0.8, True)
    fine = p.scan(scan, "diff", metres, 0.8, True)
    grey = p.tone(fine, 0.35, 2.6)
    p.put(p.mix(strength, p.current("Base Color"), p.mix(1.0, p.current("Base Color"), grey, "OVERLAY")), p.body.inputs["Base Color"])
    under = p.body.inputs["Normal"].links[0].from_socket if p.body.inputs["Normal"].links else None
    p.put(p.bump(tall, 0.035, 1.0, under), p.body.inputs["Normal"])


def mossy(p, amount, scan="Moss003", metres=0.55, tint=(1, 1, 1), wander=1.3, worn=0.26):
    """Real moss over whatever faces the sky: `amount` 0 to 1 is how far down the sides it creeps."""
    up = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Normal"]).outputs[2]
    tall = p.scan(scan, "disp", metres, 0.3, True)
    patches = p.node("ShaderNodeTexNoise", p.spot, None, wander, 5.0, 0.62).outputs[0]
    f = p.sum("ADD", up, p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", patches, 0.5), 2.6), p.sum("MULTIPLY", tall, 0.35)))
    # thin and torn at its edge, where single tufts stand on bare stone
    fine = p.node("ShaderNodeTexNoise", p.spot, None, 26.0, 4.0, 0.7).outputs[0]
    f = p.sum("ADD", f, p.sum("MULTIPLY", p.sum("SUBTRACT", fine, 0.5), 1.1))
    f = p.step(f, 1.43 - worn / 2 - amount * 1.35, 1.43 + worn / 2 - amount * 1.35)
    colour = p.mix(1.0, p.scan(scan, "diff", metres, 0.3, True), (*tint, 1), "MULTIPLY")
    age = p.node("ShaderNodeTexNoise", p.spot, None, 3.2, 3.0).outputs[0]
    colour = p.tone(colour, 0.72, p.ramp(age, (0.3, 0.75), (0.7, 1.25)), p.ramp(age, (0.3, 0.475), (0.7, 0.50)))
    colour = p.mix(0.55, colour, p.ramp(tall, (0.15, 0.35), (0.75, 1.0)), "MULTIPLY")
    p.put(p.mix(f, p.current("Base Color"), colour), p.body.inputs["Base Color"])
    p.put(p.sum("ADD", p.sum("MULTIPLY", f, 0.95), p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, f), p.current("Roughness"))), p.body.inputs["Roughness"])
    under = p.body.inputs["Normal"].links[0].from_socket if p.body.inputs["Normal"].links else None
    p.put(p.bump(p.sum("MULTIPLY", tall, f), 0.022, 1.0, under), p.body.inputs["Normal"])


def wetted(p, level, tint=(0.75, 0.62, 0.36), clear=0.55, splash=0.10):
    """Dark and shining where the water touches; below it, the water's own colour with depth (`clear`: metres)."""
    top = level.read(p)[0]
    over = p.sum("SUBTRACT", p.height, top)
    ragged = p.sum("MULTIPLY", p.sum("SUBTRACT", p.node("ShaderNodeTexNoise", p.spot, None, 5.0, 4.0).outputs[0], 0.5), 0.14)
    dry = p.step(p.sum("ADD", over, ragged), 0.01, splash)
    c = p.current("Base Color")
    c = p.mix(dry, p.mix(1.0, p.tone(c, 1.12), (0.42, 0.42, 0.43, 1), "MULTIPLY"), c)
    deep = p.sum("DIVIDE", p.sum("MULTIPLY", over, -1.0), clear)
    stops = [(k, tuple(t ** (k * 2.2) for t in tint)) for k in (0.0, 0.25, 0.5, 1.0)]
    p.put(p.mix(1.0, c, p.ramp(deep, *stops), "MULTIPLY"), p.body.inputs["Base Color"])
    r = p.current("Roughness")
    p.put(p.sum("ADD", p.sum("MULTIPLY", dry, r), p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, dry), p.step(over, -0.02, 0.005, 0.95, 0.2))), p.body.inputs["Roughness"])


# ---- the water


def run(name, solid, x0, y0, cell, inlet, seconds, start=None, fine=2, foam=1.0, thread=0.5, life=1.1, rough=0.035, rush=None, heap=None, quiet=()):
    """Works out the stream (once: it is kept) and returns a Map: level, foam, depth, threads; and its speed."""
    water = importlib.import_module("streams-water")
    key = hashlib.md5(np.round(solid, 3).tobytes() + repr((inlet, seconds, cell, rough, 5)).encode()).hexdigest()[:12]
    path = f"{KEPT}/{name}-{key}.npz"
    if not os.path.exists(path):
        os.makedirs(KEPT, exist_ok=True)
        h, u, v, b = water.flow(solid, cell, inlet, seconds, rough=rough, start=start)
        np.savez(path, h=h, u=u, v=v, b=b)
    d = np.load(path)
    h, u, v, b = (d[k] for k in "huvb")
    wet = h > 0.006
    made = path[:-4] + f"-{hashlib.md5(repr((fine, foam, thread, life, 6) + ((rush,) if rush else ()) + ((heap,) if heap else ()) + tuple(quiet)).encode()).hexdigest()[:8]}.npz"
    if not os.path.exists(made):
        top = np.where(wet, solid + h, 0)
        # past the edge the surface goes on level into the bank, so it meets the ground in a clean line
        near = distance_transform_edt(~wet, return_distances=False, return_indices=True)
        top = gaussian_filter(top[tuple(near)], 2.6)
        if heap:  # no mound of water narrower than this many metres: a small fall lands low and spreads
            top = np.minimum(top, gaussian_filter(grey_opening(top, round(heap / cell)), 1.5) + 0.012)
        points = np.meshgrid(np.arange(top.shape[0] * fine) / fine, np.arange(top.shape[1] * fine) / fine, indexing="ij")
        top, h, u, v, b = (map_coordinates(f, points, order=1, mode="nearest") for f in (top, h, u, v, b))
        # it breaks unevenly along any one line
        torn = np.exp(0.8 * np.clip(gaussian_filter(np.random.default_rng(6).normal(size=b.shape), 9) * 32, -2.5, 1.5))
        white = np.clip(water.carried(gaussian_filter(b, 5) * torn, u, v, cell / fine, life) * foam, 0, 1.2)
        if rush:  # water that runs this fast is white all the way down, not only where it lands
            fast = gaussian_filter(np.hypot(u, v), 1.5)
            white = np.minimum(white, rush[2]) + rush[1] * smooth(rush[0], rush[0] * 2, fast) * np.clip(0.4 + torn * 0.5, 0, 1.3)
        # thinner toward the bank, and never a hard corner
        shore = distance_transform_edt(h > 0.012) * cell / fine
        white *= smooth(0.0, 0.30, shore) * np.clip(0.75 + 0.9 * torn / torn.max(), 0, 1)
        for x, y, wide in quiet:  # where the picture wants no foam, whatever the water does: a corner it would draw
            away = np.hypot(x0 + np.arange(b.shape[1]) * cell / fine - x, (y0 + np.arange(b.shape[0]) * cell / fine - y)[:, None])
            white *= 1 - np.exp(-((away / wide) ** 2))
        lines = np.clip(water.streaks(u, v, cell / fine, 0.75, thread), -3, 3)
        wide = np.clip(water.streaks(u, v, cell / fine, 2.4, thread * 1.6, 9), -3, 3)
        wet = map_coordinates(gaussian_filter(wet.astype("f4"), 0.5), points, order=1, mode="nearest")
        np.savez(made, top=top, white=white, h=h, lines=0.55 * lines + 0.6 * wide, u=u, v=v, wet=wet)
    d = np.load(made)
    white = d["white"]
    m = Map("water", (d["top"], white, d["h"], d["lines"]), x0, y0, cell / fine)
    m.u, m.v, m.wet = d["u"], d["v"], d["wet"]
    m.path = made
    print("foam", float((white > 0.3).mean()), "fastest", float(np.hypot(m.u, m.v).max()), flush=True)
    return m


def stirred(level, reach=0.45):
    """How restless the water is about each spot: rough where a fall lands, dying away over `reach` metres and more."""
    sigma = reach / level.cell
    w = gaussian_filter(np.minimum(level.fields[1], 1.0), sigma) * 1.6 + gaussian_filter(np.minimum(level.fields[1], 1.0), sigma * 2.4) * 1.2
    return Map("stirred", (np.clip(w, 0, 1),), level.x0, level.y0, level.cell)


def water_material(level, ridge=0.006, ripple=0.004, tint=(0.92, 0.94, 0.9), roughness=0.03, white=(0.86, 0.89, 0.9), broken=0.0, threads=0.55, restless=9.0, painted=0.86):
    """Clear water with a true mirror on it; foam in threads along the flow where it breaks."""
    if WHITE:
        p = Paint("water")
        p.body.inputs["Base Color"].default_value = (0.86, 0.89, 0.90, 1)
        p.body.inputs["Roughness"].default_value = 1.0
        return p.m
    p = Paint("water")
    _, foam, depth, lines = level.read(p)
    wave = p.node("ShaderNodeTexNoise", p.spot, None, 5.0, 3.0, 0.45).outputs[0]
    fine = p.node("ShaderNodeTexNoise", p.spot, None, 17.0, 2.0, 0.4).outputs[0]
    small = p.sum("ADD", p.sum("MULTIPLY", wave, ripple * 3), p.sum("MULTIPLY", fine, ripple * 0.7))
    if level.fields[1].max() > 0.05:
        small = p.sum("MULTIPLY", small, p.sum("ADD", 1.0, p.sum("MULTIPLY", stirred(level).read(p)[0], restless)))
    tall = p.sum("ADD", p.sum("MULTIPLY", lines, ridge), small)
    normal = p.bump(tall, 1.0)
    mirror = p.node("ShaderNodeBsdfAnisotropic", (1, 1, 1, 1), roughness)
    clear = p.node("ShaderNodeBsdfRefraction", (*tint, 1), 0.0, 1.33)
    for n in (mirror, clear):
        p.put(normal, n.inputs["Normal"])
    fresnel = p.node("ShaderNodeFresnel", 1.33, normal).outputs[0]
    surface = p.node("ShaderNodeMixShader", fresnel, clear.outputs[0], mirror.outputs[0]).outputs[0]
    # foam: a soft veil torn into threads along the flow, thick only where it breaks hardest, never one flat white
    f = p.sum("ADD", foam, p.sum("MULTIPLY", lines, p.sum("MULTIPLY", p.sum("MINIMUM", foam, 0.6), threads)))
    if broken:  # bubbles and gaps in it, for water that tumbles
        gaps = p.node("ShaderNodeTexNoise", p.spot, None, 13.0, 6.0, 0.72).outputs[0]
        f = p.sum("ADD", f, p.sum("MULTIPLY", p.sum("SUBTRACT", gaps, 0.55), p.sum("MULTIPLY", p.step(foam, 0.02, 0.4), broken)))
    f = p.sum("MULTIPLY", p.step(f, 0.08, 1.45), p.step(depth, 0.002, 0.03))
    shade = p.ramp(p.sum("ADD", 0.5, p.sum("MULTIPLY", lines, 0.22)), (0.2, tuple(k * 0.42 for k in white)), (0.8, tuple(k * 0.92 for k in white)))
    soft = p.node("ShaderNodeBsdfDiffuse", shade)
    p.put(p.bump(p.sum("ADD", p.sum("MULTIPLY", lines, 0.022), p.sum("MULTIPLY", foam, 0.03)), 1.0), soft.inputs["Normal"])
    glow = p.node("ShaderNodeBsdfTranslucent", shade)
    milk = p.node("ShaderNodeMixShader", 0.35, soft.outputs[0], glow.outputs[0]).outputs[0]
    surface = p.node("ShaderNodeMixShader", p.sum("MULTIPLY", f, painted), surface, milk).outputs[0]
    shadow = p.node("ShaderNodeLightPath").outputs["Is Shadow Ray"]
    surface = p.node("ShaderNodeMixShader", shadow, surface, p.node("ShaderNodeBsdfTransparent").outputs[0]).outputs[0]
    p.put(surface, p.out.inputs[0])
    return p.m


def water_sheet(level, every=1, reach=0.06):
    """The stream's surface as a mesh, a little way into its banks."""
    top, wet = level.fields[0][::every, ::every], level.wet[::every, ::every]
    cell = level.cell * every
    near = distance_transform_edt(wet < 0.5) * cell < reach
    y, x = np.meshgrid(level.y0 + np.arange(top.shape[0]) * cell, level.x0 + np.arange(top.shape[1]) * cell, indexing="ij")
    return sheet("water", x, y, top, keep=near)


# ---- plants


def cut_leaves(asset, size, bend=0.25, least=900, colour=None, thin=0.45, seed=4, along="longest"):
    """Each leaf of a scanned set as its own small curled mesh, `size` metres long, stem at the origin."""
    alpha = bpy.data.images.load(scan_file(asset, "alpha"))
    alpha.colorspace_settings.name = "Non-Color"
    w, h = alpha.size
    a = np.array(alpha.pixels[:], "f4").reshape(h, w, 4)[..., 0]
    parts, n = label(a > 0.5)
    p = Paint(asset)
    at = p.node("ShaderNodeUVMap", uv_map="uv").outputs[0]
    diff = p.node("ShaderNodeTexImage", at, image=bpy.data.images.load(scan_file(asset, "diff"))).outputs[0]
    vary = p.node("ShaderNodeObjectInfo").outputs["Random"]
    diff = p.tone(diff, 1.0, p.sum("ADD", 0.72, p.sum("MULTIPLY", vary, 0.5)), p.sum("ADD", 0.488, p.sum("MULTIPLY", vary, 0.024)))
    if colour:
        diff = p.mix(1.0, diff, (*colour, 1), "MULTIPLY")
    front = p.node("ShaderNodeBsdfPrincipled", diff)
    front.inputs["Roughness"].default_value = 0.5
    back = p.node("ShaderNodeBsdfTranslucent", p.tone(diff, 1.15, 1.25))
    leaf = p.node("ShaderNodeMixShader", thin, front.outputs[0], back.outputs[0]).outputs[0]
    solid = p.node("ShaderNodeTexImage", at, image=alpha).outputs[0]
    p.put(p.node("ShaderNodeMixShader", solid, p.node("ShaderNodeBsdfTransparent").outputs[0], leaf).outputs[0], p.out.inputs[0])
    r, out = np.random.default_rng(seed), []
    spots = [(k + 1, s) for k, s in enumerate(__import__("scipy.ndimage", fromlist=["x"]).find_objects(parts))]
    for k, (rows, cols) in spots:
        if (parts[rows, cols] == k).sum() < least * (w / 1024) ** 2:
            continue
        r0, r1, c0, c1 = rows.start, rows.stop, cols.start, cols.stop
        tall, wide = r1 - r0, c1 - c0
        s, t = np.meshgrid(np.linspace(0, 1, 7), np.linspace(0, 1, 9), indexing="ij")
        long = max(tall, wide)
        x, y = (s - 0.5) * wide / long * size, (t - 0.5) * tall / long * size
        c = bend * r.uniform(0.4, 1.5, 3) * r.choice([-1, 1, 1], 3)
        z = (c[0] * (x / size) ** 2 + c[1] * (y / size) ** 2 + c[2] * x * y / size**2) * size * 1.6
        o = sheet(f"{asset}-{k}", x, y, z)
        o.data.uv_layers.new(name="uv")
        uv = np.stack([(c0 + s * wide) / w, (r0 + t * tall) / h], -1).reshape(-1, 2)
        index = np.empty(len(o.data.loops), "i4")
        o.data.loops.foreach_get("vertex_index", index)
        o.data.uv_layers["uv"].data.foreach_set("uv", uv[index].astype("f4").ravel())
        o.data.materials.append(p.m)
        bpy.context.scene.collection.objects.unlink(o)
        out.append(o)
    return out


def sow(n, near, far, spread, extra=1.5, bend=1.0):
    """`n` places on the ground, more of them near, as the eye needs."""
    y = rng.uniform(*sorted(((1 / far) ** bend, (1 / near) ** bend)), n) ** (-1 / bend)
    return rng.uniform(-1, 1, n) * (y * spread + extra), y


def plant(name, objects, x, y, z, low, high, weights=None, lean=0.08):
    for o in objects:
        o.parent = None
        o.rotation_euler = (0, 0, 0)
    size = rng.uniform(low, high, len(x))
    return kit.scatter(name, objects, np.stack([x, y, z], -1), size, weights or [1] * len(objects), lean)


def tufts(objects, strands, reach, n=8, seed=5):
    """Small plants grown together into `n` tufts of so many `strands`: one thing to keep in mind instead of dozens."""
    import bmesh
    from mathutils import Euler, Matrix

    r, made = np.random.default_rng(seed), []
    for k in range(n):
        b = bmesh.new()
        for _ in range(strands):
            start = len(b.verts)
            b.from_mesh(objects[r.integers(len(objects))].data)
            b.verts.ensure_lookup_table()
            away, way = reach * math.sqrt(r.uniform()), r.uniform(0, 2 * math.pi)
            turn = Matrix.Translation((away * math.cos(way), away * math.sin(way), -0.004 * r.uniform())) @ Euler((*r.normal(0, 0.4, 2), r.uniform(0, 6.3))).to_matrix().to_4x4()
            bmesh.ops.transform(b, matrix=turn @ Matrix.Scale(r.uniform(0.6, 1.35), 4), verts=b.verts[start:])
        m = bpy.data.meshes.new(f"tuft {k}")
        b.to_mesh(m)
        b.free()
        for material in objects[0].data.materials:
            m.materials.append(material)
        m.polygons.foreach_set("use_smooth", np.ones(len(m.polygons), bool))
        made.append(link(bpy.data.objects.new(f"tuft {k}", m)))
    return made


def litter(name, ground, x, y, needles=1.0, twigs=0.02, stones=0.0):
    """What lies about under trees: dry needles, twigs and small stones, at these places (each a share of them)."""
    kinds = (
        ("pine_sapling_medium", ["pine_sapling_medium_dry_needle_a", "pine_sapling_medium_dry_needle_b"], needles, 0.30, 0.62, 0.003, 1.5),
        ("dry_branches_medium_01", [f"dry_branches_medium_01_{k}" for k in "abc"], twigs, 0.25, 0.7, 0.0, 0.12),
        ("bark_debris_01", [f"bark_debris_01_{k}_LOD1" for k in "abcd"], twigs, 0.2, 0.55, 0.0, 0.3),
        ("rock_07", ["rock_07_LOD0"], stones, 0.10, 0.45, -0.008, 0.5),
        ("stone_01", ["stone_01_LOD2"], stones, 0.15, 0.6, -0.006, 0.5),
    )
    for asset, names, share, low, high, up, lean in kinds:
        ok = rng.uniform(size=len(x)) < share
        if ok.any():
            found = kit.grab(asset, names)
            if "needle" in names[0]:
                tinted(found, 0.62, 0.42)
            if "branches" in names[0]:
                tinted(found, 0.8, 0.40)
            plant(f"{name} {asset}", found, x[ok], y[ok], ground(x[ok], y[ok]) + up, low, high, None, lean)


def tinted(objects, saturation=1.0, value=1.0, hue=0.5):
    """Turns a plant's leaf colour a little: a season, or a softer green than the scan's. Pairs: a range, copy by copy."""
    done = set()
    for m in {m for o in objects for m in o.data.materials if m and m.use_nodes}:
        p = Paint("", m)
        for n in [n for n in p.t.nodes if n.type == "TEX_IMAGE" and n.image and n.image.colorspace_settings.name == "sRGB" and "alpha" not in n.image.name]:
            for l in list(n.outputs[0].links):
                to = l.to_socket
                p.t.links.new(p.tone(n.outputs[0], *each(p, saturation, value, hue)), to)
        done.add(m.name)
    return objects


def light_up(light, day, night):
    """The sky and its sun or moon. `day` and `night`: (sky, sun left, sun high, power, colour, sky's
    strength); a seventh for the night, a colour, makes it an evening: that sky as it is, only tinted."""
    kit.sky(*(day if light.startswith("day") else night[:6]))
    scene = bpy.context.scene
    if light.startswith("night"):  # the moon is white; what is blue at night is the air, and so the shade
        nodes, link_ = scene.world.node_tree.nodes, scene.world.node_tree.links.new
        photo = next(n for n in nodes if n.type == "TEX_ENVIRONMENT")
        gray, blue = nodes.new("ShaderNodeHueSaturation"), nodes.new("ShaderNodeMix")
        blue.data_type, blue.blend_type = "RGBA", "MULTIPLY"
        gray.inputs["Saturation"].default_value, blue.inputs[0].default_value = (1.0 if night[6:] else 0.2), 1.0
        blue.inputs[7].default_value = (*(night[6] if night[6:] else (0.46, 0.92, 1.75)), 1)
        link_(photo.outputs[0], gray.inputs["Color"])
        link_(gray.outputs[0], blue.inputs[6])
        link_(blue.outputs[2], nodes["Background"].inputs[0])
    scene.cycles.sample_clamp_indirect = 5
    scene.view_layers[0].use_pass_object_index = True
    scene.cycles.use_auto_tile, scene.cycles.tile_size = True, 1024  # a big picture in pieces: far less memory


def focus(metres, stop):
    """The lens: sharp at `metres`, softer nearer and further, as at f/`stop` on a full-size camera."""

    def set_lens(scene, *_):
        lens = scene.camera.data
        lens.dof.use_dof, lens.dof.focus_distance, lens.dof.aperture_fstop = True, metres, stop

    bpy.app.handlers.render_init.append(set_lens)


def leaves(objects):
    """Marks what stirs in the wind: streams-plate.py finds it in the picture again."""
    for o in objects:
        o.pass_index = 7
    return objects
