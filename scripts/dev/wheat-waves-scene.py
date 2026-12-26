"""The wheat hills of the Palouse in July, half green and half gold, from a hill south-east of Steptoe Butte, Washington. The
hills are the laser survey's, the fields and how ripe they are what a satellite saw on July 12, 2024; the wheat is grown in code.

    python scripts/dev/places/assets.py 1k island_tree_01 island_tree_02 island_tree_03 tree_small_02 jacaranda_tree
    python scripts/dev/places/assets.py 2k leafy_grass
    python scripts/dev/places/assets.py 16k <the two skies named below>
    python scripts/dev/wheat-waves-scene.py day /tmp/day.exr 2560 1600 192      (then night)
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
wheat = importlib.import_module("meadows-wheat")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 3.0, -5.0, 20.0
kit.start()
land = m.Truth(46.97028, -117.18085, 303.9, ["11/T/MN/2024/7/S2A_11TMN_20240712_0_L2A"], 24000)
land.sharpen(["WA_6County_A24"], 11, (-2600, 2600, -60, 7000), 2.0)
broad, blot, small, tiny = m.soft(60, 4), m.soft(9, 6), m.soft(5, 7), m.soft(2, 8)
BASE = float(land(np.array([0.0]), np.array([0.0]))[0])


def ground(x, y):
    return land(x, y) - BASE


# ---- the fields: one picture of their colour, for the ground far off and for the wheat that stands on it near by
BOX, STEP = (-2300.0, 2300.0, 0.0, 6600.0), 2.0
x, y = np.meshgrid(np.arange(BOX[0], BOX[1], STEP) + STEP / 2, np.arange(BOX[2], BOX[3], STEP) + STEP / 2)
wobble = m.over(tiny, x, y, 210) * 3.0, m.over(tiny, y + 77, x, 230) * 3.0
seen = land.colour(x + wobble[0], y + wobble[1]).astype("f4")
# a satellite's dot is ten metres: fields get their sharp edges back by sorting its colours, each sort with one clean border
few = seen[::7, ::7].reshape(-1, 3)
sorts = few[np.random.default_rng(3).choice(len(few), 9, replace=False)]
for _ in range(14):
    near = ((few[:, None] - sorts[None]) ** 2).sum(-1).argmin(1)
    sorts = np.stack([few[near == k].mean(0) if (near == k).any() else sorts[k] for k in range(9)])
kind = np.stack([((seen - s) ** 2).sum(-1) for s in sorts]).argmin(0)
kind = np.stack([gaussian_filter((kind == k).astype("f4"), 2.6) for k in range(9)]).argmax(0)
crisp = np.zeros_like(seen)
for k in range(9):
    here = (kind == k).astype("f4")
    share = np.maximum(gaussian_filter(here, 9), 1e-3)
    crisp += here[..., None] * np.stack([gaussian_filter(seen[..., i] * here, 9) / share for i in range(3)], -1)
seen = 0.35 * seen + 0.65 * crisp
red, green, blue = np.moveaxis(seen, -1, 0)
lum = seen @ np.array([0.3, 0.6, 0.1])
ripe = np.clip(0.27 + (red - green * 0.88) / (red + green) * 5.2, 0, 1)  # 0 green, 1 straw
z = ground(x, y)
crest = np.clip(-(gaussian_filter(z, 30 / STEP) - z) * -0.16, -1, 1)
ripe = np.clip(ripe + 0.30 * crest + 0.10 * m.over(blot, x, y, 460) + 0.06 * m.over(small, x, y, 120), 0, 1)
# the field at our feet ripens first: gold and lime, up to its border along the brow of the hill
edge = 196 + 0.12 * x + 9 * m.over(small, x, y, 420)
ripe = np.clip(ripe + (0.50 + 0.05 * m.over(blot, x, y, 330)) * np.clip((edge - y) / 5 + 0.5, 0, 1) * (np.abs(x) < 420), 0, 1 - 0.24 * (y < edge))
GREEN, LIME, GOLD, PALE = (np.array(c) for c in ((0.052, 0.088, 0.034), (0.125, 0.148, 0.056), (0.330, 0.298, 0.200), (0.450, 0.412, 0.305)))
STOPS = np.array([0.0, 0.40, 0.72, 1.0])
tint = np.stack([np.interp(ripe, STOPS, [c[i] for c in (GREEN, LIME, GOLD, PALE)]) for i in range(3)], -1)
tint *= np.clip(lum / np.maximum(gaussian_filter(lum, 120), 1e-3), 0.6, 1.5)[..., None] ** 0.8  # what is darker or paler there, stays so
# the way the machines went: rounds that follow the hill, eleven metres each, every third one with the wheels of the sprayer
low = gaussian_filter(z, 130 / STEP)
rounds = math.cos(0.13) * (x - 2) - math.sin(0.13) * (y - 30) + low * 0.8 + 9 * m.over(broad, x, y, 2600)
rounds -= rounds[15, 1151]  # the wheels come by close on the right
rounds += 12.0 * (y > 196 + 0.12 * x + 9 * m.over(small, x, y, 420))  # another field, another round
strip = np.floor(rounds / 11.0)
tone = np.random.default_rng(9).normal(0, 0.035, 4096)[(strip.astype(int) + kind * 311) % 4096]
seam = np.clip(1 - np.abs(rounds / 11.0 - np.round(rounds / 11.0)) * 11 / 1.3, 0, 1)
tint *= (1 + tone - 0.10 * seam + 0.05 * m.over(tiny, x, y, 60) + 0.05 * m.over(small, x, y, 260))[..., None]
crop = (lum < 0.150) & (np.abs(red / np.maximum(green, 1e-3) - 0.9) < 0.42)  # not the road, the farm yard or bare earth
crop = gaussian_filter((crop | (y < 1400)).astype("f4"), 1.5)
soil = np.clip(seen * [0.92, 0.95, 0.85], 0, 0.5)
shown = np.clip(crop[..., None] * tint + (1 - crop[..., None]) * soil, 0.004, 0.8)


def picture(name, a, wide):
    """A picture on the ground in the material `p`, laid over `wide` (left, right, near, far)."""
    import OpenEXR

    file = f"{kit.ASSETS}/truth/wheat-{name}.exr"
    a = a if a.ndim == 3 else np.repeat(a[..., None], 3, -1)
    OpenEXR.File({"type": OpenEXR.scanlineimage}, {"RGB": np.ascontiguousarray(a[::-1], "f2")}).write(file)

    def lay(p):
        place = p.node("ShaderNodeMapping", p.node("ShaderNodeNewGeometry").outputs["Position"])
        place.inputs["Scale"].default_value = (1 / (wide[1] - wide[0]), 1 / (wide[3] - wide[2]), 0)
        place.inputs["Location"].default_value = (-wide[0] / (wide[1] - wide[0]), -wide[2] / (wide[3] - wide[2]), 0)
        n = p.picture(file, place.outputs[0])
        n.image.colorspace_settings.name, n.extension, n.interpolation = "Linear Rec.709", "EXTEND", "Linear"
        return n.outputs[0]

    return lay


fields = picture("fields", shown, BOX)
np.savez(f"{kit.ASSETS}/truth/wheat-crop.npz", crop=crop.astype("f2"), z=z.astype("f4"), at=np.array([BOX[0], BOX[2], STEP]))  # for wheat-waves-mask.py
# the wheels' own lines, fine enough for the near hill: two bare tracks, never quite straight
FINE = (-420.0, 420.0, 0.0, 1000.0)
fx, fy = np.meshgrid(np.arange(FINE[0], FINE[1], 0.30) + 0.15, np.arange(FINE[2], FINE[3], 0.30) + 0.15)
at = [(fy - BOX[2]) / STEP - 0.5, (fx - BOX[0]) / STEP - 0.5]
round_ = map_coordinates(rounds, at, order=1) + 0.16 * m.over(blot, fx, fy, 800)
off = np.abs(round_ / 33.0 - np.round(round_ / 33.0)) * 33.0
wheel = np.clip(1.35 - np.abs(off - 0.95) / 0.42, 0, 1) * (fy > 36)  # the brow in front was sown across them
tracks = picture("tracks", wheel.astype("f4"), FINE)
np.savez(f"{kit.ASSETS}/truth/wheat-tracks.npz", wheel=wheel.astype("f2"), at=np.array([FINE[0], FINE[2], 0.30]))

if os.environ.get("PLACE_MAPS"):  # look at the fields from above, without drawing
    from PIL import Image

    Image.fromarray((np.clip(shown[::-3, ::3] * 2, 0, 1) ** (1 / 2.2) * 255).astype("u1")).save("/tmp/w/fields.jpg")
    Image.fromarray((np.clip(wheel[::-4, ::4], 0, 1) * 255).astype("u1")).save("/tmp/w/tracks.jpg")
    sys.exit()
ahead, across = np.meshgrid(np.concatenate([np.geomspace(1.5, 1200, 1100), np.geomspace(1203, 7000, 1500), np.geomspace(7020, 23500, 300)]), np.linspace(-1, 1, 1500), indexing="ij")
side = across * (ahead * math.tan(math.radians(HALF)) * 1.07 + 12)
turf = m.sheet("land", side, ahead, ground(side, ahead), [("on", np.clip((ahead - 700) / 500, 0, 1))])
p = m.Paint("land")
where = p.node("ShaderNodeNewGeometry").outputs["Position"]
_, yy, _ = p.node("ShaderNodeSeparateXYZ", where).outputs
rough = p.sum("ADD", p.sum("MULTIPLY", p.relief("leafy_grass", 9, 0.4), 0.45), p.sum("MULTIPLY", p.relief("leafy_grass", 41, 1.1), 0.55))
c = p.mix(1.0, fields(p), p.ramp(rough, (0.3, 0.60), (0.7, 0.98)), "MULTIPLY")
c = p.mix(p.number("on"), p.mix(1.0, c, (0.30, 0.26, 0.24, 1), "MULTIPLY"), c)  # between the stalks it is dark
beyond = p.tone(p.seen(land), 0.5, 1.0, 0.9)
p.put(p.mix(p.ramp(p.sum("DIVIDE", yy, 20000.0), (BOX[3] * 0.93 / 2e4, 0.0), (BOX[3] * 0.99 / 2e4, 1.0)), c, beyond), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.08
bump = p.node("ShaderNodeBump", 0.5)
bump.inputs["Distance"].default_value = 0.6
p.put(rough, bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- the wheat
p = m.Paint("wheat")
own, up, part = p.number("own"), p.number("up"), p.number("part")
c = fields(p)
c = p.tone(c, p.sum("ADD", 0.5, p.sum("MULTIPLY", p.sum("SUBTRACT", own, 0.5), 0.05)), 1.0, p.sum("ADD", 0.72, p.sum("MULTIPLY", own, 0.62)))
c = p.mix(1.0, c, p.ramp(up, (0.25, 0.22), (0.85, 0.85)), "MULTIPLY")
r, g, _ = p.node("ShaderNodeSeparateColor", fields(p)).outputs
gold = p.ramp(p.sum("DIVIDE", r, g), (0.50, 0.0), (1.12, 1.0))  # an ear is as ripe as its field
own_ear = p.mix(gold, (0.150, 0.215, 0.075, 1), (0.70, 0.635, 0.485, 1))
ear = p.mix(0.55, p.tone(c, 0.5, 0.95, 1.75), p.mix(1.0, p.sum("ADD", 0.62, p.sum("MULTIPLY", own, 0.76)), own_ear, "MULTIPLY"))
awn = p.mix(gold, (0.30, 0.37, 0.16, 1), (0.78, 0.72, 0.58, 1))
c = p.mix(p.ramp(part, (0.30, 0.0), (0.34, 1.0)), c, p.mix(p.ramp(part, (0.60, 0.0), (0.80, 1.0)), ear, p.mix(0.5, ear, awn)))
p.put(c, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.42, 0.45
through = p.node("ShaderNodeBsdfTranslucent", p.tone(c, 0.495, 1.1, 1.3)).outputs[0]
whole = p.node("ShaderNodeMixShader", 0.42, p.body.outputs[0], through).outputs[0]
p.put(p.node("ShaderNodeMixShader", p.sum("MULTIPLY", tracks(p), p.ramp(up, (0.05, 0.0), (0.12, 1.0))), whole, p.node("ShaderNodeBsdfTransparent").outputs[0]).outputs[0], p.end)
ears = p.m


def grown(px, py, least=0.5):
    return map_coordinates(crop, [(py - BOX[2]) / STEP - 0.5, (px - BOX[0]) / STEP - 0.5], order=1, mode="nearest") > least


for start, end, wide, thick, close, size in ((2, 34, 0.9, 180, 0, 1.0), (33, 95, 1.5, 290, 1, 1.0), (93, 230, 2.4, 190, 2, 1.0), (227, 620, 4.5, 95, 3, 1.05), (612, 1500, 9.0, 38, 3, 1.3)):
    x, y = m.places(start, end, wide * 0.9, HALF, wide)
    ok = grown(x, y)
    ok &= m.seen(x, y, ground, EYE, 1.2, 0.5) if end > 95 else True
    x, y = x[ok], y[ok]
    kinds = [wheat.patch(m, f"wheat {start} {k}", ears, wide, thick, close, k) for k in range(4 if close else 8)]
    m.spread(f"wheat {start}", kinds, x, y, ground, size * np.clip(1 + 0.07 * m.over(small, x, y, 140) + 0.05 * m.over(blot, x, y, 500), 0.8, 1.2), None, 0.02, 1.0, 0.0, wide=wide * 0.7, turn=rng.normal(0, 0.35, len(x)))

# ---- trees: round the farms and down in the river's valley, where the satellite saw woods
trees = [o for a in ("island_tree_01", "island_tree_02", "island_tree_03", "tree_small_02") for o in kit.grab(a, m.names(a, f"^{a}_LOD1$"))]
print("tree kinds", [o.name for o in trees], flush=True)
m.freshen(trees, 0.49, 0.85, 0.8)
m.woods("woods", trees, land, ground, EYE, HALF, 1700, 6800, 7.0, (5, 12), 0.45, 0.046, 0.8, 30000)
n = 18  # the yard of a farm in the hollow
x, y = 99 + rng.normal(0, 13, n), 332 + rng.normal(0, 7, n)
round_trees = kit.grab("jacaranda_tree", m.names("jacaranda_tree", "LOD1") or m.names("jacaranda_tree", "tree"))[:1] + kit.grab("tree_small_02", ["tree_small_02_LOD1"]) + kit.grab("island_tree_01", ["island_tree_01_LOD1"])
m.freshen(round_trees, 0.5, 0.9, 1.0)
for k, tree in enumerate(round_trees):  # three kinds, each its own share, none as tall as another
    me = np.arange(n) % 3 == k
    m.spread(f"farm {k}", [tree], x[me], y[me], ground, rng.uniform(5.5, 13.0, me.sum()) / tree.dimensions.z, None, (1.5, 0.5, 0.5)[k], 0.0, 0.06)

if light == "night":
    m.photographed(os.environ.get("SKY", "industrial_sunset_02_puresky"), float(os.environ.get("LEFT", -25)), 5, 3.0, (1, 0.50, 0.28), 0.40, face=float(os.environ.get("FACE", 0.529)), shown=0.75, angle=5)
else:
    m.photographed(os.environ.get("SKY", "table_mountain_1_puresky"), float(os.environ.get("LEFT", -68)), 15, 6.5, (1, 0.93, 0.82), 0.6, face=float(os.environ.get("FACE", 0.45)), shown=1.7)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
