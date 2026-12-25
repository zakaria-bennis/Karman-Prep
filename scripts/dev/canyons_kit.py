"""What the canyon places share: measured land from the US Geological Survey (1 m laser survey where there is one,
10 m elsewhere; public domain), laid out finer the nearer it is, with scanned rock pressed into it and coloured by the
bed of rock each height belongs to. World: metres, the camera at (0, 0, eye), y ahead (scene_kit.py)."""
import math
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, maximum_filter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
USGS = "/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/"


def survey(name, box, step, epsg, projects, coarse):
    """Heights over a box (west, south, east, north, in UTM metres), rows running south. Kept in $PLACE_ASSETS/land."""
    root = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "land")
    kept = f"{root}/{name}.npy"
    if os.path.exists(kept):
        return np.load(kept)
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.transform import from_origin
    from rasterio.warp import reproject
    from rasterio.windows import from_bounds

    os.makedirs(root, exist_ok=True)
    west, south, east, north = box
    shape = round((north - south) / step), round((east - west) / step)
    z = np.full(shape, np.nan, "f4")

    def fine(job):
        project, x, y = job
        a = max(west, x * 1e4), max(south, (y - 1) * 1e4), min(east, (x + 1) * 1e4), min(north, y * 1e4)
        # surveys from before 2018 are named another way
        kind = "one_meter" if project.endswith(("_2015", "_2016", "_2017")) else f"1M_{epsg % 100}"
        path = f"{USGS}1m/Projects/{project}/TIFF/USGS_{kind}_x{x}y{y}_{project}.tif"
        try:
            with rasterio.open(path) as d:
                # a survey that covers part of its tile comes as a smaller file: ask for no more than it holds, or what
                # it holds is stretched over the rest
                b, up = d.bounds, lambda v: math.ceil(v / step) * step
                a = max(a[0], up(b.left)), max(a[1], up(b.bottom)), min(a[2], b.right // step * step), min(a[3], b.top // step * step)
                if a[2] <= a[0] or a[3] <= a[1]:
                    return None
                size = max(1, round((a[3] - a[1]) / step)), max(1, round((a[2] - a[0]) / step))
                got = d.read(1, window=from_bounds(*a, d.transform), out_shape=size, resampling=Resampling.average if step > 1.5 else Resampling.nearest).astype("f4")
        except rasterio.errors.RasterioIOError:
            return None
        got[got < -100] = np.nan
        return round((north - a[3]) / step), round((a[0] - west) / step), got

    jobs = [(p, x, y) for p in projects for y in range(int(south // 1e4) + 1, int((north - 1) // 1e4) + 2) for x in range(int(west // 1e4), int((east - 1) // 1e4) + 1)]
    with ThreadPoolExecutor(6) as pool:
        for part in pool.map(fine, jobs):
            if part:
                r, c, got = part
                got = got[: shape[0] - r, : shape[1] - c]
                there = z[r : r + got.shape[0], c : c + got.shape[1]]
                there[np.isnan(there)] = got[np.isnan(there)]
    gaps = np.isnan(z)
    if gaps.any():
        fill = np.full(shape, np.nan, "f4")
        for tile in coarse:
            with rasterio.open(f"{USGS}13/TIFF/current/{tile}/USGS_13_{tile}.tif") as d:
                part = np.full(shape, np.nan, "f4")
                reproject(rasterio.band(d, 1), part, dst_transform=from_origin(west, north, step, step), dst_crs=f"EPSG:{epsg}", resampling=Resampling.cubic, dst_nodata=np.nan)
                fill = np.where(np.isnan(fill), part, fill)
        fill += np.nanmedian((z - fill)[::7, ::7]) if not gaps.all() else 0  # the two may count from different seas
        # the coarse survey meets the fine one softly
        near = np.clip(distance_transform_edt(~gaps) * step / 60, 0, 1) if step < 20 else 1
        z = np.where(gaps, fill, z * near + np.where(np.isnan(fill), z, fill) * (1 - near))
    z = np.where(np.isnan(z), np.nanmin(z), z).astype("f4")
    np.save(kept, z)
    print("measured", name, shape, round(float(gaps.mean()), 2), "from the coarse survey", flush=True)
    return z


class Ground:
    """The land around a camera at UTM (east, north) looking along `bearing`; `sheets` go from fine to coarse, each
    (heights, box, step, as far as it is used)."""

    def __init__(self, east, north, bearing, sheets):
        # a cliff is only a few survey steps wide: joined by straight lines, every step would show as a contour line
        sheets = [(gaussian_filter(z, 1.1 if step < 4 else 0.6), box, step, far) for z, box, step, far in sheets]
        self.e, self.n, self.b, self.sheets = east, north, math.radians(bearing), sheets

    def __call__(self, x, y):
        e = self.e + y * math.sin(self.b) + x * math.cos(self.b)
        n = self.n + y * math.cos(self.b) - x * math.sin(self.b)
        far, out, start = np.hypot(x, y), np.zeros(np.shape(x), "f8"), 0
        for k, (z, box, step, end) in enumerate(self.sheets):
            soft = np.clip((far - start * 0.88) / max(start * 0.12, 1e-6), 0, 1) if k else np.ones_like(far)
            use = (soft > 0) & (far < end if k < len(self.sheets) - 1 else True)
            if use.any():
                at = [(box[3] - n[use]) / step - 0.5, (e[use] - box[0]) / step - 0.5]
                h = map_coordinates(z, at, order=3, mode="nearest", prefilter=False)
                out[use] = out[use] * (1 - soft[use]) + h * soft[use]
            start = end
        return out - far**2 / 14.9e6  # the curve of the earth, less what the air bends


def facing(p):
    n = np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0))
    return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)


def spread(half, pitch):
    """How far to the side the picture's lower corners look, in degrees, when the camera looks down."""
    h, p = math.tan(math.radians(half)), math.radians(-pitch)
    return math.degrees(math.atan(h / (math.cos(p) - h * 0.625 * math.sin(p))))


def noise(rng, shape, sizes, keep=0.6):
    total = 0
    for k, s in enumerate(sizes):
        n = gaussian_filter(rng.normal(size=shape).astype("f4"), s)
        total = total + n / n.std() * keep**k
    return total / total.std()


def beds(z, table):
    """The colour of the bed of rock at each height. `table`: (bottom, (r, g, b)), from the lowest up."""
    low = np.array([t[0] for t in table], float)
    colour = np.array([t[1] for t in table], float)
    k = np.clip(np.searchsorted(low, z) - 1, 0, len(low) - 1)
    up = np.clip(k + 1, 0, len(low) - 1)
    edge = np.clip((z - (low[up] - 5)) / 10, 0, 1) * (up > k)
    return colour[k] * (1 - edge[..., None]) + colour[up] * edge[..., None]


# ---- the mesh: as many places as the picture can show, no more, and none behind a ridge

def fan(ground, eye, half, start, end, rows, cols, low, even=45):
    """Places on the land, one fan of columns from the camera; along each column they are close together where the
    picture shows much land (a cliff that faces the eye) and wide apart where it shows little."""
    from numba import njit, prange

    u = np.linspace(-1, 1, cols) * math.tan(math.radians(half + 2.5))
    y = np.geomspace(start, end, 7000)
    lift = np.empty((len(y), cols), "f4")
    for k in range(0, len(y), 500):
        Y, U = np.meshgrid(y[k : k + 500], u, indexing="ij")
        lift[k : k + 500] = (ground(U * Y, Y) - eye) / Y
    lift = np.clip(lift, low, 1.2)  # what lies below the picture's edge must not claim places
    top = np.maximum.accumulate(lift, 0)
    shown = lift[1:] > top[1:] - 0.004
    rise = np.abs(np.diff(lift, axis=0))
    want = rise * shown + 0.05 * rise + 6e-6 + 0.018 * (math.log(end / start) / len(y)) * shown
    # neighbouring columns must share their places alike, or the mesh between them tears
    want = gaussian_filter(want / want.sum(0), (2.5, cols / even))
    total = np.concatenate([np.zeros((1, cols)), np.cumsum(want, 0)])

    @njit(parallel=True)
    def share(total, y, rows):
        out = np.empty((rows, total.shape[1]))
        for c in prange(total.shape[1]):
            out[:, c] = np.interp(np.linspace(0, total[-1, c], rows), total[:, c], y)
        return out

    Y = share(total, y, rows)
    X = u[None] * Y
    Z = np.concatenate([ground(X[k : k + 400], Y[k : k + 400]) for k in range(0, rows, 400)])
    seen = (Z - eye) / Y
    seen = seen > np.maximum.accumulate(seen, 0) - np.maximum(0.01, 30 / Y)
    seen = maximum_filter(seen, 7)  # or the sky shines through deep clefts
    return np.stack([X, Y, Z], -1).astype("f4"), seen


def relief(asset, size=2048):
    """A scan's own relief, -0.5 to 0.5, rows running down."""
    import bpy

    folder = f"{os.path.realpath(os.environ['PLACE_ASSETS'])}/{asset}/textures/"
    img = bpy.data.images.load(folder + next(f for f in os.listdir(folder) if "_disp_" in f))
    n = img.size[0]
    h = np.empty(n * n * img.channels, "f4")
    img.pixels.foreach_get(h)
    h = h.reshape(n, n, -1)[::-1, :, 0].reshape(size, n // size, size, -1).mean((1, 3))
    bpy.data.images.remove(img)
    lo, hi = np.percentile(h, [1, 99])
    return np.clip((h - lo) / (hi - lo), -0.2, 1.2) - 0.5


# the same scan laid again at a slant, so that no line in it runs level for long
TURNED = np.array([[0.94, 0.0, 0.34], [0.0, 0.94, 0.30], [-0.34, -0.30, 0.89]], "f4")


def bent(p, wide):
    """The same places pushed about a little, so that what is laid on them does not repeat in rows: slowly, over
    several repeats, or the rock's own lines would swirl."""
    q = p / (wide * 0.52)
    x, y, z = q[..., 0], q[..., 1], q[..., 2]
    push = np.stack([np.sin(y + 1.7 * np.sin(0.41 * z + 1)) + 0.6 * np.sin(1.63 * z - 0.7 * x),
                     np.sin(z + 1.3 * np.sin(0.37 * x + 2)) + 0.6 * np.sin(1.47 * x + 0.8 * y),
                     np.sin(x + 1.5 * np.sin(0.43 * y + 3)) + 0.6 * np.sin(1.71 * y - 0.6 * z)], -1)
    return p + wide * 0.11 * push


def laid(h, p, n, wide):
    """That relief laid on the land from its three sides, `wide` metres to a repeat."""
    w = np.abs(n) ** 4
    w /= w.sum(-1, keepdims=True)
    k = h.shape[0] / wide
    side = lambda a, b: map_coordinates(h, [-b * k % h.shape[0], a * k % h.shape[0]], order=1, mode="wrap")
    return side(p[..., 1], p[..., 2]) * w[..., 0] + side(p[..., 0], p[..., 2]) * w[..., 1] + side(p[..., 0], p[..., 1]) * w[..., 2]


def shell(name, p, keep, **attributes):
    """A mesh from a grid of places, leaving out what `keep` says cannot be seen."""
    import bpy

    rows, cols = p.shape[:2]
    i = np.arange(rows * cols, dtype="i4").reshape(rows, cols)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    if keep is not None:
        faces = faces[keep.ravel()[faces].any(1)]
    kept, faces = np.unique(faces, return_inverse=True)
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(kept))
    m.vertices.foreach_set("co", p.reshape(-1, 3)[kept].astype("f4").ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.ravel().astype("i4"))
    m.polygons.add(faces.size // 4)
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
    for key, v in attributes.items():
        v = v.reshape(rows * cols, -1)[kept].astype("f4")
        if v.shape[1] == 3:
            m.attributes.new(key, "FLOAT_VECTOR", "POINT").data.foreach_set("vector", v.ravel())
        else:
            m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", v.ravel())
    m.update()
    m.shade_smooth()
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    print(name, len(kept), "places", flush=True)
    return o


def stone(name, cliffs, grounds, contrast=1.0):
    """Scanned rock and scanned ground, each at three sizes (near, middle and far: rock breaks alike at all of them),
    carrying the grain; the land's own `tint` carries the colour. `steep` says which of the two shows, `size` which
    size: 0, 1, 2."""
    import bpy

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    body = nodes["Principled BSDF"]
    where = nodes.new("ShaderNodeNewGeometry")
    root = os.path.realpath(os.environ["PLACE_ASSETS"])

    def value(key, socket="Fac"):
        node = nodes.new("ShaderNodeAttribute")
        node.attribute_name = key
        return node.outputs[socket]

    def grain(asset, metres):
        folder = f"{root}/{asset}/textures/"
        img = bpy.data.images.load(folder + next(f for f in os.listdir(folder) if "_diff_" in f), check_existing=True)
        px = np.empty(img.size[0] * img.size[1] * 4, "f4")
        img.pixels.foreach_get(px)
        px = px.reshape(-1, 4)[::97, :3]
        mean = np.where(px <= 0.04045, px / 12.92, ((px + 0.055) / 1.055) ** 2.4).mean(0)
        size, tex, even = nodes.new("ShaderNodeMapping"), nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeVectorMath")
        size.inputs["Scale"].default_value = (1 / metres,) * 3
        size.inputs["Location"].default_value = (metres % 1.7, metres % 2.3, 0)
        tex.image, tex.projection, tex.projection_blend = img, "BOX", 0.3
        even.operation = "DIVIDE"
        even.inputs[1].default_value = tuple(mean)
        warp, push = nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeVectorMath")
        warp.inputs["Scale"].default_value = 0.45 / metres
        warp.inputs["Detail"].default_value = 1
        push.operation = "MULTIPLY_ADD"
        push.inputs[1].default_value = (metres * 0.22,) * 3
        link(where.outputs["Position"], warp.inputs["Vector"])
        link(warp.outputs["Color"], push.inputs[0])
        link(where.outputs["Position"], push.inputs[2])
        link(push.outputs[0], size.inputs[0])
        link(size.outputs[0], tex.inputs[0])
        link(tex.outputs[0], even.inputs[0])
        return even.outputs[0]

    def mix(a, b, how, kind="MIX"):
        node = nodes.new("ShaderNodeMix")
        node.data_type, node.blend_type, node.clamp_factor = "RGBA", kind, True
        for socket, v in ((node.inputs[0], how), (node.inputs[6], a), (node.inputs[7], b)):
            link(v, socket) if isinstance(v, bpy.types.NodeSocket) else setattr(socket, "default_value", v)
        return node.outputs[2]

    def less(v, k):
        node = nodes.new("ShaderNodeMath")
        node.operation = "SUBTRACT"
        link(v, node.inputs[0])
        node.inputs[1].default_value = k
        return node.outputs[0]

    size = value("size")
    sets = []
    for three in (cliffs, grounds):
        # each size is two scans of different repeat laid over each other and bent, so no repeat shows
        a, b, c = (mix(grain(*g), grain(other[0], g[1] * 2.73), 0.5) for g, other in zip(three, [*three[1:], three[0]]))
        sets.append(mix(mix(a, b, size), c, less(size, 1)))
    both = mix(sets[1], sets[0], value("steep"))
    flat = mix((1, 1, 1, 1), both, contrast)
    link(mix(flat, value("tint", "Vector"), 1.0, "MULTIPLY"), body.inputs["Base Color"])
    body.inputs["Roughness"].default_value = 0.9
    body.inputs["Specular IOR Level"].default_value = 0.15
    return mat


def scrub(name, objects, ground, half, start, end, apart, low, high, rng, wanted):
    """Low trees and bushes on open slopes: wanted(x, y, z, how level) says how likely one is to stand there."""
    import scene_kit as kit

    area = math.tan(math.radians(half + 3)) * (end**2 - start**2)
    n = int(area / apart**2)
    y = np.sqrt(rng.uniform(start**2, end**2, n))
    x = rng.uniform(-1, 1, n) * y * math.tan(math.radians(half + 3))
    z = ground(x, y)
    d = 4.0
    level = 1 / np.sqrt(1 + ((ground(x + d, y) - ground(x - d, y)) / 2 / d) ** 2 + ((ground(x, y + d) - ground(x, y - d)) / 2 / d) ** 2)
    ok = rng.random(n) < wanted(x, y, z, level)
    x, y, z = x[ok], y[ok], z[ok]
    size = low * (high / low) ** (rng.random(len(x)) ** 1.6)
    return kit.scatter(name, objects, np.stack([x, y, z - 0.12 * size], -1), size, [1] * len(objects), 0.08)


def scan(asset, names, tint=(1, 1, 1), grey=0.0, bright=1.0):
    """A scanned model with its colour brought toward its surroundings."""
    import scene_kit as kit

    objects = kit.grab(asset, names)
    for m in {m for o in objects for m in o.data.materials if m}:
        tree = m.node_tree
        body = next((n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not body or not body.inputs["Base Color"].links or "toned" in m:
            continue
        m["toned"] = 1
        source = body.inputs["Base Color"].links[0].from_socket
        hue, mult = tree.nodes.new("ShaderNodeHueSaturation"), tree.nodes.new("ShaderNodeVectorMath")
        hue.inputs["Saturation"].default_value, hue.inputs["Value"].default_value = 1 - grey, bright
        mult.operation = "MULTIPLY"
        mult.inputs[1].default_value = tint
        tree.links.new(source, hue.inputs["Color"])
        tree.links.new(hue.outputs[0], mult.inputs[0])
        tree.links.new(mult.outputs[0], body.inputs["Base Color"])
    return objects


def put(o, at, turn=(0, 0, 0), size=1.0):
    """One copy of a model at a place, turned (degrees) and scaled."""
    import bpy

    c = bpy.data.objects.new(o.name, o.data)
    c.location, c.rotation_euler, c.scale = at, [math.radians(v) for v in turn], (size,) * 3
    bpy.context.scene.collection.objects.link(c)
    return c


def tinted_sky(rgb):
    """Colours the photographed sky and the shade it casts (after scene_kit.sky)."""
    import bpy

    tree = bpy.context.scene.world.node_tree
    mult = tree.nodes.new("ShaderNodeMix")
    mult.data_type, mult.blend_type = "RGBA", "MULTIPLY"
    mult.inputs["Factor"].default_value = 1
    mult.inputs["B"].default_value = (*rgb, 1)
    tree.links.new(tree.nodes["Background"].inputs[0].links[0].from_socket, mult.inputs["A"])
    tree.links.new(mult.outputs["Result"], tree.nodes["Background"].inputs[0])


def land(ground, eye, half, start, end, grid, rng, material, table, scans, dust, green, sizes=(60, 260, 1200),
         rough=1.0, gentle=0.22, wander=9.0, scale=500.0, level=(0.60, 0.86), much=0.55, name="land", low=-0.75):
    """The land the picture shows, with scanned rock pressed into it (larger the farther off it is) and coloured by its
    beds. Slopes wear what fell from above, `dust`, and `green` where it is level."""
    p, seen = fan(ground, eye, half, start, end, int(grid[0]), int(grid[1]), low)
    n = facing(p)
    far = np.hypot(p[..., 0], p[..., 1])
    steep = np.clip((level[1] - gaussian_filter(n[..., 2], 1.2)) / (level[1] - level[0]), 0, 1)
    size = np.clip(np.log(far / scale) / math.log(9), 0, 2)
    z0 = p[..., 2] + far**2 / 14.9e6
    warp = noise(rng, p.shape[:2], (110, 40, 12)) * wander
    deep = np.zeros(far.shape, "f4")
    for k, wide in enumerate(sizes):
        w = np.clip(1 - np.abs(size - k), 0, 1)
        if w.max() > 0:
            q = bent(p, wide)
            turned = q @ TURNED
            here = 0.5 + 0.5 * np.clip(noise(rng, p.shape[:2], (150, 60)), -1, 1)
            deep += w * wide * (0.045 * laid(scans[0], q, n, wide) * here + 0.045 * laid(scans[0], turned, n, wide * 1.7) * (1 - here)
                                + 0.034 * laid(scans[1], turned, n, wide * 0.43))
    p = p + n * (rough * deep * (gentle + 1.05 * steep))[..., None]
    rock = beds(z0 + warp + deep * 0.6, table)
    slope = 0.38 * rock + 0.32 * beds(z0 + warp + 45, table) + 0.30 * np.array(dust)
    grown = np.clip(0.45 + 0.35 * noise(rng, p.shape[:2], (40, 12, 4)), 0, 1) * np.clip((n[..., 2] - 0.72) / 0.2, 0, 1) * much
    slope = slope * (1 - grown[..., None]) + np.array(green) * grown[..., None]
    tint = slope * (1 - steep[..., None]) + rock * steep[..., None]
    o = shell(name, p, seen, tint=tint, steep=steep, size=size)
    o.data.materials.append(material)
    return o


def shadow(ground, wide, end, behind=6000, hole=260, lower=6):
    """The whole of the land, plain and a little lower: it only casts the shadows of what the picture does not show."""
    x, y = np.meshgrid(np.linspace(-1, 1, 500), np.concatenate([np.linspace(-behind, 0, 150), np.geomspace(30, end, 500)]))
    x = x * (wide + np.maximum(y, 0))
    z = ground(x, y) - np.maximum(lower, 0.006 * np.hypot(x, y))
    o = shell("shadow", np.stack([x, y, z], -1).astype("f4"), np.hypot(x, y) > hole)
    o.visible_camera = o.visible_diffuse = o.visible_glossy = False


def river(rng, ground, eye, half, start, end, level, deep, shallow, wave, rows=1500, cols=1600, seen=None):
    """A river as measured: a sheet at `level` where the land lies no higher, glossy over its own colour, which
    pales toward the banks."""
    import bpy

    y = np.geomspace(start, end, rows)
    x = np.linspace(-1, 1, cols) * math.tan(math.radians(half + 2.5))
    Y, X = np.meshgrid(y, x, indexing="ij")
    X = X * Y
    wet = ground(X, Y) + (X**2 + Y**2) / 14.9e6 < level + 0.7
    bank = distance_transform_edt(wet) * (x[1] - x[0]) * Y
    tint = np.array(shallow) + (np.array(deep) - np.array(shallow)) * np.clip(bank / (15 * np.exp(0.8 * noise(rng, X.shape, (70, 25)))), 0, 1)[..., None] ** 0.6
    # slow water is never one colour: silt and depth draw long soft streaks in it
    tint = tint * np.exp(0.30 * noise(rng, X.shape, (90, 34, 12)))[..., None]
    if seen is not None:
        tint = seen(X, Y, tint, bank)
    o = shell("river", np.stack([X, Y, np.full_like(X, level + 0.75) - (X**2 + Y**2) / 14.9e6], -1).astype("f4"), gaussian_filter(wet.astype("f4"), 2) > 0.02, tint=tint)
    o.pass_index = 1
    mat = bpy.data.materials.new("river")
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    body, colour = nodes["Principled BSDF"], nodes.new("ShaderNodeAttribute")
    colour.attribute_name = "tint"
    link(colour.outputs["Vector"], body.inputs["Base Color"])
    body.inputs["Roughness"].default_value, body.inputs["IOR"].default_value = 0.06, 1.33
    where, bump = nodes.new("ShaderNodeNewGeometry"), nodes.new("ShaderNodeBump")
    waves = [nodes.new("ShaderNodeTexNoise") for _ in range(2)]
    both = nodes.new("ShaderNodeMath")
    for w, scale, slot in zip(waves, (1 / wave, 0.09 / wave), (0, 1)):
        w.inputs["Scale"].default_value, w.inputs["Detail"].default_value = scale, 3
        link(where.outputs["Position"], w.inputs["Vector"])
        link(w.outputs[0], both.inputs[slot])
    link(both.outputs[0], bump.inputs["Height"])
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.6, 0.05 * wave
    link(bump.outputs[0], body.inputs["Normal"])
    o.data.materials.append(mat)
    return o
