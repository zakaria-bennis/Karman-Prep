"""What the Heights places share: measured mountains (heights-land.py) seen from a chosen spot, with scanned rock
standing out of them, snow, loose stones, grass and forest lying where they would, and a near ground to stand on.

A place's own script (scripts/dev/<name>-scene.py) sets the view, calls mountains(), ground(), grow() and strew(),
then a sky and kit.render. World as in places/scene_kit.py: metres, x right, y ahead, z up from the camera's feet.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import scene_kit as kit  # noqa: E402

rng = kit.rng
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = float(os.environ.get("FINE", "1" if width > 1300 else "2"))  # 2: half as many places each way, for a look
ONLY = os.environ.get("ONLY", "")  # leave trees and plants out while composing: ONLY=land


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Land:
    """The measured land as the camera sees it: `east`, `north` metres from the named point, looking along
    `bearing` (degrees from north). Heights are from the camera's feet."""

    def __init__(self, name, east, north, bearing, soften=0.0, change=None):
        root = f"{kit.ASSETS}/{name}"
        self.layers = [(np.load(f"{root}/{k}.npy"), json.load(open(f"{root}/{k}.json"))) for k in ("wide", "far", "near")]
        if soften:
            self.layers = [(gaussian_filter(z, soften / at["step"]), at) for z, at in self.layers]
        self.east, self.north, self.b, self.change, self.foot = east, north, math.radians(bearing), None, 0.0
        self.bumps = lambda x, y: 0.0  # what ground() adds: things stand on it
        self.foot = float(self.at(np.zeros(1), np.zeros(1))[0])
        self.change = change

    def at(self, x, y, order=1):
        if np.ndim(x) == 0:
            return float(self.at(np.array([x]), np.array([y]), order)[0])
        b, x, y = self.b, np.asarray(x, "f8"), np.asarray(y, "f8")
        e, n = self.east + y * math.sin(b) + x * math.cos(b), self.north + y * math.cos(b) - x * math.sin(b)
        whole = None
        for z, at in self.layers:
            r, c = (at["north"] - n) / at["step"], (e - at["east"]) / at["step"]
            v = map_coordinates(z, [r, c], order=order, mode="nearest", prefilter=False)
            edge = np.minimum(np.minimum(r, z.shape[0] - r), np.minimum(c, z.shape[1] - c)) * at["step"]
            whole = v if whole is None else whole + (v - whole) * smooth(100, 700, edge)
        h = whole - self.foot - (x * x + y * y) / 14.9e6
        return self.change(x, y, h) if self.change else h

    def map(self, make, layer=1):
        """Numbers worked out from the whole measured land (make(heights, metres in a step)), as the camera sees them."""
        z, at = self.layers[layer]
        m = make(z, at["step"]).astype("f4")

        def look(x, y):
            b, x, y = self.b, np.asarray(x, "f8"), np.asarray(y, "f8")
            e, n = self.east + y * math.sin(b) + x * math.cos(b), self.north + y * math.cos(b) - x * math.sin(b)
            return map_coordinates(m, [(at["north"] - n) / at["step"], (e - at["east"]) / at["step"]], order=1, mode="nearest")

        return look

    def aerial(self, name, soften=9.0):
        """The ground photographed from the air (heights-land.py ... photo) with that day's sun taken out: shade is lifted
        over `soften` metres. Gives look(x, y) -> red, green, blue and how green a spot is (above 0.15: leaves), and
        writes the picture Paint.above() lays."""
        from PIL import Image

        root = f"{kit.ASSETS}/{name}/photo"
        box = json.load(open(root + ".json"))
        c = (np.asarray(Image.open(root + ".png"), "f4") / 255) ** 2.2
        red, infra = np.asarray(Image.open(root + ".png"))[..., 0].astype("f4"), np.asarray(Image.open(root + "-ir.png"), "f4")
        step = (box["east"] - box["west"]) / c.shape[1]
        dim = c.mean(-1) + 0.004
        around, wide = (np.exp(gaussian_filter(np.log(dim), s / step)) for s in (soften, 160))
        c = c * np.clip(wide / around, 0.7, 3.0)[..., None] ** 0.75
        Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype("u1")).save(root + "-even.png")
        self.box, self.even = box, root + "-even.png"
        every = np.dstack([c, (infra - red) / (infra + red + 1)]).astype("f4")

        def look(x, y):
            b, x, y = self.b, np.asarray(x, "f8"), np.asarray(y, "f8")
            e, n = self.east + y * math.sin(b) + x * math.cos(b), self.north + y * math.cos(b) - x * math.sin(b)
            at = [(box["north"] - n) / step - 0.5, (e - box["west"]) / step - 0.5]
            return np.stack([map_coordinates(every[..., k], at, order=1, mode="nearest") for k in range(4)], -1)

        return look

    def finer(self, name, below=None):
        """Lays the laser survey (heights-land.py ... fine) over the rest, moved up or down to meet it, and puts the
        camera's feet back on the ground. `below`: what it says under this height is water, and is left alone."""
        z, at = np.load(f"{kit.ASSETS}/{name}/fine.npy"), json.load(open(f"{kit.ASSETS}/{name}/fine.json"))
        rough, coarse = self.layers[-1]
        n, e = at["north"] - np.arange(z.shape[0]) * at["step"], at["east"] + np.arange(z.shape[1]) * at["step"]
        old = np.empty_like(z)
        for k in range(0, len(n), 400):
            r, c = np.meshgrid((coarse["north"] - n[k : k + 400]) / coarse["step"], (e - coarse["east"]) / coarse["step"], indexing="ij")
            old[k : k + 400] = map_coordinates(rough, [r, c], order=1, mode="nearest")
        bad = np.isnan(z) | (z < below if below is not None else False)
        z = np.where(bad, old, z - np.median((z - old)[~bad][::97]))
        self.layers.append((z.astype("f4"), at))
        change, self.change, self.foot = self.change, None, 0.0
        self.foot, self.change = self.at(0.0, 0.0), change
        print("feet", self.foot, "m above the sea", flush=True)

    def steep(self, x, y, d=5.0):
        """How steep it is over `d` metres: 1 is 45 degrees."""
        return np.hypot(self.at(x + d, y) - self.at(x - d, y), self.at(x, y + d) - self.at(x, y - d)) / 2 / d

    def hollow(self, x, y, d):
        """How far a spot lies below the ground `d` metres around it: where soil, snow and trees gather."""
        turns = ((1, 0), (-1, 0), (0, 1), (0, -1), (0.7, 0.7), (-0.7, 0.7), (0.7, -0.7), (-0.7, -0.7))
        return sum(self.at(x + d * a, y + d * b) for a, b in turns) / 8 - self.at(x, y)

    def above(self, h):
        """Metres above the sea."""
        return h + self.foot


# ---- scans as numbers
_reliefs = {}


def file_of(asset, kind):
    folder = f"{kit.ASSETS}/{asset}/textures/"
    return folder + next(f for f in sorted(os.listdir(folder)) if f"_{kind}" in f)


def relief(asset, flat=0):
    """A scan's heights, -0.5 to 0.5, 2048 across. `flat`: keep only what is smaller than this many places."""
    if (asset, flat) not in _reliefs:
        img = bpy.data.images.load(file_of(asset, "height" if asset == "snow_field_aerial" else "disp"))  # Pillow would drop half of its sixteen bits
        n = img.size[0]
        every = np.empty(len(img.pixels), "f4")  # read this way: as a plain list it takes gigabytes
        img.pixels.foreach_get(every)
        h = every.reshape(n, n, -1)[::-1, :, 0]
        bpy.data.images.remove(img)
        h = h.reshape(2048, n // 2048, 2048, -1).mean((1, 3)) if n >= 2048 else np.kron(h, np.ones((2048 // n,) * 2))
        if flat:
            h = h - gaussian_filter(h, flat, mode="wrap")
        lo, hi = np.percentile(h, [1, 99])
        _reliefs[asset, flat] = np.clip((h - lo) / (hi - lo), -0.2, 1.2) - 0.5
    return _reliefs[asset, flat]


def laid(h, p, n, wide):
    """A scanned relief laid on the land from its three sides, `wide` metres to a repeat."""
    w = np.abs(n) ** 14  # nearly one side only: two laid over each other would blur into wax
    w /= w.sum(-1, keepdims=True)
    k = 2048 / wide
    side = lambda u, v: map_coordinates(h, np.stack([-v * k % 2048, u * k % 2048]), order=1, mode="wrap")  # noqa: E731
    return side(p[..., 1], p[..., 2]) * w[..., 0] + side(p[..., 0], p[..., 2]) * w[..., 1] + side(p[..., 0], p[..., 1]) * w[..., 2]


def facing(p):
    n = np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0))
    return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)


_patches = {}


def patches(x, y, metres, seed=0):
    """Soft patches about `metres` across, spread around 0 with a spread of 1, the same wherever they are asked for."""
    if seed not in _patches:
        q = sum(gaussian_filter(np.random.default_rng(90 + seed + k).normal(size=(1024, 1024)), s, mode="wrap") * s * a for k, (s, a) in enumerate(((16, 1), (7, 0.55), (3, 0.3))))
        _patches[seed] = (q / q.std()).astype("f4")
    k = 32 / metres
    return map_coordinates(_patches[seed], np.stack([y * k % 1024, x * k % 1024]), order=1, mode="wrap")


def sheet(name, p, fields=(), keep=None):
    """A surface from a grid of points (rows, columns, 3), with numbers on every point for its material."""
    rows, cols = p.shape[:2]
    i = np.arange(rows * cols).reshape(rows, cols)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    if keep is not None:
        faces = faces[keep.ravel()[faces].any(1)]
    kept, faces = np.unique(faces, return_inverse=True)
    faces = faces.reshape(-1, 4)
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(kept))
    m.vertices.foreach_set("co", p.reshape(-1, 3)[kept].astype("f4").ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.ravel().astype("i4"))
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
    for key, values in fields:
        m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.asarray(values, "f4").ravel()[kept])
    m.update(calc_edges=True)
    m.shade_smooth()
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    print(name, len(kept), "places", flush=True)
    return o


# ---- materials
class Paint:
    """A material, one node at a time."""

    def __init__(self, name, material=None):
        self.m = material or bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.body = next(n for n in self.t.nodes if n.type == "BSDF_PRINCIPLED")
        self.body.inputs["Specular IOR Level"].default_value = 0.2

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

    def set(self, **values):
        for k, v in values.items():
            self.put(v, self.body.inputs[k.replace("_", " ")])

    def sum(self, op, *v):
        return self.node("ShaderNodeMath", *v, operation=op).outputs[0]

    def mix(self, f, a, b, how="MIX"):
        n = self.node("ShaderNodeMix", data_type="RGBA", blend_type=how)
        for v, key in ((f, 0), (a, 6), (b, 7)):
            self.put((*v, 1) if isinstance(v, tuple) and len(v) == 3 else v, n.inputs[key])
        return n.outputs[2]

    def number(self, key):
        return self.node("ShaderNodeAttribute", attribute_name=key).outputs["Fac"]

    def finish(self, colour, height, rough=0.82, strength=0.75, deep=0.85):
        """The last step: a colour, and how high every point stands, in about metres."""
        bump = self.node("ShaderNodeBump", strength, deep)
        self.put(height, bump.inputs["Height"])
        self.set(Base_Color=colour, Roughness=rough, Normal=bump.outputs[0])

    def place(self, metres, shift=0.0, warp=None):
        """Where a point is in the world, counted in `metres` (one number, or one for each of x, y and z)."""
        v = self.node("ShaderNodeNewGeometry").outputs["Position"]
        if warp is not None:
            v = self.node("ShaderNodeVectorMath", v, warp, operation="ADD").outputs[0]
        m = metres if isinstance(metres, tuple) else (metres,) * 3
        return self.node("ShaderNodeVectorMath", v, tuple(1 / k for k in m), (shift, shift * 1.7, shift * 0.6), operation="MULTIPLY_ADD").outputs[0]

    def noise(self, metres, detail=6.0, rough=0.55, shift=0.0, bend=0.0):
        """Cloudy numbers from 0 to 1 at their true size, as fine as the picture asks for."""
        n = self.node("ShaderNodeTexNoise")
        self.put(self.place(metres, shift), n.inputs["Vector"])
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Roughness"].default_value, n.inputs["Distortion"].default_value = 1.0, detail, rough, bend
        return n.outputs[0]

    def cracks(self, metres, wide, shift=0.0, sway=6.0):
        """1 in a crack, 0 between: the seams of blocks about `metres` across, each `wide` metres, swaying as rock's do."""
        w = self.node("ShaderNodeTexNoise")
        self.put(self.place(max(metres) if isinstance(metres, tuple) else metres, shift + 3), w.inputs["Vector"])
        w.inputs["Scale"].default_value, w.inputs["Detail"].default_value = 1.6, 3.0
        off = self.node("ShaderNodeVectorMath", w.outputs[1], (sway * 2,) * 3, (-sway,) * 3, operation="MULTIPLY_ADD").outputs[0]
        v = self.node("ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE")
        self.put(self.place(metres, shift, off), v.inputs["Vector"])
        v.inputs["Scale"].default_value = 1.0
        size = min(metres) if isinstance(metres, tuple) else metres
        return self.ramp(v.outputs[0], wide / size, 0.25 * wide / size)

    def snowed(self, lie, level=0.47, share=1.25, small=0.55):
        """Where snow covers the rock, 0 to 1. It answers to the broken surface itself, from gullies down to ledges no
        wider than a boot; `lie`: how well the land at large would hold it (0: hardly), `level`: how flat a ledge must be,
        `small`: how much the smallest shapes count. Too much of that is a sprinkle; the great gullies must stay clean."""
        up = self.node("ShaderNodeSeparateXYZ", self.node("ShaderNodeNewGeometry").outputs["Normal"]).outputs[2]
        beds = self.sum("SUBTRACT", self.noise((7, 7, 1.7), 5, 0.70, 30), 0.5)
        ragged = self.sum("SUBTRACT", self.noise((3.2, 3.2, 8), 5, 0.70, 31), 0.5)
        lie = self.sum("ADD", self.sum("MULTIPLY", share, lie), self.sum("MULTIPLY", 3.6, self.sum("SUBTRACT", up, level)))
        lie = self.sum("ADD", lie, self.sum("ADD", self.sum("MULTIPLY", 2.6 * small, beds), self.sum("MULTIPLY", 2.0 * small, ragged)))
        return self.ramp(lie, -0.12, 0.16)

    def ramp(self, v, low, high, to_low=0.0, to_high=1.0):
        n = self.node("ShaderNodeMapRange", v, low, high, to_low, to_high)
        n.interpolation_type = "SMOOTHSTEP"
        return n.outputs[0]

    def tone(self, c, colour, value, tint=(1, 1, 1)):
        c = self.node("ShaderNodeHueSaturation", None, colour, value, 1.0, c).outputs[0]
        return self.mix(1.0, c, tint, "MULTIPLY") if tint != (1, 1, 1) else c

    def scan(self, asset, what, metres, turn=0.0, box=True):
        """A scanned picture laid over the world, `metres` wide."""
        img = bpy.data.images.load(file_of(asset, what), check_existing=True)
        if what not in ("diff", "col"):
            img.colorspace_settings.name = "Non-Color"
        place = self.node("ShaderNodeMapping", self.node("ShaderNodeNewGeometry").outputs["Position"])
        place.inputs["Rotation"].default_value, place.inputs["Scale"].default_value = (0, 0, turn), (1 / metres,) * 3
        n = self.node("ShaderNodeTexImage", place.outputs[0], image=img)
        if box:
            n.projection, n.projection_blend = "BOX", 0.3
        return n.outputs[0]


    def above(self, land):
        """The ground's own colours, photographed from the air (Land.aerial), laid straight down; and 1 where there are any."""
        b, q = land.b, land.box
        w, t = q["east"] - q["west"], q["north"] - q["south"]
        v = self.node("ShaderNodeNewGeometry").outputs["Position"]
        side = lambda *k: self.node("ShaderNodeVectorMath", v, k, operation="DOT_PRODUCT").outputs["Value"]  # noqa: E731
        x = self.sum("ADD", side(math.cos(b) / w, math.sin(b) / w, 0), (land.east - q["west"]) / w)
        y = self.sum("ADD", side(-math.sin(b) / t, math.cos(b) / t, 0), (land.north - q["south"]) / t)
        n = self.node("ShaderNodeTexImage", self.node("ShaderNodeCombineXYZ", x, y).outputs[0], image=bpy.data.images.load(land.even, check_existing=True), extension="CLIP")
        return n.outputs[0], n.outputs[1]


# ---- mountains
def facets(p, size, tall, seed=0, beds=(0.0, 0.0, 1.6)):
    """Rock as it breaks: blocks about `size` metres across, each with one flat face tilted its own way, and a sharp
    step to the next. `tall`: how far they stand in and out, in metres. `beds`: which way it splits most easily."""
    from scipy.spatial import cKDTree

    gen = np.random.default_rng(700 + seed + int(size * 10))
    q = p.reshape(-1, 3).astype("f4")
    a = np.linalg.norm(np.cross(p[1:, :-1] - p[:-1, :-1], p[:-1, 1:] - p[:-1, :-1]), axis=-1).ravel()  # how much ground each dot stands for
    where = np.flatnonzero(gen.random(len(a)) < a / size**2)
    rows, cols = np.unravel_index(where, (p.shape[0] - 1, p.shape[1] - 1))
    s = p[rows, cols] * (1, 1, beds[2])
    _, near = cKDTree(s).query(q * np.array((1, 1, beds[2]), "f4"), workers=-1)
    tilt = gen.normal(size=(len(s), 3)).astype("f4")
    tilt /= np.linalg.norm(tilt, axis=1, keepdims=True)
    base = gen.uniform(-0.5, 0.5, len(s)).astype("f4")
    off = np.einsum("ij,ij->i", q - p[rows, cols][near], tilt[near]) / size
    return (tall * (np.clip(off, -0.8, 0.8) * 0.9 + base[near])).reshape(p.shape[:2])


def split(*layers, wall=(0.60, 0.82), sway=7.0):
    """Relief for mountains(calm=...): the beds and joints a mountain is really built of. Each layer: (metres apart,
    metres out, which way it is stacked (x, y, z), seed). Along each one the rock stands out, then steps back at a sharp
    edge; in places a layer is missing and the face is smooth."""

    def out(x, y, h, p, n):
        lie = patches(x + 0.4 * h, y, 240, 25) * sway + 0.25 * sway * patches(x + 0.8 * h, y, 34, 26)
        sum_ = 0
        for apart, deep, way, seed in layers:
            along = (x * way[0] + y * way[1] + h * way[2] + lie * min(1, apart / 20)) / apart
            which, step = np.floor(along), along % 1
            tall = 0.35 + 1.1 * np.random.default_rng(seed).random(4096)[(which.astype("i8") % 4096)]  # no two beds alike
            sum_ = sum_ + deep * tall * (0.55 * step + 0.45 - smooth(0.90, 1.0, step)) * smooth(-0.5, 0.7, patches(x + 0.5 * h, y - 0.3 * h, apart * 14, seed))
        return sum_ * (1 - smooth(*wall, n[..., 2]))

    return out


def mountains(land, name, start, end, half, paint, rows=None, cols=2100, rock=((15, "marble_cliff_01", 260), (7, "marble_cliff_05", 95), (2.4, "marble_cliff_01", 41)),
              snow=lambda x, y, h, flat: np.full(h.shape, -99.0), green=lambda x, y, h, flat: np.zeros(h.shape), raw=0.15, wide=None, keep=None, shape=None, order=3, face=0.0, more=lambda x, y, h, flat: [], calm=None, fill=4.5, much=None, blocks=(), quiet=None, eye=None):  # fmt: skip
    """The land from `start` to `end` metres ahead, as fine as the picture shows it.

    rock: (metres tall, scan, metres to a repeat): the scans laid larger than life, one inside another, since rock
    breaks the same way at every size; full on steep ground, `raw` of it on flat. snow(x, y, height, flat) says how
    many metres of snow would lie there (flat: 1 is level, 0 a wall); it fills hollows first and buries what is
    lower than itself. green(...) from 0 to 1: grass or forest floor. Both are numbers on the surface for `paint`, as are those of more(...).
    fill: how far, in places, snow evens out the rock under it.
    much(x, y): how much of all that relief there is, from 0 to 1, to ease one sheet into another.
    eye: the camera's height: leaves out what is hidden from it, often half of everything.
    blocks: (metres across, metres in and out), see facets(). quiet(x, y, height, flat): how much of the relief shows,
    from 0 to 1: deep snow buries it.
    calm(x, y, height, points, facing): relief of its own to add, for a glacier's ice."""
    if os.environ.get("SHOW") and name not in os.environ["SHOW"]:  # one sheet alone, for a quick look
        return None
    ratio = 1.15 * math.tan(math.radians(half)) * 2 / cols * fine  # a step ahead is as long as a step across
    y = np.geomspace(start, end, int((rows or math.log(end / start) / ratio / 1.7) / (fine if rows else 1)))
    u = np.linspace(-1, 1, int(cols / fine)) * (wide or 1.12 * math.tan(math.radians(half)))
    Y, U = np.meshgrid(y, u, indexing="ij")
    X = U * Y
    h = land.at(X, Y, order)
    if shape:
        h = shape(X, Y, h)
    p = np.stack([X, Y, h], -1).astype("f4")
    n = facing(p)
    px = 1 / fine
    flat = facing(np.stack([X, Y, gaussian_filter(h, 4 * px)], -1))[..., 2]
    # what stands out is planed flat at `face`: rock splits into flat faces with cracks between, it does not swell
    plane = lambda v: np.where(v > face, face + (v - face) * 0.12, v)  # noqa: E731
    stone = sum(tall * 1.5 * plane(laid(relief(scan), p, n, repeat)) for tall, scan, repeat in rock)
    stone = stone * np.clip((1.02 - flat) / 0.3, raw, 1)
    if calm:
        stone = stone + calm(X, Y, h, p, n)
    if blocks:
        # one wall is broken small, the next is a clean slab with a few great cracks
        some = lambda i, size: 0.12 + 1.15 * smooth(-0.5, 1.1, patches(X, Y, size * 11, 60 + i)) if i else 1  # noqa: E731
        stone = stone + sum(facets(p, size, tall, i) * some(i, size) for i, (size, tall) in enumerate(blocks)) * np.clip((1.02 - flat) / 0.3, raw, 1)
    if quiet:
        stone = stone * quiet(X, Y, h, flat)
    if much:
        stone = stone * much(X, Y)
    lie = snow(X, Y, h, flat)
    cover = gaussian_filter(stone, fill * px) + lie
    soft = 0.08 * rock[0][0] * 0.4
    white = 1 / (1 + np.exp(np.clip((stone - cover) / soft * 2, -30, 30)))
    q = p + n * np.maximum(stone, cover)[..., None]
    fields = [("snow", white), ("green", green(X, Y, h, flat)), ("steep", 1 - flat), ("high", h / 1000), *more(X, Y, h, flat)]
    if keep:
        kept = keep(X, Y, q[..., 2])
    elif eye:  # each column is one line of sight: what lies well below its highest so far, nobody sees
        rise = (q[..., 2] - eye) / Y
        kept = rise >= np.maximum.accumulate(rise, 0) - np.maximum(30, 0.02 * Y) / Y
    else:
        kept = None
    o = sheet(name, q, fields, kept)
    o.data.materials.append(paint.m)
    return o


def stone_paint(name, wide, tone=(0.42, 0.46), tint=(0.86, 0.95, 1.0), scans=("marble_cliff_05", "marble_cliff_01"), snow=(0.86, 0.89, 0.93), loose=None, green=None, crack=0.6):
    """Rock from two scans, with loose stones where it is less steep (loose: scan, metres, tone, tint), grass or
    forest floor where `green` is, and snow over all. `crack`: how dark the rock is down in its own cracks."""
    p = Paint(name)
    c = p.mix(0.45, p.scan(scans[0], "diff", wide), p.scan(scans[1], "diff", wide * 2.7, 0.6))
    c = p.tone(c, *tone, tint)
    deep = p.mix(0.5, p.scan(scans[0], "disp", wide), p.scan(scans[1], "disp", wide * 2.7, 0.6))
    ramp = p.node("ShaderNodeMapRange", deep, 0.30, 0.62, 1 - crack, 1.12)
    c = p.mix(1.0, c, ramp.outputs[0], "MULTIPLY")
    bump = p.node("ShaderNodeBump", 0.7, wide * 0.035)
    p.put(deep, bump.inputs["Height"])
    if loose:
        scan, metres, how, dye = loose
        l = p.mix(0.5, p.scan(scan, "diff", metres), p.scan(scan, "diff", metres * 3.7, 1.0))  # noqa: E741
        c = p.mix(p.node("ShaderNodeMapRange", p.number("steep"), 0.16, 0.30).outputs[0], p.tone(l, *how, dye), c)
    if green:
        scan, metres, how, dye = green
        g = p.mix(0.5, p.scan(scan, "diff", metres, 0.3), p.scan(scan, "diff", metres * 4.3, 1.3))
        c = p.mix(p.number("green"), c, p.tone(g, *how, dye))
    white = p.mix(0.7, p.tone(p.scan("snow_02", "diff", 60), 0.3, 1.6), snow)
    p.put(p.sum("MULTIPLY", 0.8, p.sum("SUBTRACT", 1.0, p.number("snow"))), bump.inputs["Strength"])
    p.set(Base_Color=p.mix(p.number("snow"), c, white), Roughness=0.78, Normal=bump.outputs[0])
    return p


def true_rock(name, dark=(0.132, 0.128, 0.124), light=(0.238, 0.230, 0.219), warm=(0.27, 0.215, 0.155), fresh=(0.36, 0.348, 0.332), stains=1.0, seams=1.0, scale=1.0):
    """Rock at its true size, as a long lens sees it: crystals, lichen, water stains a metre or two wide, seams between
    peeling shells and upright joints. `scale`: how large its blocks are beside Yosemite's. The caller lays soil, grass
    or snow over `colour`, then calls finish()."""
    p = Paint(name)
    up = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Normal"]).outputs[2]
    wall = p.ramp(up, 0.90, 0.62)
    # the rock: gray crystals, paler where a sheet has lately gone, warmer where iron has run
    c = p.mix(p.ramp(p.noise(26, 6, 0.6, 1), 0.36, 0.64), dark, light)
    c = p.mix(p.sum("MULTIPLY", 0.55, p.ramp(p.noise(70, 6, 0.6, 2), 0.50, 0.68)), c, warm)
    c = p.mix(p.sum("MULTIPLY", 0.6, p.ramp(p.noise((34, 34, 90), 6, 0.62, 3), 0.56, 0.68)), c, fresh)
    # lichen and shade in every small pit
    c = p.mix(1.0, c, p.ramp(p.noise(2.6, 3, 0.72, 4), 0.30, 0.66, 0.52, 1.28), "MULTIPLY")
    c = p.mix(1.0, c, p.ramp(p.noise(0.7, 1, 0.7, 5), 0.25, 0.75, 0.72, 1.25), "MULTIPLY")
    # water: thin black threads and broad gray ones, straight down, from where a seam lets it out
    from_seam = p.ramp(p.noise((48, 48, 70), 3, 0.6, 6), 0.36, 0.54, 0.25, 1.0)
    thin = p.ramp(p.noise((5.5, 5.5, 260), 4, 0.70, 7), 0.45, 0.53)
    broad = p.ramp(p.noise((24, 24, 520), 5, 0.62, 8), 0.44, 0.58)
    wet = p.sum("MULTIPLY", p.sum("MULTIPLY", stains, wall), p.sum("MULTIPLY", from_seam, p.sum("MAXIMUM", p.sum("MULTIPLY", 0.92, thin), p.sum("MULTIPLY", 0.80, broad))))
    c = p.mix(wet, c, (0.040, 0.042, 0.046))
    pale = p.sum("MULTIPLY", wall, p.sum("MULTIPLY", 0.4, p.ramp(p.noise((5.5, 5.5, 190), 3, 0.6, 9), 0.56, 0.66)))
    c = p.mix(pale, c, (0.40, 0.385, 0.36))
    # seams between the shells, and the upright joints that cut them
    seam = p.sum("MULTIPLY", p.ramp(p.noise(80, 2, 0.5, 10), 0.50, 0.62), p.cracks((120 * scale, 120 * scale, 40 * scale), 0.6, 11, 26.0 * scale))
    joint = p.sum("MULTIPLY", p.ramp(p.noise(55, 2, 0.5, 12), 0.54, 0.64), p.cracks((26 * scale, 26 * scale, 150 * scale), 0.35, 13, 7.0 * scale))
    small = p.sum("MULTIPLY", p.ramp(p.noise(22, 2, 0.5, 14), 0.54, 0.66), p.cracks(9.0 * scale, 0.16, 15, 4.0 * scale))
    split = p.sum("MAXIMUM", p.sum("MAXIMUM", seam, joint), p.sum("MULTIPLY", 0.8, small))
    c = p.mix(p.sum("MULTIPLY", 0.86 * seams, split), c, (0.030, 0.029, 0.027))
    height = p.sum("ADD", p.sum("MULTIPLY", 0.9, p.noise(3.2, 4, 0.68, 16)), p.sum("MULTIPLY", 0.35, p.noise(0.8, 1, 0.65, 17)))
    height = p.sum("SUBTRACT", height, p.sum("MULTIPLY", 0.9, split))
    p.colour, p.height, p.split = c, height, split
    return p


# ---- plants and stones
def seen(land, x, y, tall, eye, start=0.03):
    """Is anything of a thing this tall in sight, or is a ridge in front?"""
    h = land.at(x, y)
    ok = np.ones(len(x), bool)
    for k in np.linspace(start, 0.97, 28):
        ok &= eye + (h + tall - eye) * k > land.at(x * k, y * k) - 1
    return ok, h


def grow(land, name, kinds, weights, start, end, apart, low, high, half, eye, thick, tall=26, sink=0.4, lean=0.03, wide=None):
    """Trees or plants from `start` to `end` metres ahead. thick(x, y, height) is how likely one stands there."""
    if ONLY == "land":
        return
    f = wide or math.tan(math.radians(half)) * 1.1
    rows = [np.stack([x := np.arange(-(y * f + 30), y * f + 30, apart), np.full(len(x), y)], -1) for y in np.arange(start, end, apart)]
    p = np.concatenate(rows) + rng.uniform(-0.5, 0.5, (sum(map(len, rows)), 2)) * apart
    p = p[rng.uniform(size=len(p)) < thick(p[:, 0], p[:, 1], land.at(p[:, 0], p[:, 1]))]
    ok, h = seen(land, p[:, 0], p[:, 1], tall, eye)
    p = p[ok]
    h = land.at(p[:, 0], p[:, 1], 3)  # read just as the ground's own surface is
    if len(p):
        size = np.clip(rng.normal((low + high) / 2, (high - low) / 3.2, len(p)), low * 0.6, high * 1.2)
        return kit.scatter(name, kinds, np.stack([p[:, 0], p[:, 1], h + land.bumps(p[:, 0], p[:, 1]) - sink], -1), size, weights, lean)


def varied(things, colours):
    """The same plants in many greens: every one that is planted takes its own shade between these (how much colour, how
    bright, tint). Copies would each cost the renderer a whole tree."""
    done = set()
    for m in {m for o in things for m in o.data.materials if m}:
        for t in {m.node_tree, *(n.node_tree for n in m.node_tree.nodes if n.type == "GROUP" and n.node_tree)} - done:
            done.add(t)
            for n in [n for n in t.nodes if n.type == "TEX_IMAGE" and n.image and ("diff" in n.image.name or "_col" in n.image.name)]:
                to = [k.to_socket for k in n.outputs[0].links]
                one, shade, hue, dye = (t.nodes.new("ShaderNode" + k) for k in ("ObjectInfo", "ValToRGB", "HueSaturation", "Mix"))
                dye.data_type, dye.blend_type, dye.inputs[0].default_value = "RGBA", "MULTIPLY", 1
                stops = shade.color_ramp.elements
                while len(stops) < len(colours):
                    stops.new(0.5)
                for k, (_, bright, tint) in enumerate(colours):
                    stops[k].position, stops[k].color = k / max(1, len(colours) - 1), (*(bright * c for c in tint), 1)
                hue.inputs["Saturation"].default_value = sum(c[0] for c in colours) / len(colours)
                t.links.new(one.outputs["Random"], shade.inputs[0])
                t.links.new(n.outputs[0], hue.inputs["Color"])
                t.links.new(hue.outputs[0], dye.inputs[6])
                t.links.new(shade.outputs[0], dye.inputs[7])
                for socket in to:
                    t.links.new(dye.outputs[2], socket)
    return things


def wild(things, each, dead=0):
    """Mountain trees out of a few scanned forest ones, which are bare for half their trunk: `each` new ones from every
    scan, in their skirts to the ground, the firs true cones, thinned on one side, bitten into, bent or broken off
    short; and `dead` ones with the needles gone. Each keeps its bark and twigs as scanned."""
    out = []
    for o in things:
        n = len(o.data.vertices)
        co = np.empty(n * 3, "f4")
        o.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)
        tall, angle, wide = co[:, 2].max(), np.arctan2(co[:, 1], co[:, 0]), np.hypot(co[:, 0], co[:, 1])
        for k in range(each + dead):
            c = o.copy()
            c.data = o.data.copy()
            p, up = co.copy(), np.clip(co[:, 2] / tall, 0, 1)
            a, b, s = rng.uniform(0, math.tau, 3), rng.uniform(4, 11, 3), rng.uniform(0.10, 0.26, 3)
            shape = 1 + s[0] * np.cos(angle - a[0]) + s[1] * np.sin(up * b[0] + 2 * angle + a[1]) + s[2] * np.sin(up * b[1] * 2.3 - angle + a[2])
            fir = "fir" in o.name
            bare = rng.uniform(0.26, 0.42) if fir else rng.uniform(0.08, 0.30)
            p[:, 2] = (p[:, 2] - bare * tall) / (1 - bare)
            up = np.clip(p[:, 2] / tall, 0, 1)
            shape = shape * (np.interp(up, [0, 0.12, 0.6, 1], [1.25, 1.42, 0.86, 0.42]) if fir else np.interp(up, [0, 0.3, 0.75, 1], [0.9, 1.25, 1.05, 0.6]))
            p[:, :2] *= np.clip(shape * rng.uniform(0.72, 1.02), 0.25, 1.7)[:, None] ** np.clip(wide / 0.35, 0, 1)[:, None]
            lean = rng.normal(0, 0.05 * tall, 2)
            p[:, :2] += lean * up[:, None] ** 2
            cut = rng.uniform(0.72, 0.9) if rng.random() < 0.3 else 2.0
            p[:, 2] = np.where(up > cut, cut * tall + (p[:, 2] - cut * tall) * 0.12, p[:, 2])
            c.data.vertices.foreach_set("co", p.ravel())
            c.data.update()
            if k >= each:  # the needles go: what is left is trunk and boughs
                bark = [q for q, m in enumerate(c.data.materials) if m and any(w in m.name.lower() for w in ("bark", "trunk", "branch"))] or [0]
                which = np.empty(len(c.data.polygons), "i4")
                c.data.polygons.foreach_get("material_index", which)
                import bmesh

                b_ = bmesh.new()
                b_.from_mesh(c.data)
                b_.faces.ensure_lookup_table()
                bmesh.ops.delete(b_, geom=[b_.faces[q] for q in np.flatnonzero(~np.isin(which, bark))], context="FACES")
                b_.to_mesh(c.data)
                b_.free()
            out.append(c)
    return out


def slim(at, low, high, size=None):
    """Narrows what grow() has planted, for mountain firs are spires; and `size(x, y)` makes the old stand with the old."""
    n = len(at.data.vertices)
    grown, where = np.empty(n * 3, "f4"), np.empty(n * 3, "f4")
    at.data.attributes["size"].data.foreach_get("vector", grown)
    at.data.vertices.foreach_get("co", where)
    grown, where = grown.reshape(-1, 3), where.reshape(-1, 3)
    grown[:, :2] *= rng.uniform(low, high, n)[:, None]
    if size:
        grown *= size(where[:, 0], where[:, 1])[:, None]
    at.data.attributes["size"].data.foreach_set("vector", grown.ravel())


def conifers(level, kinds=("fir", "pine")):
    return [t for kind in kinds for t in kit.grab(f"{kind}_tree_01", [f"{kind}_tree_01_{k}_LOD{level}" for k in "abc"])]


def whole(asset, level=None, unit=False):
    """Every scanned thing in an asset (its closest version), at the origin, standing on z = 0; `unit`: 1 m long."""
    with bpy.data.libraries.load(f"{kit.ASSETS}/{asset}/{asset}.blend") as (there, _):
        names = [n for n in there.objects if ("LOD" not in n or f"LOD{level or 0}" in n) and "_geo" not in n]  # not its helpers
    found = [o for o in kit.grab(asset, names) if o.type == "MESH"]
    for o in found:
        co = np.empty(len(o.data.vertices) * 3, "f4")
        o.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3) * np.array(o.scale)
        a, b = co.min(0), co.max(0)
        co = (co - [*((a + b) / 2)[:2], a[2]]) / (max(b - a) if unit else 1)
        o.data.vertices.foreach_set("co", co.astype("f4").ravel())
        o.data.update()
        o.scale, o.rotation_euler, o.parent = (1, 1, 1), (0, 0, 0), None
    return found


def recolour(things, colour, value, tint=(1, 1, 1)):
    """Turns the scanned colours of things: how much colour, how bright, and a tint."""
    done = set()
    for m in {m for o in things for m in o.data.materials if m}:
        for t in {m.node_tree, *(n.node_tree for n in m.node_tree.nodes if n.type == "GROUP" and n.node_tree)} - done:
            done.add(t)
            for n in [n for n in t.nodes if n.type == "TEX_IMAGE" and n.image and ("diff" in n.image.name or "_col" in n.image.name)]:
                to = [k.to_socket for k in n.outputs[0].links]
                hue, dye = t.nodes.new("ShaderNodeHueSaturation"), t.nodes.new("ShaderNodeMix")
                dye.data_type, dye.blend_type = "RGBA", "MULTIPLY"
                hue.inputs["Saturation"].default_value, hue.inputs["Value"].default_value = colour, value
                dye.inputs[0].default_value, dye.inputs[7].default_value = 1, (*tint, 1)
                t.links.new(n.outputs[0], hue.inputs["Color"])
                t.links.new(hue.outputs[0], dye.inputs[6])
                for socket in to:
                    t.links.new(dye.outputs[2], socket)


def put(o, x, y, z, size, turn=0.0, tip=(0.0, 0.0)):
    """One thing placed by hand: the few that make the picture."""
    c = o.copy()
    c.location, c.scale, c.rotation_euler = (x, y, z), (size,) * 3, (*tip, turn)
    bpy.context.scene.collection.objects.link(c)
    return c


def ground(land, name, reach, half, scan, metres, tone, tint, tall=0.5, near=2.0, wide=1.12, order=3):
    """The ground from the feet to `reach` metres, with a scan's own relief (`tall` metres of it)."""
    p = Paint(name)
    c = p.mix(0.5, p.scan(scan, "diff", metres, 0.2, False), p.scan(scan, "diff", metres * 3.1, 1.1, False))
    p.set(Base_Color=p.tone(c, *tone, tint), Roughness=0.9)
    y = np.geomspace(near, reach, int(1100 / fine))
    Y, U = np.meshgrid(y, np.linspace(-1, 1, int(1300 / fine)), indexing="ij")
    X = U * (Y * math.tan(math.radians(half)) * wide + 2)
    Z = land.at(X, Y, order)
    k = 2048 / metres

    def bumps(x, y):
        inside = smooth(2, 14, y) * (1 - smooth(reach * 0.5, reach * 0.95, y))
        at = np.stack([-np.asarray(y) * k % 2048, np.asarray(x) * k % 2048])
        return tall * inside * map_coordinates(relief(scan), at, order=1, mode="wrap")

    land.bumps = bumps
    Z = Z + bumps(X, Y)
    o = sheet(name, np.stack([X, Y, Z], -1))
    o.data.materials.append(p.m)
    return o


def grasses():
    """The fuller clumps of the two grass scans."""
    one = [o for o in whole("grass_medium_01") if "large" in o.name or "mid" in o.name]
    return one + [o for o in whole("grass_medium_02") if o.name.split(".")[0][-1] in "cde"]


def boulders(colour, value, tint):
    """Five scanned boulders, each a metre long, turned to the colour of the rock around them."""
    kinds = [f"namaqualand_boulder_0{k}" for k in (2, 3, 4, 6)] + ["boulder_01"]
    found = [o for k in kinds for o in whole(k, unit=True)]
    recolour(found, colour, value, tint)
    return found


def shoot(eye, pitch, half, clear=False):
    """Renders (`clear`: without the sky, for heights-sky.py and plate.py to lay one in). CROP="left,right,bottom,top" (0 to 1) draws only that part, at the full picture's own fineness."""
    if os.environ.get("CROP"):
        r = bpy.context.scene.render
        r.use_border = r.use_crop_to_border = True
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, os.environ["CROP"].split(","))
    import gc

    bpy.context.scene.cycles.debug_use_compact_bvh = True  # slower by a little, and a third less memory
    for held in (_reliefs, _patches):
        held.clear()
    gc.collect()
    kit.render(out, width, height, samples, eye, pitch, half, clear)
