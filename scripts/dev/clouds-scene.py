"""The sea of clouds: Mount Shuksan and Mount Baker as measured (clouds-land.py), seen from the northeast, with
scanned rock on the steep ground and scanned snow lying where it can lie. The clouds are not in this picture:
they move, so the site draws them (src/lib/places/clouds/).

    python scripts/dev/clouds-land.py
    python scripts/dev/places/assets.py 4k marble_cliff_05 marble_cliff_01 snow_02 syferfontein_6d_clear_puresky
    python scripts/dev/clouds-scene.py day /tmp/day.exr 1920 1200 40
    python scripts/dev/clouds-scene.py night /tmp/night.exr 1920 1200 40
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

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 2450.0, -1.0, 25.0  # metres above the sea, degrees
AWAY, FROM, TURN = 6000.0, 38.0, 12.0  # the camera: how far from Shuksan, its bearing from there, how far it looks past it
SUN_LEFT, SUN_HIGH, MOON_HIGH = 96.0, 9.0, 22.0
HIDDEN = 1330.0  # the clouds cover everything below this
fine = float(os.environ.get("FINE", "1"))  # 2 for a quick look: half as many places each way

kit.start()
LAND = {}
for name in ("near", "far", "wide"):
    LAND[name] = np.load(f"{kit.ASSETS}/clouds/{name}.npy"), json.load(open(f"{kit.ASSETS}/clouds/{name}.json"))
a = math.radians(FROM)
CX, CY, B = AWAY * math.sin(a), AWAY * math.cos(a), a + math.pi + math.radians(TURN)


def ground(name, x, y):
    """How high the land is, right of and ahead of the camera, less what the curve of the earth hides."""
    z, at = LAND[name]
    e, n = CX + y * math.sin(B) + x * math.cos(B), CY + y * math.cos(B) - x * math.sin(B)
    return map_coordinates(z, [(at["north"] - n) / at["step"], (e - at["east"]) / at["step"]], order=3, mode="nearest", prefilter=False) - (x * x + y * y) / 14.9e6


def scan(asset, kind):
    folder = f"{kit.ASSETS}/{asset}/textures/"
    return folder + next(f for f in os.listdir(folder) if f"_{kind}_" in f)


def relief(asset):
    img = bpy.data.images.load(scan(asset, "disp"))  # Pillow would drop half of its sixteen bits
    n = img.size[0]
    h = np.array(img.pixels[:], "f4").reshape(n, n, -1)[::-1, :, 0].reshape(2048, n // 2048, 2048, -1).mean((1, 3))
    lo, hi = np.percentile(h, [1, 99])
    return np.clip((h - lo) / (hi - lo), -0.2, 1.2) - 0.5


def laid(h, p, n, wide):
    """A scanned relief laid on the land from its three sides, `wide` metres to a repeat."""
    w = np.abs(n) ** 4
    w /= w.sum(-1, keepdims=True)
    k = 2048 / wide
    side = lambda u, v: map_coordinates(h, [-v * k % 2048, u * k % 2048], order=1, mode="wrap")
    return side(p[..., 1], p[..., 2]) * w[..., 0] + side(p[..., 0], p[..., 2]) * w[..., 1] + side(p[..., 0], p[..., 1]) * w[..., 2]


def facing(p):
    n = np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0))
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def mountains(name, start, end, step, cols, detail):
    y = start * np.exp(np.arange(0, math.log(end / start), step * fine))
    u = np.linspace(-1, 1, int(cols / fine)) * math.tan(math.radians(HALF + 2.5))
    Y, U = np.meshgrid(y, u, indexing="ij")
    p = np.stack([U * Y, Y, ground(name, U * Y, Y)], -1).astype("f4")
    n = facing(p)
    px = 1 / fine
    broad = facing(np.stack([p[..., 0], p[..., 1], gaussian_filter(p[..., 2], 5 * px)], -1))[..., 2]
    if detail:
        # rock breaks the same way at every size, so the scans are laid larger than life, one inside another
        rock = 15 * laid(COARSE, p, n, 260) + 7 * laid(FACES, p, n, 95) + 2.4 * laid(COARSE, p, n, 41)
        rock *= np.clip((1.02 - broad) / 0.3, 0.15, 1)
        drift = 1.1 * laid(SNOW, p, n, 170) + 0.5 * laid(SNOW, p, n, 60)
    else:
        rock = (24 * laid(COARSE, p, n, 700) + 14 * laid(FACES, p, n, 300)) * np.clip((1.0 - broad) / 0.25, 0.22, 1)
        drift = 5 * laid(SNOW, p, n, 640) + 2.5 * laid(SNOW, p, n, 230)
    # snow fills the hollows and lies on the ledges; the steeper it is, the less stays
    lie = np.interp(broad, [0.45, 0.62, 0.74, 0.86], [-9, -2.8, 0.6, 3]) * (1 if detail else 1.6)
    patch = gaussian_filter(kit.rng.normal(size=rock.shape), 26 * px)
    lie += (1.3 if detail else 0.8) * patch / patch.std()
    snow = gaussian_filter(rock, (4.5 if detail else 2.5) * px) + lie + drift
    soft = 0.5 if detail else 2
    much = 1 / (1 + np.exp(np.clip((rock - snow) / soft * 2, -30, 30)))
    p = p + n * np.maximum(rock, snow)[..., None]
    rows, cols = p.shape[:2]
    i = np.arange(rows * cols).reshape(rows, cols)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    top = p[..., 2].ravel()
    # a low ridge right of the camera would only just break the clouds, now and then: leave it out
    stray = (p[..., 0] > -300) & (p[..., 1] < 4300)
    faces = faces[(top[faces].max(1) > HIDDEN) & ~stray.ravel()[faces].any(1)]
    kept, faces = np.unique(faces, return_inverse=True)
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(kept))
    m.vertices.foreach_set("co", p.reshape(-1, 3)[kept].astype("f4").ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.ravel().astype("i4"))
    m.polygons.add(faces.size // 4)
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
    m.attributes.new("snow", "FLOAT", "POINT").data.foreach_set("value", much.ravel()[kept].astype("f4"))
    m.update()
    m.shade_smooth()
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    print(name, len(kept), "places", flush=True)
    return o


def surface(name, wide):
    """Scanned rock and snow, mixed by where the snow lies."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    body = nodes["Principled BSDF"]
    where = nodes.new("ShaderNodeNewGeometry")

    def photo(asset, kind, metres):
        size, img = nodes.new("ShaderNodeMapping"), nodes.new("ShaderNodeTexImage")
        size.inputs["Scale"].default_value = (1 / metres,) * 3
        img.image = bpy.data.images.load(scan(asset, kind), check_existing=True)
        img.projection, img.projection_blend = "BOX", 0.3
        link(where.outputs["Position"], size.inputs[0])
        link(size.outputs[0], img.inputs[0])
        return img.outputs[0]

    def mix(a, b, how, kind="MIX"):
        node = nodes.new("ShaderNodeMix")
        node.data_type, node.blend_type = "RGBA", kind
        for socket, v in ((node.inputs[0], how), (node.inputs[6], a), (node.inputs[7], b)):
            link(v, socket) if isinstance(v, bpy.types.NodeSocket) else setattr(socket, "default_value", v)
        return node.outputs[2]

    def tone(c, colour, value):
        node = nodes.new("ShaderNodeHueSaturation")
        node.inputs["Saturation"].default_value, node.inputs["Value"].default_value = colour, value
        link(c, node.inputs["Color"])
        return node.outputs[0]

    stone = mix(photo("marble_cliff_05", "diff", wide), photo("marble_cliff_01", "diff", wide * 2.7), 0.45)
    stone = mix(tone(stone, 0.42, 0.46), (0.86, 0.95, 1.0, 1), 1.0, "MULTIPLY")
    much = nodes.new("ShaderNodeAttribute")
    much.attribute_name = "snow"
    white = mix(tone(photo("snow_02", "diff", 60), 0.3, 1.6), (0.86, 0.89, 0.93, 1), 0.7)
    link(mix(stone, white, much.outputs["Fac"]), body.inputs["Base Color"])
    body.inputs["Roughness"].default_value = 0.75
    body.inputs["Specular IOR Level"].default_value = 0.2
    return mat


COARSE, FACES, SNOW = relief("marble_cliff_01"), relief("marble_cliff_05"), relief("snow_02")
mountains("near", 2600, 10800, 0.00055, 2100, True).data.materials.append(surface("close", 95))
distant = surface("distant", 300)
mountains("far", 10800, 27000, 0.0009, 2100, False).data.materials.append(distant)
mountains("wide", 27000, 60000, 0.002, 1700, False).data.materials.append(distant)

if light == "night":
    kit.sky("syferfontein_6d_clear_puresky", SUN_LEFT, MOON_HIGH, 1.2, (0.62, 0.76, 1), 0.2)
else:
    kit.sky("syferfontein_6d_clear_puresky", SUN_LEFT, SUN_HIGH, 5.5, (1, 0.74, 0.46))
kit.render(out, width, height, samples, EYE, PITCH, HALF)
