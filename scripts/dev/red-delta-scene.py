"""Red delta: the Betsiboka in Madagascar, a river red with earth that parts into arms between mangrove islands and meets
a green bay, from an aeroplane. Every arm, island and colour is the real one, out of a Sentinel-2 picture from space
(contains modified Copernicus Sentinel data 2020), with finer mud and creeks of our own; the trees are grown in heights_trees.py.

    python scripts/dev/heights-space.py betsiboka 38/L/PH/2020/4/S2A_38LPH_20200418_1_L2A 651000 8240000 14
    python scripts/dev/places/assets.py 4k kloofendal_48d_partly_cloudy_puresky qwantani_dusk_2_puresky
    for l in day night; do python scripts/dev/red-delta-scene.py $l /tmp/$l.exr 2560 1600 80; done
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
EYE, PITCH, HALF = float(os.environ.get("EYE", 720)), float(os.environ.get("PITCH", -12)), 27.0
EAST, NORTH, FACE = float(os.environ.get("EAST", 656500)), float(os.environ.get("NORTH", 8233300)), float(os.environ.get("FACE", 318))
kit.start()
root = f"{kit.ASSETS}/betsiboka"
near = Above(root, EAST, NORTH, FACE, (640500, 660000, 8230500, 8250500), 3)
wide = Above(root, EAST, NORTH, FACE)

# ---- its colours
colour = np.stack([near.larger(near.seen[..., k]) for k in range(3)], -1)
wet, green = near.larger(smooth(-6, 6, near.edge(near.water))), near.larger(near.leaf)
dry = near.grained(colour, 24, 0.7, 0.05)
# the creeks of a falling tide are finer than the satellite saw: dark threads, one feeding the next
creeks = np.abs(cloudy(wet.shape, 38, 3, 0.55))
dry *= (1 - 0.35 * smooth(0.10, 0.02, creeks) * smooth(0.62, 0.40, green))[..., None]
# water: silk, with long streaks where one current meets another
calm = cv2.GaussianBlur(colour, (0, 0), 2.2)
earth = smooth(0.9, 1.5, calm[..., 0] / (calm[..., 1] + 0.01))[..., None]  # the river's own red; the bay stays green
calm = calm * (1 - earth + earth * np.array((0.98, 0.86, 0.60), "f4"))
dry *= (1 - 0.28 * smooth(0.45, 0.65, green))[..., None]
near.lay(dry * (1 - wet[..., None]) + calm * wet[..., None], wet)
colour = dry = calm = creeks = None
wide.lay(wide.seen[..., :3], smooth(-6, 6, wide.edge(wide.water)), "wide")

p = h.Paint("delta")
fine_, wet_ = p.above(near)
broad, wet2 = p.above(wide)
inside = p.number("inside")
c, w = p.mix(inside, broad, fine_), p.blend(inside, wet2, wet_)
c = p.mix(p.number("known"), (0.030, 0.050, 0.045), c)
w = p.blend(p.number("known"), 1.0, w)
mud = p.tone(c, 1.10, 1.0)
# what the river carries hangs in long veils, drawn out by the current
along = lambda wide, long_, k: p.noise((wide, long_, 200), 6, 0.62, k, 1.1)  # noqa: E731
veil = p.sum("ADD", p.sum("MULTIPLY", 0.6, along(85, 620, 11)), p.sum("MULTIPLY", 0.4, along(26, 210, 12)))
mud = p.mix(w, mud, p.mix(1.0, mud, p.ramp(veil, 0.36, 0.64, 0.80, 1.13), "MULTIPLY"))
wind = p.ramp(p.noise((900, 260, 300), 4, 0.6, 13, 0.8), 0.40, 0.60)  # ruffled here, smooth there
bump = p.sum("ADD", p.sum("MULTIPLY", 0.12, p.noise((40, 40, 40), 4, 0.55, 3)), p.sum("MULTIPLY", 0.22, p.noise((7, 16, 9), 4, 0.6, 4, 0.5)))
rough = p.sum("ADD", p.sum("MULTIPLY", 2.5, p.noise(30, 6, 0.65, 5)), p.sum("MULTIPLY", 0.8, p.noise(6, 4, 0.6, 6)))
p.finish(mud, p.blend(w, rough, p.sum("MULTIPLY", bump, p.number("wave"))), p.blend(w, 0.92, p.blend(wind, 0.09, 0.27)), 0.5, 1.0)
p.set(IOR=1.33)
X, Y = fan(700, 70000, 1500, 1500, HALF, h.fine)
shore = near.edge(near.water)


def ground(x, y, order=1):
    """Mud banks a few metres high, cut steep by the water, and the land behind them not quite level."""
    dry_ = np.where(near.rim(x, y) > 0, -near.look(shore, x, y, 3), 0)
    return level(x, y) + 2.6 * smooth(-1, 9, dry_) + 1.4 * smooth(10, 90, dry_) * (1 + patches(x, y, 160, 14) + 0.5 * patches(x, y, 45, 15))


o = h.sheet("ground", np.stack([X, Y, ground(X, Y)], -1), [("wave", smooth(9000, 2200, Y)), ("inside", smooth(50, 900, near.rim(X, Y))), ("known", smooth(0, 1500, wide.rim(X, Y)))])
o.data.materials.append(p.m)

near.at = ground
if h.ONLY != "land":

    def wood(x, y, z):
        return smooth(0.50, 0.66, near.look(near.leaf, x, y) + 0.05 * patches(x, y, 60, 5)) * smooth(4, -6, near.look(shore, x, y))

    def bush(x, y, z):
        return 0.30 * smooth(0.30, 0.5, near.look(near.leaf, x, y) + 0.12 * patches(x, y, 45, 7)) * smooth(0, -12, near.look(shore, x, y))

    greens = ((0.036, 0.074, 0.016), (0.066, 0.110, 0.021), (0.028, 0.060, 0.018), (0.094, 0.130, 0.028))
    dark = ((0.020, 0.046, 0.014), (0.032, 0.062, 0.018), (0.026, 0.052, 0.022))
    sorts = [  # round crowns that hang down to the mud, no two alike
        (h.canopy("mangrove", greens, tall=12, wide=0.44, each=14, leaves=5200, leaf=0.34, deep=2.1, flat=1.0), 40),
        (h.canopy("dark mangrove", dark, tall=14, wide=0.38, each=12, leaves=5200, leaf=0.33, deep=2.3, flat=1.05), 34),
        (h.canopy("low mangrove", greens, tall=7, wide=0.62, each=10, leaves=3000, leaf=0.29, deep=2.2, flat=0.95), 22),
        (h.canopy("broad", greens, tall=17, wide=0.46, each=6, leaves=7000, leaf=0.36, deep=1.3, flat=0.8), 4),
    ]
    mangrove = [t for some, _ in sorts for t in some]
    shares = [share / len(some) for some, share in sorts for _ in some]
    for k, one in enumerate(mangrove):
        one.name = f"{k:03d} {one.name}"  # Blender hands them out by name
    for name, start, end, apart in (("near", 720, 4200, 6.0), ("mid", 4200, 11000, 10.5)):
        big = (apart / 7) ** 0.8
        h.slim(h.grow(near, name, mangrove, shares, start, end, apart, 0.6 * big, 1.2 * big, HALF, EYE, wood, 12, 0.8, 0.05), 0.75, 1.4, lambda x, y: np.clip(1 + 0.28 * patches(x, y, 110, 8) + 0.14 * patches(x, y, 26, 9), 0.42, 1.7))
        h.grow(near, name + " bushes", mangrove, [1] * len(mangrove), start, end, apart, 0.25 * big, 0.6 * big, HALF, EYE, bush, 12, 0.5, 0.05)

if h.light == "night":
    kit.sky("qwantani_dusk_2_puresky", 24, 4, 0.03, (1, 0.50, 0.28), 0.8)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 40, 25, 5.5, (1, 0.86, 0.68), 0.65)
h.shoot(EYE, PITCH, HALF, clear=True)
