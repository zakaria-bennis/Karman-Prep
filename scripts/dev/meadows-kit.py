"""What the five open-land places share (scripts/dev/<place>-scene.py): measured ground covered in real grass.

Grass is scanned tufts gathered into round patches, a few kinds of each, laid by the hundred: fine near the eye,
coarser and wider farther off, so there is real grass for a kilometre before the ground's own picture takes over.
"""
import gc
import importlib
import math
import os
import re
import sys

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, minimum_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

Land = importlib.import_module("meadows-land").Land
Truth = importlib.import_module("meadows-truth").Truth
rng = kit.rng


def arguments():
    """day|night <out.exr> <width> <height> <samples>"""
    return sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])


def soft(size, seed, wide=1024):
    """Soft patches of more and less, about -2 to 2, repeating; read with `over`."""
    n = gaussian_filter(np.random.default_rng(seed).normal(size=(wide, wide)), size, mode="wrap")
    return (n / n.std()).astype("f4")


def over(field, x, y, metres):
    n = len(field)
    return map_coordinates(field, [np.asarray(y) / metres * n % n, np.asarray(x) / metres * n % n], order=1, mode="grid-wrap")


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
            socket.default_value = (v, v, v, 1) if socket.type == "RGBA" and isinstance(v, (int, float)) else v

    def colours(self):
        """Where a scanned plant's own picture goes in; some keep their leaf in a group of nodes."""
        return [i for n in self.t.nodes if n.type in ("BSDF_PRINCIPLED", "BSDF_TRANSLUCENT", "GROUP") for i in n.inputs if i.links and i.name in ("Base Color", "Color", "Diffuse")]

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

    def number(self, key):
        return self.node("ShaderNodeAttribute", attribute_name=key).outputs["Fac"]

    def seen(self, truth):
        """The land's own colour, as photographed from above (meadows-truth.py)."""
        kept = f"{kit.ASSETS}/truth/seen-{os.path.basename(sys.argv[0])}.exr"
        import OpenEXR

        if not getattr(truth, "written", False):
            OpenEXR.File({"type": OpenEXR.scanlineimage}, {"RGB": np.ascontiguousarray(truth.rgb, "f2")}).write(kept)
            truth.written = True
        place = self.node("ShaderNodeMapping", self.node("ShaderNodeNewGeometry").outputs["Position"])
        place.inputs["Location"].default_value = (0.5, 0.5, 0)
        place.inputs["Rotation"].default_value = (0, 0, -truth.turn)
        place.inputs["Scale"].default_value = (0.5 / truth.half,) * 3
        n = self.picture(kept, place.outputs[0])
        n.image.colorspace_settings.name = "Linear Rec.709"
        n.interpolation = "Cubic"
        return n.outputs[0]

    def grain(self, truth, much=1.0, which=0):
        """The fine grain of the true land from the air (Truth.aerial), to multiply a colour by: 1 is no change."""
        (a, b, c, d), file = truth.grains[which]
        place = self.node("ShaderNodeMapping", self.node("ShaderNodeNewGeometry").outputs["Position"])
        place.inputs["Scale"].default_value = (1 / (b - a), -1 / (d - c), 0)
        place.inputs["Location"].default_value = (-a / (b - a), 1 + c / (d - c), 0)
        n = self.picture(file, place.outputs[0])
        n.extension = "EXTEND"
        x, y, _ = self.node("ShaderNodeSeparateXYZ", place.outputs[0]).outputs  # by hand: a gray picture does not say where it ends
        inside = self.sum("MULTIPLY", self.sum("LESS_THAN", self.sum("ABSOLUTE", self.sum("SUBTRACT", x, 0.5)), 0.5), self.sum("LESS_THAN", self.sum("ABSOLUTE", self.sum("SUBTRACT", y, 0.5)), 0.5))
        colour = self.mix(inside, (0.2122, 0.2122, 0.2122, 1), n.outputs[0])  # outside it: no change
        return self.mix(much, (1, 1, 1, 1), self.mix(1.0, colour, (4.71, 4.71, 4.71, 1), "MULTIPLY"))

    def facing(self, truth):
        """Which way the true land faces, finer than the mesh (Truth.facing): a normal, and how level it lies, 0 to 1."""
        a, b, c, d = truth.box
        own = self.node("ShaderNodeNewGeometry").outputs
        place = self.node("ShaderNodeMapping", own["Position"])
        place.inputs["Scale"].default_value = (1 / (b - a), -1 / (d - c), 0)
        place.inputs["Location"].default_value = (-a / (b - a), 1 + c / (d - c), 0)
        n = self.picture(truth.face_file, place.outputs[0], False)
        n.extension = "EXTEND"
        x, y, _ = self.node("ShaderNodeSeparateXYZ", place.outputs[0]).outputs
        inside = self.sum("MULTIPLY", self.sum("LESS_THAN", self.sum("ABSOLUTE", self.sum("SUBTRACT", x, 0.5)), 0.49), self.sum("LESS_THAN", self.sum("ABSOLUTE", self.sum("SUBTRACT", y, 0.5)), 0.49))
        known = self.sum("MULTIPLY", inside, self.sum("GREATER_THAN", self.node("ShaderNodeSeparateColor", n.outputs[0]).outputs[2], 0.503))
        read = self.node("ShaderNodeVectorMath", n.outputs[0], operation="MULTIPLY_ADD")
        read.inputs[1].default_value, read.inputs[2].default_value = (2, 2, 2), (-1, -1, -1)
        both = self.node("ShaderNodeMix", known, data_type="VECTOR")
        vectors = [s for s in both.inputs if s.type == "VECTOR" and s.enabled]
        self.put(own["Normal"], vectors[0])
        self.put(read.outputs[0], vectors[1])
        out = self.node("ShaderNodeVectorMath", next(s for s in both.outputs if s.type == "VECTOR" and s.enabled), operation="NORMALIZE").outputs[0]
        return out, self.node("ShaderNodeSeparateXYZ", out).outputs[2]

    def tone(self, c, hue=0.5, sat=1.0, value=1.0):
        return self.node("ShaderNodeHueSaturation", hue, sat, value, 1.0, c).outputs[0]

    def picture(self, file, where, colour=True):
        img = bpy.data.images.load(file, check_existing=True)
        if not colour:
            img.colorspace_settings.name = "Non-Color"
        return self.node("ShaderNodeTexImage", where, image=img)

    def scan(self, asset, what, metres, turn=0.0, box=True):
        """A scanned picture laid over the world, `metres` wide."""
        place = self.node("ShaderNodeMapping", self.node("ShaderNodeNewGeometry").outputs["Position"])
        place.inputs["Rotation"].default_value = (0, 0, turn)
        place.inputs["Scale"].default_value = (1 / metres,) * 3
        n = self.picture(scanned(asset, what), place.outputs[0], what == "diff")
        if box:
            n.projection, n.projection_blend = "BOX", 0.3
        return n.outputs[0]

    def turfed(self, asset, metres, turn=0.0, hue=0.5, sat=1.0, value=1.0):
        """Scanned mountain ground: its bare rock, its turf (in another season's colour, by `hue`), and where turf is, 0 to 1."""
        c = self.scan(asset, "diff", metres, turn)
        red, green, blue = self.node("ShaderNodeSeparateColor", c).outputs
        warm = self.sum("MULTIPLY", self.sum("ADD", red, green), 0.5)
        yellow = self.sum("DIVIDE", self.sum("SUBTRACT", warm, blue), self.sum("ADD", warm, 0.01))
        return self.tone(c, 0.5, 0.55, value), self.tone(c, hue, sat, value), self.ramp(yellow, (0.42, 0.0), (0.72, 1.0))

    def relief(self, asset, metres, turn=0.0):
        """How high a scanned surface stands, spread around 0.5 whatever the scan's own range (most of it 0.2 to 0.8)."""
        middle, wide = {"marble_cliff_05": (0.825, 0.039), "leafy_grass": (0.370, 0.081), "withered_grass": (0.362, 0.068), "dry_ground_rocks": (0.364, 0.084), "red_laterite_soil_stones": (0.29, 0.071), "aerial_grass_rock": (0.537, 0.13), "aerial_rocks_01": (0.38, 0.131), "aerial_rocks_02": (0.56, 0.165), "aerial_rocks_04": (0.562, 0.192), "castle_wall_slates": (0.718, 0.137), "clay_roof_tiles": (0.510, 0.208), "red_brick_03": (0.549, 0.150)}[asset]
        off = self.sum("DIVIDE", self.sum("SUBTRACT", self.scan(asset, "disp", metres, turn), middle), wide)
        return self.sum("ADD", 0.5, self.sum("MULTIPLY", off, 0.16))

    @property
    def body(self):
        return next(n for n in self.t.nodes if n.type == "BSDF_PRINCIPLED")

    @property
    def end(self):
        return next(n for n in self.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0]


def scanned(asset, what):
    folder = f"{kit.ASSETS}/{asset}/textures"
    return f"{folder}/{next(f for f in sorted(os.listdir(folder)) if f'_{what}' in f)}"


def average(asset, part=""):
    """The colour of a plant's leaves, all together."""
    from PIL import Image

    c = np.asarray(Image.open(scanned(asset, part + "diff")).convert("RGB").resize((256, 256)), "f4") / 255
    a = np.asarray(Image.open(scanned(asset, "alpha")).convert("L").resize((256, 256)), "f4") / 255
    return [float(v) for v in (c[a > 0.6] ** 2.2).mean(0)]


def height_picture(asset, size=2048):
    img = bpy.data.images.load(scanned(asset, "disp"))
    img.colorspace_settings.name = "Non-Color"
    img.scale(size, size)
    return np.array(img.pixels[:], "f4").reshape(size, size, 4)[..., 0]


def sheet(name, x, y, z, fields=()):
    """A surface from a grid of points, with numbers on every point for its material."""
    m = bpy.data.meshes.new(name)
    rows, cols = x.shape
    i = np.arange(rows * cols).reshape(rows, cols)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    fill(m, np.stack([x, y, z], -1).reshape(-1, 3), faces.ravel(), np.arange(0, faces.size, 4))
    for key, values in fields:
        m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.asarray(values, "f4").ravel())
    m.update(calc_edges=True)
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    return o


def fill(m, points, corners, starts):
    m.vertices.add(len(points))
    m.vertices.foreach_set("co", np.ascontiguousarray(points, "f4").ravel())
    m.loops.add(len(corners))
    m.loops.foreach_set("vertex_index", np.ascontiguousarray(corners, "i4"))
    m.polygons.add(len(starts))
    m.polygons.foreach_set("loop_start", np.ascontiguousarray(starts, "i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(starts), bool))


# ---- plants
def leaves(asset, hue=0.5, sat=1.0, value=1.0, through=0.4, dry=0.0, straw=(0.42, 0.30, 0.13), vary=1.0, gloss=0.5, petals=None, tips=None, patches=True, cut=True, part=""):
    """A material for a scanned plant from its own pictures: light shines through it, every plant has its own shade,
    and `dry` of it is straw. `petals` gives a warm flower another colour, as its white and violet cousins have;
    `tips` (colour, how much, from where on the plant) colours its upper part: heather in flower, ripe grass.
    `cut` False: without the cut-out edges of its leaves, for far off, where they only cost time ("flat": and in their
    average colour, since what lies outside the edges is dark).
    `part`: which of a tree's pictures, such as "leaves_"."""
    p = Paint(asset)
    uv = p.node("ShaderNodeUVMap").outputs[0]
    own = p.number("own")
    c = p.picture(scanned(asset, part + "diff"), uv).outputs[0]
    if cut == "flat":
        c = p.mix(1.0, (*average(asset, part), 1), p.sum("ADD", 0.55, p.sum("MULTIPLY", p.number("tip"), 0.8)), "MULTIPLY")
    if petals:
        red, green, blue = p.node("ShaderNodeSeparateColor", c).outputs
        warm = p.sum("DIVIDE", p.sum("SUBTRACT", red, p.sum("MAXIMUM", p.sum("MULTIPLY", green, petals[1]), blue)), p.sum("ADD", red, 0.02))
        c = p.mix(p.ramp(warm, (0.10, 0.0), (0.28, 1.0)), c, p.mix(1.0, p.sum("ADD", 0.25, red), (*petals[0], 1), "MULTIPLY"))
    much = p.sum("ADD", 1.0, p.sum("MULTIPLY", p.sum("SUBTRACT", own, 0.5), 0.55 * vary))
    c = p.tone(c, p.sum("ADD", hue, p.sum("MULTIPLY", p.sum("SUBTRACT", own, 0.5), 0.035 * vary)), sat, p.sum("MULTIPLY", much, value))
    # ground is never one green: patches a few strides wide, and wider ones, are darker or yellower
    where = p.node("ShaderNodeNewGeometry").outputs["Position"]
    small, large, wide = (p.node("ShaderNodeTexNoise", where, None, k, 3.0).outputs[0] for k in (0.16, 0.035, 0.010))
    patchy = p.sum("ADD", p.sum("MULTIPLY", small, 0.3), p.sum("ADD", p.sum("MULTIPLY", large, 0.4), p.sum("MULTIPLY", wide, 0.3)))
    c = p.mix(1.0, c, p.ramp(patchy, (0.40, (0.44, 0.58, 0.50)), (0.5, (1.0, 1.0, 1.0)), (0.60, (1.42, 1.18, 0.90))), "MULTIPLY") if patches else c
    if dry:
        grey = p.node("ShaderNodeRGBToBW", c).outputs[0]
        old = p.mix(1.0, p.sum("ADD", 0.25, p.sum("MULTIPLY", grey, 5.0)), (*straw, 1), "MULTIPLY")
        turn = p.sum("FRACT", p.sum("MULTIPLY", own, 7.31))
        c = p.mix(p.ramp(turn, (max(1 - dry - 0.25, 0.0), 0.0), (min(1 - dry + 0.25, 1.0), 1.0)), c, old)
    if tips:
        grey = p.node("ShaderNodeRGBToBW", c).outputs[0]
        top = p.mix(1.0, p.sum("ADD", 0.35, p.sum("MULTIPLY", grey, 4.0)), (*tips[0], 1), "MULTIPLY")
        some = p.sum("MULTIPLY", tips[1], p.sum("ADD", 0.5, own))
        c = p.mix(p.sum("MULTIPLY", some, p.ramp(p.number("tip"), (tips[2], 0.0), (min(tips[2] + 0.3, 1.0), 1.0))), c, top)
    bump = p.node("ShaderNodeNormalMap", 0.7, p.picture(scanned(asset, part + "nor_gl"), uv, False).outputs[0]).outputs[0]
    body = p.body
    p.put(c, body.inputs["Base Color"])
    p.put(bump, body.inputs["Normal"])
    p.put(gloss, body.inputs["Roughness"])
    p.put(0.35, body.inputs["Specular IOR Level"])
    shine = p.node("ShaderNodeBsdfTranslucent", p.tone(c, 0.49, 1.15, 1.5), bump).outputs[0]
    whole = p.node("ShaderNodeMixShader", through, body.outputs[0], shine).outputs[0]
    try:
        if cut is not True:
            raise StopIteration
        edge = p.picture(scanned(asset, "alpha"), uv, False).outputs[0]
        whole = p.node("ShaderNodeMixShader", p.sum("GREATER_THAN", edge, 0.4), p.node("ShaderNodeBsdfTransparent").outputs[0], whole).outputs[0]
    except StopIteration:
        pass
    p.put(whole, p.end)
    return p.m


class Plant:
    """One scanned plant as numbers, so that thousands can be put into one patch."""

    def __init__(self, o):
        m = o.data
        n = len(m.vertices), len(m.loops), len(m.polygons)
        self.co, self.corners, self.starts, self.uv = np.empty(n[0] * 3, "f4"), np.empty(n[1], "i4"), np.empty(n[2], "i4"), np.empty(n[1] * 2, "f4")
        m.vertices.foreach_get("co", self.co)
        m.loops.foreach_get("vertex_index", self.corners)
        m.polygons.foreach_get("loop_start", self.starts)
        m.uv_layers.active.data.foreach_get("uv", self.uv)
        self.co = self.co.reshape(-1, 3) * np.array(o.scale, "f4")
        self.high = float(self.co[:, 2].max())


def names(asset, pattern):
    """The names of an asset's own objects that fit."""
    with bpy.data.libraries.load(f"{kit.ASSETS}/{asset}/{asset}.blend") as (there, _):
        return [n for n in sorted(there.objects) if re.search(pattern, n) and "geo" not in n]


def plants(asset, pattern):
    """The plants of an asset whose names fit."""
    with bpy.data.libraries.load(f"{kit.ASSETS}/{asset}/{asset}.blend") as (there, _):
        names = [n for n in sorted(there.objects) if re.search(pattern, n) and "geo" not in n]
    if not names:
        raise KeyError(f"{asset}: nothing like {pattern}")
    return [Plant(o) for o in kit.grab(asset, names)]


def patch(name, mixes, wide, lean=0.12, seed=0, fades=False):
    """A round patch of ground cover, `wide` metres in radius. `mixes`: (plants, material, plants in a square metre,
    smallest, largest size[, how strongly it gathers in clumps]) for each kind. `fades`: thinner toward its edge, for drifts of flowers."""
    r = np.random.default_rng(seed)
    points, corners, starts, uvs, slots, own, tip = [], [], [], [], [], [], []
    at_point = at_corner = 0
    m = bpy.data.meshes.new(name)
    lumps = soft(40, seed + 77, 256)
    for slot, (kinds, material, thick, low, high, *clump) in enumerate(mixes):
        m.materials.append(material)
        n = max(int(thick * math.pi * wide**2), 1)
        out = wide * np.sqrt(r.uniform(0, 1, n))
        out *= r.uniform(0, 1, n) ** 0.35 if fades else 1
        a = r.uniform(0, math.tau, n)
        x, y = out * np.cos(a), out * np.sin(a)
        if clump and n > 12:
            keep = r.uniform(size=n) < np.clip(0.5 + clump[0] * over(lumps, x, y, max(wide * 1.7, 1.5)), 0.04, 1)
            x, y = x[keep], y[keep]
        which = r.integers(0, len(kinds), len(x))
        size = r.uniform(low, high, len(x))
        for k, kind in enumerate(kinds):
            me = np.flatnonzero(which == k)
            if not len(me):
                continue
            t, s = r.uniform(0, math.tau, len(me)), size[me, None]
            c, d = np.cos(t)[:, None], np.sin(t)[:, None]
            px, py, pz = kind.co[None, :, 0] * s, kind.co[None, :, 1] * s, kind.co[None, :, 2] * s * r.uniform(0.85, 1.2, (len(me), 1))
            bend = r.normal(0, lean, (2, len(me), 1))
            co = np.stack([c * px - d * py + bend[0] * pz + x[me, None], d * px + c * py + bend[1] * pz + y[me, None], pz], -1)
            v, l = len(kind.co), len(kind.corners)
            points.append(co.reshape(-1, 3).astype("f4"))
            corners.append((kind.corners[None] + at_point + np.arange(len(me))[:, None] * v).ravel())
            starts.append((kind.starts[None] + at_corner + np.arange(len(me))[:, None] * l).ravel())
            uvs.append(np.tile(kind.uv, len(me)))
            slots.append(np.full(len(me) * len(kind.starts), slot, "i4"))
            own.append(np.repeat(r.uniform(0, 1, len(me)), v).astype("f4"))
            tip.append(np.tile(np.clip(kind.co[:, 2] / max(kind.high, 1e-4), 0, 1), len(me)).astype("f4"))
            at_point += v * len(me)
            at_corner += l * len(me)
    fill(m, np.concatenate(points), np.concatenate(corners), np.concatenate(starts))
    m.polygons.foreach_set("material_index", np.concatenate(slots))
    m.uv_layers.new(name="UVMap").data.foreach_set("uv", np.concatenate(uvs))
    m.attributes.new("own", "FLOAT", "POINT").data.foreach_set("value", np.concatenate(own))
    m.attributes.new("tip", "FLOAT", "POINT").data.foreach_set("value", np.concatenate(tip))
    m.update(calc_edges=True)
    print(name, f"{len(m.polygons) / 1e6:.2f}M faces", flush=True)
    return bpy.data.objects.new(name, m)


def spread(name, objects, x, y, ground, size=1.0, weights=None, sink=0.0, flat=1.0, lean=0.0, wide=0.5, turn=None):
    """One of the objects on every point, turned at random and lying along the ground (`flat` 1) or upright (0).
    `wide`: over how much ground it lies. `turn`: how far each is turned, when not at random (grain that leans with the wind)."""
    n = len(x)
    q = wide
    gx, gy = (ground(x + q, y) - ground(x - q, y)) / 2 / q * flat, (ground(x, y + q) - ground(x, y - q)) / 2 / q * flat
    at = kit.scatter(name, objects, np.stack([x, y, ground(x, y) - sink], -1), np.broadcast_to(np.asarray(size, "f4"), n), weights or [1] * len(objects), lean)
    # the kit turns about z last; lying along the slope has to come after that, so work the three angles out
    t = rng.uniform(0, math.tau, n) if turn is None else turn
    up = np.stack([-gx, -gy, np.ones(n)], -1)
    up /= np.linalg.norm(up, axis=1)[:, None]
    ex = np.stack([np.cos(t), np.sin(t), np.zeros(n)], -1)
    ex -= up * (ex * up).sum(1)[:, None]
    ex /= np.linalg.norm(ex, axis=1)[:, None]
    ey = np.cross(up, ex)
    turn = np.stack([np.arctan2(ey[:, 2], up[:, 2]), -np.arcsin(np.clip(ex[:, 2], -1, 1)), np.arctan2(ex[:, 1], ex[:, 0])], -1)
    turn[:, :2] += rng.normal(0, lean, (n, 2)) if lean else 0
    at.data.attributes["turn"].data.foreach_set("vector", turn.astype("f4").ravel())
    return at


def places(near, far, apart, half, edge=1.0):
    """Loose rows of points between two distances, wherever the camera looks and a little beside it."""
    wide = math.tan(math.radians(half)) * 1.12
    rows = [np.stack([x := np.arange(-(d * wide + edge), d * wide + edge, apart), np.full(len(x), d)], -1) for d in np.arange(near, far, apart * 0.87)]
    p = np.concatenate(rows)
    p[:, 0] += np.repeat(np.arange(len(rows)) % 2 * apart / 2, [len(r) for r in rows])
    p += rng.uniform(-0.28, 0.28, p.shape) * apart
    return p[:, 0], p[:, 1]


def seen(x, y, ground, eye, tall, low=0.5):
    """Which points are not behind nearer land, for things `tall` metres high."""
    top = ground(x, y) + tall
    ok = np.ones(len(x), bool)
    for k in np.concatenate([np.geomspace(0.004, 0.1, 8), np.linspace(0.13, 0.985, 30)]):
        ok &= eye + (top - eye) * k > ground(x * k, y * k) - low
    return ok


def prepare(asset, kept, stars):
    """A photographed sky without its own sun, and where that stood, written once."""
    import OpenEXR

    img = bpy.data.images.load(f"{kit.ASSETS}/{asset}/{asset}.hdr")
    w, h = img.size
    a = np.empty(w * h * 4, "f4")
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    a = a.reshape(h, w, 4)[..., :3]
    most = a.max(-1)
    column = np.unravel_index(gaussian_filter(np.minimum(most, 1e4)[::4, ::4], 2).argmax(), (len(range(0, h, 4)), len(range(0, w, 4))))[1] * 4
    top = np.percentile(most[::4, ::4], 99.0) * 1.6
    a = a * np.minimum(1, top / np.maximum(most, 1e-6))[..., None]
    if not stars:
        for k in range(3):
            a[..., k] = gaussian_filter(minimum_filter(a[..., k], 9, mode=("nearest", "wrap")), 5, mode=("nearest", "wrap"))
    OpenEXR.File({"type": OpenEXR.scanlineimage}, {"RGB": np.ascontiguousarray(a[::-1], "f2")}).write(kept)
    np.save(kept + ".npy", np.array([column, w]))


WINDOW = (68.0, -8.0, 44.0)  # what the camera can see of a sky, in degrees: how wide, from how low, to how high


def framed(kept, ahead):
    """Two small files in place of a 16384-dot sky, which costs three gigabytes: all of it at 2048 dots, for its light, and
    the part before the camera at full sharpness. `ahead`: which part of the photograph stands straight ahead, 0 to 1."""
    import OpenEXR

    small, sharp = f"{kept[:-4]}-small.exr", f"{kept[:-4]}-{ahead % 1:.4f}.exr"
    if not (os.path.exists(small) and os.path.exists(sharp)):
        parts = OpenEXR.File(kept).parts[0].channels
        a = next(v.pixels for v in parts.values())[..., :3]
        h, w = a.shape[:2]
        k = max(w // 2048, 1)
        light = a[: h // k * k, : w // k * k].reshape(h // k, k, w // k, k, 3).astype("f4").mean((1, 3))
        wide, low, high = WINDOW
        columns = (np.arange(int(w * wide / 360)) + int((ahead - wide / 720) * w)) % w
        top, bottom = int((0.5 - high / 180) * h), int((0.5 - low / 180) * h)
        for file, part in ((small, light), (sharp, a[top:bottom][:, columns])):
            OpenEXR.File({"type": OpenEXR.scanlineimage}, {"RGB": np.ascontiguousarray(part, "f2")}).write(file)
    return small, sharp


def photographed(asset, sun_left, sun_high, power, colour, strength, angle=0.6, stars=True, clouds=None, face=None, shown=1.0):
    """kit.sky for large photographs (read in one piece, not number by number), with the photograph's own sun taken
    out: the lamp is the sun, and shadows then agree with it. `stars` False wipes the photograph's own, which are blots at this size
    (places/plate.py lays the real ones behind the land). `clouds`: how far left the bright part of the sky stands,
    when that is not where the sun comes from: under broken cloud it need not be. `face`: or which part of the photograph
    stands straight ahead, 0 its left edge, 1 its right. `shown`: how much brighter the camera sees the sky than it lights the
    land; above 1 for deep shade under a bright sky."""
    kept = f"{kit.ASSETS}/{asset}/{asset}-{'plain' if not stars else 'still'}.exr"
    if not os.path.exists(kept):  # as a file, Cycles reads it small; pixels set by hand it holds twice, at full size
        prepare(asset, kept, stars)
    column, w = np.load(kept + ".npy")
    left = math.radians(sun_left)
    if face is not None:
        clouds = (face - column / w) * 360
    small, sharp = framed(kept, (column + 0.5) / w + (sun_left if clouds is None else clouds) / 360)
    img, near = bpy.data.images.load(small), bpy.data.images.load(sharp)
    img.colorspace_settings.name = near.colorspace_settings.name = "Linear Rec.709"
    world = bpy.data.worlds.new("sky")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.cycles.sampling_method, world.cycles.sample_map_resolution = "MANUAL", 1024  # else as large as the photograph
    nodes, link = world.node_tree.nodes, world.node_tree.links.new
    photo, place, where = nodes.new("ShaderNodeTexEnvironment"), nodes.new("ShaderNodeMapping"), nodes.new("ShaderNodeTexCoord")
    photo.image = img
    link(where.outputs["Generated"], place.inputs[0])
    link(place.outputs[0], photo.inputs[0])
    # the sharp part, laid over it where the camera looks: the same turn, then the angles by hand
    p = Paint("", world)
    x, y, z = p.node("ShaderNodeSeparateXYZ", place.outputs[0]).outputs
    around = p.sum("SUBTRACT", 0.5, p.sum("DIVIDE", p.sum("ARCTAN2", y, x), math.tau))
    up = p.sum("DIVIDE", p.sum("ARCTAN2", z, p.sum("SQRT", p.sum("ADD", p.sum("MULTIPLY", x, x), p.sum("MULTIPLY", y, y)))), math.pi / 180)
    wide, low, high = WINDOW
    start = float((column + 0.5) / w + (sun_left if clouds is None else clouds) / 360 - wide / 720)
    across = p.sum("MULTIPLY", p.sum("FRACT", p.sum("ADD", p.sum("SUBTRACT", around, start), 4.0)), 360 / wide)
    window = p.node("ShaderNodeTexImage", p.node("ShaderNodeCombineXYZ", across, p.sum("DIVIDE", p.sum("SUBTRACT", up, low), high - low)).outputs[0], image=near, extension="CLIP")
    link(p.mix(window.outputs[1], photo.outputs[0], window.outputs[0]), nodes["Background"].inputs[0])
    nodes["Background"].inputs[1].default_value = strength
    if shown != 1:
        p = Paint("", world)
        p.put(p.sum("MULTIPLY", strength, p.sum("ADD", 1.0, p.sum("MULTIPLY", p.node("ShaderNodeLightPath").outputs[0], shown - 1))), nodes["Background"].inputs[1])
    bearing = (column + 0.5) / w * math.tau - math.pi
    place.inputs["Rotation"].default_value = (0, 0, -bearing - (math.pi / 2 + (left if clouds is None else math.radians(clouds))))
    lamp = bpy.data.lights.new("sun", "SUN")
    lamp.energy, lamp.angle, lamp.color = power, math.radians(angle), colour
    o = bpy.data.objects.new("sun", lamp)
    o.rotation_euler = (math.radians(90 - sun_high), 0, left + math.pi)
    o.visible_glossy = angle < 3  # a wide soft lamp is only a glow: still water must not show it as a disc
    bpy.context.scene.collection.objects.link(o)


def moon(left, high, colour=(1.0, 0.70, 0.36), bright=2.2, wide=0.54):
    """The moon itself, low and gold: seen by the camera and in still water, too weak to light the land (a lamp does that)."""
    far = 55000
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=far * math.tan(math.radians(wide / 2)))
    o = bpy.context.object
    a, b = math.radians(left), math.radians(high)
    o.location = (-math.sin(a) * math.cos(b) * far, math.cos(a) * math.cos(b) * far, math.sin(b) * far)
    p = Paint("moon")
    seas = p.node("ShaderNodeTexNoise", p.node("ShaderNodeTexCoord").outputs["Normal"], None, 1.7, 4.0).outputs[0]
    p.put(p.node("ShaderNodeEmission", p.mix(p.ramp(seas, (0.42, 0.0), (0.60, 1.0)), (*[c * 0.62 for c in colour], 1), (*colour, 1)), bright).outputs[0], p.end)
    o.data.materials.append(p.m)
    o.visible_diffuse = o.visible_shadow = False
    return o


def crags(asset="marble_cliff_05", smooth=70):
    """The cracks and ledges of a scanned cliff, to give measured rock back what a survey smooths away."""
    c = height_picture(asset)
    c -= gaussian_filter(c, smooth, mode="wrap")
    return c / c.std()


def craggy(cliff, x, y, z, sizes):
    """How much higher or lower rock stands; `sizes`: (metres wide, metres high) from large to small."""
    up, total = y + z * 1.5, 0
    for k, (wide, high) in enumerate(sizes):
        c, s = math.cos(0.22 * k - 0.2), math.sin(0.22 * k - 0.2)
        total = total + over(cliff, c * x - s * up + 431 * k, (s * x + c * up) * 0.36, wide) * high  # tall faces, not knobs
    return total


def shoot(out, width, height, samples, eye, pitch, half, clear=False):
    """kit.render; PLACE_CROP="left right bottom top" (0 to 1) draws only that part, to look closely at full size."""
    if os.environ.get("PLACE_CROP"):
        r = bpy.context.scene.render
        r.use_border = r.use_crop_to_border = True
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, os.environ["PLACE_CROP"].split())
    c = bpy.context.scene.cycles
    c.sample_clamp_indirect, c.debug_use_compact_bvh = 6, True
    # the numbers it was all built from are not needed to draw it: a gigabyte
    scene = vars(sys.modules["__main__"])
    for key in [k for k, v in scene.items() if isinstance(v, (np.ndarray, Land, Truth))]:
        del scene[key]
    gc.collect()
    kit.render(out, width, height, samples, eye, pitch, half, clear)


def carpet(name, tiers, ground, eye, half, keep=None, low=0.3, vary=0.0):
    """Ground cover in rings: `tiers` of (from, to, patch radius, how many kinds, a function giving the mixes).
    `vary`: how much one patch differs from the next in size, from 40 metres on; 0.5 leaves no pattern to see."""
    for start, end, wide, kinds, mixes in tiers:
        x, y = places(start, end, wide * 1.22, half, wide)
        ok = seen(x, y, ground, eye, 0.8, low) if end > 60 else np.ones(len(x), bool)
        if keep is not None:
            ok &= keep(x, y)
        patches = [patch(name, mixes(), wide, seed=k + int(start)) for k in range(min(kinds, 3))]  # turned and resized, three are many; more only cost memory
        if ok.any():
            spread(f"{name} {start}", patches, x[ok], y[ok], ground, rng.uniform(1 - vary, 1 + vary, ok.sum()) if vary and start >= 40 else 1.0, None, 0.01 + wide * 0.004, wide=wide * 0.7)


def slope(land, x, y, q=14.0):
    """How steep the land is, in degrees."""
    return np.degrees(np.arctan(np.hypot(land(x + q, y) - land(x - q, y), land(x, y + q) - land(x, y - q)) / 2 / q))


def hollow(land, x, y, q=60.0):
    """Above 0 in hollows, below 0 on crests, in metres."""
    x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
    return (land(x + q, y) + land(x - q, y) + land(x, y + q) + land(x, y - q)) / 4 - land(x, y)


def freshen(objects, hue=0.5, sat=1.0, value=1.0):
    """Lifts the colour of scanned trees' leaves (not their bark), each tree a little differently."""
    for mat in {m for o in objects for m in o.data.materials if m and not re.search("bark|trunk|branches", m.name)}:
        p = Paint("", mat)
        ends = p.colours()
        for to in ends:
            own = p.node("ShaderNodeObjectInfo").outputs["Random"]
            lift = p.sum("MULTIPLY", value, p.sum("ADD", 0.65, p.sum("MULTIPLY", own, 0.7)))
            p.put(p.tone(to.links[0].from_socket, p.sum("ADD", hue - 0.015, p.sum("MULTIPLY", own, 0.03)), sat, lift), to)


def gild(objects, bright, deep):
    """Autumn: the leaves of scanned trees (not their bark) turn, each tree somewhere between two colours."""
    for mat in {k for o in objects for k in o.data.materials if k and not re.search("bark|trunk|branches", k.name)}:
        p = Paint("", mat)
        ends = p.colours()
        own = p.node("ShaderNodeObjectInfo").outputs["Random"]
        for to in ends:
            grey = p.node("ShaderNodeRGBToBW", to.links[0].from_socket).outputs[0]
            p.put(p.mix(1.0, p.mix(own, (*bright, 1), (*deep, 1)), p.sum("MINIMUM", p.sum("ADD", 0.45, p.sum("MULTIPLY", grey, 5.0)), 1.5), "MULTIPLY"), to)


def dress(objects, truth, gain=1.6, share=0.75):
    """Gives far trees the colour that the place itself has there, from above."""
    for mat in {k for o in objects for k in o.data.materials if k and not re.search("bark|trunk|branches", k.name)}:
        p = Paint("", mat)
        ends = p.colours()
        own = p.node("ShaderNodeObjectInfo").outputs["Random"]
        there = p.tone(p.seen(truth), p.sum("ADD", 0.485, p.sum("MULTIPLY", own, 0.03)), 1.0, p.sum("MULTIPLY", gain, p.sum("ADD", 0.6, p.sum("MULTIPLY", own, 0.8))))
        for to in ends:
            p.put(p.mix(share, to.links[0].from_socket, there), to)


def woods(name, trees, truth, ground, eye, half, start, end, apart, tall, least=0.50, dark=0.10, thick=0.9, most=160000):
    """Trees where the satellite saw them: green by infrared, and dark. `tall`: from and to, in metres."""
    x, y = places(start, end, apart, half, 30)
    leaf, shade = truth.leafy(x, y), truth.colour(x, y).mean(-1)
    want = np.clip((leaf - least) / 0.14, 0, 1) * np.clip((dark - shade) / 0.03, 0, 1)
    ok = rng.uniform(size=len(x)) < want * thick
    x, y = x[ok], y[ok]
    ok = seen(x, y, ground, eye, tall[1], 2)
    x, y = x[ok], y[ok]
    if len(x) > most:
        ok = rng.permutation(len(x))[:most]
        x, y = x[ok], y[ok]
    if len(x):
        high = float(np.median([o.dimensions.z for o in trees]))
        size = np.clip(rng.lognormal(math.log((tall[0] + tall[1]) / 2), 0.32, len(x)), tall[0] * 0.5, tall[1] * 1.3) / high
        spread(name, trees, x, y, ground, size, None, 0.3, 0.0, 0.035)


def forest(name, trees, truth, ground, eye, half, bands, which, tall, tree_line, dark=0.40, apart=5.6, most=400000, keep=None):
    """A forest of single trees, each where the air photograph (`which` of Truth.aerial's) shows a dark crown: its clearings,
    avalanche lanes and tree line are the true ones. `bands`: distances, near to far; `tall`: metres, about;
    `tree_line`: how high above the eye they are stunted to a third."""
    xs, ys = [], []
    for start, end in zip(bands, bands[1:]):
        x, y = places(start, end, apart, half, 20)
        red, green, blue = np.moveaxis(truth.from_air(x, y, which), -1, 0)
        lum = red * 0.3 + green * 0.6 + blue * 0.1
        ok = (red >= 0) & (green > red * 0.98) & (rng.uniform(size=len(x)) < np.clip((dark - lum) / 0.12, 0, 0.92))
        ok &= keep(x, y) if keep else True
        x, y = x[ok], y[ok]
        ok = seen(x, y, ground, eye, 9, 2)
        xs.append(x[ok]), ys.append(y[ok])
    x, y = np.concatenate(xs), np.concatenate(ys)
    print(name, len(x), flush=True)
    far = np.clip((y - bands[0] - 1500) / (bands[-1] - bands[0]), 0, 1)  # the farthest are smaller than a dot: fewer there, a little larger
    ok = rng.uniform(size=len(x)) < (1 - 0.72 * far) * min(1, most / np.sum(1 - 0.72 * far))
    x, y, far = x[ok], y[ok], far[ok]
    high = np.clip(rng.lognormal(np.log(tall), 0.34, len(x)), 3, tall * 2.3) * np.clip(1.25 - 0.9 * ground(x, y) / tree_line, 0.35, 1.05) * (1 + 0.35 * far)
    spread(name, trees, x, y, ground, high / trees[0].dimensions.z, None, 0.3, 0.0, 0.04)
    return x, y


def stones(asset, only="LOD0|^(?!.*LOD)"):
    """Scanned stones a metre across, sitting on the ground."""
    with bpy.data.libraries.load(f"{kit.ASSETS}/{asset}/{asset}.blend") as (there, _):
        names = [n for n in there.objects if re.search(only, n)]
    found = [o for o in kit.grab(asset, names) if o.type == "MESH"]
    for o in found:
        co = np.empty(len(o.data.vertices) * 3, "f4")
        o.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3) * np.array(o.scale)
        a, b = co.min(0), co.max(0)
        o.data.vertices.foreach_set("co", ((co - [*((a + b) / 2)[:2], a[2]]) / max(b - a)).astype("f4").ravel())
        o.data.update()
        o.scale, o.rotation_euler, o.parent = (1, 1, 1), (0, 0, 0), None
    return found
