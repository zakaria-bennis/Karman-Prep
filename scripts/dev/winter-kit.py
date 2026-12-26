"""What the five winter places share: measured mountains with scanned rock and snow lying where it can lie, scanned
snow close to the eye, firs that carry snow, boulders under caps of it, and a quick look at a render.

World as in places/scene_kit.py: metres, x right, y ahead, z up, the camera at (0, 0, eye). Land comes from
winter-land.py; scans from places/assets.py (Poly Haven) and, for snow and ice, ambientCG (both CC0).

    python scripts/dev/winter-kit.py ambient <1K|2K|4K> <id> ...       ambientCG scans into $PLACE_ASSETS/ambient/
    PLACE_STRIP=0.55,0.65[,left,right] python scripts/dev/<place>-scene.py ...     renders only that part, from the top down
    python scripts/dev/winter-kit.py water <in.exr> <mask.png>
    python scripts/dev/winter-kit.py glow <in.exr> <out.exr> 0.25       what a lens makes of lamps by night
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
    light, new = a[pick(a, "Combined")].astype("f4"), b[pick(b, "Combined")].astype("f4")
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


DUSK, LAMP = np.array([0.095, 0.11, 0.165]), np.array([1, 0.606, 0.262])  # snow under the evening sky; a lantern on it


def glow(path, out, above, *dimmed):
    """Lamps brighter than `above` shine a little round themselves, as through a real lens and thin snow. The render's own
    fine texture is given back here (camera.read), for the file this writes no longer holds it. `dimmed`: spots where a
    lamp hangs too close to snow, each a line "x,y,x2,y2,wide,share" in dots: only this share of its light is left there."""
    import OpenEXR

    sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
    import camera

    light, where, _ = camera.read(path)
    for spot in dimmed:
        x, y, x2, y2, wide, share = map(float, spot.split(","))
        down, right = np.mgrid[: light.shape[0], : light.shape[1]]
        along = np.clip(((right - x) * (x2 - x) + (down - y) * (y2 - y)) / ((x2 - x) ** 2 + (y2 - y) ** 2), 0, 1)
        near = np.hypot(right - x - along * (x2 - x), down - y - along * (y2 - y)) / wide
        inside = np.clip((1.7 - near) / 0.7, 0, 1)
        # every dot is so much dusk and so much lamp: red and blue tell how much, and the snow keeps its own shape
        warm = (light[..., 0] * DUSK[2] - light[..., 2] * DUSK[0]) / (LAMP[0] * DUSK[2] - LAMP[2] * DUSK[0])
        warm = np.clip(warm, 0, None)
        dusk = np.clip(light - warm[..., None] * LAMP, 0, None)
        # under strong light the grain is lamp grain and would stay as colored specks: there the snow is plain dusk, a little smoothed
        much = np.clip(gaussian_filter(warm, 2) / 0.12, 0, 1)[..., None]
        plain = np.clip(gaussian_filter((dusk / DUSK).mean(-1), 1.6), 0, 1)[..., None] * DUSK
        dusk = dusk + (plain - dusk) * much
        light = light + inside[..., None] * (dusk + share * warm[..., None] * LAMP - light)
    lamp = np.clip(light - float(above), 0, 6)
    k = light.shape[1] / 1280
    halo = sum(part * np.stack([gaussian_filter(lamp[..., c], wide * k) for c in range(3)], -1) for wide, part in ((1.2, 0.12), (5, 0.10), (20, 0.07)))
    channels = {"Combined": np.ascontiguousarray((light + halo).astype("f4"))}
    for n, axis in enumerate("XYZ"):
        channels["Position." + axis] = np.ascontiguousarray(where[..., n])
    OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(out)


if __name__ == "__main__":
    {"ambient": ambient, "glow": glow, "patch": patch, "water": water_mask}[sys.argv[1]](*sys.argv[2:])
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


LEDGES = {}


def true_mountains(name, land, start, end, half, step, cols, snow=0.0, shape=None, bank=0, hold=(0.50, 0.66, 0.80), relief_=1.0, gullies=0.0, edge=5.0, walls=0, clings=0.0, calm=0.0):
    """Mountains from a fine survey (1 to 3 m): their own ribs, ledges and gullies are in it, so only what is smaller
    than a survey sees is added, and snow lies by the true slope: thin on ledges, deep in gullies, blown off ribs. `gullies`
    (1): the snow is laid by the survey alone, its slope over some 24 m and its hollows, with a hard edge, and slides
    down in flutes: for steep faces, where the smallest bumps must not decide it. `edge`: how sharp the
    snow ends; under 3 there is a wide belt of half-covered rock, where `bare_rock` whitens one ledge after another.
    `clings`: how much steeper it may be and still hold snow (0.1: some eight degrees).
    `walls`: over how many columns a sheer face is smoothed, where a survey from above leaves only grooves; it gets its
    long cracks and the dark streaks of water (`streak`) instead. `calm` (0 to 1): how much smoother than broken rock it is."""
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
    sheer = None
    if walls:
        sheer = np.interp(gaussian_filter(n[..., 2], (12, walls)), [0.30, 0.50], [1.0, 0.0]).astype("f4")
        p += (np.stack([gaussian_filter(p[..., k], (2, walls)) for k in range(3)], -1) - p) * sheer[..., None]
        n = facing(p)
    fine = gaussian_filter(n[..., 2], 0.8)
    hollow = np.clip((gaussian_filter(z, 9) - z) / 9, -1, 1) + 0.7 * np.clip((gaussian_filter(z, 3) - z) / 3, -1, 1)
    rock = 13.0 * around(broken, p, n, 210) + 6.0 * around(broken, p, n, 71) + 2.6 * around(cracked, p, n, 43) + 1.4 * around(broken, p, n, 19)
    wind = 0.5 * soft(z.shape, (30, 11), 2)
    lie = np.interp(fine, hold, [-1.6, 0.0, 1.4]) + 0.75 * hollow + 0.35 * wind + (snow(x, Y, z) if callable(snow) else snow)
    much = 1 / (1 + np.exp(np.clip(-(lie - 0.08 * rock) * 2.6, -30, 30)))
    if gullies:
        d = 12.0
        e, w_, a, b = land(x + d, Y, 1), land(x - d, Y, 1), land(x, Y + d, 1), land(x, Y - d, 1)
        broad = 1 / np.sqrt(1 + ((e - w_) / 2 / d) ** 2 + ((a - b) / 2 / d) ** 2)
        broad = np.minimum(broad + clings, 1)
        base = land(x, Y, 1)
        close = (e + w_ + a + b) / 4 - base
        d = 34.0
        wide = (land(x + d, Y, 1) + land(x - d, Y, 1) + land(x, Y + d, 1) + land(x, Y - d, 1)) / 4 - base
        # streaks drawn out down the slope, a few metres wide: they only fray the edge, the land decides where it runs
        thin = gaussian_filter(broken, 1, mode="wrap")
        flute = lay(thin, U * 9000, base * 0.22, 210) * 0.7 + 0.6 * around(broken, p, n, 90) + 0.6 * around(cracked, p, n, 50)
        lie = np.interp(broad, (0.50, 0.62, 0.74, 0.86), (-4.5, -2.4, 0.2, 2.6)) + np.interp(broad, (0.28, 0.44), (0.0, 1.0)) * (1.3 * np.clip(close / 2.2, -0.7, 1.6) + 2.6 * np.clip(wide / 8, -0.7, 1.4) + 1.9 * flute) + 0.25 * wind + (snow(x, Y, z) if callable(snow) else snow)  # none of it holds on a sheer wall
        # and narrow ledges, one below the other, hold a line of it each
        lie += np.interp(broad, (0.26, 0.40), (0.0, 1.0)) * (1.5 if edge > 3 else 2.6) * np.interp(fine, (0.60, 0.88), (-0.35, 1.0)) + 0.9 * np.clip(base / 900, 0, 1)
        much = much + gullies * (1 / (1 + np.exp(np.clip(-lie * edge, -30, 30))) - much)
        del e, w_, a, b, close, wide, flute
    if walls:
        much = much * (1 - sheer)
    if bank:
        much = np.maximum(much, np.clip((bank * 1.5 - z) / (bank * 0.5), 0, 1))
        if gullies:  # the tide keeps the lowest rock wet and bare
            much = np.where(z < 1.1 + 0.9 * wind, 0, much)
    steep = np.clip((0.97 - fine) / 0.3, 0.05, 1)
    if walls and calm:  # polished granite: no lumps, only its joints and stains
        rock = rock * (1 - calm * sheer)
    p += n * (relief_ * rock * steep * (1 - 0.85 * much) + 0.5 * much)[..., None]
    fields = [("snow", much)]
    if walls:
        a, up = p[..., 0] * 0.8 + p[..., 1] * 0.6, p[..., 2]  # along the wall, whichever way it runs, and up it
        crack = lay(gaussian_filter(broken, 3, mode="wrap"), a + 0.10 * up, up * 0.13, 900)
        thin = lay(gaussian_filter(broken, 2, mode="wrap"), a - 0.16 * up, up * 0.2, 380)  # and a net of thinner ones
        deep = 9.0 * np.exp(-((crack / 0.035) ** 2)) + 4.0 * np.exp(-((thin / 0.03) ** 2))
        if calm:  # here a corner hundreds of metres high, there a blank wall
            deep *= np.clip(0.55 + 2.4 * lay(gaussian_filter(broken, 6, mode="wrap"), a * 0.9 + 77, up * 0.5, 1700), 0.05, 1.7)
        p -= n * (sheer * deep)[..., None]
        run = 1.3 * lay(gaussian_filter(broken, 2, mode="wrap"), a, up * 0.05, 640) + 0.8 * lay(broken, a, up * 0.08, 210)
        fields.append(("streak", sheer * np.clip(np.clip(run * 2.4 + 0.1, 0, 1) + 0.09 * deep, 0, 1)))
    print(name, f"{(much > 0.5).mean():.0%} snow", flush=True)
    return sheet(name, p[..., 0], p[..., 1], p[..., 2], fields)


def bare_rock(name, wide, tint, dark, dust=0.5, colour=0.5, grain=1.0, forms=None):
    """Weathered rock for `true_mountains`: three scans, none the same size, so that no pattern is met twice; stained
    in large patches; with snow caught on every small ledge the sky can reach (`dust`), and lying snow with the wind's
    own texture in it. `wide`: metres to a repeat of the largest cracks. `grain`: how strong the small bumps are;
    `forms`: paints a wall's own large marks on the stone, before the snow: (paint, colour) to colour."""
    p = Paint(name)
    patch = p.ramp(p.scan("snow_field_aerial", "height", wide * 6.1, 0.9), (0.38, 0.0), (0.58, 1.0))
    one = p.mix(patch, p.scan("marble_cliff_02", "colour", wide, 0.2), p.scan("marble_cliff_05", "colour", wide * 1.9, 0.7))
    stone = p.mix(0.45, one, p.scan("Rock048", "colour", wide * 0.31, 1.3))
    stone = p.tone(stone, colour, dark)
    stone = p.node("ShaderNodeBrightContrast", stone, -0.02, 0.25).outputs[0]
    stain = p.ramp(p.scan("Rock048", "height", wide * 7.3, 2.1), (0.3, (0.55, 0.55, 0.57)), (0.7, (1.12, 1.08, 1.02)))
    stone = p.mix(1.0, p.mix(1.0, stone, stain, "MULTIPLY"), tint, "MULTIPLY")
    stone = p.mix(p.sum("MULTIPLY", p.number("streak"), 0.75), stone, (0.045, 0.045, 0.05))  # where water runs down it
    stone = forms(p, stone) if forms else stone
    big = p.sum("ADD", p.scan("Rock026", "height", wide * 1.3, 0.4), p.scan("marble_cliff_02", "height", wide, 0.2))
    small = p.sum("ADD", p.scan("Rock026", "height", wide * 0.27, 2.0), p.scan("marble_cliff_02", "height", wide * 0.17, 0.9))
    lines = p.bump(small, wide * 0.025 * grain, 1.0, p.bump(big, wide * 0.07 * grain, 1.0))
    up = p.node("ShaderNodeSeparateXYZ", lines).outputs[2]
    ledge = p.sum("ADD", up, p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("snow_02", "height", 37), 0.5), 0.5))
    ledge = p.sum("ADD", ledge, p.sum("MULTIPLY", p.sum("SUBTRACT", p.number("snow"), 0.35), 0.9))
    dusted = p.sum("MULTIPLY", p.ramp(ledge, (0.42, 0.0), (0.86, 1.0)), dust)
    # between bare rock and deep snow there is every stage: first cracks fill, then only the edges of ledges show
    tiny = p.sum("ADD", p.scan("Rock048", "height", wide * 0.11, 0.3), p.scan("marble_cliff_02", "height", wide * 0.05, 1.7))
    rough = p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", big, 1.0), 0.45), p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", small, 1.0), 0.6), p.sum("MULTIPLY", p.sum("SUBTRACT", tiny, 1.0), 0.7)))
    edge = p.sum("SUBTRACT", p.number("snow"), p.sum("MULTIPLY", rough, grain))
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


def one_sun(most):
    """Takes the photographed sky's own sun away (nothing in it is brighter than `most`): the lamp stands lower, and gold."""
    t = bpy.context.scene.world.node_tree
    back = t.nodes["Background"].inputs[0]
    n = t.nodes.new("ShaderNodeVectorMath")
    n.operation, n.inputs[1].default_value = "MINIMUM", (most, most, most)
    t.links.new(back.links[0].from_socket, n.inputs[0])
    t.links.new(n.outputs[0], back)


def air(clear, glow, warm=None, left=0.0, mirrored=False):
    """Clear air between the eye and everything made so far, drawn by the renderer itself: twigs that cover half a dot
    before a far hill need it there (the page's `airlight` only knows one distance a dot). `clear`: how far one can
    see, in metres; `glow`: the sky's colour near the ground; `warm`: the same toward the sun, `left` degrees away."""
    for m in bpy.data.materials:
        if not m.node_tree or m.get("air") or not (out := next((n for n in m.node_tree.nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output), None)) or not out.inputs[0].links:
            continue
        m["air"] = True
        m.cycles.emission_sampling = "NONE"  # or every needle counts as a lamp, and the memory is gone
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
        seen = path.outputs["Is Camera Ray"]
        if mirrored:  # still water shows the same haze upside down
            seen = sum_("MAXIMUM", seen, path.outputs["Is Glossy Ray"])
        much = sum_("MULTIPLY", lost, seen)
        solid = [b.inputs["Alpha"].links[0].from_socket for b in n if b.type == "BSDF_PRINCIPLED" and b.inputs["Alpha"].links]
        for q in [q for q in n if q.type == "MIX_SHADER" and q.inputs[0].links and not solid]:
            clear_ = [k for k in (1, 2) if q.inputs[k].links and q.inputs[k].links[0].from_node.type == "BSDF_TRANSPARENT"]
            if clear_:
                gap = q.inputs[0].links[0].from_socket
                solid = [gap if clear_ == [1] else sum_("SUBTRACT", 1.0, gap)]
        if solid:  # nothing hangs in the gaps between needles
            much = sum_("MULTIPLY", much, solid[0])
        link(much, mix.inputs[0])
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
