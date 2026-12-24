"""Measured land and photographs from the air for the lakes, cut to the ground in front of a camera and turned to face the
way it looks: x to the right, y ahead, in metres. Land Information New Zealand (CC BY 4.0) and the US Geological Survey
(public domain) both leave theirs open on the web; only the needed part of each file is read.
"""
import concurrent.futures
import hashlib
import math
import os
import re
import urllib.parse
import urllib.request

import numpy as np

ASSETS = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
os.environ.setdefault("GDAL_HTTP_MAX_RETRY", "4")


def listed(bucket, prefix):
    """Every .tif(f) under a prefix of an open Amazon bucket."""
    found, more = [], ""
    while True:
        url = f"https://{bucket}.amazonaws.com/?list-type=2&prefix={prefix}{more}"
        page = urllib.request.urlopen(url, timeout=60).read().decode()
        found += [f"/vsicurl/https://{bucket}.amazonaws.com/{k}" for k in re.findall(r"<Key>([^<]*\.tiff?)</Key>", page)]
        token = re.search(r"<NextContinuationToken>([^<]*)<", page)
        if not token:
            return found
        more = "&continuation-token=" + urllib.parse.quote(token[1])


def tile(file):
    """Where a New Zealand map tile lies (west, south, east, north), told from its name alone, such as BX15_5000_0304."""
    m = re.search(r"([A-C])([A-Z])(\d\d)_(\d+)_(\d\d)(\d\d)\.tif", file)
    if not m:
        return None
    letters = "ABCDEFGHJKLMNPQRSTUVWXYZ"
    row, scale = letters.index(m[1]) * 24 + letters.index(m[2]) - 16, int(m[4]) / 1000
    west, north = 988000 + 24000 * int(m[3]) + 480 * scale * (int(m[6]) - 1), 6234000 - 36000 * row - 720 * scale * (int(m[5]) - 1)
    return west, north - 720 * scale, west + 480 * scale, north


class View:
    """The ground a camera at `lat`, `lon` sees when it looks along `bearing` (degrees from north, clockwise). `crs`: the
    map grid of the files, in metres."""

    def __init__(self, lat, lon, bearing, crs):
        from rasterio.warp import transform

        self.crs = crs
        (e, e2), (n, n2) = transform("EPSG:4326", crs, [lon, lon], [lat, lat + 0.01])
        self.e, self.n = e, n
        self.turn = math.radians(bearing) + math.atan2(e2 - e, n2 - n)  # from the map grid's own north

    def cut(self, files, x0, x1, y0, y1, metres, bands=1, name=""):
        """What `files` hold between x0 and x1, y0 and y1, a dot every `metres`: rows ahead, columns right. Earlier files win.
        Kept on disk."""
        import rasterio
        from affine import Affine
        from rasterio.enums import Resampling
        from rasterio.vrt import WarpedVRT

        key = hashlib.md5(repr((sorted(files), self.e, self.n, self.turn, x0, x1, y0, y1, metres, bands)).encode()).hexdigest()[:10]
        kept = f"{ASSETS}/survey_{name}_{key}.npy"
        if os.path.exists(kept):
            return np.load(kept)
        high, wide = round((y1 - y0) / metres), round((x1 - x0) / metres)
        s, c = math.sin(self.turn), math.cos(self.turn)
        put = Affine(c * metres, s * metres, self.e + x0 * c + y0 * s, -s * metres, c * metres, self.n - x0 * s + y0 * c)
        corners = [put * p for p in ((0, 0), (wide, 0), (0, high), (wide, high))]
        west, east = min(p[0] for p in corners), max(p[0] for p in corners)
        south, north = min(p[1] for p in corners), max(p[1] for p in corners)
        out = np.full((bands, high, wide), np.nan, "f4") if bands == 1 else np.zeros((bands, high, wide), "u1")

        def read(file):
            t = tile(file)
            if t and (t[2] < west or t[0] > east or t[3] < south or t[1] > north):
                return None
            with rasterio.open(file) as d:
                b = d.bounds
                if b.right < west or b.left > east or b.top < south or b.bottom > north:
                    return None
                smaller = [k for k, f in enumerate(d.overviews(1)) if f * d.res[0] <= metres * 1.01]
            with rasterio.open(file, **({"overview_level": smaller[-1]} if smaller else {})) as d:
                # only the part of ours that this file covers
                at = [~put * p for p in ((b.left, b.top), (b.right, b.top), (b.left, b.bottom), (b.right, b.bottom))]
                c0, c1 = max(0, int(min(p[0] for p in at)) - 2), min(wide, int(max(p[0] for p in at)) + 3)
                r0, r1 = max(0, int(min(p[1] for p in at)) - 2), min(high, int(max(p[1] for p in at)) + 3)
                if c1 <= c0 or r1 <= r0:
                    return None
                look = dict(crs=self.crs, transform=put * Affine.translation(c0, r0), width=c1 - c0, height=r1 - r0, resampling=Resampling.average, add_alpha=bands > 1 and d.count == 3)
                with WarpedVRT(d, **look) as v:
                    part = v.read(list(range(1, bands + 1)))
                    there = v.dataset_mask() > 0
            return part, there, slice(r0, r1), slice(c0, c1)

        with concurrent.futures.ThreadPoolExecutor(4) as pool:
            for got in pool.map(read, files):
                if got:
                    part, there, r, c = got
                    here = out[:, r, c]
                    empty = np.isnan(here[0]) if bands == 1 else here.sum(0) == 0
                    out[:, r, c] = np.where(empty & there, part, here)
        out = out[0] if bands == 1 else out.transpose(1, 2, 0)
        np.save(kept, out)
        return out


def smooth(low, high, x):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def linear(c):
    c = c.astype("f4") / 255
    return np.where(c < 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def true_colours(photo, z, metres, snow_from, open_shade=0.75, snow=0.82, grade=(1, 1, 1), quiet=1.0):
    """The ground's own colours out of a photograph from the air: the sun that shone that day is found from how brightness
    follows the lie of the land `z` (same grid), and taken out again, since our own sun will light it. Snow, which films
    burn out and shade turns blue, gets its white back above the height `snow_from`. `grade` turns the green of the
    woods, which films get wrong, colour by colour; `quiet` below 1 calms all colours."""
    from scipy.ndimage import gaussian_filter

    c = linear(photo)
    blue = smooth(60.0, 220.0, z - snow_from) * smooth(1.05, 1.35, (c[..., 2] + 0.004) / (c[..., 0] + 0.004)) * smooth(0.01, 0.03, c.mean(-1))
    leafy = smooth(1.02, 1.25, (c[..., 1] + 0.002) / (c[..., 0] + 0.002))[..., None]
    c = c * (1 + (np.array(grade, "f4") - 1) * leafy)
    lum = c @ np.array([0.2126, 0.7152, 0.0722], "f4")
    gy, gx = np.gradient(gaussian_filter(z, 1.2), metres)
    long = np.sqrt(1 + gx * gx + gy * gy)
    n = np.stack([-gx / long, -gy / long, 1 / long], -1)
    white = smooth(0.0, 60.0, z - snow_from) * smooth(0.16, 0.34, lum) * smooth(0.30, 0.16, (c.max(-1) - c.min(-1)) / (c.max(-1) + 0.02))
    white = np.maximum(white, blue)
    dry = (white < 0.05) & (lum > 0.01) & (lum < 0.35)
    pick = np.flatnonzero(dry)[:: max(1, dry.sum() // 200000)]
    a = np.concatenate([n.reshape(-1, 3)[pick], np.ones((len(pick), 1))], 1)
    fit = np.linalg.lstsq(a, lum.ravel()[pick], rcond=None)[0]
    sun = np.clip(n @ fit[:3] + fit[3], 0.25 * np.median(lum[dry]), None)
    c = c * (np.median(sun[dry]) / sun)[..., None] ** 0.8
    # shadows the hills threw: open them toward the ground around
    lum = c @ np.array([0.2126, 0.7152, 0.0722], "f4") + 1e-4
    wide = gaussian_filter(np.log(lum), 60 / metres)
    opened = np.clip(np.median(np.log(lum[dry])) - wide, 0, 2) * (1 - white) * (1 - open_shade)
    # what a shadow hides comes back without the film's false colours
    c = (lum[..., None] + (c - lum[..., None]) * (quiet * np.exp(-1.5 * opened))[..., None]) * np.exp(opened)[..., None]
    if grade != (1, 1, 1):  # woods in shade come back gray: give them their olive again
        now = (c @ np.array([0.2126, 0.7152, 0.0722], "f4"))[..., None]
        c = (c + (now * np.array([0.88, 1.06, 0.50], "f4") - c) * leafy * 0.65) * (1 - 0.25 * leafy)
    snowy = np.clip(lum / 0.5, 0.86, 1.05)[..., None] * np.array([0.985, 1.0, 1.02]) * snow
    return np.clip(c * (1 - white[..., None]) + snowy * white[..., None], 0, 0.95), white


class Relief:
    """The land as heights, finest first: (heights, x of the left edge, y of the near edge, metres a dot). It answers like
    Land in lakes-kit.py: `at(z, x, y)`."""

    z = None

    def __init__(self, *levels):
        self.levels = levels

    def at(self, _, x, y, order=1):
        from scipy.ndimage import map_coordinates

        out = None
        for z, x0, y0, m in reversed(self.levels):
            r, c = (y - y0) / m - 0.5, (x - x0) / m - 0.5
            h = map_coordinates(z, [r, c], order=order, mode="nearest", prefilter=False).astype("f4")
            if out is None:
                out = h
                continue
            edge = np.minimum(np.minimum(r, z.shape[0] - r), np.minimum(c, z.shape[1] - c)) * m
            t = smooth(2.0, 80.0, edge) if y0 > -1e9 else 1
            near = smooth(2.0, 80.0, np.minimum(np.minimum(z.shape[0] - r, c), z.shape[1] - c) * m) * (r > 0)
            out = out + (h - out) * np.where(y - y0 < 100, near, t)
        return out


def colours_on(p, near, far):
    """The colours of the ground from two pictures, a sharp one close by inside a wide one: each (file, x0, x1, y0, y1)."""
    where = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"])
    import bpy

    def lay(file, x0, x1, y0, y1):
        u = p.sum("DIVIDE", p.sum("SUBTRACT", where.outputs[0], x0), x1 - x0)
        v = p.sum("DIVIDE", p.sum("SUBTRACT", where.outputs[1], y0), y1 - y0)
        at = p.node("ShaderNodeCombineXYZ", u, v)
        n = p.node("ShaderNodeTexImage", at.outputs[0], image=bpy.data.images.load(file, check_existing=True))
        n.extension = "EXTEND"
        side = p.sum("SUBTRACT", 0.5, p.sum("ABSOLUTE", p.sum("SUBTRACT", u, 0.5)))
        edge = p.node("ShaderNodeMath", side, p.sum("SUBTRACT", 1.0, v), operation="MINIMUM").outputs[0]
        return n.outputs[0], edge

    sharp, edge = lay(*near)
    return p.mix(p.ramp(edge, (0.0, 0.0), (0.06, 1.0)), lay(*far)[0], sharp)


def saved(name, colour):
    """Keeps colours (linear, rows ahead) as a picture Blender can lay down: its first row is the bottom one."""
    from PIL import Image

    c = np.where(colour < 0.0031308, colour * 12.92, 1.055 * np.maximum(colour, 1e-6) ** (1 / 2.4) - 0.055)
    file = f"{ASSETS}/survey_{name}.png"
    Image.fromarray((np.clip(c[::-1], 0, 1) * 255 + 0.5).astype("u1")).save(file, compress_level=1)
    return file


def paint(name, view, files, box, metres, z, cell, snow_from, also=None, dust=None, **look):
    """The true colours of the ground in `box`, kept as a picture: (file, x0, x1, y0, y1). `z` lies on the same box, a dot
    every `cell` metres. `files`: called only if the picture is not there yet. `also`: another flight for where the first has
    nothing, brought to the tone of the first. `dust`: fresh snow, from the first height, whole at the second."""
    from scipy.ndimage import distance_transform_edt, zoom

    file = f"{ASSETS}/survey_{name}.png"
    if not os.path.exists(file):
        photo = view.cut(files(), *box, metres, 3, name=name)
        gap = photo.sum(-1) == 0
        if also:
            other = view.cut(also(), *box, metres, 3, name=name + "_also")
            there = gap & (other.sum(-1) > 0)
            woods = [np.median(a[m][a[m].mean(-1) < 110], 0) for a, m in ((photo, ~gap), (other, there))]
            photo[there] = np.clip(other[there] * (woods[0] / np.maximum(woods[1], 1)), 0, 255).astype(photo.dtype)
            gap = photo.sum(-1) == 0
        if 0 < gap.mean() < 0.02:  # thin seams between the tiles take what lies beside them
            near = distance_transform_edt(gap, return_distances=False, return_indices=True)
            photo = photo[near[0], near[1]]
        lie = zoom(z, cell / metres, order=1)
        lie = np.pad(lie, [(0, max(0, a - b)) for a, b in zip(photo.shape, lie.shape)], mode="edge")[: photo.shape[0], : photo.shape[1]]
        colour = true_colours(photo, lie, metres, snow_from, **look)[0]
        if dust:
            from scipy.ndimage import gaussian_filter

            r = np.random.default_rng(4)
            drift = sum(gaussian_filter(r.normal(size=lie.shape).astype("f4"), k / metres) * k * share for k, share in ((60, 90), (15, 45), (6, 25)))
            gy, gx = np.gradient(gaussian_filter(lie, 1.0), metres)
            fresh = smooth(dust[0], dust[1], lie + drift / metres) * smooth(1.35, 0.75, np.hypot(gx, gy))
            colour = colour + (np.array([0.80, 0.82, 0.84], "f4") - colour) * (0.95 * fresh)[..., None]
        saved(name, colour)
    return (file, *box)


def carpet(lakes, land, pictures, start, end, half, rows, across, joints=(), from_=250, sharp=2400.0, grain=0.75, bump=1.4, drowned=(0.003, 0.010, 0.012)):
    """The measured land as a surface in its own colours. The scan rounds off every edge a metre wide, so `joints` split the
    cliffs again: (how wide the faces are, how far they stand out). Up to `sharp` metres off, where the photograph is coarser
    than ours, scanned rock and rubble give it grain. `drowned`: the colour of the lake, which is all one sees under water."""
    ahead, side = np.meshgrid(lakes.rows(land, start, end, half, rows), np.linspace(-1, 1, across), indexing="ij")
    side = side * ahead * half
    z = land.at(None, side, ahead)
    gy, gx = (land.at(None, side, ahead + 3) - land.at(None, side, ahead - 3)) / 6, (land.at(None, side + 3, ahead) - land.at(None, side - 3, ahead)) / 6
    steep = smooth(0.7, 1.5, np.hypot(gx, gy))
    wall, high = side + ahead * 0.35, z * 1.25 + ahead * 0.25
    push = np.zeros_like(z)
    for k, (size, out) in enumerate(joints):
        push += out * lakes.facets(wall, high, size, 60 + k)
    push *= steep * smooth(from_, from_ * 3.6, ahead)
    long = np.sqrt(1 + gx * gx + gy * gy)
    o = lakes.sheet("land", side - gx / long * push, ahead - gy / long * push, z + push / long, [("steep", steep)])
    p = lakes.Paint("land")
    c = colours_on(p, *pictures)
    near = p.ramp(p.sum("DIVIDE", p.node("ShaderNodeCameraData").outputs["View Distance"], sharp), (0.05, 1.0), (1.0, 0.0))
    fine = p.mix(p.ramp(p.number("steep"), (0.2, 0.0), (0.7, 1.0)), p.scan("gray_rocks", "disp", 7.0), p.scan("marble_cliff_04", "disp", 26.0))
    rough = p.scan("aerial_rocks_04", "disp", 31.0, 0.7)
    both = p.ramp(p.sum("MULTIPLY", p.sum("ADD", fine, rough), 0.5), (0.36, 0.35), (0.60, 1.35))
    c = p.mix(p.sum("MULTIPLY", near, grain), c, p.mix(1.0, c, both, "MULTIPLY"))
    # the first metres above the water are wet stones, driftwood and shade; from the air they are a burnt-out white line
    level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
    wet = p.ramp(p.sum("DIVIDE", p.sum("ADD", level, p.sum("MULTIPLY", rough, 1.2)), 6.0), (0.15, 1.0), (0.85, 0.0))
    c = p.mix(p.sum("MULTIPLY", wet, 0.88), c, p.mix(rough, (0.030, 0.029, 0.024, 1), (0.085, 0.080, 0.066, 1)))
    p.put(p.mix(p.ramp(p.sum("ADD", p.sum("DIVIDE", level, 4.0), 0.5), (0.36, 1.0), (0.46, 0.0)), c, (*drowned, 1)), p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.92
    p.body.inputs["Specular IOR Level"].default_value = 0.12
    b = p.node("ShaderNodeBump")
    b.inputs["Distance"].default_value = bump
    p.put(p.sum("ADD", 0.25, p.sum("MULTIPLY", near, 0.6)), b.inputs["Strength"])
    p.put(p.sum("ADD", fine, rough), b.inputs["Height"])
    p.put(b.outputs[0], p.body.inputs["Normal"])
    o.data.materials.append(p.m)
    return o


def crowns(top, ground, metres, x0, y0, apart=2.6, least=2.5):
    """Where every tree stands and how tall it is, from a scan of the treetops over a scan of the ground."""
    from scipy.ndimage import gaussian_filter, maximum_filter

    tall = np.nan_to_num(top - ground)
    even = gaussian_filter(tall, 0.7 / metres)
    r, c = np.nonzero((even == maximum_filter(even, size=int(2 * apart / metres) | 1)) & (tall > least))
    return x0 + (c + 0.5) * metres, y0 + (r + 0.5) * metres, ground[r, c], tall[r, c]


def seen(land, eye, x, y, z, half, far=14000, spare=1.5):
    """Which points (heights `z`) a camera at height `eye` can see over the land before them, so that no tree is grown for nothing."""
    from scipy.ndimage import map_coordinates

    ahead, side = np.geomspace(40, far, 1500), np.linspace(-half, half, 700)
    a, b = np.meshgrid(ahead, side, indexing="ij")
    top = np.maximum.accumulate((land.at(None, a * b, a) - eye) / a, 0)
    row = np.log(y / 40) / np.log(far / 40) * 1499 - 2
    before = map_coordinates(top, [row, (x / y + half) / (2 * half) * 699], order=1, mode="nearest")
    return (z + spare - eye) / y > before


def colour_at(picture, x, y):
    """The colour of the ground in one of the pictures `paint` keeps, at many places at once."""
    from PIL import Image

    Image.MAX_IMAGE_PIXELS = None
    file, x0, x1, y0, y1 = picture
    im = np.asarray(Image.open(file).convert("RGB"))
    r = np.clip((1 - (y - y0) / (y1 - y0)) * im.shape[0], 0, im.shape[0] - 1).astype(int)
    c = np.clip((x - x0) / (x1 - x0) * im.shape[1], 0, im.shape[1] - 1).astype(int)
    return linear(im[r, c])


def own_tint(Paint, objects, share=0.8):
    """Lets every scattered tree take the colour given to its point as `tint` (1, 1, 1 leaves it alone)."""
    for m in {m for o in objects for m in o.data.materials if m}:
        p = Paint("", m)
        for n in [n for n in p.t.nodes if n.type == "TEX_IMAGE" and n.image and n.image.colorspace_settings.name == "sRGB"]:
            to = [k.to_socket for k in n.outputs[0].links]
            if to:
                tint = p.node("ShaderNodeAttribute", attribute_type="INSTANCER", attribute_name="tint").outputs["Color"]
                c = p.mix(share, n.outputs[0], p.mix(1.0, n.outputs[0], tint, "MULTIPLY"))
                for socket in to:
                    p.put(c, socket)


def linz(kind, sheets):
    """New Zealand's whole-country scan, by map sheet. `kind`: dem (the ground) or dsm (with its trees)."""
    return [f"/vsicurl/https://nz-elevation.s3-ap-southeast-2.amazonaws.com/new-zealand/new-zealand/{kind}_1m/2193/{q}.tiff" for q in sheets]


def linz_photos(sheets, *flights):
    """Photographs from the air for those sheets; the first flight wins where two overlap."""
    return lambda: [f for d in flights for q in sheets for f in listed("nz-imagery.s3-ap-southeast-2", f"{d}/rgb/2193/{q}")]


_GROWN = {}


def grown(lakes, asset, thing, high, tone):
    """A scanned tree made one metre tall, so that a tree's size is its height, ready to take the colour of the place it stands
    in. All the woods share one of each: every copy would cost the renderer its leaves and pictures again."""
    key = asset, thing, tone
    if key not in _GROWN:
        tree = lakes.kit.grab(asset, [thing])[0]
        lakes.tone([tree], *tone)
        own_tint(lakes.Paint, [tree])
        co = np.empty(len(tree.data.vertices) * 3, "f4")
        tree.data.vertices.foreach_get("co", co)
        tree.data.vertices.foreach_set("co", co / (high or co[2::3].max()))
        _GROWN[key] = tree.data
    import bpy

    return bpy.data.objects.new(thing, _GROWN[key])


def wood(lakes, name, models, spots, ground, sink=0.3, sway=0.05, tone=(0.75, 0.62, (0.86, 1.0, 0.74))):
    """Real trees where the scan found them (`spots`: x, y, height of the ground, height of the tree), each in the colour its
    crown has from the air (`ground`: a picture from `paint`). `models`: (asset, object, its height in metres, how often)."""
    x, y, h, tall = spots
    rng = np.random.default_rng(len(x))
    own = colour_at(ground, x, y)
    tint = np.clip(own / np.median(own, 0), 0.45, 2.2) ** 0.8 * rng.uniform(0.72, 1.3, (len(x), 1)) * rng.uniform(0.88, 1.12, (len(x), 3))
    models = sorted(models, key=lambda m: m[1])  # scatter counts them by name
    trees = [grown(lakes, asset, thing, high, tone) for asset, thing, high, _ in models]
    at = lakes.kit.scatter(name, trees, np.stack([x, y, h - sink], -1), tall * rng.uniform(0.85, 1.3, len(x)), [m[3] for m in models], sway)
    colour = np.concatenate([tint, np.ones((len(x), 1))], 1).astype("f4")
    at.data.attributes.new("tint", "FLOAT_COLOR", "POINT").data.foreach_set("color", colour.ravel())
    return at


#: A southern forest: broad crowns of four kinds.
BUSH = (("island_tree_01", "island_tree_01_LOD1", 5.0, 5), ("island_tree_02", "island_tree_02_LOD1", 3.4, 3), ("tree_small_02", "tree_small_02_LOD1", 4.6, 4), ("jacaranda_tree", "jacaranda_tree_LOD1", 19.5, 3))
#: The same with the dark conifers that stand in it, for all that is far enough off.
MIXED = (*BUSH, ("pine_tree_01", "pine_tree_01_a_LOD1", None, 1), ("pine_tree_01", "pine_tree_01_c_LOD1", None, 1), ("fir_tree_01", "fir_tree_01_b_LOD1", None, 0.6))


def ashore(top, ground, metres, least=1500):
    """The treetops without the boats: what stands on less than `least` square metres of ground, or on none, is not land."""
    from scipy.ndimage import label

    parts, _ = label(ground > 0)
    big = np.bincount(parts.ravel()) * metres**2 >= least
    big[0] = False
    return np.where(big[parts], top, -4.0)


def air_tint(colour):
    """The sky's light a little less violet, as `colour`: the water shows it and nothing hides it there."""
    import bpy

    tree = bpy.context.scene.world.node_tree
    behind = tree.nodes["Background"].inputs[0]
    mix = tree.nodes.new("ShaderNodeMix")
    mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
    mix.inputs[0].default_value, mix.inputs[7].default_value = 1.0, (*colour, 1)
    tree.links.new(behind.links[0].from_socket, mix.inputs[6])
    tree.links.new(mix.outputs[2], behind)


def night_air(moon, moonlit=0.045):
    """The night's own light for the land and the water: air lit blue by a moon `moon` degrees to the right of the view, the
    same as camera.night_sky lays behind the land, so that still water mirrors the sky one sees."""
    import bpy

    lon, lat = np.meshgrid((np.arange(512) + 0.5) / 512 * 2 * np.pi - np.pi, (np.arange(256) + 0.5) / 256 * np.pi - np.pi / 2)
    x, y, z = np.cos(lon) * np.cos(lat), -np.sin(lon) * np.cos(lat), np.sin(lat)  # as Blender lays a round sky
    low = np.exp(-np.maximum(np.degrees(lat), 0) / 11)[..., None]
    side, up = np.radians(moon), np.radians(35)
    near = np.arccos(np.clip((x * np.sin(side) + y * np.cos(side)) * np.cos(up) + z * np.sin(up), -1, 1))[..., None]
    light = 0.62 * (1 + np.cos(near) ** 2) + 0.9 * np.exp(-((near / 0.6) ** 2))
    air = moonlit * light * (np.array((0.30, 1.0, 2.2)) * (1 - low) + np.array((0.46, 1.08, 1.75)) * 2.9 * low)
    image = bpy.data.images.new("night air", 512, 256, float_buffer=True)
    image.pixels.foreach_set(np.concatenate([air, np.ones_like(low)], -1).astype("f4").ravel())
    nodes = bpy.context.scene.world.node_tree.nodes
    photo = next(n for n in nodes if n.type == "TEX_ENVIRONMENT")
    photo.image = image
    next(n for n in nodes if n.type == "MAPPING").inputs["Rotation"].default_value = (0, 0, 0)
    nodes["Background"].inputs[1].default_value = 1.0
