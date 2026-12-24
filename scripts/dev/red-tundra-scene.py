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
EYE, PITCH, HALF = float(os.environ.get("EYE", 1900)), float(os.environ.get("PITCH", -16.5)), 27.0
EAST, NORTH, FACE = float(os.environ.get("EAST", 521900)), float(os.environ.get("NORTH", 7755200)), float(os.environ.get("FACE", 43))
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
# the river's braid is finer than the satellite saw: threads of water and tongues of gravel, along the way it runs
thread = np.abs(cloudy(wet.shape, 30, 3, 0.6))
wet = np.maximum(wet, 0.85 * stony * smooth(0.10, 0.03, thread) * smooth(0.3, 1.0, cloudy(wet.shape, 150, 2)))
fine = near.grained(coloured(ground, wet), 26, 0.7, 0.02)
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
c = p.mix(1.0, c, p.ramp(p.noise(7, 5, 0.7, 35), 0.28, 0.72, 0.78, 1.22), "MULTIPLY")
ripple = p.sum("MULTIPLY", 0.25, p.noise((5, 5, 5), 4, 0.6, 36))
rough = p.sum("ADD", p.sum("MULTIPLY", 2.2, p.noise(16, 6, 0.68, 37)), p.sum("MULTIPLY", 1.0, p.noise(3.5, 3, 0.6, 38)))
# old arms of the river, dry now: pale winding ribbons of gravel, one beside another
bars = p.ramp(p.noise((60, 60, 60), 5, 0.6, 39, 1.6), 0.40, 0.60, 0.72, 1.30)
c = p.mix(p.sum("MULTIPLY", p.number("stony"), p.sum("SUBTRACT", 1.0, w)), c, p.mix(1.0, c, bars, "MULTIPLY"))
p.finish(c, p.blend(w, p.sum("SUBTRACT", rough, p.sum("MULTIPLY", 1.2, seam)), ripple), p.blend(w, 0.93, 0.14), 0.7, 1.0)
p.set(IOR=1.33)
X, Y = fan(2100, 70000, 1700, 1500, HALF, h.fine)
roll = 5 * patches(X, Y, 1400, 3) + 2.0 * patches(X, Y, 380, 4)
drop = smooth(-4, 40, -near.look(near.edge(near.water), X, Y)) * smooth(0, 500, near.rim(X, Y))
o = h.sheet("ground", np.stack([X, Y, level(X, Y) + drop * np.maximum(roll + 3, 0)], -1), [("inside", smooth(50, 900, near.rim(X, Y))), ("known", smooth(0, 1500, wide.rim(X, Y))), ("stony", near.look(stony, X, Y))])
o.data.materials.append(p.m)

if h.light == "night":
    kit.sky("qwantani_dusk_2_puresky", -30, 4, 0.35, (1, 0.50, 0.28), 0.8)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 80, 24, 5.0, (1, 0.86, 0.68), 0.6)
h.shoot(EYE, PITCH, HALF, clear=True)
