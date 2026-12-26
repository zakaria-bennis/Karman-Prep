"""What the five deserts share: measured land at one metre (US Geological Survey, 3D Elevation Program, public domain),
a ground that is finest where the eye is nearest, scanned surfaces laid over it, scanned stones and plants strewn on it.

    python scripts/dev/deserts-kit.py scans <1K|2K|4K> <ambientCG id> ...      into $PLACE_ASSETS/<id>/textures/
    python scripts/dev/deserts-kit.py land                                    every place's measured land, once
Used by scripts/dev/<place>-scene.py; the world is as in scripts/dev/places/scene_kit.py, the camera at (0, 0, eye).
"""
import io
import json
import math
import os
import sys
import urllib.request
import zipfile

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, spline_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "places"))
ASSETS = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
SURVEY = "/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/{1}/TIFF/USGS_1M_{0}_{1}.tif"

CO = "CO_SanLuisJuanMiguel_2020_D20"
WIDE = "/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/{0}/USGS_13_{0}.tif"
# name: (survey tiles, west, south, east, north in UTM metres, metres in a step); `<name>-near`
# is laid over `<name>`, and that over `<name>-wide`, the ten metre survey, for mountains far off
LANDS = {
    "dunes": ([f"13_x{e}y{n}_{CO}" for e in (44, 45) for n in (418, 419)], 444000, 4177000, 456000, 4190000, 4),
    "dunes-near": ([f"13_x{e}y419_{CO}" for e in (44, 45)], 449700, 4180600, 451500, 4184200, 1),
    "red-buttes": ([f"12_x{e}y{n}_UT_WestEast_B22" for e in (57, 58, 59) for n in (410, 411)], 574000, 4095000, 594000, 4110000, 5),
    "red-buttes-near": ([f"12_x{e}y410_UT_WestEast_B22" for e in (57, 58)], 578000, 4095000, 582800, 4099600, 1),
    "red-buttes-wide": (["n37w111", "n38w111"], 545000, 4062000, 592000, 4112000, 25),
    "white-sands": ([f"13_x{e}y{n}_NM_WhiteSandsNM_2020_D20" for e, n in ((37, 363), (37, 364), (38, 363), (38, 364), (37, 362))], 372000, 3622000, 383000, 3634000, 3),
    "white-sands-near": (["13_x38y364_NM_WhiteSandsNM_2020_D20", "13_x37y364_NM_WhiteSandsNM_2020_D20"], 379000, 3630800, 380700, 3632300, 1),
    "white-sands-wide": (["n33w107", "n34w107"], 320000, 3596000, 384000, 3668000, 15),
    "desert-bloom": (["S30E017", "S30E018"], 770000, 6683000, 820000, 6730000, 25),
    "hot-spring": ([f"12_x{e}y{n}_WY_YellowstoneNP_2020_D20" for e in (50, 51, 52) for n in (493, 494)], 506000, 4924000, 522000, 4936000, 4),
    "hot-spring-near": (["12_x51y494_WY_YellowstoneNP_2020_D20", "12_x51y493_WY_YellowstoneNP_2020_D20"], 512000, 4929600, 514000, 4931600, 1),
    "salt-flat": (["S20W068", "S20W069", "S21W068", "S21W069"], 560000, 7700000, 700000, 7800000, 30),
    "dragon-trees": (["N12E054", "N12E053"], 150000, 1364000, 192000, 1404000, 30),
    "chalk-desert": (["N27E028"], 612000, 2992000, 690000, 3060000, 30),
    "saguaro-bloom": (["n33w112"], 430000, 3552000, 500000, 3600000, 15),
    "poppies": ([f"11_x{e}y{n}_CA_LosAngeles_B23" for e in (36, 37) for n in (384, 385)], 366000, 3838000, 379000, 3850000, 4),
    "red-arches": ([f"12_x{e}y{n}_UT_WestEast_B22" for e in (59, 60) for n in (425, 426)], 596000, 4242000, 609000, 4256000, 5),
    "red-arches-near": ([f"12_x{e}y425_UT_WestEast_B22" for e in (59, 60)], 599300, 4247300, 602700, 4249990, 2),
    "red-arches-wide": (["n39w110"], 590000, 4215000, 650000, 4290000, 30),
}


def split(tile):
    zone, square, project = tile.split("_", 2)
    return f"{zone}_{square}", project


def opened(tile, first):
    import rasterio
    from rasterio.vrt import WarpedVRT

    if tile[0] in "NS":  # the worldwide thirty metre survey (NASA SRTM, by way of AWS Terrain Tiles)
        import gzip

        kept = f"{ASSETS}/land/{tile}.hgt"
        if not os.path.exists(kept):
            os.makedirs(os.path.dirname(kept), exist_ok=True)
            got = urllib.request.urlopen(f"https://elevation-tiles-prod.s3.amazonaws.com/skadi/{tile[:3]}/{tile}.hgt.gz", timeout=120).read()
            with open(kept, "wb") as f:
                f.write(gzip.decompress(got))
        return WarpedVRT(rasterio.open(kept), crs=f"EPSG:{(32700 if tile[0] == 'S' else 32600) + (int(first[4:]) * (-1 if first[3] == 'W' else 1) + 180) // 6 + 1}", resampling=rasterio.enums.Resampling.cubic, nodata=-9999)
    if tile[0] == "n":
        zone = int((-int(tile[4:]) + 180) // 6) + 1
        return WarpedVRT(rasterio.open(WIDE.format(tile)), crs=f"EPSG:{26900 + zone}", resampling=rasterio.enums.Resampling.bilinear, nodata=-999999)
    return rasterio.open(SURVEY.format(*split(tile)))


def survey(name):
    """A piece of measured land as (heights, west, north, step): rows run south, columns run east."""
    tiles, west, south, east, north, step = LANDS[name]
    kept = f"{ASSETS}/land/{name}.npy"
    if not os.path.exists(kept):
        import rasterio
        from rasterio.windows import from_bounds

        z = np.full(((north - south) // step, (east - west) // step), np.nan, "f4")
        for tile in tiles:
            with opened(tile, tiles[0]) as d:
                b = d.bounds
                w, e = (max(west, math.ceil(b.left / step) * step), min(east, math.floor(b.right / step) * step))
                s, n = (max(south, math.ceil(b.bottom / step) * step), min(north, math.floor(b.top / step) * step))
                if e <= w or n <= s:
                    continue
                shape = ((n - s) // step, (e - w) // step)
                got = d.read(1, window=from_bounds(w, s, e, n, d.transform), out_shape=shape, resampling=rasterio.enums.Resampling.average).astype("f4")
                got[got < -1000] = np.nan
                part = z[(north - n) // step : (north - n) // step + shape[0], (w - west) // step : (w - west) // step + shape[1]]
                part[:] = np.where(np.isnan(part), got, part)
            print(name, tile, flush=True)
        os.makedirs(os.path.dirname(kept), exist_ok=True)
        np.save(kept, z)
    return np.load(kept), west, north, step


class Land:
    """Measured land seen from one spot: `at(x, y)` is the height above that spot, x to the right, y ahead. `sharpen`
    gives crests back the edge the survey rounds off; `combed` (metres) takes out waves lower than that, which are the
    laser's stripes and not the sand's."""

    def __init__(self, name, east, north, bearing, sharpen=0.0, combed=0.0):
        self.layers = []
        for key in (name + "-wide", name, name + "-near"):
            if key not in LANDS:
                continue
            z, west, top, step = survey(key)
            hole = np.isnan(z)
            z = np.where(hole, np.nanmin(z), z)
            if combed and step <= 4:  # the scanner's own stripes, north to south and a few centimetres high
                wave = gaussian_filter(z, (0, 0.7 / step)) - gaussian_filter(z, (0, 5.0 / step))
                loud = gaussian_filter(np.minimum(np.abs(wave), 4 * combed), 3 / step)  # crests and hollows, not stripes
                quiet = np.exp(-((loud / combed) ** 2))
                stripe = gaussian_filter(wave * quiet, (12 / step, 0)) / (gaussian_filter(quiet, (12 / step, 0)) + 0.05)
                z = z - stripe * quiet
                even = gaussian_filter(z, (1.5 / step, 3.4 / step))  # and open sand lies smooth
                z = z + (even - z) * np.exp(-((gaussian_filter(np.abs(z - even), 2.5 / step) / (0.8 * combed)) ** 2))
            if sharpen:
                z = z + sharpen * (z - gaussian_filter(z, 1.6))
            # how much of this layer to use: all of it, fading out at its edge
            inside = np.minimum(1, gaussian_filter(np.pad((~hole)[2:-2, 2:-2], 2).astype("f4"), 12) * 2.2 - 1.1).clip(0) if self.layers else None
            self.layers.append((spline_filter(z.astype("f8")).astype("f4"), inside, west, top, step))
        self.e, self.n, self.turn = east, north, math.radians(bearing)
        self.base = 0.0
        self.base = float(Land.at(self, np.zeros(1), np.zeros(1))[0])

    def spot(self, x, y):
        s, c = math.sin(self.turn), math.cos(self.turn)
        return self.e + s * y + c * x, self.n + c * y - s * x

    def at(self, x, y):
        e, n = self.spot(np.asarray(x, "f8"), np.asarray(y, "f8"))
        z = 0
        for field, inside, west, top, step in self.layers:
            where = [(top - n) / step - 0.5, (e - west) / step - 0.5]
            here = map_coordinates(field, where, order=3, mode="nearest", prefilter=False)
            if inside is not None:
                share = map_coordinates(inside, where, order=1, mode="constant")
                here = z + (here - z) * share
            z = here
        return z - self.base

    def slope(self, x, y, reach=1.0):
        """Steepness in degrees."""
        a, b = self.at(x + reach, y) - self.at(x - reach, y), self.at(x, y + reach) - self.at(x, y - reach)
        return np.degrees(np.arctan(np.hypot(a, b) / (2 * reach)))


def scans(size, names):
    """ambientCG scans (CC0), kept as <id>/textures/<id>_<what>.jpg."""
    for name in names:
        folder = f"{ASSETS}/{name}/textures"
        os.makedirs(folder, exist_ok=True)
        ask = urllib.request.Request(f"https://ambientcg.com/get?file={name}_{size}-JPG.zip", headers={"User-Agent": "asset-fetch/1.0"})
        with zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(ask, timeout=300).read())) as z:
            for k in z.namelist():
                for word, to in (("_Color", "diff"), ("_Displacement", "disp"), ("_NormalGL", "nor"), ("_Roughness", "rough")):
                    if word in k:
                        with open(f"{folder}/{name}_{to}.jpg", "wb") as f:
                            f.write(z.read(k))
        print(name, os.listdir(folder), flush=True)


def relief(asset, size=1024):
    """A scan's own heights as numbers: 0 on average, about 1 from its low places to its high ones."""
    from PIL import Image

    folder = f"{ASSETS}/{asset}/textures"
    img = Image.open(f"{folder}/{next(f for f in sorted(os.listdir(folder)) if '_disp' in f)}")
    a = np.asarray(img.resize((size, size), Image.Resampling.BOX) if img.mode != "I;16" else img, "f4")
    a = a if a.ndim == 2 else a[..., 0]
    a = a[:: max(1, len(a) // size), :: max(1, len(a) // size)]
    return (a - a.mean()) / (np.percentile(a, 97) - np.percentile(a, 3))


def soft(shape, size, seed, power=1.0):
    """Slow unevenness, even at its edges, about -1 to 1."""
    n = gaussian_filter(np.random.default_rng(seed).normal(size=shape), size, mode="wrap")
    return n / n.std() * power


# ---- Blender: a sheet of ground, and a material one node at a time
def sheet(name, x, y, z, fields=()):
    """A surface from a grid of points, with numbers on every point for its material."""
    import bpy

    m = bpy.data.meshes.new(name)
    rows, cols = x.shape
    i = np.arange(rows * cols, dtype="i4").reshape(rows, cols)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    m.vertices.add(x.size)
    m.vertices.foreach_set("co", np.stack([x, y, z], -1).astype("f4").ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    for key, values in fields:
        if values.ndim > x.ndim:  # a colour
            values = np.concatenate([values, np.ones((*x.shape, 1))], -1)
            m.attributes.new(key, "FLOAT_COLOR", "POINT").data.foreach_set("color", values.astype("f4").ravel())
        else:
            m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", values.astype("f4").ravel())
    m.update(calc_edges=True)
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    return o


def fan(near, far, rows, cols, spread, extra):
    """Points for a sheet that is as fine as the picture everywhere: wider and coarser with distance.
    `rows` may also be the distances themselves, closer together where the land stands up."""
    y, across = np.meshgrid(np.geomspace(near, far, rows) if np.isscalar(rows) else rows, np.linspace(-1, 1, cols), indexing="ij")
    return across * (y * spread + extra), y


def models(asset, metres=None, keep=None, level=0):
    """The separate things in a scanned asset, each standing on the ground at the origin; `metres` across if given,
    else at its true size. `keep` picks names."""
    import bpy
    import scene_kit as kit

    with bpy.data.libraries.load(f"{ASSETS}/{asset}/{asset}.blend") as (there, _):
        names = [n for n in there.objects if ("LOD" not in n or f"LOD{level}" in n) and (keep is None or keep(n))]
    found = [o for o in kit.grab(asset, names) if o.type == "MESH"]
    for o in found:
        turn = np.array(o.rotation_euler.to_matrix())
        co = np.empty(len(o.data.vertices) * 3, "f4")
        o.data.vertices.foreach_get("co", co)
        co = (co.reshape(-1, 3) * np.array(o.scale)) @ turn.T
        low, high = co.min(0), co.max(0)
        co = co - [*((low + high) / 2)[:2], low[2]]
        if metres:
            co *= metres / max((high - low)[:2])
        o.data.vertices.foreach_set("co", co.astype("f4").ravel())
        o.data.update()
        o.parent, o.scale, o.rotation_euler = None, (1, 1, 1), (0, 0, 0)
        o["tall"], o["wide"] = float(co[:, 2].max()), float(max((high - low)[:2]))
    return found


def strew(name, things, land, count, near, far, spread, low, high, power=2.0, sink=0.0, where=None, lean=0.08, seed=7, weights=None):
    """Throws `count` things to every hundred square metres of land. `where(x, y)` is the chance for one, 0 to 1."""
    import scene_kit as kit

    r = np.random.default_rng(seed)
    count = int(count * spread * (far**2 - near**2) / 100)
    y = np.sqrt(r.uniform(near**2, far**2, count))
    x = r.uniform(-1, 1, count) * (y * spread + 1)
    if where is not None:
        ok = r.uniform(size=count) < where(x, y)
        x, y = x[ok], y[ok]
    size = low + (high - low) * r.uniform(size=len(x)) ** power
    return kit.scatter(name, things, np.stack([x, y, land.at(x, y) - size * sink], -1), size, weights or [1] * len(things), lean)


def feet(name, things, places, land, each, reach, low, high, clear=0.4, seed=5, lean=0.5, weights=None):
    """What gathers at the foot of whatever stands: `each` things round every one of `places` (x, y), most of them close by,
    out to about `reach` metres, none nearer than `clear`. Nothing in nature meets the ground in a clean line."""
    import scene_kit as kit

    r = np.random.default_rng(seed)
    spots = np.repeat(np.asarray(places, float), each, 0)
    q, far = r.uniform(0, math.tau, len(spots)), clear + np.abs(r.normal(0, reach, len(spots)))
    spots = spots + np.stack([np.cos(q) * far, np.sin(q) * far], -1)
    size = low + (high - low) * r.uniform(size=len(spots)) ** 2.2
    return kit.scatter(name, things, np.c_[spots, land.at(*spots.T)], size, weights or [1] * len(things), lean)


def pebble(name, tone, scan="gray_rocks"):
    """The material of loose stones: a scanned rock, in the given colour, so that they stand out from the soil they lie on."""
    p = Paint(name)
    gray = p.shade(p.scan(scan, "diff", 0.7, 0.3, True), 0.5, 0.25, 1.6)
    p.put(p.mix(1.0, gray, tone, "MULTIPLY"), p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.85
    return p.m


def clod(k, material, flat=0.55):
    """A broken lump, a metre across and nothing but corners: a crumb of salt when small, a boulder when large."""
    import bpy
    import bmesh

    b = bmesh.new()
    bmesh.ops.create_icosphere(b, subdivisions=4, radius=0.5)
    own = np.random.default_rng(k)
    cuts = own.normal(size=(26, 3))
    cuts /= np.linalg.norm(cuts, axis=1, keepdims=True)
    deep = own.uniform(0.26, 0.46, 26)
    for v in b.verts:
        q = np.array(v.co)
        over = cuts @ q - deep
        q = q - (np.maximum(over, 0)[:, None] * cuts).sum(0) * 0.8
        v.co = q * [1, own.uniform(0.98, 1.02), flat] * (1 + 0.05 * own.normal())
    m = bpy.data.meshes.new(f"clod {k}")
    b.to_mesh(m)
    m.materials.append(material)
    return bpy.data.objects.new(f"clod {k}", m)


class Paint:
    def __init__(self, name, material=None):
        import bpy

        self.bpy = bpy
        self.m = material or bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree

    def node(self, kind, *into, **settings):
        n = self.t.nodes.new("ShaderNode" + kind)
        for k, v in settings.items():
            setattr(n, k, v)
        for k, v in enumerate(into):
            self.put(v, n.inputs[k])
        return n

    def put(self, v, socket):
        if v is None:
            return
        if isinstance(v, self.bpy.types.NodeSocket):
            self.t.links.new(v, socket)
        else:
            socket.default_value = v

    def sum(self, op, *v):
        return self.node("Math", *v, operation=op).outputs[0]

    def mix(self, f, a, b, how="MIX"):
        n = self.node("Mix", data_type="RGBA", blend_type=how)
        for v, key in ((f, 0), (a, 6), (b, 7)):
            self.put((*v, 1) if isinstance(v, tuple) and len(v) == 3 else v, n.inputs[key])
        return n.outputs[2]

    def ramp(self, v, *stops):
        n = self.node("ValToRGB", v)
        while len(n.color_ramp.elements) < len(stops):
            n.color_ramp.elements.new(0.5)
        for e, (p, c) in zip(n.color_ramp.elements, stops):
            e.position, e.color = p, (*c, 1) if isinstance(c, tuple) else (c, c, c, 1)
        return n.outputs[0]

    def number(self, key):
        return self.node("Attribute", attribute_name=key).outputs["Fac"]

    def colour(self, key):
        return self.node("Attribute", attribute_name=key).outputs["Color"]

    def shade(self, colour, hue=0.5, sat=1.0, value=1.0):
        return self.node("HueSaturation", hue, sat, value, 1.0, colour).outputs[0]

    def scan(self, asset, what, metres, turn=0.0, box=False, shift=(0, 0, 0), tilt=(0, 0), long=1.0):
        """A scanned picture laid over the world, `metres` high and `long` times as wide."""
        folder = f"{ASSETS}/{asset}/textures"
        file = next(f for f in sorted(os.listdir(folder)) if f"_{what}" in f)
        img = self.bpy.data.images.load(f"{folder}/{file}", check_existing=True)
        if what != "diff":
            img.colorspace_settings.name = "Non-Color"
        place = self.node("Mapping", self.node("NewGeometry").outputs["Position"], vector_type="TEXTURE")
        place.inputs["Location"].default_value = shift
        place.inputs["Rotation"].default_value = (*tilt, turn)
        place.inputs["Scale"].default_value = (metres * long, metres, metres)
        n = self.node("TexImage", place.outputs[0], image=img, interpolation="Cubic" if what == "disp" else "Linear")
        if box:
            n.projection, n.projection_blend = "BOX", 0.3
        return n.outputs[0]

    def ripples(self, kind, turn, shift=(0, 0, 0), times=1.0):
        """Grown wind ripples (deserts-ripples.py), their crests across `turn` (radians, the way the wind blows);
        `times` as large for the long ones that show from far off."""
        import importlib

        file, wide = importlib.import_module("deserts-ripples").file(kind)
        img = self.bpy.data.images.load(file, check_existing=True)
        img.colorspace_settings.name = "Non-Color"
        place = self.node("Mapping", self.node("NewGeometry").outputs["Position"], vector_type="TEXTURE")
        place.inputs["Location"].default_value, place.inputs["Rotation"].default_value = shift, (0, 0, turn)
        place.inputs["Scale"].default_value = (wide * times,) * 3
        return self.node("TexImage", place.outputs[0], image=img, interpolation="Cubic").outputs[0]

    def bump(self, height, metres, strength=1.0, under=None):
        """Relief from a picture whose white stands `metres` above its black."""
        n = self.node("Bump")
        n.inputs["Distance"].default_value = metres
        self.put(strength, n.inputs["Strength"])
        self.put(height, n.inputs["Height"])
        self.put(under, n.inputs["Normal"])
        return n.outputs[0]

    @property
    def body(self):
        return next(n for n in self.t.nodes if n.type == "BSDF_PRINCIPLED")


def sky(asset, sun_left, sun_high, sun_power, sun_colour, strength, turn=None, soft=0.012, tint=None):
    """As scene_kit's sky, for photographs of 8000 points and more: it reads them without unpacking every number.
    `turn` sets the photograph's own sun somewhere else than the lamp (degrees left), to bring good clouds into view."""
    import bpy

    scene = bpy.context.scene
    img = bpy.data.images.load(f"{ASSETS}/{asset}/{asset}.hdr")
    w, h = img.size
    light = np.empty(w * h * 4, "f4")
    img.pixels.foreach_get(light)
    light = light.reshape(h, w, 4)
    small = light[::4, ::4, :3].sum(-1)
    bearing = (np.unravel_index(small.argmax(), small.shape)[1] * 4 + 0.5) / w * math.tau - math.pi
    # the photograph's own sun would cast a second shadow beside the lamp's: leave its glow, take its glare
    cap = np.percentile(small[small.shape[0] // 2 :], 98.5)
    over = light[..., :3].sum(-1)
    light[..., :3] *= np.minimum(1, cap / np.maximum(over, 1e-6))[..., None]
    if tint:  # how much bluer the open sky lights the shade than this photograph of it does
        light[..., :3] *= np.array(tint, "f4")
    img.pixels.foreach_set(light.ravel())
    img.update()
    world = bpy.data.worlds.new("sky")
    scene.world = world
    world.use_nodes = True
    nodes, link = world.node_tree.nodes, world.node_tree.links.new
    photo, place, where = nodes.new("ShaderNodeTexEnvironment"), nodes.new("ShaderNodeMapping"), nodes.new("ShaderNodeTexCoord")
    photo.image, photo.interpolation = img, "Cubic"
    link(where.outputs["Generated"], place.inputs[0])
    link(place.outputs[0], photo.inputs[0])
    link(photo.outputs[0], nodes["Background"].inputs[0])
    nodes["Background"].inputs[1].default_value = strength
    place.inputs["Rotation"].default_value = (0, 0, -bearing - (math.pi / 2 + math.radians(sun_left if turn is None else turn)))
    lamp = bpy.data.lights.new("sun", "SUN")
    lamp.energy, lamp.angle, lamp.color = sun_power, soft, sun_colour
    o = bpy.data.objects.new("sun", lamp)
    o.rotation_euler = (math.radians(90 - sun_high), 0, math.radians(sun_left) + math.pi)
    scene.collection.objects.link(o)
    # these scenes are large: memory before speed. Scans at 2048 points are still finer than the camera sees
    scene.cycles.debug_use_compact_bvh = True
    scene.render.use_simplify, scene.cycles.texture_limit_render = True, "2048"
    scene.view_layers[0].cycles.denoising_store_passes = True  # camera.py gives a little of the grain back


def forget(names):
    """Lets go of everything large a scene's script still holds (`globals()`): Blender has its own copy by now."""
    import gc

    for key, v in list(names.items()):
        if isinstance(v, np.ndarray) and v.nbytes > 1e6 or type(v).__name__ in ("Land", "Seen", "Plain"):
            del names[key]
    gc.collect()


def red_rock(name):
    """The rock country of Utah: red walls with upright cracks and the dark varnish that water leaves on them, skirts of
    thin red beds and rubble below, red sand on the flats. The sheet says how steep it is (`steep`, 1 is upright), where
    the sand gives way to stones (`patch`) and how close it is (`close`, 1 at the eye): rock at one's feet must not wear
    the cracks of a cliff."""
    p = Paint(name)
    close = p.number("close")
    wall = p.ramp(p.number("steep"), (0.50, 0.0), (0.66, 1.0))
    slant = p.ramp(p.number("steep"), (0.13, 0.0), (0.30, 1.0))
    joint = p.scan("marble_cliff_04", "disp", 95, 0.4, True)
    crack = p.scan("marble_cliff_02", "disp", 38, 1.1, True)
    spot = p.node("NewGeometry").outputs["Position"]

    def streaks(wide, tall, detail=5.0, seed=0.0):
        place = p.node("Mapping", spot, vector_type="TEXTURE")
        place.inputs["Scale"].default_value, place.inputs["Location"].default_value = (wide, wide, tall), (seed, seed, seed)
        n = p.node("TexNoise", place.outputs[0])
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Roughness"].default_value = 1.0, detail, 0.62
        return n.outputs[0]

    rock = p.mix(0.5, p.scan("rock_face", "diff", 41, 0.2, True), p.scan("marble_cliff_02", "diff", 33, 0.8, True))
    rock = p.mix(0.45, p.shade(rock, 0.5, 1.0, 1.10), (0.47, 0.172, 0.078))
    # beds seen on the wall as faint level lines, a little paler or redder than each other
    rock = p.mix(0.45, rock, p.ramp(streaks(400, 5.5, 6), (0.34, (0.62, 0.52, 0.48)), (0.52, (1.0, 1.0, 1.0)), (0.68, (1.32, 1.22, 1.14))), "MULTIPLY")
    # varnish: nearly black, down from the ledges in curtains, each with thinner threads inside
    curtain = p.sum("MULTIPLY", p.ramp(streaks(44, 260, 4, 11), (0.45, 0.0), (0.56, 1.0)), p.ramp(streaks(4.5, 95, 5, 3), (0.36, 0.25), (0.56, 1.0)))
    rock = p.mix(p.sum("MULTIPLY", curtain, 0.80), rock, p.mix(1.0, rock, (0.30, 0.27, 0.29), "MULTIPLY"))
    rock = p.mix(p.sum("MULTIPLY", p.ramp(streaks(3.2, 60, 4, 29), (0.60, 0.0), (0.72, 1.0)), 0.35), rock, (0.47, 0.25, 0.16))
    rock = p.mix(0.75, rock, p.ramp(joint, (0.22, 0.32), (0.55, 1.10)), "MULTIPLY")
    # thin beds of shale and rubble, lying level: dark red, brown and now and then pale
    beds = p.scan("cliff_side", "diff", 44, 0.5, True)
    skirt = p.mix(0.45, p.shade(beds, 0.49, 0.95, 0.80), (0.185, 0.062, 0.040))
    skirt = p.mix(0.6, skirt, p.ramp(streaks(300, 7.5, 7, 5), (0.36, (0.52, 0.46, 0.44)), (0.50, (1.0, 1.0, 1.0)), (0.66, (1.45, 1.36, 1.26))), "MULTIPLY")
    skirt = p.mix(0.45, skirt, p.shade(p.scan("red_laterite_soil_stones", "diff", 9, 0.9, True), 0.5, 1.0, 1.05))
    near_rock = p.mix(0.5, p.shade(p.scan("rock_face_03", "diff", 2.6, 0.5, True), 0.485, 1.2, 0.85), (0.24, 0.085, 0.045))
    # the bed each point of the land lies in, dark or pale (deserts-rock.beds); 0 where the scene gives none
    bed = p.node("Attribute", attribute_name="bed").outputs["Fac"]
    banded = p.sum("GREATER_THAN", bed, 0.01)
    tone = p.ramp(p.sum("MULTIPLY", bed, 0.5), (0.27, (0.50, 0.44, 0.43)), (0.5, (1.0, 1.0, 1.0)), (0.74, (1.75, 1.72, 1.62)))
    near_rock = p.mix(p.sum("MULTIPLY", banded, 0.9), near_rock, tone, "MULTIPLY")
    skirt = p.mix(p.sum("MULTIPLY", banded, 0.7), skirt, tone, "MULTIPLY")
    near_rock = p.mix(0.55, near_rock, p.ramp(streaks(60, 0.9, 7, 5), (0.36, (0.55, 0.50, 0.48)), (0.50, (1.0, 1.0, 1.0)), (0.66, (1.35, 1.25, 1.15))), "MULTIPLY")
    skirt = p.mix(close, skirt, near_rock)
    sandy = p.shade(p.scan("red_sand", "diff", 3.1), 0.505, 1.12, 1.30)
    stony = p.shade(p.scan("red_laterite_soil_stones", "diff", 2.7, 0.7), 0.506, 1.05, 1.75)
    flat = p.mix(p.ramp(p.sum("ADD", p.sum("MULTIPLY", p.number("patch"), 0.7), p.sum("MULTIPLY", streaks(2.6, 2.6, 5, 53), 0.5)), (0.60, 0.0), (0.76, 0.85)), sandy, stony)
    flat = p.mix(0.5, flat, p.ramp(streaks(3.4, 3.4, 6, 17), (0.36, (0.60, 0.57, 0.56)), (0.64, (1.24, 1.18, 1.12))), "MULTIPLY")
    # pale washed sand where water runs after rain, and dark crumbs of dead wood below the brush
    wash, crumbs = p.number("wash"), p.number("crumbs")
    flat = p.mix(p.sum("MULTIPLY", wash, 0.8), flat, p.mix(0.5, p.shade(p.scan("red_sand", "diff", 2.3, 1.2), 0.51, 0.75, 1.75), (0.50, 0.27, 0.165)))
    speck = p.ramp(p.sum("ADD", p.sum("MULTIPLY", crumbs, 0.42), streaks(0.05, 0.05, 4, 41)), (0.76, 0.0), (0.92, 1.0))
    flat = p.mix(p.sum("MULTIPLY", crumbs, 0.30), flat, (0.17, 0.080, 0.048))
    flat = p.mix(p.sum("MULTIPLY", speck, 0.75), flat, p.ramp(streaks(0.02, 0.02, 2, 47), (0.4, (0.055, 0.036, 0.027)), (0.66, (0.27, 0.19, 0.125))))
    # the ground's true colour, where the scene gives it (deserts-truth.py), with the scans' own light and dark
    true = p.colour("true")
    known = p.sum("GREATER_THAN", p.shade(true, 0.5, 0.0, 1.0), 0.001)
    grain = lambda c, middle: p.mix(1.0, p.shade(c, 0.5, 0.0, 1.0), (1 / middle,) * 3, "MULTIPLY")
    flat = p.mix(p.sum("MULTIPLY", known, 0.62), flat, p.mix(1.0, true, grain(flat, 0.19), "MULTIPLY"))
    skirt = p.mix(p.sum("MULTIPLY", known, 0.22), skirt, p.mix(1.0, true, grain(skirt, 0.115), "MULTIPLY"))
    p.put(p.mix(wall, p.mix(slant, flat, skirt), p.mix(close, rock, near_rock)), p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.92
    p.body.inputs["Specular IOR Level"].default_value = 0.2
    small = p.bump(p.mix(0.28, p.scan("red_sand", "disp", 3.1), p.scan("red_laterite_soil_stones", "disp", 2.7, 0.7)), 0.040, p.ramp(streaks(2.2, 2.2, 5, 67), (0.40, 0.10), (0.64, 1.0)))
    small = p.bump(p.scan("rock_face_03", "disp", 2.6, 0.5, True), 0.16, p.sum("MULTIPLY", slant, close), small)
    distant = p.sum("MULTIPLY", slant, p.sum("SUBTRACT", 1.0, close))
    height = p.sum("ADD", joint, p.sum("MULTIPLY", crack, 0.5))
    p.put(p.bump(height, 3.5, p.sum("MULTIPLY", distant, 0.9), small), p.body.inputs["Normal"])
    return p.m


if __name__ == "__main__":
    if sys.argv[1] == "scans":
        scans(sys.argv[2], sys.argv[3:])
    elif sys.argv[1] == "land":
        for key in sys.argv[2:] or LANDS:
            got = survey(key)
            print(key, json.dumps([got[0].shape, float(np.nanmin(got[0])), float(np.nanmax(got[0]))]))
