"""What the lake family's scenes share (lake, fjord, crater-lake, meadow-tarn, glacier-lagoon, island-lake): measured land
from anywhere, its rock and snow and trees, scanned stones and boulders, clear water. It sits on places/scene_kit.py.

World: metres, x right, y ahead, z up from the water.
"""
import math
import os
import resource
import sys
import urllib.request

import bpy
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path[:0] = [os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

rng = kit.rng


def memory():
    print("memory", round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6, 1), "GB", flush=True)


def soft(shape, sizes, seed):
    """Gentle noise of several sizes, about -2 to 2."""
    r, total = np.random.default_rng(seed), 0
    for k, s in enumerate(sizes):
        n = gaussian_filter(r.normal(size=shape), s)
        total = total + n / n.std() * 0.6**k
    return total / total.std()


def sheet(name, x, y, z, fields=()):
    """A surface from a grid of points, with numbers on every point for its material."""
    m = bpy.data.meshes.new(name)
    rows, cols = x.shape
    i = np.arange(rows * cols).reshape(rows, cols)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    m.vertices.add(x.size)
    m.vertices.foreach_set("co", np.stack([x, y, z], -1).astype("f4").ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    for key, values in fields:
        m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", values.astype("f4").ravel())
    m.update(calc_edges=True)
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    return o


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

    def number(self, key):
        return self.node("ShaderNodeAttribute", attribute_name=key).outputs["Fac"]

    def scan(self, asset, what, metres, turn=0.0, box=True):
        """A scanned picture laid over the world, `metres` wide."""
        folder = f"{kit.ASSETS}/{asset}/textures"
        file = next(f for f in sorted(os.listdir(folder)) if f"_{what}" in f)
        img = bpy.data.images.load(f"{folder}/{file}", check_existing=True)
        if what != "diff":
            img.colorspace_settings.name = "Non-Color"
        where = self.node("ShaderNodeNewGeometry").outputs["Position"]
        place = self.node("ShaderNodeMapping", where)
        place.inputs["Rotation"].default_value = (0, 0, turn)
        place.inputs["Scale"].default_value = (1 / metres,) * 3
        n = self.node("ShaderNodeTexImage", place.outputs[0], image=img)
        if box:
            n.projection, n.projection_blend = "BOX", 0.3
        return n.outputs[0]

    @property
    def body(self):
        return next(n for n in self.t.nodes if n.type == "BSDF_PRINCIPLED")


def height_picture(asset, size=2048):
    folder = f"{kit.ASSETS}/{asset}/textures"
    img = bpy.data.images.load(f"{folder}/{next(f for f in sorted(os.listdir(folder)) if '_disp' in f)}")
    img.colorspace_settings.name = "Non-Color"
    img.scale(size, size)
    return np.array(img.pixels[:], "f4").reshape(size, size, 4)[..., 0]


def lay(picture, x, y, metres):
    n = len(picture)
    return map_coordinates(picture, [y / metres * n % n, x / metres * n % n], order=1, mode="grid-wrap")


# ---- measured land
def usgs(tiles, west, south, east, north):
    """10 m land in the United States: (heights, west, north, degrees a cell). `tiles`: one, or two from north to south
    joined by a plus, such as n44w123+n43w123."""
    kept = f"{kit.ASSETS}/{tiles}_{west}_{south}_{east}_{north}.npy"
    if not os.path.exists(kept):
        import rasterio
        from rasterio.windows import from_bounds

        parts = []
        for tile in tiles.split("+"):
            top = float(tile[1:3])
            url = f"https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/{tile}/USGS_13_{tile}.tif"
            with rasterio.open("/vsicurl/" + url) as d:
                box = from_bounds(west, max(south, top - 1), east, min(north, top), d.transform)
                parts.append(d.read(1, window=box).astype("f4"))
        np.save(kept, np.concatenate(parts, 0))
    return np.load(kept), west, north, 1 / 10800


def lidar(project, tiles, west, south, east, north, per=36000):
    """Laser-scanned land in the United States (US Geological Survey, 1 m), kept at `per` cells a degree, about 3 m:
    sharp enough for true ledges and towers. `tiles`: such as 11_x30y418, joined by pluses."""
    kept = f"{kit.ASSETS}/{project}_{tiles}_{west}_{south}_{east}_{north}.npy"
    if not os.path.exists(kept):
        import rasterio
        from rasterio.enums import Resampling
        from rasterio.transform import from_origin
        from rasterio.vrt import WarpedVRT

        shape = round((north - south) * per), round((east - west) * per)
        land = np.full(shape, np.nan, "f4")
        base = f"/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/{project}/TIFF/USGS_1M_"
        look = dict(crs="EPSG:4269", transform=from_origin(west, north, 1 / per, 1 / per), height=shape[0], width=shape[1])
        for tile in tiles.split("+"):
            with rasterio.open(f"{base}{tile}_{project}.tif") as d, WarpedVRT(d, resampling=Resampling.average, nodata=-9999, **look) as v:
                part = v.read(1)
                land = np.where(part > -999, part, land)
        np.save(kept, land)
    return np.load(kept), west, north, 1 / per


def tiles(*names):
    """30 m land anywhere (AWS Terrain Tiles), one tile or a row of them from west to east, such as N62E006."""
    every = []
    for name in names:
        kept = f"{kit.ASSETS}/{name}.hgt"
        if not os.path.exists(kept):
            import gzip

            url = f"https://elevation-tiles-prod.s3.amazonaws.com/skadi/{name[:3]}/{name}.hgt.gz"
            open(kept, "wb").write(gzip.decompress(urllib.request.urlopen(url, timeout=120).read()))
        every.append(np.fromfile(kept, ">i2").reshape(3601, 3601)[:-1, :-1].astype("f4"))
    first = names[0]
    west = int(first[4:]) * (1 if first[3] == "E" else -1)
    return np.concatenate(every, 1), float(west), float(int(first[1:3]) + 1), 1 / 3600


def fine_tiles(name, west, south, east, north, zoom=13):
    """Finer land where the world has it (the same AWS tiles, close up; about 10 m in Norway, Austria, New Zealand)."""
    import io

    from concurrent.futures import ThreadPoolExecutor
    from PIL import Image

    step = 1 / 7200
    kept = f"{kit.ASSETS}/{name}_{zoom}.npy"
    if not os.path.exists(kept):
        n = 2**zoom
        across = lambda lon: (lon + 180) / 360 * n  # noqa: E731
        down = lambda lat: (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * n  # noqa: E731
        x0, x1, y0, y1 = int(across(west)), int(across(east)), int(down(north)), int(down(south))

        def one(at):
            url = f"https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{zoom}/{at[0]}/{at[1]}.png"
            c = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(url, timeout=60).read())).convert("RGB"), "f4")
            return c[..., 0] * 256 + c[..., 1] + c[..., 2] / 256 - 32768

        with ThreadPoolExecutor(12) as pool:
            every = list(pool.map(one, [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]))
        k = x1 - x0 + 1
        whole = np.concatenate([np.concatenate(every[i : i + k], 1) for i in range(0, len(every), k)])
        lat, lon = np.arange(north, south, -step), np.arange(west, east, step)
        rows_at, columns_at = np.meshgrid((down(lat) - y0) * 256 - 0.5, (across(lon) - x0) * 256 - 0.5, indexing="ij")
        np.save(kept, map_coordinates(whole, [rows_at, columns_at], order=1, mode="nearest"))
    return np.load(kept), west, north, step


def drowned(z, water, cell, slope=0.6, floor=-30.0):
    """The bed under `water`: it slopes down from the shore, since maps give water a flat top and no floor."""
    out = distance_transform_edt(water) * cell
    return np.where(water, np.maximum(-0.4 - slope * out, floor), np.maximum(z, 0.15))


class Land:
    """A piece of the real world seen from one place: `lat`, `lon` where the camera stands, `bearing` where it looks
    (degrees from north, clockwise), `level` the water's height above the sea. `shape(z, x, ahead)` may change it."""

    def __init__(self, source, lat, lon, bearing, level, wide, far, near=0.0, cell=8.0, tall=1.0, smooth=0.0, shape=None):
        dem, west, north, step = source
        self.cell, self.xs, self.ys = cell, np.arange(-wide, wide, cell), np.arange(near, far, cell)
        x, y = np.meshgrid(self.xs, self.ys)
        b = math.radians(bearing)
        e, n = y * math.sin(b) + x * math.cos(b), y * math.cos(b) - x * math.sin(b)
        row = (north - lat - n / 111200) / step - 0.5
        column = (lon + e / (111320 * math.cos(math.radians(lat))) - west) / step - 0.5
        if smooth:
            dem = gaussian_filter(dem, smooth)
        z = (map_coordinates(dem, [row, column], order=3, mode="nearest") - level) * tall
        self.z = shape(z, x, y) if shape else z
        gy, gx = np.gradient(self.z, cell)
        self.slant = np.degrees(np.arctan(np.hypot(gx, gy)))
        # how the ground lies as a whole, where every ledge and boulder has been measured
        whole = np.gradient(gaussian_filter(self.z, 12 / cell), cell) if cell < 4 else (gy, gx)
        self.lie = np.degrees(np.arctan(np.hypot(*whole)))
        k = 8 / cell
        self.hollow = np.clip((gaussian_filter(self.z, 6 * k) - self.z) / 26, -1, 1)
        self.small = np.clip((gaussian_filter(self.z, 2 * k) - self.z) / 7, -1, 1)
        self.patchy = soft(self.z.shape, (22 * k, 9 * k, 4 * k), 9)
        self.snow = np.zeros_like(self.z)
        self.wood = np.zeros_like(self.z)
        self.scree = np.zeros_like(self.z)

    def snows(self, line, spread=1500, steep=50, more=0.0):
        """Snow above about `line` metres, where it is not too steep, deeper in gullies."""
        s = 0.5 + (steep - self.lie) / 55 + 0.36 * self.hollow + 0.34 * self.small
        self.snow = s + np.clip((self.z - line) / spread, -0.8, 0.25) + 0.05 * self.patchy + more

    def woods(self, line, steep=43, clumps=0.22, fade=300):
        """Trees below about `line` metres, off the cliffs and the snow slides."""
        w = 0.55 + (steep - self.lie) / 26 + (line - self.z) / fade - 0.9 * np.clip(self.hollow, 0, 1) + self.patchy * clumps
        self.wood = np.clip(np.where(self.z < 1.2, 0, np.minimum(w, 0.55 + (self.z - 1) / 3)), 0, 1.2)

    def at(self, field, x, y, order=1):
        return map_coordinates(field, [(y - self.ys[0]) / self.cell, (x - self.xs[0]) / self.cell], order=order, mode="nearest")


CLIFF = "marble_cliff_05"


def cracks():
    c = height_picture(CLIFF)
    c -= gaussian_filter(c, 45, mode="wrap")  # only its cracks and ledges: the measured land has the shape
    return c / c.std()


def facets(across, up, size, seed):
    """Rock split along its joints: flat faces about `size` metres wide, each leaning its own way, with sharp edges."""
    u, v = across / size, up / size / 1.7
    iu, iv = np.floor(u).astype(int), np.floor(v).astype(int)
    table = np.random.default_rng(seed).uniform(-1, 1, (5, 256, 256)).astype("f4")
    best, out = np.full(u.shape, 9.0, "f4"), np.zeros(u.shape, "f4")
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            t = table[:, (iv + b) % 256, (iu + a) % 256]
            du, dv = u - iu - a - 0.5 - 0.42 * t[0], v - iv - b - 0.5 - 0.42 * t[1]
            far = du * du + dv * dv
            out = np.where(far < best, t[2] + 1.3 * t[3] * du + 1.3 * t[4] * dv, out)
            best = np.minimum(best, far)
    return out


def rows(land, near, far, half, n):
    """How far off each row of points lies: closer together where the camera is close and where the land stands steep,
    so a cliff gets as many points up as across."""
    a = np.geomspace(near, far, 7000)
    x = np.linspace(-1, 1, 160)
    z = land.at(land.z, a[:, None] * half * x, np.repeat(a[:, None], len(x), 1))
    rise = np.sort(np.abs(np.diff(z, axis=0)), 1)[:, 60:].mean(1) / a[1:]
    share = np.diff(np.log(a)) + gaussian_filter(rise, 6) * 2.4
    total = np.concatenate([[0], np.cumsum(share)])
    return np.interp(np.linspace(0, total[-1], n), total, a)


def hills(land, near, far, half, fine=1.0, crag=1.0, across=1700, along=1500, name="range", blocks=()):
    """The land as a surface, close where the camera is close. `half`: how wide, as a share of the distance.
    `blocks`: how wide the faces of split rock are and how far they stand out, in metres, from large to small."""
    ahead, side = np.meshgrid(rows(land, near, far, half, int(along * fine)), np.linspace(-1, 1, int(across * fine)), indexing="ij")
    side = side * ahead * half
    z = land.at(land.z, side, ahead, 3)
    steep = np.clip((land.at(land.slant, side, ahead) - 24) / 22, 0, 1)
    up, c = ahead + z * 1.4, cracks()
    # what the scan adds stands out from the face of the cliff, not up from it: along the contour, and up the wall
    wall, high = side + ahead * 0.35, z * 1.25 + ahead * 0.25
    push = lay(c, wall, high, 1100) * 3.0 + lay(c, high * 0.9, wall, 520) * 1.6
    cliff = steep > 0.05
    push *= crag * steep * np.clip(ahead / 1500, 0.15, 1)
    for k, (size, out) in enumerate(blocks):
        push[cliff] += (out * facets(wall[cliff], high[cliff], size, 40 + k) * steep[cliff] * np.clip((ahead[cliff] - 600) / 900, 0, 1)).astype(push.dtype)
    gy, gx = (gaussian_filter(g, 1.5) for g in np.gradient(land.z, land.cell))
    gx, gy = land.at(gx, side, ahead), land.at(gy, side, ahead)
    long = np.sqrt(1 + gx * gx + gy * gy)
    snowy = land.at(land.snow, side, ahead) - 0.05 * steep * lay(c, side, up, 900) + 0.04 * lay(c, wall, high, 700)
    fields = [("snow", snowy), ("wood", land.at(land.wood, side, ahead)), ("steep", steep), ("scree", land.at(land.scree, side, ahead))]
    return sheet(name, side - gx / long * push, ahead - gy / long * push, z + push / long, fields)


def range_paint(value=0.47, tint=(0.88, 0.97, 1.10), low=((0.018, 0.024, 0.010), (0.050, 0.055, 0.026)), grass=None, scale=1.0, shore=True, wet=0.0, under=False, bare=(0.1, 0.5), rock=CLIFF):
    """Scanned rock and scree by slope, snow over it, and the floor of the woods. `grass`: scanned turf on
    open slopes instead of scree (how strong its colour, how light, its tint).
    `wet`: how dark the streaks are where water runs down the cliffs. `under`: the ground below the water is
    dark, so a still lake shows only its mirror. `bare`: how steep the ground is where turf and scree give way to rock.
    `rock`: the scan for the cliffs."""
    p = Paint("range")
    crack, coarse = p.scan(rock, "disp", 85 * scale, 0.4), p.scan(rock, "disp", 290 * scale, 1.1)
    stone = p.mix(0.5, p.scan(rock, "diff", 130 * scale, 0.3), p.scan(rock, "diff", 420 * scale, 1.3))
    stone = p.node("ShaderNodeHueSaturation", None, 0.25, value, 1.0, stone).outputs[0]
    stone = p.node("ShaderNodeBrightContrast", stone, -0.01, 0.20).outputs[0]
    stone = p.mix(1.0, stone, (*tint, 1), "MULTIPLY")
    stone = p.mix(0.75, stone, p.ramp(coarse, (0.3, 0.45), (0.7, 1.0)), "MULTIPLY")
    close = p.scan(rock, "disp", 38 * scale, 2.2)
    stone = p.mix(0.55, stone, p.ramp(close, (0.25, 0.35), (0.6, 1.0)), "MULTIPLY")
    if grass:
        turf = p.mix(0.5, p.scan("aerial_grass_rock", "diff", 31 * scale, 0.5), p.scan("aerial_grass_rock", "diff", 118 * scale, 1.9))
        loose = p.node("ShaderNodeHueSaturation", None, grass[0], grass[1], 1.0, turf).outputs[0]
        loose = p.mix(1.0, loose, (*grass[2], 1), "MULTIPLY")
        if len(grass) > 3:  # heath: darker patches of low shrubs in the turf
            spots = p.node("ShaderNodeTexNoise", p.node("ShaderNodeNewGeometry").outputs["Position"], None, 1 / 38, 7.0, 0.62).outputs[0]
            loose = p.mix(p.ramp(spots, (0.42, 0.0), (0.53, 1.0)), loose, p.mix(1.0, loose, (*grass[3], 1), "MULTIPLY"))
        rubble = p.mix(0.5, p.scan("gray_rocks", "diff", 21 * scale, 0.7), p.scan("gray_rocks", "diff", 73 * scale, 2.1))
        rubble = p.mix(1.0, p.node("ShaderNodeHueSaturation", None, 0.5, value * 1.25, 1.0, rubble).outputs[0], (*tint, 1), "MULTIPLY")
        loose = p.mix(p.ramp(p.number("scree"), (0.35, 0.0), (0.65, 1.0)), loose, rubble)
    else:
        loose = p.node("ShaderNodeHueSaturation", None, 0.7, value * 1.17, 1.0, p.scan("gray_rocks", "diff", 34 * scale)).outputs[0]
    if wet:
        runs = p.node("ShaderNodeMapping", p.node("ShaderNodeNewGeometry").outputs["Position"])
        runs.inputs["Scale"].default_value = (1 / 34, 1 / 34, 1 / 420)
        run = p.ramp(p.node("ShaderNodeTexNoise", runs.outputs[0], None, 1.0, 5.0).outputs[0], (0.50, 0.0), (0.62, wet))
        stone = p.mix(run, stone, p.mix(1.0, stone, (0.30, 0.32, 0.36, 1), "MULTIPLY"))
    ragged = p.sum("ADD", p.number("steep"), p.sum("MULTIPLY", p.sum("SUBTRACT", coarse, 0.5), 0.7))
    firm = p.ramp(ragged if grass else p.number("steep"), (bare[0], 0.0), (bare[1], 1.0))
    stone = p.mix(firm, loose, stone)
    drift = p.sum("ADD", p.sum("MULTIPLY", coarse, 0.6), p.sum("MULTIPLY", crack, 0.4))
    white = p.mix(p.ramp(drift, (0.25, 0.0), (0.7, 1.0)), (0.60, 0.65, 0.73, 1), (0.82, 0.84, 0.88, 1))
    edge = p.sum("ADD", p.number("snow"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.sum("ADD", crack, coarse), 1.0), -0.85))
    snow = p.ramp(edge, (0.43, 0.0), (0.51, 0.55), (0.62, 1.0))
    floor = p.mix(p.scan("gray_rocks", "disp", 90 * scale), (*low[0], 1), (*low[1], 1))
    colour = p.mix(p.ramp(p.number("wood"), (0.24, 0.0), (0.42, 1.0)), p.mix(snow, stone, white), floor)
    if shore:
        level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
        colour = p.mix(1.0, colour, p.ramp(p.sum("DIVIDE", level, 10.0), (0.05, 0.22), (0.7, 1.0)), "MULTIPLY")
    if under:
        level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
        colour = p.mix(1.0, colour, p.ramp(p.sum("ADD", level, 1.0), (0.3, 0.03), (1.0, 1.0)), "MULTIPLY")
    p.put(colour, p.body.inputs["Base Color"])
    p.put(p.sum("SUBTRACT", 0.95, p.sum("MULTIPLY", snow, 0.35)), p.body.inputs["Roughness"])
    bump = p.node("ShaderNodeBump", None)
    bump.inputs["Distance"].default_value = 9.0 * scale
    rough = p.sum("SUBTRACT", 0.85, p.sum("MULTIPLY", snow, 0.6))
    if rock != CLIFF:  # a cliff's joints do not run on through the turf, and dry ground has no shine
        p.body.inputs["Specular IOR Level"].default_value = 0.08
        rough = p.sum("MULTIPLY", rough, p.sum("ADD", p.sum("MULTIPLY", firm, 0.9), 0.1))
    p.put(rough, bump.inputs["Strength"])
    p.put(p.sum("ADD", p.sum("ADD", crack, coarse), p.sum("MULTIPLY", close, 0.4)), bump.inputs["Height"])
    p.put(bump.outputs[0], p.body.inputs["Normal"])
    return p.m


# ---- trees
def trees(level, kinds=("fir", "pine"), which="abc"):
    return [t for kind in kinds for t in kit.grab(f"{kind}_tree_01", [f"{kind}_tree_01_{k}_LOD{level}" for k in which])]


def grow(name, land, objects, weights, start, end, apart, low, high, eye, half, shrink=1500, most=0.93, full=2.2):
    """Trees on the land's woods from `start` to `end` metres away, where the camera can see them."""
    lines = [np.stack([x := np.arange(-(y * half + 30), y * half + 30, apart), np.full(len(x), y)], -1) for y in np.arange(start, end, apart)]
    q = np.concatenate(lines)
    q += rng.uniform(-0.5, 0.5, q.shape) * apart
    stand = soft((400, 400), (17, 6, 2.2), len(name) + int(start) % 97)
    grade = map_coordinates(stand, [q[:, 1] / 9 % 400, q[:, 0] / 9 % 400], order=1, mode="wrap")
    thick = land.at(land.wood, q[:, 0], q[:, 1]) - 0.10 * np.clip(-grade - 0.7, 0, 2)
    keep = (rng.uniform(size=len(q)) < np.clip((thick - 0.28) * full, 0, most))
    q, grade = q[keep], grade[keep]
    h = land.at(land.z, q[:, 0], q[:, 1])
    seen = h > 0.7
    for k in np.linspace(0.04, 0.97, 30):
        x, y = q[:, 0] * k, q[:, 1] * k
        seen &= eye + (h + 30 - eye) * k > np.where(y > land.ys[0], land.at(land.z, x, y), -999) - 2
    q, h, grade = q[seen], h[seen], grade[seen]
    size = (low + (high - low) * rng.uniform(size=len(q)) ** 1.3) * (1 + 0.26 * np.clip(grade, -1.6, 1.6)) * np.clip(1.15 - h / shrink, 0.55, 1.1)
    return kit.scatter(name, objects, np.stack([q[:, 0], q[:, 1], h - 0.5], -1), np.clip(size, low * 0.4, high * 1.5), weights)


# ---- the near shore
TURQUOISE = dict(
    left=((0.0, (1.0, 1.0, 1.0)), (0.05, (0.62, 0.95, 0.92)), (0.16, (0.20, 0.66, 0.64)), (0.45, (0.02, 0.22, 0.25)), (1.0, 0.0)),
    own=((0.0, 0.0), (0.05, (0.008, 0.045, 0.045)), (0.16, (0.016, 0.150, 0.155)), (0.40, (0.012, 0.170, 0.205)), (1.0, (0.004, 0.060, 0.110))),
)


def wetted(p, look=TURQUOISE, colour=0.45, value=0.62):
    """Stones darken and shine at the water's edge; under it the water takes the red out and gives its own colour."""
    body = p.body
    base = body.inputs["Base Color"]
    c = base.links[0].from_socket if base.links else tuple(base.default_value)
    c = p.node("ShaderNodeHueSaturation", None, colour, value, 1.0, c).outputs[0]
    level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
    # waves have wetted the stones a hand high, in a ragged line
    rag = p.node("ShaderNodeTexNoise", p.node("ShaderNodeNewGeometry").outputs["Position"], None, 7.0, 4.0).outputs[0]
    dry = p.node("ShaderNodeMapRange", p.sum("SUBTRACT", level, p.sum("MULTIPLY", rag, 0.30)), -0.02, 0.05).outputs[0]
    c = p.mix(dry, p.mix(1.0, c, (0.30, 0.31, 0.31, 1), "MULTIPLY"), c)
    deep = p.sum("DIVIDE", p.sum("MULTIPLY", level, -1.0), 9.0)
    c = p.mix(1.0, c, p.ramp(deep, *look["left"]), "MULTIPLY")
    own = p.ramp(deep, *look["own"])
    p.put(p.mix(1.0, c, own, "ADD"), base)
    rough = body.inputs["Roughness"]
    r = rough.links[0].from_socket if rough.links else rough.default_value
    p.put(p.sum("ADD", p.sum("MULTIPLY", dry, r), p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, dry), 0.16)), rough)


def stones(asset, **look):
    """A scanned stone, a metre across, sitting on the ground."""
    with bpy.data.libraries.load(f"{kit.ASSETS}/{asset}/{asset}.blend") as (there, _):
        names = [n for n in there.objects if "LOD" not in n or "LOD0" in n]
    found = [o for o in kit.grab(asset, names) if o.type == "MESH"]
    for o in found:
        co = np.empty(len(o.data.vertices) * 3, "f4")
        o.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3) * np.array(o.scale)
        low, high = co.min(0), co.max(0)
        co = (co - [*((low + high) / 2)[:2], low[2]]) / max(high - low)
        o.data.vertices.foreach_set("co", co.astype("f4").ravel())
        o.data.update()
        o.scale, o.rotation_euler, o.parent = (1, 1, 1), (0, 0, 0), None
        for m in o.data.materials:
            if m and not m.get("wet"):
                m["wet"] = True
                wetted(Paint("", m), **look)
    return found


def place(o, x, y, z, size, turn, lean=(0.05, 0.08)):
    o = o.copy()
    o.location, o.scale, o.rotation_euler = (x, y, z), (size,) * 3, (*lean, turn)
    bpy.context.scene.collection.objects.link(o)
    return o


# ---- the water: clear from above, a mirror at a low angle, with small true waves
CALM = ((3.1, 0.3, 0.0016), (11.0, -0.4, 0.0016), (47.0, 0.15, 0.0010))


def lake(waves=CALM, rough=(0.008, 0.040), calm=0.50, gust=1.6, streak=(420, 150), far=12000):
    """The surface. `waves`: how wide each pattern is in metres, its turn, how steep; `rough`: the waves too small to
    draw, near and far; wind lies where its noise passes `calm`."""
    N = 1024
    fy, fx = np.meshgrid(np.fft.fftfreq(N, 1 / N), np.fft.fftfreq(N, 1 / N), indexing="ij")
    k = np.hypot(fx, fy) + 1e-9
    power = np.where((k > 2.5) & (k < 260), k**-2.0, 0) * (0.25 + (fy / k) ** 2)
    ripple = np.fft.ifft2(np.fft.fft2(rng.normal(size=(N, N))) * power).real
    ripple /= np.hypot(*np.gradient(ripple, 1 / N)).std()  # one metre wide, its slope would be about 1
    img = bpy.data.images.new("ripple", N, N, float_buffer=True, is_data=True)
    img.pixels.foreach_set(np.repeat(ripple.astype("f4").ravel(), 4))
    y, across = np.meshgrid(np.geomspace(3, far, 60), np.linspace(-1, 1, 30), indexing="ij")
    water = sheet("water", across * (y + 5), y, np.zeros_like(y))
    p = Paint("water")
    where = p.node("ShaderNodeNewGeometry").outputs["Position"]
    wide = p.node("ShaderNodeMapping", where)
    wide.inputs["Scale"].default_value = (1 / streak[0], 1 / streak[1], 1)
    wind = p.ramp(p.node("ShaderNodeTexNoise", wide.outputs[0], None, 1.0, 4.0).outputs[0], (calm, 0.0), (calm + 0.18, 1.0))
    total = None
    for metres, turn, slope in waves:
        place = p.node("ShaderNodeMapping", where)
        place.inputs["Rotation"].default_value, place.inputs["Scale"].default_value = (0, 0, turn), (1 / metres,) * 3
        tall = p.sum("MULTIPLY", p.node("ShaderNodeTexImage", place.outputs[0], image=img).outputs[0], metres * slope)
        total = tall if total is None else p.sum("ADD", total, tall)
    bump = p.node("ShaderNodeBump")
    bump.inputs["Distance"].default_value, bump.inputs["Strength"].default_value = 1.0, 1.0
    p.put(p.sum("MULTIPLY", total, p.sum("ADD", 1.0, p.sum("MULTIPLY", wind, gust))), bump.inputs["Height"])
    distance = p.node("ShaderNodeCameraData").outputs["View Distance"]
    dull = p.node("ShaderNodeMapRange", distance, 15.0, 500.0, *rough).outputs[0]
    dull = p.sum("ADD", dull, p.sum("MULTIPLY", p.sum("MULTIPLY", wind, dull), 1.3))
    mirror = p.node("ShaderNodeBsdfAnisotropic", (1, 1, 1, 1), dull)
    clear = p.node("ShaderNodeBsdfRefraction", (1, 1, 1, 1), 0.0, 1.33)
    for n in (mirror, clear):
        p.put(bump.outputs[0], n.inputs["Normal"])
    fresnel = p.node("ShaderNodeFresnel", 1.33, bump.outputs[0]).outputs[0]
    surface = p.node("ShaderNodeMixShader", fresnel, clear.outputs[0], mirror.outputs[0]).outputs[0]
    shadow = p.node("ShaderNodeLightPath").outputs["Is Shadow Ray"]
    surface = p.node("ShaderNodeMixShader", shadow, surface, p.node("ShaderNodeBsdfTransparent").outputs[0]).outputs[0]
    p.put(surface, next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
    water.data.materials.append(p.m)
    return water


# ---- shared by the scenes
def begin():
    """The words on the command line: light, file, width, height, samples; and a fineness for the meshes."""
    kit.start()
    light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
    bpy.context.scene.cycles.sample_clamp_indirect = 6
    if len(sys.argv) > 6:  # only a part of the picture, for a close look: left, right, bottom, top, 0 to 1
        r = bpy.context.scene.render
        r.use_border = True
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, sys.argv[6:10])
    return light, (out, width, height, samples), 1.0 if width > 1200 else 0.6


def deep(material, far=30000, level=-9.0):
    """The dark floor far out, which only gives the water its colour."""
    y, across = np.meshgrid(np.geomspace(2, far, 60), np.linspace(-1, 1, 30), indexing="ij")
    sheet("deep", across * y * 1.2, y, np.full(y.shape, level)).data.materials.append(material)


def plain(name, colour, **look):
    p = Paint(name)
    p.body.inputs["Base Color"].default_value = (*colour, 1)
    p.body.inputs["Roughness"].default_value = 0.9
    wetted(p, **look)
    return p.m


def grasses(tall=True):
    """Scanned tufts of grass, 15 to 40 cm: (objects, how often each)."""
    first = ("mid_a", "mid_b", "mid_c", "large_a", "large_b", "large_c") + (("tall_a", "tall_b", "tall_c") if tall else ())
    found = kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in first])
    return found + kit.grab("grass_medium_02", [f"grass_medium_02_{k}" for k in "abcde"]), [3, 3, 3, 4, 4, 4] + [2] * 3 * tall + [2] * 5


def rocks(*assets, **look):
    """Scanned stones a metre across, dry unless a `look` for the water is given."""
    every = []
    for asset in assets:
        with bpy.data.libraries.load(f"{kit.ASSETS}/{asset}/{asset}.blend") as (there, _):
            names = [n for n in there.objects if "LOD" not in n or "LOD0" in n]
        for o in kit.grab(asset, names):
            if o.type != "MESH":
                continue
            co = np.empty(len(o.data.vertices) * 3, "f4")
            o.data.vertices.foreach_get("co", co)
            co = co.reshape(-1, 3) * np.array(o.scale)
            low, high = co.min(0), co.max(0)
            o.data.vertices.foreach_set("co", ((co - [*((low + high) / 2)[:2], low[2]]) / max(high - low)).astype("f4").ravel())
            o.data.update()
            o.scale, o.rotation_euler, o.parent = (1, 1, 1), (0, 0, 0), None
            every.append(o)
    return every


def tone(objects, saturation, value, tint=(1, 1, 1)):
    """Turns a scan's colour a little toward its new surroundings."""
    for m in {m for o in objects for m in o.data.materials if m}:
        p = Paint("", m)
        for n in [n for n in p.t.nodes if n.type == "TEX_IMAGE" and n.image and n.image.colorspace_settings.name == "sRGB"]:
            to = [k.to_socket for k in n.outputs[0].links]
            if not to:
                continue
            c = p.node("ShaderNodeHueSaturation", None, saturation, value, 1.0, n.outputs[0]).outputs[0]
            c = p.mix(1.0, c, (*tint, 1), "MULTIPLY")
            for socket in to:
                p.put(c, socket)


def ledge(eye, down, brink, wide=14.0, slope=0.09, bend=0.05, rough=0.16, fine=1.0, seed=6, scan=None):
    """The ground where one stands, high up: level with the feet, `down` metres under the eye, then falling away at
    `brink` metres. `scan`: a scanned ground to raise it by (its name, how wide, how high).
    Returns (object, x, y, z)."""
    x, y = np.meshgrid(np.linspace(-wide, wide, int(700 * fine)), np.linspace(1.2, brink + 9, int(500 * fine)))
    shape = soft((80, 160), (12, 5, 2), seed)
    lumps = map_coordinates(shape, [(y - 1.2) / (brink + 7.8) * 79, (x + wide) / (2 * wide) * 159], order=3, mode="nearest")
    z = eye - down - slope * (y - 3) - np.clip(y - brink - bend * x**2 - 0.5 * lumps, 0, 12) * 1.1 + rough * lumps
    if scan:
        z += (lay(height_picture(scan[0]), x, y, scan[1]) - 0.5) * scan[2]
    return sheet("ledge", x, y, z), x, y, z
