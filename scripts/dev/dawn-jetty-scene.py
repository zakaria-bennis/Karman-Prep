"""The misty jetty: an old rowing boat tied to a plank jetty on a still Finnish lake, an hour after sunrise and in the blue and rose
dusk of a white night. The view looks north: in June the sun comes up there at the right and goes down at the left, both within
sight of the same jetty. The mist is not drawn here: the site lets it drift (src/lib/places/dawn-jetty/scene.ts).
Boat and jetty: lakes_boat.py. Scans and skies: Poly Haven, CC0 (public/places/dawn-jetty/CREDITS.md).

    scripts/dev/places/cloud.sh draw day dawn-jetty-day scripts/dev/dawn-jetty-scene.py 2560 1600 192      (and night)
    PLACE_DUSK=1 PLACE_MASK=<out>/dawn-jetty-day.exr.png scripts/dev/places/cloud.sh py scripts/dev/places/plate.py dawn-jetty <day.exr> <night.exr> 2.0 -0.6 31 <day> <night>

Beside the day's picture it writes a mask of the water: 0 what is no water, about a half where the water mirrors the boat, the jetty
or a stone, white where it mirrors only what is far off. The water itself is drawn as a perfect mirror; the site breaks it.
"""
import importlib
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy.ndimage import minimum_filter

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import camera  # noqa: E402
import lakes_boat as boats  # noqa: E402
import lakes_trees  # noqa: E402
import lakes_water as water  # noqa: E402
from lakes_bank import Bank  # noqa: E402

kit = lakes.kit
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 2.0, -0.6, 31.0
DARK = dict(left=((0.0, (0.8, 0.8, 0.8)), (0.03, (0.40, 0.30, 0.18)), (0.10, (0.06, 0.035, 0.012)), (0.2, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (0.12, (0.0035, 0.0040, 0.0030)), (1.0, (0.0035, 0.0045, 0.0042))))

# ---- the jetty goes out on the left, the boat lies on its right
near, posts, deck = boats.jetty((-5.15, 3.0), (-3.55, 14.6))
X, Y, TURN = -0.58, 10.1, 2.30
near += boats.rowing_boat(X, Y, TURN)
c, s = np.cos(TURN), np.sin(TURN)
tied = min(posts, key=lambda q: np.hypot(q[0] - (X + 2.3 * c), q[1] - (Y + 2.3 * s) - 1.2))
bow = np.array((X + 2.17 * c, Y + 2.17 * s, 0.60))
near += boats.rope(bow, tied - (0, 0, 0.12), 0.16)
near += boats.lashing(tied - (0, 0, 0.12), 0.075)

# ---- a lantern someone left by the last post
stand = deck(10.75, 0.50)
lamp = kit.grab("wooden_lantern_01", ["wooden_lantern_01", "wooden_lantern_01_door", "wooden_lantern_01_handle"])
for o, part in zip(lamp, ((0, 0, 0), (0.0625, -0.0891, 0.1713), (0, 0, 0.3529))):  # where each belongs in the scan
    bpy.context.scene.collection.objects.link(o)
    o.matrix_world = Matrix.Translation(stand + (0, 0, 0.026)) @ Matrix.Rotation(0.6, 4, "Z") @ Matrix.Translation(part) @ Matrix.Diagonal((*o.scale, 1))
lakes.tone(lamp, 0.62, 0.55)
near += lamp

# ---- stones the ice has pushed about
stones = lakes.stones("boulder_01", look=DARK) + lakes.stones("namaqualand_boulder_05", look=DARK)
for k, x, y, z, size, turn in ((0, 4.7, 12.4, -0.24, 1.15, 0.4), (0, 5.75, 12.9, -0.20, 0.62, 3.3), (0, 8.3, 18.5, -0.30, 1.40, 5.2)):
    near.append(lakes.place(stones[k % len(stones)], x, y, z, size, turn))

# ---- the woods: an islet, a point, and the far shore with a ridge behind it, each softer in the mist
close = lakes_trees.clothed(lakes.trees(1), 2, 1)
trees = lakes_trees.clothed(lakes.trees(2), 4, 2)
lakes.tone(close, 0.8, 0.8, (0.9, 1.0, 0.86))
lakes.tone(trees, 0.8, 0.8, (0.88, 1.0, 0.90))
for name, kinds, n, start, reach, x0, x1, high, size, seed, spread, bushes in (
    ("islet", close, 75, 238, 22, 62, 131, 2.2, 0.80, 3, 1.1, 260),
    ("point", close, 2600, 430, 150, -470, -92, 9.0, 0.95, 5, 1.1, 2600),
    ("far shore", trees, 9000, 980, 260, -800, 820, 22.0, 1.05, 7, 1.0, 5000),
    ("last ridge", trees, 16000, 2300, 700, -1800, 1800, 95.0, 1.1, 4, 0.8, 0),
):
    land = Bank(name, start, reach, x0, x1, high, seed)
    land.trees(kinds, n, size, spread, 0.0 if name == "islet" else 0.32)
    if bushes:
        land.brush(bushes)
        x, y, z = land.spots(int(bushes * 0.35), 1.0, -0.30, 6)  # stones along the water, washed bare
        size = np.clip(np.exp(land.r.normal(-0.1, 0.55, len(x))), 0.3, 3.0) * (0.55 + 0.45 * start / 430)
        kit.scatter(name + " stones", stones, np.stack([x, y, np.maximum(z, 0) - 0.2 * size], -1), size, [1] * len(stones), 0.3)
for m in bpy.data.materials:
    if m.name.endswith(" ground"):  # seen so flat, any shine would be a white line along the water
        lakes.Paint("", m).body.inputs["Specular IOR Level"].default_value = 0.0

lakes.deep(lakes.plain("floor", (0.05, 0.05, 0.04), look=DARK), 4000, -1.6)
water.still(EYE, HALF, 23, wind=0)
if light == "night":
    kit.sky("rosendal_park_sunset_puresky", 38, 2, 0.0, (1, 1, 1), 1.0)
    # the candle: a flame in the lantern, and its light on the planks
    flame = stand + (0, 0, 0.17)
    glow = bpy.data.lights.new("candle", "POINT")
    glow.energy, glow.color, glow.shadow_soft_size = float(os.environ.get("CANDLE", 1300)), (1.0, 0.50, 0.17), 0.03
    for o in lamp:  # its old glass would let no light through
        o.visible_shadow = False
    wick = boats.Timber("flame", lakes.Paint("flame").m, 1)
    wick.round([flame + (0, 0, z) for z in np.linspace(-0.018, 0.035, 8)], np.array([0.004, 0.011, 0.015, 0.016, 0.013, 0.009, 0.005, 0.001]), 10)
    body = lakes.Paint("", wick.material).body
    body.inputs["Emission Color"].default_value, body.inputs["Emission Strength"].default_value = (1, 0.50, 0.17, 1), 900
    near += [wick.build()]
    o = bpy.data.objects.new("candle", glow)
    o.location = flame
    bpy.context.scene.collection.objects.link(o)
else:
    kit.sky("belfast_sunset_puresky", -43, 7, 2.6, (1, 0.70, 0.46), 1.0)
scene = bpy.context.scene


def mask(path, w=1920, h=1200):
    """See above. A look at every point of the water: does what it mirrors stand near?"""
    co, faces, n = [], [], 0
    bpy.context.view_layer.update()
    for o in near:
        if o.type != "MESH":
            continue
        p = np.empty(len(o.data.vertices) * 3, "f4")
        o.data.vertices.foreach_get("co", p)
        m = np.array(o.matrix_world)
        co.append(p.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3])
        o.data.calc_loop_triangles()
        f = np.empty(len(o.data.loop_triangles) * 3, "i4")
        o.data.loop_triangles.foreach_get("vertices", f)
        faces.append(f.reshape(-1, 3) + n)
        n += len(co[-1])
    tree = BVHTree.FromPolygons(np.concatenate(co).tolist(), np.concatenate(faces).tolist(), all_triangles=True)
    t, a = np.tan(np.radians(HALF)), np.radians(PITCH)
    x, up = np.meshgrid(((np.arange(w) + 0.5) / w * 2 - 1) * t, (1 - (np.arange(h) + 0.5) / h * 2) * t * h / w)
    d = np.stack([x, np.cos(a) - np.sin(a) * up, np.sin(a) + np.cos(a) * up], -1)
    out, eye = np.zeros((h, w), "u1"), Vector((0, 0, EYE))
    for i in range(h):
        for j in range(w):
            q = d[i, j]
            if q[2] > -0.0015:
                continue
            far = EYE / -q[2]
            if far > 45:
                out[i, j] = 255
                continue
            if tree.ray_cast(eye, Vector(q), far * np.linalg.norm(q))[0] is not None:
                continue
            on = Vector((q[0] * far, q[1] * far, 1e-4))
            out[i, j] = 140 if tree.ray_cast(on, Vector((q[0], q[1], -q[2])), 60)[0] is not None else 255
    # a rope is two dots thin: what is no water counts one dot wider, or the ripples would break it up
    dry = minimum_filter(out, 3) == 0
    # the far shores lie lower than the horizon too: only the drawing itself says where the water ends
    high = camera.read(path[:-4])[1][..., 2]
    y, x = (np.arange(h) * high.shape[0] // h), (np.arange(w) * high.shape[1] // w)
    dry |= np.abs(high[y][:, x]) > 0.02
    Image.fromarray(np.where(dry, 0, out).astype("u1")).save(path)


def seen(p):
    """Where a point of the world falls on the picture, 0 to 1 from its left and from its top (scene.ts has the boat's)."""
    a = np.radians(PITCH)
    ahead, up = p[1] * np.cos(a) + (p[2] - EYE) * np.sin(a), (p[2] - EYE) * np.cos(a) - p[1] * np.sin(a)
    t = np.tan(np.radians(HALF))
    return round(float(0.5 + p[0] / ahead / t / 2), 4), round(float(0.5 - up / ahead / t / 2 * 1.6), 4)


for what, q in (("bow", (2.15, 0)), ("stern near", (-2.15, 0.45)), ("stern far", (-2.15, -0.45))):
    at = np.array((X + q[0] * c - q[1] * s, Y + q[0] * s + q[1] * c))
    print(what, "at the water", seen((*at, 0)), "at the rail", seen((*at, 0.6)), flush=True)
kit.render(*picture, EYE, PITCH, HALF)
if light == "day":
    mask(picture[0] + ".png")
lakes.memory()
