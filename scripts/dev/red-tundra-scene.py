"""Red tundra: the Canning River in the north of Alaska in September, a braid of blue threads and gray gravel through land
gone red and gold, down to the Arctic Ocean. Every channel, pond and colour is the real one, out of a Sentinel-2 picture
from space (contains modified Copernicus Sentinel data 2020), with the ground's finer pattern of our own.

    python scripts/dev/heights-space.py canning 6/W/WC/2020/9/S2B_6WWC_20200917_0_L2A 534000 7770000 16
    python scripts/dev/places/assets.py 4k kloofendal_48d_partly_cloudy_puresky qwantani_dusk_2_puresky
    for l in day night; do python scripts/dev/red-tundra-scene.py $l /tmp/$l.exr 2560 1600 80; done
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
EYE, PITCH, HALF = float(os.environ.get("EYE", 850)), float(os.environ.get("PITCH", -12.5)), 27.0
EAST, NORTH, FACE = float(os.environ.get("EAST", 523500)), float(os.environ.get("NORTH", 7756700)), float(os.environ.get("FACE", 43))
kit.start()
root = f"{kit.ASSETS}/canning"
near = Above(root, EAST, NORTH, FACE, (520500, 541000, 7754500, 7773500), 3)
wide = Above(root, EAST, NORTH, FACE)
for one in (near, wide):  # infrared draws these narrow threads sharper than the short infrared does
    g, i = one.seen[..., 1], one.seen[..., 3]
    one.water = (g - i) / (g + i + 1e-3) > 0.04


def coloured(seen, water):
    """The satellite's colours, with the blue that meltwater has when the sun is higher than it was that day."""
    c = np.maximum(seen[..., :3], 0) * 1.45
    c = c * (1 - water[..., None]) + water[..., None] * (0.35 * c + np.array((0.012, 0.062, 0.078), "f4"))
    return c.astype("f4")


wide_wet = smooth(-7, 5, wide.edge(wide.water, 0.8))
wide.lay(coloured(wide.seen, wide_wet), wide_wet, "wide")
wet = near.larger(smooth(-7, 5, near.edge(near.water, 0.8)))
ground = np.stack([near.larger(near.seen[..., k]) for k in range(3)], -1)
stony = smooth(1.75, 1.25, ground[..., 0] / (ground[..., 1] + 0.004)) * (1 - wet)  # gravel is gray, everything that grows is red
stony_ = cv2.resize(stony.astype("f4"), None, fx=1 / near.finer, fy=1 / near.finer, interpolation=cv2.INTER_AREA)
# the river's braid is finer than the satellite saw: threads of water and tongues of gravel, along the way it runs
thread = np.abs(cloudy(wet.shape, 30, 3, 0.6))
wet = np.maximum(wet, 0.85 * stony * smooth(0.10, 0.03, thread) * smooth(0.3, 1.0, cloudy(wet.shape, 150, 2)))
full = coloured(ground, wet)
bare = stony[..., None]
fine = near.grained(full, 26, 0.7, 0.02) * (1 - bare) + cv2.GaussianBlur(full, (0, 0), 1.2) * bare  # gravel is smooth: only its bars and dry channels show
near.lay(fine, wet)
stony = cv2.GaussianBlur(stony.astype("f4"), (0, 0), 1.5)

p = h.Paint("tundra")
fine_, wet_ = p.above(near)
broad, wet2 = p.above(wide)
inside, known = p.number("inside"), p.number("known")
c, w = p.mix(inside, broad, fine_), p.blend(inside, wet2, wet_)
w = p.blend(known, 1.0, w)
c = p.mix(known, (0.012, 0.060, 0.072), c)
grows = p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, w), p.sum("SUBTRACT", 1.0, p.number("stony")))
# willows and birches have turned gold in the wetter hollows, and the berries' leaves are crimson on the dry rises
gold = p.sum("MULTIPLY", grows, p.ramp(p.noise((120, 120, 120), 7, 0.68, 31, 0.8), 0.52, 0.64))
c = p.mix(p.sum("MULTIPLY", 0.55, gold), c, (0.250, 0.150, 0.026))
crimson = p.sum("MULTIPLY", grows, p.ramp(p.noise((85, 85, 85), 7, 0.70, 32, 0.8), 0.53, 0.66))
c = p.mix(p.sum("MULTIPLY", 0.50, crimson), c, (0.170, 0.026, 0.016))
# frost has cracked the ground into polygons a stone's throw across: their rims are dry and pale, their seams wet and dark
seam = p.sum("MULTIPLY", grows, p.sum("MULTIPLY", p.ramp(p.noise(340, 3, 0.5, 33), 0.42, 0.60), p.cracks(27.0, 1.5, 34, 9.0)))
c = p.mix(p.sum("MULTIPLY", 0.62, seam), c, (0.022, 0.026, 0.012))
c = p.mix(1.0, c, p.ramp(p.noise(7, 5, 0.7, 35), 0.28, 0.72, 0.86, 1.14), "MULTIPLY")
ripple = p.sum("MULTIPLY", 0.25, p.noise((5, 5, 5), 4, 0.6, 36))
rough = p.sum("ADD", p.sum("MULTIPLY", 2.2, p.noise(16, 6, 0.68, 37)), p.sum("MULTIPLY", 1.0, p.noise(3.5, 3, 0.6, 38)))
# gravel: long low bars laid down by the current, sand in their lee, and dark damp channels between them
bars = p.noise((34, 150, 100), 5, 0.52, 39, 0.9)
bare = p.sum("MULTIPLY", p.number("stony"), p.sum("SUBTRACT", 1.0, w))
c = p.mix(bare, c, p.mix(1.0, c, p.ramp(bars, 0.38, 0.62, 0.80, 1.16), "MULTIPLY"))
c = p.mix(p.sum("MULTIPLY", 0.55, p.sum("MULTIPLY", bare, p.ramp(bars, 0.40, 0.33))), c, (0.075, 0.078, 0.070))
p.finish(c, p.blend(w, p.sum("SUBTRACT", rough, p.sum("MULTIPLY", 1.2, seam)), ripple), p.blend(w, 0.93, 0.09), 0.7, 1.0)
p.set(IOR=1.33)
X, Y = fan(850, 70000, 1700, 1500, HALF, h.fine)
shore = near.edge(near.water)
gravel = near.edge(stony_ > 0.5)


def ground(x, y, order=1):
    """Gravel hardly higher than the water, and the tundra on its bank above it, rolling away in low swells."""
    inner = smooth(0, 500, near.rim(x, y))
    dry, grown = -near.look(shore, x, y, 3), -near.look(gravel, x, y, 3)
    bank = smooth(-4, 14, np.minimum(dry, grown))
    swells = 1.6 + 1.0 * patches(x, y, 900, 3) + 0.55 * patches(x, y, 260, 4) + 0.22 * patches(x, y, 80, 5)
    return level(x, y) + inner * (0.9 * smooth(-2, 12, dry) * (1 + 0.5 * patches(x, y, 45, 6)) + bank * (4.0 + 6.0 * np.maximum(swells, 0) * smooth(0, 300, np.minimum(dry, grown))))


o = h.sheet("ground", np.stack([X, Y, ground(X, Y)], -1), [("inside", smooth(50, 900, near.rim(X, Y))), ("known", smooth(0, 1500, wide.rim(X, Y))), ("stony", near.look(stony, X, Y))])
o.data.materials.append(p.m)

if h.ONLY != "land":
    near.at = ground

    def scrub(x, y, z):
        """Willow and dwarf birch in thickets along the banks and the seeps, and here and there on the open tundra."""
        by = np.minimum(-near.look(shore, x, y), -near.look(gravel, x, y))
        return smooth(4, 16, by) * np.clip(0.85 * smooth(420, 40, by) + 0.65 * smooth(0.3, 1.2, patches(x, y, 130, 21)), 0, 0.9) * smooth(-1.0, 0.4, patches(x, y, 34, 22))

    fall = ((0.26, 0.060, 0.018), (0.34, 0.180, 0.026), (0.20, 0.030, 0.016), (0.38, 0.235, 0.040), (0.13, 0.115, 0.026), (0.30, 0.110, 0.020))
    bushes = h.canopy("willow", fall, tall=2.6, wide=0.75, each=14, leaves=900, leaf=0.30)
    for name, start, end, apart in (("near", 850, 2400, 4.6), ("far", 2400, 6000, 9.0)):
        big = (apart / 4.6) ** 0.75
        h.grow(near, name, bushes, [1] * len(bushes), start, end, apart, 0.7 * big, 1.7 * big, HALF, EYE, scrub, 4, 0.3, 0.05)

if h.light == "night":
    kit.sky("qwantani_dusk_2_puresky", -30, 4, 0.35, (1, 0.50, 0.28), 0.8)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 62, 15, 5.5, (1, 0.80, 0.58), 0.6)
h.shoot(EYE, PITCH, HALF, clear=True)
