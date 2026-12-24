"""Braided river: the Rakaia in New Zealand, that parts and meets again in a hundred strands of ice blue on a bed of dark
gravel, from an aeroplane. Every strand and bank is the real one, out of a Sentinel-2 picture from space (contains modified
Copernicus Sentinel data 2020), with finer gravel and ripples of our own; the trees are grown in heights_trees.py.

    python scripts/dev/heights-space.py rakaia 59/G/NM/2020/12/S2A_59GNM_20201214_0_L2A 582000 5157000 18
    for l in day night; do python scripts/dev/braided-river-scene.py $l /tmp/$l.exr 2560 1600 80; done
"""
import importlib
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
from heights_above import Above, cloudy, fan, level, smooth  # noqa: E402

kit, patches = h.kit, h.patches
EYE, PITCH, HALF = float(os.environ.get("EYE", 760)), float(os.environ.get("PITCH", -25)), 27.0
EAST, NORTH, FACE = float(os.environ.get("EAST", 583640)), float(os.environ.get("NORTH", 5155620)), float(os.environ.get("FACE", 307))
kit.start()
root = f"{kit.ASSETS}/rakaia"
b_ = np.radians(FACE)  # the piece before the camera, 12 km deep
mx, my = EAST + 5000 * np.sin(b_), NORTH + 5000 * np.cos(b_)
near = Above(root, EAST, NORTH, FACE, (mx - 7000, mx + 7000, my - 7000, my + 7000), 4)
wide = Above(root, EAST, NORTH, FACE)

# ---- its colours: gravel, sorted by the water into long bars, and strands of water blue with the flour of glaciers
colour = np.stack([near.larger(near.seen[..., k]) for k in range(3)], -1)
light = near.seen[..., :3].mean(-1)
# a strand narrower than the satellite's dots shows as gravel a little bluer than its neighbours: drawn out again
blue = near.seen[..., 2] / (near.seen[..., 0] + 0.01)
index = (near.seen[..., 1] - near.seen[..., 4]) / (near.seen[..., 1] + near.seen[..., 4] + 1e-3)
river = near.larger(cv2.GaussianBlur(index.astype("f4"), (0, 0), 0.7)) + 0.030 * cloudy(colour.shape[:2], 22, 4, 0.7)
wet = smooth(0.03, 0.10, river)
green = near.larger(near.leaf)
bed = near.larger(cv2.GaussianBlur(((near.leaf < 0.28) & (light > 0.09)).astype("f4"), (0, 0), 1.2))
dry = near.grained(colour, 20, 0.7, 0.05)
light = near.larger(light)
real = np.clip(light / (cv2.GaussianBlur(light, (0, 0), 60) + 1e-3), 0.4, 1.8)[..., None] ** 2.2  # the beds that lie dry now, as the satellite did see them
light = None
grey = dry.mean(-1, keepdims=True) * real * np.array((1.02, 1.0, 0.965), "f4")
stone = bed[..., None] * (1 - smooth(0.25, 0.45, green))[..., None]
dry = dry * (1 - stone) + stone * (grey * 0.42) * (1 + 0.10 * cloudy(wet.shape, 9, 3, 0.8))[..., None]
damp = smooth(-0.14, 0.03, river)[..., None] * stone
dry *= 1 - 0.38 * damp
depth = smooth(0.05, 0.50, river)[..., None]
calm = np.array((0.120, 0.165, 0.165), "f4") * (1 - depth) + np.array((0.052, 0.135, 0.165), "f4") * depth
near.lay(dry * (1 - wet[..., None]) + calm * wet[..., None], wet)
colour = dry = calm = grey = stone = damp = None
wide.lay(wide.seen[..., :3], smooth(-6, 6, wide.edge(wide.water)), "wide")

p = h.Paint("plain")
fine_, wet_ = p.above(near)
broad, wet2 = p.above(wide)
inside = p.number("inside")
c, w = p.mix(inside, broad, fine_), p.blend(inside, wet2, wet_)
c = p.mix(p.number("known"), (0.045, 0.075, 0.035), c)
stones = p.ramp(p.noise((3.2, 3.2, 3.2), 7, 0.75, 8), 0.28, 0.72, 0.62, 1.38)  # single stones and drifts of sand
c = p.mix(1.0, c, p.blend(w, stones, 1.0), "MULTIPLY")
# every flood has left its own long bars, pale where the stones are dry and coarse, dark where silt settled between them
bars = p.sum("ADD", p.sum("MULTIPLY", 0.55, p.noise((46, 160, 200), 7, 0.70, 21, 0.8)), p.sum("MULTIPLY", 0.45, p.noise((13, 34, 60), 6, 0.70, 22, 0.8)))
c = p.mix(1.0, c, p.blend(w, p.ramp(bars, 0.36, 0.66, 0.74, 1.32), 1.0), "MULTIPLY")
for wide_, long_, k, much in ((150, 640, 25, 0.55), (56, 280, 26, 0.55), (21, 100, 27, 0.45)):  # beds that lie dry now: dark threads that part and meet as the river's do
    n = p.noise((wide_, long_, 300), 3, 0.55, k, 1.6)
    thread = p.sum("MULTIPLY", p.ramp(n, 0.435, 0.49, 0, 1), p.ramp(n, 0.51, 0.565, 1, 0))
    c = p.mix(p.sum("MULTIPLY", thread, p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, w), much)), c, (0.045, 0.048, 0.046))
silk = p.sum("ADD", p.sum("MULTIPLY", 0.6, p.noise((26, 150, 100), 5, 0.6, 28, 1.3)), p.sum("MULTIPLY", 0.4, p.noise((8, 40, 40), 4, 0.6, 29, 1.0)))
c = p.mix(p.sum("MULTIPLY", w, 0.9), c, p.mix(1.0, c, p.ramp(silk, 0.35, 0.65, 0.66, 1.30), "MULTIPLY"))
# and where strands fall over a bar into the next, the water is white
falls = p.sum("MULTIPLY", p.ramp(p.noise((70, 34, 60), 5, 0.66, 23), 0.60, 0.70), p.ramp(p.noise((3.5, 8, 6), 5, 0.7, 24), 0.42, 0.62))
c = p.mix(p.sum("MULTIPLY", w, p.sum("MULTIPLY", falls, 0.75)), c, (0.42, 0.50, 0.53))
rapid = p.sum("ADD", p.sum("MULTIPLY", 0.10, p.noise((9, 9, 9), 4, 0.6, 3)), p.sum("MULTIPLY", 0.05, p.noise((2.4, 2.4, 2.4), 4, 0.6, 4)))
rough = p.sum("ADD", p.sum("MULTIPLY", 1.6, p.noise(34, 6, 0.65, 5)), p.sum("MULTIPLY", 0.5, p.noise(5, 5, 0.65, 6)))
p.finish(c, p.blend(w, rough, p.sum("MULTIPLY", rapid, p.number("wave"))), p.blend(w, 0.9, 0.14), 0.5, 1.0)
p.set(IOR=1.33)
X, Y = fan(380, 70000, 1900, 1700, HALF + 7, h.fine)


def ground(x, y, order=1):
    """Bars of gravel half a man high, and the old banks a good deal more."""
    k = near.rim(x, y) > 0
    dry_ = np.where(k, 1 - near.look(wet, x, y), 0)
    land_ = np.where(k, 1 - near.look(bed, x, y), 0)
    return level(x, y) + 0.9 * dry_ * (1 + 0.5 * patches(x, y, 60, 14)) + 4.0 * land_


o = h.sheet("ground", np.stack([X, Y, ground(X, Y)], -1), [("wave", smooth(9000, 2200, Y)), ("inside", smooth(50, 900, near.rim(X, Y))), ("known", smooth(0, 1500, wide.rim(X, Y)))])
o.data.materials.append(p.m)

near.at = ground
if h.ONLY != "land":
    rows = near.seen[..., 1] < 0.055  # hedges and woods are the darkest green there is

    def wood(x, y, z):
        return near.look((rows & (near.leaf > 0.45)).astype("f4"), x, y) * (near.look(wet, x, y) < 0.2)

    def bush(x, y, z):
        g = near.look(green, x, y) + 0.10 * patches(x, y, 40, 7)
        return 0.35 * smooth(0.30, 0.45, g) * smooth(0.25, 0.7, near.look(bed, x, y) + near.look(cv2.blur(bed, (161, 161)), x, y)) * (near.look(wet, x, y) < 0.2)

    greens = ((0.030, 0.058, 0.016), (0.050, 0.084, 0.022), (0.024, 0.048, 0.018), (0.072, 0.098, 0.030))
    trees = h.canopy("willow", greens, tall=13, wide=0.46, each=12, leaves=5200, leaf=0.36, deep=2.0, flat=0.95)
    gorse = h.canopy("gorse", ((0.045, 0.066, 0.020), (0.070, 0.085, 0.030), (0.10, 0.095, 0.045)), tall=3, wide=0.6, each=9, leaves=1500, leaf=0.20, deep=2.0, flat=0.9)
    for name, start, end, apart in (("near", 400, 3500, 6.0), ("far", 3500, 9000, 10.0)):
        big = (apart / 6) ** 0.8
        h.grow(near, name, trees, [1] * len(trees), start, end, apart, 0.6 * big, 1.3 * big, HALF, EYE, wood, 12, 0.6, 0.05)
        h.grow(near, name + " gorse", gorse, [1] * len(gorse), start, end, apart * 0.8, 0.5 * big, 1.4 * big, HALF, EYE, bush, 4, 0.3, 0.05)

if h.light == "night":
    kit.sky("qwantani_dusk_2_puresky", 0, 5, 0.03, (1, 0.6, 0.35), 0.6)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 60, 34, 4.2, (1, 0.93, 0.84), 0.8)
h.shoot(EYE, PITCH, HALF, clear=True)
