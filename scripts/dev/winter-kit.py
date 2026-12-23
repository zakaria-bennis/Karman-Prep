"""What the five winter places share: measured mountains with scanned rock and snow lying where it can lie, scanned
snow close to the eye, firs that carry snow, boulders under caps of it, and a quick look at a render.

World as in places/scene_kit.py: metres, x right, y ahead, z up, the camera at (0, 0, eye). Land comes from
winter-land.py; scans from places/assets.py (Poly Haven) and, for snow and ice, ambientCG (both CC0).

    python scripts/dev/winter-kit.py ambient <1K|2K|4K> <id> ...       ambientCG scans into $PLACE_ASSETS/ambient/
    PLACE_STRIP=0.55,0.65[,left,right] python scripts/dev/<place>-scene.py ...     renders only that part, from the top down
    python scripts/dev/winter-kit.py water <in.exr> <mask.png>
    python scripts/dev/winter-kit.py patch <whole.exr> <strip.exr> <out.exr> 0.55 0.65 [left right]
"""
import glob
import io
import json
import math
import os
import sys
import urllib.request
import zipfile

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
ASSETS = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))


def ambient(res, *ids):
    for i in ids:
        to = f"{ASSETS}/ambient/{i}"
        if os.path.exists(to):
            continue
        ask = urllib.request.Request(f"https://ambientcg.com/get?file={i}_{res}-JPG.zip", headers={"User-Agent": "asset-fetch/1.0"})
        pack = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(ask, timeout=300).read()))
        os.makedirs(to)
        for n in pack.namelist():
            if n.endswith(".jpg"):
                open(f"{to}/{os.path.basename(n)}", "wb").write(pack.read(n))
        print(i, flush=True)


def water_mask(path, out):
    """Where a render shows open water at height 0, as a picture for PLACE_MASK (places/plate.py)."""
    import OpenEXR
    from PIL import Image

    every = {f"{p.name() or ''}.{k}": c.pixels for p in OpenEXR.File(path).parts for k, c in p.channels.items()}
    y, z = (next(v for k, v in every.items() if "Position." + a in k).astype("f4") for a in "YZ")
    wet = (np.abs(z) < 0.004) & (y > 2)
    Image.fromarray((gaussian_filter(wet.astype("f4"), 0.8) * 255).astype("u1")).save(out)


def patch(whole, part, out, top, bottom, left=0.0, right=1.0):
    """Lays a part rendered again (PLACE_STRIP) into a finished render, with a soft edge."""
    import OpenEXR

    def read(path):
        return {f"{p.name() or ''}.{k}": c.pixels for p in OpenEXR.File(path).parts for k, c in p.channels.items()}

    a, b = read(whole), read(part)
    pick = lambda every, word: next(k for k in every if word in k and "Noisy" not in k)  # noqa: E731
    light, new = a[pick(a, "Combined")][..., :3].astype("f4"), b[pick(b, "Combined")][..., :3].astype("f4")
    h, w = light.shape[:2]
    y, x = np.mgrid[:h, :w]
    y0, y1, x0, x1 = float(top) * h, float(bottom) * h, float(left) * w, float(right) * w
    inside = np.minimum(np.minimum(y - y0, y1 - y), np.minimum(np.where(x0 > 0, x - x0, h), np.where(x1 < w, x1 - x, h)))
    much = np.clip((inside - 3) / 8, 0, 1)[..., None].astype("f4")
    channels = {"Combined": np.ascontiguousarray(light * (1 - much) + new * much)}
    for axis in "XYZ":
        p, q = (e[pick(e, "Position." + axis)].astype("f4") for e in (a, b))
        channels["Position." + axis] = np.ascontiguousarray(np.where(much[..., 0] > 0.5, q, p))
    OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(out)


if __name__ == "__main__":
    {"ambient": ambient, "patch": patch, "water": water_mask}[sys.argv[1]](*sys.argv[2:])
    sys.exit()

import bpy  # noqa: E402
import scene_kit as kit  # noqa: E402

rng = kit.rng


# ---- scans as pictures and as numbers
def scan(asset, *kinds):
    """The file of one map of a scan: "colour", "height", "rough" or "normal"."""
    words = {"colour": ("_diff_", "_col_", "_Color"), "height": ("_disp_", "_height_", "_Displacement"), "rough": ("_rough_", "_Roughness"), "normal": ("_nor_gl_", "_NormalGL")}
    for folder in (f"{ASSETS}/{asset}/textures", f"{ASSETS}/ambient/{asset}"):
        for w in words[kinds[0]]:
            if found := glob.glob(f"{folder}/*{w}*"):
                return sorted(found)[0]
    raise FileNotFoundError(f"{asset} {kinds}")


def relief(asset, size=2048, coarse=0):
    """A scan's height, from -0.5 to 0.5; `coarse` takes away everything wider than so many places."""
    img = bpy.data.images.load(scan(asset, "height"))  # Pillow would drop half of its sixteen bits
    img.colorspace_settings.name = "Non-Color"
    if img.size[0] != size:
        img.scale(size, size)
    h = np.array(img.pixels[:], "f4").reshape(size, size, -1)[..., 0]
    bpy.data.images.remove(img)
    if coarse:
        h = h - gaussian_filter(h, coarse, mode="wrap")
    lo, hi = np.percentile(h, [1, 99])
    return np.clip((h - lo) / (hi - lo), -0.2, 1.2) - 0.5


def lay(h, u, v, wide, turn=0.0, long=1.0):
    """A relief laid flat on the ground, `wide` metres to a repeat; `long` draws it out along the wind."""
    n = len(h)
    c, s = math.cos(turn), math.sin(turn)
    if np.ndim(u) == 0:
        return float(lay(h, np.array([u]), np.array([v]), wide, turn, long)[0])
    return map_coordinates(h, [(c * v - s * u) / wide * n % n, (c * u + s * v) / wide / long * n % n], order=1, mode="grid-wrap")


def around(h, p, n, wide):
    """A relief laid on steep land from its three sides."""
    w = np.abs(n) ** 4
    w /= w.sum(-1, keepdims=True)
    return lay(h, p[..., 1], p[..., 2], wide) * w[..., 0] + lay(h, p[..., 0], p[..., 2], wide) * w[..., 1] + lay(h, p[..., 0], p[..., 1], wide) * w[..., 2]


def soft(shape, sizes, seed=1):
    r, total = np.random.default_rng(seed), 0
    for k, s in enumerate(sizes):
        n = gaussian_filter(r.normal(size=shape), s, mode="wrap")
        total = total + n / n.std() * 0.6**k
    return total / total.std()


class Paint:
    """A material, one node at a time."""

    def __init__(self, name="", material=None):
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

    def set(self, **into):
        for k, v in into.items():
            self.put(v, self.body.inputs[k.replace("_", " ")])

    def sum(self, op, *v):
        return self.node("ShaderNodeMath", *v, operation=op).outputs[0]

    def mix(self, f, a, b, how="MIX"):
        n = self.node("ShaderNodeMix", data_type="RGBA", blend_type=how)
        for v, key in ((f, 0), (a, 6), (b, 7)):
            self.put(v if isinstance(v, bpy.types.NodeSocket) or key == 0 or len(v) == 4 else (*v, 1), n.inputs[key])
        return n.outputs[2]

    def tone(self, c, colour, value):
        return self.node("ShaderNodeHueSaturation", None, colour, value, 1.0, c).outputs[0]

    def ramp(self, v, *stops):
        n = self.node("ShaderNodeValToRGB", v)
        while len(n.color_ramp.elements) < len(stops):
            n.color_ramp.elements.new(0.5)
        for e, (p, c) in zip(n.color_ramp.elements, stops):
            e.position, e.color = p, (*c, 1) if isinstance(c, tuple) else (c, c, c, 1)
        return n.outputs[0]

    def number(self, key):
        return self.node("ShaderNodeAttribute", attribute_name=key).outputs["Fac"]

    def scan(self, asset, what, metres, turn=0.0, box=True, shift=0.0):
        """A scan laid over the world, `metres` wide."""
        img = bpy.data.images.load(scan(asset, what), check_existing=True)
        if what != "colour":
            img.colorspace_settings.name = "Non-Color"
        place = self.node("ShaderNodeMapping", self.node("ShaderNodeNewGeometry").outputs["Position"])
        place.inputs["Location"].default_value = (shift, shift * 0.7, 0)
        place.inputs["Rotation"].default_value = (0, 0, turn)
        place.inputs["Scale"].default_value = (1 / metres,) * 3
        n = self.node("ShaderNodeTexImage", place.outputs[0], image=img)
        if box:
            n.projection, n.projection_blend = "BOX", 0.3
        return n.outputs[0]

    def bump(self, height, metres, strength=1.0, under=None):
        n = self.node("ShaderNodeBump")
        n.inputs["Distance"].default_value = metres
        self.put(strength, n.inputs["Strength"])
        self.put(height, n.inputs["Height"])
        self.put(under, n.inputs["Normal"])
        return n.outputs[0]

    @property
    def body(self):
        return next(n for n in self.t.nodes if n.type == "BSDF_PRINCIPLED")


WHITE = (0.90, 0.905, 0.915)  # snow is white: what is blue in its shade is the sky


def sheet(name, x, y, z, fields=(), keep=None):
    """A surface from a grid of points, with numbers on every point for its material."""
    rows, cols = x.shape
    i = np.arange(rows * cols).reshape(rows, cols)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    co = np.stack([x, y, z], -1).reshape(-1, 3).astype("f4")
    if keep is not None:
        faces = faces[keep.ravel()[faces].any(1)]
    kept, faces = np.unique(faces, return_inverse=True)
    faces = faces.ravel().astype("i4")
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(kept))
    m.vertices.foreach_set("co", co[kept].ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces)
    m.polygons.add(faces.size // 4)
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
    for key, values in fields:
        m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.asarray(values, "f4").ravel()[kept])
    m.update()
    m.shade_smooth()
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    print(name, len(kept), "points", flush=True)
    return o


def facing(p):
    n = np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0))
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


class Land:
    """Measured land around the camera, which stands `east` and `north` of the middle of it and looks along
    `bearing`. Heights are above `level`. Finer pieces lie over wider ones."""

    def __init__(self, name, bearing, east=0.0, north=0.0, level=0.0, tall=1.0, smooth=0.0):
        self.pieces = []
        for f in sorted(glob.glob(f"{ASSETS}/land/{name}-*.json"), key=lambda f: int(f[:-5].rsplit("-", 1)[1])):
            z = np.load(f[:-5] + ".npy")
            if len(self.pieces) and np.isnan(z).any():  # a gap in a finer survey: the wider one shows
                m = json.load(open(f))
                r, c = np.nonzero(np.isnan(z))
                z0, m0 = self.pieces[-1]
                e, n = m["east"] + c * m["step"], m["north"] - r * m["step"]
                z[r, c] = map_coordinates(z0, [(m0["north"] - n) / m0["step"], (e - m0["east"]) / m0["step"]], order=1, mode="nearest")
            self.pieces.append((gaussian_filter(z, smooth) if smooth else z, json.load(open(f))))
        self.b, self.e, self.n, self.level, self.tall = math.radians(bearing), east, north, level, tall

    def __call__(self, x, y, order=1, curve=True):
        one = np.ndim(x) == 0
        x, y = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(y, float))
        e = self.e + y * math.sin(self.b) + x * math.cos(self.b)
        n = self.n + y * math.cos(self.b) - x * math.sin(self.b)
        out = None
        for z, at in self.pieces:
            r, c = (at["north"] - n) / at["step"], (e - at["east"]) / at["step"]
            v = map_coordinates(z, [r, c], order=order, mode="nearest", prefilter=False)
            if out is None:
                out = v
            else:  # the finer piece fades in over its last forty places
                edge = np.minimum(np.minimum(r, c), np.minimum(z.shape[0] - 1 - r, z.shape[1] - 1 - c))
                out = out + (v - out) * np.clip(edge / 40, 0, 1)
        out = (out - self.level) * self.tall - (curve and (x * x + y * y) / 14.9e6)
        return float(out[0]) if one else out


ROCKS, LEDGES = {}, {}


def mountains(name, land, start, end, half, step, cols, detail=1.0, snow=0.0, shape=None, keep=None, bend=(0.45, 0.62, 0.74, 0.86), bank=0):
    """Measured mountains from `start` to `end` metres ahead. Scanned rock breaks up the steep ground, and scanned
    snow fills the hollows and lies on the ledges: the steeper the ground, the less stays. `snow` lies more or less
    of it; `detail` is how large the rock's own shapes are; `shape(x, y, z)` may change the land first; below `bank`
    metres all is white: a low shore keeps its snow."""
    if not ROCKS:
        ROCKS.update(coarse=relief("marble_cliff_01"), faces=relief("marble_cliff_05"), snow=relief("snow_02"))
    y = start * np.exp(np.arange(0, math.log(end / start), step))
    u = np.linspace(-1, 1, cols) * math.tan(math.radians(half + 2.5))
    Y, U = np.meshgrid(y, u, indexing="ij")
    z = land(U * Y, Y, 3)
    if shape:
        z = shape(U * Y, Y, z)
    p = np.stack([U * Y, Y, z], -1).astype("f4")
    n = facing(p)
    broad = facing(np.stack([p[..., 0], p[..., 1], gaussian_filter(p[..., 2], 5)], -1))[..., 2]
    d = detail
    rock = 15 * around(ROCKS["coarse"], p, n, 260 * d) + 7 * around(ROCKS["faces"], p, n, 95 * d) + 3.6 * around(ROCKS["coarse"], p, n, 47 * d) + 1.6 * around(ROCKS["faces"], p, n, 23 * d)
    rock *= np.clip((1.02 - broad) / 0.3, 0.12, 1) * d
    drift = d * (1.1 * around(ROCKS["snow"], p, n, 170 * d) + 0.5 * around(ROCKS["snow"], p, n, 60 * d))
    lie = np.interp(broad, bend, [-9, -2.8, 0.6, 3]) * d + (1.1 * soft(rock.shape, (26, 9)) + snow) * d
    top = gaussian_filter(rock, 4) + lie + drift
    much = 1 / (1 + np.exp(np.clip((rock - top) / (0.5 * d) * 2, -30, 30)))
    p = p + n * np.maximum(rock, top)[..., None]
    if bank:
        much = np.maximum(much, np.clip((bank * 1.5 - p[..., 2]) / (bank * 0.5), 0, 1))
    fields = [("snow", much), ("steep", 1 - broad)]
    return sheet(name, p[..., 0], p[..., 1], p[..., 2], fields, None if keep is None else keep(p)), p


def true_mountains(name, land, start, end, half, step, cols, snow=0.0, shape=None, bank=0, hold=(0.50, 0.66, 0.80), relief_=1.0):
    """Mountains from a fine survey (1 to 3 m): their own ribs, ledges and gullies are in it, so only what is smaller
    than a survey sees is added, and snow lies by the true slope: thin on ledges, deep in gullies, blown off ribs."""
    broken, cracked = (LEDGES.setdefault(k, relief(k)) for k in ("Rock026", "marble_cliff_02"))
    u = (np.linspace(-1, 1, cols) * math.tan(math.radians(half + 2.5))).astype("f4")
    rows = int(math.log(end / start) / step)
    # a sheer wall is a line on the map: spread the points along what the eye sees of the land, not along the map,
    # so that a cliff has as many of them as a snowfield
    y = (start * np.exp(np.linspace(0, math.log(end / start), rows * 2))).astype("f4")
    few = u[:: max(cols // 700, 1)]
    Y, U = np.meshgrid(y, few, indexing="ij")
    z = land(U * Y, Y, 1)
    rise = np.gradient(z, axis=0) / Y
    along = np.where(rise > 0, rise, -0.12 * rise) + 0.10 * step
    along = np.cumsum(gaussian_filter(along, (4, 2)), 0)
    along = (along - along[:1]) / (along[-1:] - along[:1])
    want = np.linspace(0, 1, rows)
    picked = np.stack([np.interp(want, along[:, k], np.log(y)) for k in range(len(few))], 1)
    Y = np.exp(np.stack([np.interp(u, few, row) for row in picked])).astype("f4")
    U = np.broadcast_to(u, Y.shape)
    del along, picked, z, rise
    x = U * Y
    z = land(x, Y, 1).astype("f4")
    if shape:
        z = shape(x, Y, z).astype("f4")
    p = np.stack([x, Y, z], -1)
    n = facing(p)
    fine = gaussian_filter(n[..., 2], 0.8)
    hollow = np.clip((gaussian_filter(z, 9) - z) / 9, -1, 1) + 0.7 * np.clip((gaussian_filter(z, 3) - z) / 3, -1, 1)
    rock = 13.0 * around(broken, p, n, 210) + 6.0 * around(broken, p, n, 71) + 2.6 * around(cracked, p, n, 43) + 1.4 * around(broken, p, n, 19)
    wind = 0.5 * soft(z.shape, (30, 11), 2)
    lie = np.interp(fine, hold, [-1.6, 0.0, 1.4]) + 0.75 * hollow + 0.35 * wind + snow
    much = 1 / (1 + np.exp(np.clip(-(lie - 0.08 * rock) * 2.6, -30, 30)))
    if bank:
        much = np.maximum(much, np.clip((bank * 1.5 - z) / (bank * 0.5), 0, 1))
    steep = np.clip((0.97 - fine) / 0.3, 0.05, 1)
    p += n * (relief_ * rock * steep * (1 - 0.85 * much) + 0.5 * much)[..., None]
    print(name, f"{(much > 0.5).mean():.0%} snow", flush=True)
    return sheet(name, p[..., 0], p[..., 1], p[..., 2], [("snow", much)])


def bare_rock(name, wide, tint, dark, dust=0.5, colour=0.5):
    """Weathered rock for `true_mountains`: three scans, none the same size, so that no pattern is met twice; stained
    in large patches; with snow caught on every small ledge the sky can reach (`dust`), and lying snow with the wind's
    own texture in it. `wide`: metres to a repeat of the largest cracks."""
    p = Paint(name)
    patch = p.ramp(p.scan("snow_field_aerial", "height", wide * 6.1, 0.9), (0.38, 0.0), (0.58, 1.0))
    one = p.mix(patch, p.scan("marble_cliff_02", "colour", wide, 0.2), p.scan("marble_cliff_05", "colour", wide * 1.9, 0.7))
    stone = p.mix(0.45, one, p.scan("Rock048", "colour", wide * 0.31, 1.3))
    stone = p.tone(stone, colour, dark)
    stone = p.node("ShaderNodeBrightContrast", stone, -0.02, 0.25).outputs[0]
    stain = p.ramp(p.scan("Rock048", "height", wide * 7.3, 2.1), (0.3, (0.55, 0.55, 0.57)), (0.7, (1.12, 1.08, 1.02)))
    stone = p.mix(1.0, p.mix(1.0, stone, stain, "MULTIPLY"), tint, "MULTIPLY")
    big = p.sum("ADD", p.scan("Rock026", "height", wide * 1.3, 0.4), p.scan("marble_cliff_02", "height", wide, 0.2))
    small = p.sum("ADD", p.scan("Rock026", "height", wide * 0.27, 2.0), p.scan("marble_cliff_02", "height", wide * 0.17, 0.9))
    lines = p.bump(small, wide * 0.025, 1.0, p.bump(big, wide * 0.07, 1.0))
    up = p.node("ShaderNodeSeparateXYZ", lines).outputs[2]
    ledge = p.sum("ADD", up, p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("snow_02", "height", 37), 0.5), 0.5))
    ledge = p.sum("ADD", ledge, p.sum("MULTIPLY", p.sum("SUBTRACT", p.number("snow"), 0.35), 0.9))
    dusted = p.sum("MULTIPLY", p.ramp(ledge, (0.42, 0.0), (0.86, 1.0)), dust)
    # between bare rock and deep snow there is every stage: first cracks fill, then only the edges of ledges show
    tiny = p.sum("ADD", p.scan("Rock048", "height", wide * 0.11, 0.3), p.scan("marble_cliff_02", "height", wide * 0.05, 1.7))
    rough = p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", big, 1.0), 0.45), p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", small, 1.0), 0.6), p.sum("MULTIPLY", p.sum("SUBTRACT", tiny, 1.0), 0.7)))
    edge = p.sum("SUBTRACT", p.number("snow"), rough)
    lying = p.sum("MAXIMUM", p.ramp(edge, (0.40, 0.0), (0.66, 1.0)), dusted)
    old = p.mix(p.scan("snow_field_aerial", "height", 260, 0.4), (0.80, 0.815, 0.84), WHITE)
    p.set(Base_Color=p.mix(lying, stone, old), Roughness=p.sum("SUBTRACT", 0.9, p.sum("MULTIPLY", lying, 0.25)), Specular_IOR_Level=0.2)
    wind = p.bump(p.scan("snow_field_aerial", "height", 85, 0.4), 1.6, p.sum("MULTIPLY", lying, 0.7))
    mixed = p.node("ShaderNodeMix", data_type="VECTOR")
    for v, k in ((lying, 0), (lines, 4), (wind, 5)):
        p.put(v, mixed.inputs[k])
    p.set(Normal=mixed.outputs[1])
    return p


def under_water(edge, deep):
    """For `mountains`: sinks a measured lake or sea, which is flat, well below its own ice or water."""
    return lambda x, y, z: z - deep * np.clip((edge - z) / edge, 0, 1)


def stone_and_snow(name, wide, tint=(0.86, 0.95, 1.0), dark=0.46):
    """Scanned rock and snow, mixed by where the snow lies. The rock is laid `wide` metres to a repeat."""
    p = Paint(name)
    stone = p.mix(0.45, p.scan("marble_cliff_05", "colour", wide), p.scan("marble_cliff_01", "colour", wide * 2.7))
    stone = p.node("ShaderNodeBrightContrast", p.tone(stone, 0.42, dark), -0.012, 0.16).outputs[0]  # its cracks, darker
    stone = p.mix(1.0, stone, tint, "MULTIPLY")
    white = p.mix(0.75, p.tone(p.scan("snow_02", "colour", 60), 0.3, 1.6), WHITE)
    crack = p.sum("ADD", p.scan("marble_cliff_05", "height", wide * 0.7, 0.4), p.scan("marble_cliff_01", "height", wide * 2.1, 1.1))
    small = p.sum("ADD", p.scan("marble_cliff_05", "height", wide * 0.23, 0.9), p.scan("marble_cliff_01", "height", wide * 0.31, 2.0))
    stone = p.mix(0.8, stone, p.ramp(p.sum("MULTIPLY", small, 0.5), (0.30, 0.35), (0.62, 1.25)), "MULTIPLY")
    snow = p.number("snow")
    p.set(Base_Color=p.mix(snow, stone, white), Roughness=0.75, Specular_IOR_Level=0.2)
    bare = p.sum("SUBTRACT", 0.9, p.sum("MULTIPLY", snow, 0.8))
    p.set(Normal=p.bump(small, wide * 0.018, bare, p.bump(crack, wide * 0.045, bare)))
    return p


def snow_paint(p, colour=WHITE, near=True):
    """Snow close to the eye: light goes into it and comes out blue, and single crystals catch the sun."""
    p.set(Base_Color=p.mix(0.82, p.tone(p.scan("snow_02", "colour", 2.0, 0.6, True, 0.31), 0.2, 1.7), colour) if near else (*colour, 1))
    p.set(Roughness=0.62, Specular_IOR_Level=0.35, Subsurface_Weight=0.15 if near else 0.0, Subsurface_Scale=0.03)
    p.body.inputs["Subsurface Radius"].default_value = (0.35, 0.65, 1.0)
    return p


# ---- things that carry snow
def points_of(o):
    co = np.empty(len(o.data.vertices) * 3, "f4")
    o.data.vertices.foreach_get("co", co)
    return co.reshape(-1, 3)


def exposed(co, cell, above):
    """For every point, how open the sky is over it: 1 on top, 0 under more than `above` metres of tree."""
    key = np.floor(co[:, :2] / cell).astype("i8")
    key -= key.min(0)
    k = key[:, 0] * (key[:, 1].max() + 1) + key[:, 1]
    top = np.full(k.max() + 1, -1e9, "f4")
    np.maximum.at(top, k, co[:, 2])
    return np.clip(1 - (top[k] - co[:, 2]) / above, 0, 1)


def snowy_tree(o, load=1.0, cell=0.16, above=0.5):
    """Whitens what the sky can see of a scanned tree: every needle keeps its own shape under the snow."""
    co = points_of(o)
    lit = exposed(co, cell, above)
    # deeper in the crown some always lies too, patch by patch, as it falls through
    clump = soft((64, 64, 64), (3.0, 1.2), 7)
    inner = map_coordinates(clump, (co / 0.45 % 64).T, order=1, mode="grid-wrap")
    much = np.clip(lit * 1.25 + 0.30 * inner - 0.38 + 0.55 * (load - 1), 0, 1)
    o.data.attributes.new("snow", "FLOAT", "POINT").data.foreach_set("value", much.astype("f4"))
    for m in o.data.materials:
        if m and not m.get("white"):
            m["white"] = True
            whiten(Paint("", m), dark=0.6)
    return o


def whiten(p, by=None, colour=WHITE, rough=0.7, dark=None, hue=0.55, stops=((0.18, 0.0), (0.62, 1.0)), grit=None, vary=0.0):
    """Lays white over a scanned material: where the number "snow" on its points says so (between `stops`), or where
    the socket `by` does, broken up into crystals `grit` metres wide; `vary`: how much it
    differs from plant to plant and from one patch of ground to the next. Many scans keep their colours inside a group of nodes, so it goes in there too."""
    for g in [n for n in p.t.nodes if n.type == "GROUP" and n.node_tree and by is None]:
        if not g.node_tree.get("white"):
            g.node_tree["white"] = True
            inner = Paint.__new__(Paint)
            inner.m, inner.t = p.m, g.node_tree
            whiten(inner, None, colour, rough, dark, hue, stops, grit, vary)
    for body in [n for n in p.t.nodes if n.type in ("BSDF_PRINCIPLED", "BSDF_TRANSLUCENT", "BSDF_DIFFUSE")]:
        base = body.inputs["Base Color" if body.type == "BSDF_PRINCIPLED" else "Color"]
        lies = p.number("snow")
        if grit:
            lies = p.sum("ADD", lies, p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("Rock048", "height", grit * 90), 0.5), 1.1))
        if vary:
            own = p.node("ShaderNodeObjectInfo").outputs["Random"]
            patch_ = p.node("ShaderNodeTexNoise", p.node("ShaderNodeNewGeometry").outputs["Position"], None, 0.7, 3.0).outputs[0]
            lies = p.sum("ADD", lies, p.sum("MULTIPLY", p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", patch_, 0.5), 2.6), p.sum("SUBTRACT", own, 0.55)), vary))
        much = by or p.ramp(lies, *stops)
        old = base.links[0].from_socket if base.links else tuple(base.default_value)
        if dark:  # a conifer in winter is nearly black, and wet rock is grey
            old = p.tone(old, hue, p.sum("MULTIPLY_ADD", own, 0.9 * dark, 0.55 * dark) if vary else dark)
        p.put(p.mix(much, old, colour), base)
        if body.type == "BSDF_PRINCIPLED" and body.inputs["Roughness"].links:
            p.put(p.mix(much, body.inputs["Roughness"].links[0].from_socket, (rough,) * 3), body.inputs["Roughness"])
    return p


def capped(m, cap, dark=0.62, hue=0.32):
    """Snow on whatever of a scanned stone faces the sky; the rest is darker and greyer, as wet rock in winter is."""
    if m.get("white"):
        return
    m["white"] = True
    p = Paint("", m)
    up = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Normal"]).outputs[2]
    edge = p.sum("ADD", up, p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("snow_02", "height", 0.7), 0.5), 0.5))
    whiten(p, p.ramp(edge, (0.95 - 0.5 * cap, 0.0), (1.0 - 0.5 * cap, 1.0)), dark=dark, hue=hue)


def stones(asset, cap=0.0):
    """A scanned stone, a metre across, sitting on the ground, with snow on what faces the sky (`cap` 0 to 1)."""
    with bpy.data.libraries.load(f"{ASSETS}/{asset}/{asset}.blend") as (there, _):
        names = [n for n in there.objects if "LOD" not in n or "LOD0" in n]
    found = [o for o in kit.grab(asset, names) if o.type == "MESH"]
    for o in found:
        co = points_of(o) * np.array(o.scale)
        low, high = co.min(0), co.max(0)
        co = (co - [*((low + high) / 2)[:2], low[2]]) / max(high - low)
        o.data.vertices.foreach_set("co", co.astype("f4").ravel())
        o.data.update()
        o.scale, o.rotation_euler, o.parent = (1, 1, 1), (0, 0, 0), None
        for m in o.data.materials:
            if m and cap:
                capped(m, cap)
    return found


def snow_cap(o, thick, cell=None):
    """A real pad of snow resting on a scanned stone or log placed in the scene: the sky's side of it, filled in,
    rounded at its edge and as thick as snow lies."""
    bpy.context.view_layer.update()
    co = points_of(o) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.translation)
    lo, hi = co.min(0), co.max(0)
    cell = cell or max(hi - lo) / 90
    nx, ny = (np.ceil((hi - lo)[:2] / cell).astype(int) + 9)
    i, j = ((co[:, :2] - lo[:2]) / cell + 4).astype(int).T
    top = np.full((nx, ny), -1e9)
    np.maximum.at(top, (i, j), co[:, 2])
    on = top > -1e8
    for _ in range(3):  # small holes between the scan's points
        wide = np.max([np.roll(top, s, a) for s in (1, -1) for a in (0, 1)], 0)
        top = np.where(on, top, wide)
        on = top > -1e8
    full = np.where(on, top, lo[2])
    gx, gy = np.gradient(gaussian_filter(full, 1.0), cell)
    flat = on & (np.hypot(gx, gy) < 1.15)
    much = gaussian_filter(flat.astype(float), 2.2)
    grit = soft((nx, ny), (7, 3), 3)
    deep = thick * np.sqrt(np.clip((much - 0.45) / 0.55, 0, 1)) * (1 + 0.16 * grit)
    z = gaussian_filter(full, 1.6) + deep - 0.12 * thick
    X, Y = np.meshgrid((np.arange(nx) - 4) * cell + lo[0], (np.arange(ny) - 4) * cell + lo[1], indexing="ij")
    c = sheet("cap", X, Y, z, (), deep > 0.02 * thick)
    c.data.materials.append(CAP[0] if CAP else CAP.append(snow_paint(Paint("cap")).m) or CAP[0])
    return c


CAP = []


def stand(o, x, y, z, size=1.0, turn=0.0, lean=(0.0, 0.0)):
    """One more of an object, placed by hand."""
    c = o.copy()
    c.location, c.scale, c.rotation_euler = (x, y, z), (size,) * 3, (*lean, turn)
    bpy.context.scene.collection.objects.link(c)
    return c


def firs(level, load=1.0, kinds=("fir",), slim=1.0):
    """Firs carrying snow; `slim` narrows their crowns, as a heavy winter does."""
    asset = {"fir": "fir_tree_01", "pine": "pine_tree_01", "young": "fir_sapling_medium"}
    names = {k: [f"{asset[k]}_{a}_LOD{level}" for a in "abc"] for k in kinds}
    cell, above = {0: (0.16, 0.5), 1: (0.2, 0.7), 2: (0.35, 1.2)}[level]
    trees = [t for k in kinds for t in kit.grab(asset[k], names[k])]
    for t in trees:
        tall = 2.3 if "sapling" in t.name else 1.0  # the young fir's crown, on a grown tree
        t.data.vertices.foreach_set("co", (points_of(t) * [slim * tall * 0.8 if tall > 1 else slim, slim * tall * 0.8 if tall > 1 else slim, tall]).astype("f4").ravel())
        t.data.update()
    return [snowy_tree(t, load, cell, above) for t in trees]


def snags(level, load=0.6):
    """Dead firs: the same scanned trunks and boughs with every needle gone, grey, a line of snow on what is left."""
    import bmesh

    out = []
    for t in kit.grab("fir_tree_01", [f"fir_tree_01_{a}_LOD{level}" for a in "ab"]):
        t.data = t.data.copy()
        needles = [i for i, m in enumerate(t.data.materials) if m and ("twig" in m.name or "needle" in m.name or "leaves" in m.name)]
        b = bmesh.new()
        b.from_mesh(t.data)
        bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index in needles], context="FACES")
        b.to_mesh(t.data)
        b.free()
        out.append(snowy_tree(t, load, 0.3, 0.6))
    return out


def bare_tree(seed, tall, stems=1, frost=0.9, spread=1.0, droop=0.25, bark=(0.115, 0.098, 0.082)):
    """A leafless tree or bush, grown twig by twig: every branch thins, bends toward the light, forks where it likes and
    ends in fine shoots that hang a little (`droop`). `stems`: over 1 for a willow bush that comes out of the ground in
    a sheaf. `frost`: how white its twigs are; the trunk keeps its bark."""
    r = np.random.default_rng(seed)
    lines, widths = [], []

    def branch(p, d, length, thick, level):
        steps = (14, 9, 7, 5, 4, 3)[level]
        pull = (0.05, 0.10, 0.05, -0.3 * droop, -droop, -droop)[level]
        way, at, line, wide = d, p, [p], [thick]
        for k in range(steps):
            way = way + r.normal(0, (0.07, 0.15, 0.19, 0.22, 0.22, 0.22)[level], 3) + [0, 0, pull]
            way = way / np.linalg.norm(way)
            at = at + way * length / steps
            line.append(at)
            wide.append(thick * (1 - (0.62 if level < 3 else 0.75) * ((k + 1) / steps) ** 0.8))
        lines.append(np.array(line))
        widths.append(np.array(wide))
        if level == 5 or length < 0.05:
            return
        many = int(r.integers(*((9, 14), (7, 11), (6, 9), (4, 8), (3, 6))[level]))
        turn = r.uniform(0, 6.3)
        for t in np.sort(np.append(r.uniform(0.28 if level == 0 and stems == 1 else 0.12, 1.0, many), 1.0)):
            k = min(int(t * steps), steps - 1)
            f = t * steps - k
            start, own = line[k] * (1 - f) + line[k + 1] * f, wide[k] * (1 - f) + wide[k + 1] * f
            ahead = (line[k + 1] - line[k]) / (length / steps)
            turn += 2.4 + r.normal(0, 0.5)
            side = np.cross(ahead, [math.cos(turn), math.sin(turn), 0.3])
            side /= np.linalg.norm(side) + 1e-6
            open_ = (r.normal(0.95, 0.18) if level == 0 else r.normal(0.75, 0.2)) * spread * (0.45 if t == 1 else 1 - 0.3 * t)
            branch(start, ahead * math.cos(open_) + side * math.sin(open_), length * r.uniform(0.38, 0.68) * (1.12 - 0.55 * t), own * (0.85 if t == 1 else r.uniform(0.42, 0.7)), level + 1)

    for _ in range(stems):
        lean = r.normal(0, 0.08 if stems == 1 else 0.38, 2)
        d = np.array([*lean, 1.0])
        first = 0 if stems == 1 else 1
        branch(np.array([*(r.normal(0, 0.12, 2) if stems > 1 else (0, 0)), -0.2]), d / np.linalg.norm(d), tall * (0.74 if stems == 1 else r.uniform(0.6, 0.95)), tall * (0.021 if stems == 1 else 0.007), first)
    data = bpy.data.hair_curves.new("bare")
    data.add_curves([len(a) for a in lines])
    co, wide = np.concatenate(lines), np.maximum(np.concatenate(widths), 0.0008)
    hoar = frost * np.clip(1.25 - wide / 0.022, 0.12, 1)
    data.attributes["position"].data.foreach_set("vector", co.astype("f4").ravel())
    (data.attributes.get("radius") or data.attributes.new("radius", "FLOAT", "POINT")).data.foreach_set("value", (wide + 0.0022 * hoar).astype("f4"))
    data.attributes.new("snow", "FLOAT", "POINT").data.foreach_set("value", hoar.astype("f4"))
    p = Paint("bare")
    n = p.nodes if hasattr(p, "nodes") else p.m.node_tree.nodes
    link = p.m.node_tree.links.new
    have, face, split = n.new("ShaderNodeAttribute"), n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeSeparateXYZ")
    have.attribute_name = "snow"
    link(face.outputs["Normal"], split.inputs[0])
    patch_ = n.new("ShaderNodeTexNoise")
    patch_.inputs["Scale"].default_value = 9
    top = n.new("ShaderNodeMath")  # hoar everywhere on the twigs, snow and hoar on what faces the sky lower down
    top.operation = "MULTIPLY_ADD"
    link(split.outputs[2], top.inputs[0])
    link(patch_.outputs[0], top.inputs[1])
    link(have.outputs["Fac"], top.inputs[2])
    mix = n.new("ShaderNodeMix")
    mix.data_type, mix.clamp_factor = "RGBA", True
    mix.inputs[6].default_value, mix.inputs[7].default_value = (*bark, 1), (0.84, 0.87, 0.91, 1)
    link(top.outputs[0], mix.inputs[0])
    link(mix.outputs[2], p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.8
    data.materials.append(p.m)
    o = bpy.data.objects.new("bare", data)
    bpy.context.scene.cycles_curves.shape = "THICK"
    print("bare tree", len(lines), "branches", flush=True)
    return o


def grow(name, trees, weights, land, eye, start, end, apart, low, high, thick, half=33, top=1e9):
    """Trees from `start` to `end` metres away, where the camera can see them; `thick(x, y, z)` from 0 to 1 says how
    close they stand."""
    side = math.tan(math.radians(half + 3))
    rows = [np.stack([x := np.arange(-(y * side + 40), y * side + 40, apart), np.full(len(x), y)], -1) for y in np.arange(start, end, apart)]
    q = np.concatenate(rows)
    q += rng.uniform(-0.5, 0.5, q.shape) * apart
    h = land(q[:, 0], q[:, 1])
    keep = rng.uniform(size=len(q)) < thick(q[:, 0], q[:, 1], h)
    q, h = q[keep], h[keep]
    seen = h < top
    for k in np.linspace(0.04, 0.97, 30):  # is a ridge in front?
        seen &= eye + (h + 30 - eye) * k > land(q[:, 0] * k, q[:, 1] * k) - 2
    q, h = q[seen], h[seen]
    size = np.clip(rng.normal((low + high) / 2, (high - low) / 3, len(q)), low * 0.6, high * 1.2)
    return kit.scatter(name, trees, np.stack([q[:, 0], q[:, 1], h - 0.4], -1), size, weights)


def slope(land, x, y, d=12.0):
    """How steep the land is, in degrees."""
    return np.degrees(np.arctan(np.hypot(land(x + d, y) - land(x - d, y), land(x, y + d) - land(x, y - d)) / 2 / d))


def deepen_sky(colour, value=1.0, tint=(1, 1, 1)):
    """More or less colour in the photographed sky: the winter air is drier than where most of them were taken."""
    t = bpy.context.scene.world.node_tree
    back = t.nodes["Background"].inputs[0]
    n = t.nodes.new("ShaderNodeHueSaturation")
    n.inputs["Saturation"].default_value, n.inputs["Value"].default_value = colour, value
    t.links.new(back.links[0].from_socket, n.inputs["Color"])
    m = t.nodes.new("ShaderNodeMix")
    m.data_type, m.blend_type = "RGBA", "MULTIPLY"
    m.inputs[0].default_value, m.inputs[7].default_value = 1.0, (*tint, 1)
    t.links.new(n.outputs[0], m.inputs[6])
    t.links.new(m.outputs[2], back)


def air(clear, glow, warm=None, left=0.0):
    """Clear air between the eye and everything made so far, drawn by the renderer itself: twigs that cover half a dot
    before a far hill need it there (the page's `airlight` only knows one distance a dot). `clear`: how far one can
    see, in metres; `glow`: the sky's colour near the ground; `warm`: the same toward the sun, `left` degrees away."""
    for m in bpy.data.materials:
        if not m.node_tree or m.get("air") or not (out := next((n for n in m.node_tree.nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output), None)) or not out.inputs[0].links:
            continue
        m["air"] = True
        n, link = m.node_tree.nodes, m.node_tree.links.new

        def sum_(kind, a, b, c=0.0):
            q = n.new("ShaderNodeMath")
            q.operation = kind
            for k, v in enumerate((a, b, c)):
                if isinstance(v, (int, float)):
                    q.inputs[k].default_value = v
                else:
                    link(v, q.inputs[k])
            return q.outputs[0]

        where, path = n.new("ShaderNodeCameraData"), n.new("ShaderNodeLightPath")
        at, shine, mix = n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeEmission"), n.new("ShaderNodeMixShader")
        lost = sum_("SUBTRACT", 1.0, sum_("EXPONENT", sum_("MULTIPLY", where.outputs["View Distance"], -2.9 / clear), 0))
        link(sum_("MULTIPLY", lost, path.outputs["Is Camera Ray"]), mix.inputs[0])
        tone = n.new("ShaderNodeMix")
        tone.data_type = "RGBA"
        tone.inputs[6].default_value, tone.inputs[7].default_value = (*glow, 1), (*(warm or glow), 1)
        link(where.outputs["View Vector"], at.inputs[0])
        aside = sum_("SUBTRACT", sum_("DIVIDE", at.outputs[0], at.outputs[2]), -math.tan(math.radians(left)))
        link(sum_("EXPONENT", sum_("MULTIPLY", sum_("MULTIPLY", aside, aside), -3.5), 0), tone.inputs[0])
        link(tone.outputs[2], shine.inputs[0])
        link(out.inputs[0].links[0].from_socket, mix.inputs[1])
        link(shine.outputs[0], mix.inputs[2])
        link(mix.outputs[0], out.inputs[0])


def focus(distance, hole=0.006):
    """What every lens does: sharp at one distance, a little soft before it. `hole`: the lens's opening, in metres."""

    def on(scene, *_):
        lens = scene.camera.data
        lens.dof.use_dof, lens.dof.focus_distance = True, distance
        lens.dof.aperture_fstop = lens.lens / 1000 / (2 * hole)

    bpy.app.handlers.render_pre.append(on)


def still_water(eye, end, tint=(0, 0, 0), rough=1.0):
    """Clear water at height 0: what is under it from above, a mirror at a low angle, with small true waves
    (from lake-scene.py)."""
    n = 1024
    fy, fx = np.meshgrid(np.fft.fftfreq(n, 1 / n), np.fft.fftfreq(n, 1 / n), indexing="ij")
    k = np.hypot(fx, fy) + 1e-9
    power = np.where((k > 2.5) & (k < 260), k**-2.0, 0) * (0.25 + (fy / k) ** 2)
    waves = np.fft.ifft2(np.fft.fft2(rng.normal(size=(n, n))) * power).real
    waves /= np.hypot(*np.gradient(waves, 1 / n)).std()  # one metre wide, its slope would be about 1
    img = bpy.data.images.new("waves", n, n, float_buffer=True, is_data=True)
    img.pixels.foreach_set(np.repeat(waves.astype("f4").ravel(), 4))
    y, across = np.meshgrid(np.geomspace(1.5, end, 60), np.linspace(-1, 1, 30), indexing="ij")
    water = sheet("water", across * (y + 5), y, np.zeros_like(y))
    p = Paint("water")
    where = p.node("ShaderNodeNewGeometry").outputs["Position"]
    wide = p.node("ShaderNodeMapping", where)
    wide.inputs["Scale"].default_value = (1 / 420, 1 / 150, 1)
    wind = p.ramp(p.node("ShaderNodeTexNoise", wide.outputs[0], None, 1.0, 4.0).outputs[0], (0.50, 0.0), (0.68, 1.0))
    total = 0.0
    for metres, turn, slope in ((3.1, 0.3, 0.0016), (11.0, -0.4, 0.0016), (47.0, 0.15, 0.0010)):
        place = p.node("ShaderNodeMapping", where)
        place.inputs["Rotation"].default_value, place.inputs["Scale"].default_value = (0, 0, turn), (1 / metres,) * 3
        total = p.sum("ADD", total, p.sum("MULTIPLY", p.node("ShaderNodeTexImage", place.outputs[0], image=img).outputs[0], metres * slope * rough))
    bump = p.bump(p.sum("MULTIPLY", total, p.sum("ADD", 1.0, p.sum("MULTIPLY", wind, 1.6))), 1.0)
    distance = p.node("ShaderNodeCameraData").outputs["View Distance"]
    blur = p.node("ShaderNodeMapRange", distance, 15.0, 500.0, 0.008, 0.040).outputs[0]
    blur = p.sum("ADD", blur, p.sum("MULTIPLY", p.sum("MULTIPLY", wind, blur), 1.3))
    mirror = p.node("ShaderNodeBsdfAnisotropic", (1, 1, 1, 1), blur)
    clear = p.node("ShaderNodeBsdfRefraction", (1, 1, 1, 1), 0.0, 1.33)
    p.put(bump, mirror.inputs["Normal"])
    p.put(bump, clear.inputs["Normal"])
    body = p.node("ShaderNodeAddShader", clear.outputs[0], p.node("ShaderNodeBsdfDiffuse", (*tint, 1)).outputs[0])
    fresnel = p.node("ShaderNodeFresnel", 1.33, bump).outputs[0]
    surface = p.node("ShaderNodeMixShader", fresnel, body.outputs[0], mirror.outputs[0]).outputs[0]
    shadow = p.node("ShaderNodeLightPath").outputs["Is Shadow Ray"]
    surface = p.node("ShaderNodeMixShader", shadow, surface, p.node("ShaderNodeBsdfTransparent").outputs[0]).outputs[0]
    p.put(surface, next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
    water.data.materials.append(p.m)
    return water


def strip():
    """With PLACE_STRIP set, renders only a part of the picture (see `patch`)."""
    if part := os.environ.get("PLACE_STRIP"):
        top, bottom, left, right = [*map(float, part.split(",")), 0.0, 1.0][:4]
        r = bpy.context.scene.render
        r.use_border, r.use_crop_to_border = True, False
        r.border_min_y, r.border_max_y, r.border_min_x, r.border_max_x = 1 - bottom, 1 - top, left, right
