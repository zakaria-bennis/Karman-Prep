"""The forest: scanned firs and pines (Poly Haven, CC0) on real mountains near Snoqualmie, Washington (public
elevation data). The worked example for scripts/dev/places/.

    curl -s https://elevation-tiles-prod.s3.amazonaws.com/skadi/N47/N47W122.hgt.gz | gunzip > $PLACE_ASSETS/N47W122.hgt
    python scripts/dev/places/assets.py 2k fir_tree_01 pine_tree_01 fir_sapling_medium fern_02 forest_floor
    python scripts/dev/places/assets.py 2k kloppenheim_06_puresky qwantani_moonrise_puresky
    python scripts/dev/forest-scene.py day /tmp/day.exr 2200 1375 128
    python scripts/dev/forest-scene.py night /tmp/night.exr 2200 1375 128
    python scripts/dev/forest-scene.py edges /tmp/edges.exr 2200 1375 64     (how much of each dot is a near tree)
    PLACE_MASK=/tmp/edges.png python scripts/dev/places/plate.py forest /tmp/day.exr /tmp/night.exr 33 -3.5 25 1.3 1.15
    python scripts/dev/woods-pack.py forest 89 148
Each of the two lights takes about half an hour on four cores. Look at 960 x 600 with 32 samples first. Nothing is smoothed afterwards: that turned the needles to feathers.
"""
import math
import os
import sys

import bpy
import bmesh  # only there once bpy is
import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, median_filter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 33.0, -3.5, 25.0
CLOUD = 0.9  # how much cloud the night has
kit.start()

# the land: where the camera stands in the tile (row, column) and its bearing
LAND = gaussian_filter(np.fromfile(f"{kit.ASSETS}/N47W122.hgt", ">i2").reshape(3601, 3601).astype("f4"), 0.8)
ROW, COL, BEARING = 2661, 2336, 4.74
EAST, NORTH = 30.9 * math.cos(math.radians(47.5)), 30.9


def ground(x, y):
    e = math.sin(BEARING) * y + math.cos(BEARING) * x
    n = math.cos(BEARING) * y - math.sin(BEARING) * x
    # the hillside at the camera's feet stands a little higher than it does there, most on the left, to carry the front trees
    lift = (10 + 14 * np.clip(-np.asarray(x, float) / 25, 0, 1)) * np.interp(np.asarray(y, float), [-60, 110, 180, 300], [1, 1, 0.45, 0])
    return map_coordinates(LAND, [ROW - n / NORTH, COL + e / EAST], order=3, mode="nearest", prefilter=False) - LAND[ROW, COL] + lift


ahead, across = np.meshgrid(np.concatenate([np.linspace(-60, 400, 60), np.geomspace(410, 24000, 300)]), np.linspace(-1, 1, 320), indexing="ij")
side = across * (np.abs(ahead) * 0.75 + 120)
i = np.arange(ahead.size).reshape(ahead.shape)
faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
land = kit.mesh("land", np.stack([side, ahead, ground(side, ahead)], -1).reshape(-1, 3), faces)
soil = bpy.data.materials.new("soil")
soil.use_nodes = True
soil.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1
soil.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0  # or low sun turns it white
t = soil.node_tree
where, scale, photo, dark = (t.nodes.new("ShaderNode" + n) for n in ("TexCoord", "Mapping", "TexImage", "HueSaturation"))
photo.image = bpy.data.images.load(f"{kit.ASSETS}/forest_floor/textures/forest_floor_diff_2k.jpg")
scale.inputs["Scale"].default_value = [1 / 2.14] * 3  # the scan is 2.14 m across
dark.inputs["Value"].default_value, dark.inputs["Saturation"].default_value = 0.2, 0.7
t.links.new(where.outputs["Object"], scale.inputs[0])
t.links.new(scale.outputs[0], photo.inputs[0])
t.links.new(photo.outputs[0], dark.inputs["Color"])
t.links.new(dark.outputs[0], t.nodes["Principled BSDF"].inputs["Base Color"])
land.data.materials.append(soil)
# beyond the front trees it only shows between crowns: undergrowth in shade
under = bpy.data.materials.new("under")
under.use_nodes = True
for key, value in (("Base Color", (0.022, 0.03, 0.016, 1)), ("Roughness", 1), ("Specular IOR Level", 0)):
    under.node_tree.nodes["Principled BSDF"].inputs[key].default_value = value
land.data.materials.append(under)
land.data.polygons.foreach_set("material_index", (ahead[:-1, :-1].ravel() > 190).astype("i4"))

clump = gaussian_filter(kit.rng.normal(size=(512, 512)), 6, mode="wrap")
clump /= clump.std()


def grow(name, trees, weights, start, end, apart, low, high, bald=0.5, roof=None, tall=19):
    """Trees from `start` to `end` metres away, where the camera can see them."""
    rows = [np.stack([x := np.arange(-(y * 0.62 + 40), y * 0.62 + 40, apart), np.full(len(x), y)], -1) for y in np.arange(start, end, apart)]
    p = np.concatenate(rows)
    p += kit.rng.uniform(-0.5, 0.5, p.shape) * apart
    thick = map_coordinates(clump, [p[:, 1] / 22 % 512, p[:, 0] / 22 % 512], order=1, mode="wrap")
    keep = kit.rng.uniform(size=len(p)) < np.clip(0.93 + 0.22 * np.minimum(thick + 0.9, 0), bald, 1)
    p, thick = p[keep], thick[keep]
    z = ground(p[:, 0], p[:, 1])
    seen = np.ones(len(p), bool)
    for k in np.linspace(0.03, 0.97, 28):  # is a ridge in front?
        seen &= EYE + (z + 34 - EYE) * k > ground(p[:, 0] * k, p[:, 1] * k) - 2
    p, z, thick = p[seen], z[seen], thick[seen]
    size = kit.rng.normal((low + high) / 2, (high - low) / 3.2, len(p)) * (1 + 0.1 * np.clip(thick, -1.5, 1.5))
    size = np.clip(size, low * 0.6, high * 1.15)
    if roof:  # nothing here may stand taller in the picture than this
        fits = np.degrees(np.arctan2(z + tall * size - EYE, p[:, 1])) < roof(np.degrees(np.arctan2(p[:, 0], p[:, 1])))
        p, z, size = p[fits], z[fits], size[fits]
    kit.scatter(name, trees, np.stack([p[:, 0], p[:, 1], z - 0.02 * tall], -1), size, weights)


def trees(level):
    return [t for kind in ("fir", "pine") for t in kit.grab(f"{kind}_tree_01", [f"{kind}_tree_01_{k}_LOD{level}" for k in "abc"])]


def bare(objects):
    """The same scanned trees, dead: every needle gone, the wood and its dead branches left."""
    for o in objects:
        needles = [i for i, m in enumerate(o.data.materials) if m and "twig" in m.name]
        b = bmesh.new()
        b.from_mesh(o.data)
        bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index in needles], context="FACES")
        b.to_mesh(o.data)
        b.free()
    return objects


def deepen(share, colour):
    """Takes the needles down to a deep green, each tree its own shade of it."""
    for m in bpy.data.materials:
        if not (m.use_nodes and "twig" in m.name):
            continue
        t = m.node_tree
        photo = next(n for n in t.nodes if n.type == "TEX_IMAGE" and "diff" in n.image.name)
        ends = [link.to_socket for link in photo.outputs[0].links]
        own, less, tint = t.nodes.new("ShaderNodeObjectInfo"), t.nodes.new("ShaderNodeHueSaturation"), t.nodes.new("ShaderNodeMix")
        value = t.nodes.new("ShaderNodeMapRange")
        value.inputs[3].default_value, value.inputs[4].default_value = 0.72, 1.25
        t.links.new(own.outputs["Random"], value.inputs[0])
        t.links.new(value.outputs[0], less.inputs["Value"])
        less.inputs["Saturation"].default_value = share
        tint.data_type, tint.blend_type = "RGBA", "MULTIPLY"
        tint.inputs[0].default_value = 1
        a, b = [i for i in tint.inputs if i.type == "RGBA"][:2]
        b.default_value = (*(np.array(colour) * ([0.88, 1.0, 0.86] if "pine" in m.name else [1, 1, 1])), 1)
        t.links.new(photo.outputs[0], less.inputs["Color"])
        t.links.new(less.outputs[0], a)
        for end in ends:
            t.links.new(next(o for o in tint.outputs if o.type == "RGBA"), end)


# the front: tall at both sides, low in the middle, where the cards and a phone's picture are
close = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD0" for k in "abc"]) + kit.grab("pine_tree_01", ["pine_tree_01_a_LOD1"])
young = kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD0" for k in "abc"])
dead = bare(kit.grab("fir_tree_01", ["fir_tree_01_a_LOD1", "fir_tree_01_b_LOD1"]) + kit.grab("pine_tree_01", ["pine_tree_01_c_LOD2"]))
TALL = [19.0, 14.1, 14.5, 20.4, 8.9, 7.9, 5.9, 19.0, 14.1, 17.6]
# degrees right of the middle, metres away, how high its top stands in the picture (degrees), which, size
FRONT = [
    (-25.2, 47, 3.2, 0, 1.25), (-21.6, 58, -1.6, 3, 1.15), (-23.6, 72, 0.4, 7, 1.2), (-18.4, 50, -5.6, 1, 1.2),
    (-16.0, 74, -3.4, 0, 1.15), (-13.2, 60, -8.6, 2, 1.1), (-11.2, 86, -5.9, 9, 1.05), (-9.0, 66, -11.2, 4, 1.3),
    (-6.4, 78, -9.8, 1, 1.0), (-3.6, 62, -13.2, 5, 1.3), (-1.0, 88, -10.9, 2, 1.0), (1.8, 70, -12.6, 4, 1.2),
    (4.4, 92, -9.6, 0, 1.0), (7.0, 64, -11.6, 1, 1.05), (9.4, 80, -7.4, 8, 1.1), (11.6, 68, -8.8, 2, 1.1),
    (14.2, 76, -4.6, 0, 1.2), (16.6, 54, -7.8, 1, 1.15), (18.8, 66, -1.8, 3, 1.2), (21.6, 50, -3.6, 0, 1.15),
    (24.6, 60, 2.2, 0, 1.3), (26.6, 45, -0.4, 1, 1.25), (-27.2, 60, -2.0, 1, 1.2), (20.4, 84, -3.0, 7, 1.1),
]
# and behind those a lower rank that closes the gaps between their trunks
more = np.sort(kit.rng.uniform(-28, 28, 64))
FRONT += [(a, kit.rng.uniform(78, 128), np.interp(abs(a), [0, 8, 16, 28], [-12.6, -11, -8, -5.5]) - kit.rng.uniform(0, 4.5),
           int(kit.rng.choice([0, 1, 2, 4, 5, 6, 8], p=[0.26, 0.24, 0.2, 0.1, 0.08, 0.06, 0.06])), kit.rng.uniform(0.85, 1.3)) for a in more]
front = np.array(FRONT)
x, y = front[:, 1] * np.tan(np.radians(front[:, 0])), front[:, 1]
which = front[:, 3].astype(int)
top = EYE + np.hypot(x, y) * np.tan(np.radians(front[:, 2]))
everyone = close + young + dead
foot = ground(x, y) - 0.3


def fitting(k):
    """The tree asked for if it reaches from the ground to where its top should be, or else the next like it."""
    kin = [0, 1, 2, 3] if which[k] < 4 else [4, 5, 6, 1, 2] if which[k] < 7 else [7, 8, 9]
    for one in [which[k], *kin]:
        size = (top[k] - foot[k]) / TALL[one]
        if (0.5 if 4 <= one < 7 else 0.78) <= size <= (1.7 if one == which[k] else 1.45):
            return one, size
    best = min(kin, key=lambda one: abs(math.log(max(top[k] - foot[k], 1) / TALL[one])))
    return best, float(np.clip((top[k] - foot[k]) / TALL[best], 0.5, 1.5))


for k in range(len(front)):
    one, size = fitting(k)
    kit.scatter(f"front{k}", [everyone[one]], [(x[k], y[k], foot[k])], np.array([size]), [1], 0.02)


def roof(right):
    return np.interp(np.abs(right), [0, 7, 14, 22, 28], [-12.5, -11, -7.5, -4, -2])


grow("near", close[:3] + young + dead[:1], [3, 3, 3, 1, 1, 1, 0.5], 34, 150, 5.4, 0.8, 1.35, roof=roof)
grow("floor", young, [1, 1, 1], 55, 190, 3.4, 0.35, 0.85, 0.8, roof, 8)
grow("ferns", kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), [1] * 4, 45, 150, 1.0, 0.8, 1.6, 0.8, roof, 0.5)
mix = [3, 3, 3, 1, 1, 1]
if light == "edges":
    grow = lambda *_, **__: None  # only the near trees matter  # noqa: E731
second = trees(1) + dead[:1]
grow("second", second, mix + [0.25], 150, 250, 6.0, 0.8, 1.9, roof=lambda right: roof(right) + 2)
grow("middle", second, mix + [0.25], 250, 520, 6.0, 0.8, 1.9)
far = trees(2)
grow("far", far, mix, 520, 2600, 6.6, 0.9, 2.0)
grow("farther", far, mix, 2600, 5200, 9.5, 1.3, 2.3, 0.45)
grow("farthest", far, mix, 5200, 9500, 13, 1.7, 2.7, 0.8)
grow("horizon", far, mix, 9500, 23000, 24, 2.6, 4.0, 1)
deepen(0.74, (0.80, 0.82, 0.80))


def moonlit_sky():
    """A clear moonlit sky without its blurred stars (sharp ones are drawn live), and in it the day picture's own
    clouds, thin and grey: day turns to night and back without a cloud changing its shape."""
    def photo(name):
        img = bpy.data.images.load(f"{kit.ASSETS}/{name}/{name}.hdr")
        w, h = img.size
        a = np.array(img.pixels[:], "f4").reshape(h, w, 4)[..., :3]
        return np.roll(a, w // 2 - np.unravel_index(a.sum(-1).argmax(), (h, w))[1], 1)

    clear, day = photo("qwantani_moonrise_puresky"), photo("kloppenheim_06_puresky")
    h, w = clear.shape[:2]
    blocks = np.percentile(clear.reshape(h // 16, 16, w // 16, 16, 3), 30, axis=(1, 3))
    blocks = np.stack([median_filter(blocks[..., k], 3, mode="wrap") for k in range(3)], -1)
    clear = gaussian_filter(blocks.repeat(16, 0).repeat(16, 1), (12, 12, 0), mode="wrap")
    red = np.clip((day[..., 0] / day[..., 2] - 0.55) / 0.55, 0, 1)  # blue sky is 0, cloud is 1
    bright = day.mean(-1) / gaussian_filter(day.mean(-1), 60)
    cloud = red**1.5 * np.clip(bright - 0.45, 0, 1.6)
    right = (np.arange(w) - w / 2) / w * 360  # degrees right of the moon; the picture is 59 to 109
    cloud *= np.interp(right, [0, 59, 84, 109, 180], [CLOUD, CLOUD, 0.75 * CLOUD, 0.5 * CLOUD, 0.3 * CLOUD])
    sky = clear + cloud[..., None] * np.median(clear[int(h * 0.52) : int(h * 0.6)]) * np.array([0.84, 0.96, 1.0])
    os.makedirs(f"{kit.ASSETS}/forest_night", exist_ok=True)
    img = bpy.data.images.new("forest_night", w, h, float_buffer=True)
    img.pixels.foreach_set(np.concatenate([sky, np.ones((h, w, 1))], -1).astype("f4").ravel())
    img.file_format, img.filepath_raw = "HDR", f"{kit.ASSETS}/forest_night/forest_night.hdr"
    img.save()
    return "forest_night"


def render(samples):
    """As kit.render, but sharper, and with nothing smoothed: grain is truer than feathers."""
    scene = bpy.context.scene

    def settings(*_):
        c = scene.cycles
        if light == "edges":
            c.max_bounces = 0
        c.use_denoising, c.adaptive_threshold, c.filter_width, c.transparent_max_bounces = False, 0.008, 1.15, 24

    bpy.app.handlers.render_init.append(settings)
    kit.render(out, width, height, samples, EYE, PITCH, HALF)


def aim(left, high):
    """Turns the lamp a little further round than the sky's own sun or moon, so that it rakes the treetops."""
    lamp = bpy.data.objects["sun"]
    lamp.rotation_euler = (math.radians(90 - high), 0, math.radians(left) + math.pi)


if light == "night":
    kit.sky(moonlit_sky(), 84, 24, 10, (0.66, 0.80, 1), 0.13)
    aim(74, 30)
else:
    kit.sky("kloppenheim_06_puresky", 84, 24, 13, (1, 0.78, 0.52))
    aim(102, 21)
if light == "edges":
    scene = bpy.context.scene
    scene.view_layers[0].use_pass_mist = True
    scene.world.mist_settings.start, scene.world.mist_settings.depth, scene.world.mist_settings.falloff = 200, 1, "LINEAR"
render(samples)
if light == "edges":
    channels = {k: v.pixels for part in OpenEXR.File(out).parts for k, v in part.channels.items()}
    beyond = next(v for k, v in channels.items() if "Mist" in k)
    Image.fromarray((np.clip(1 - beyond, 0, 1) * 255 + 0.5).astype("u1")).save(os.path.splitext(out)[0] + ".png")
