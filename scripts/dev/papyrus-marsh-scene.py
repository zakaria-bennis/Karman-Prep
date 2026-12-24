"""The papyrus marsh: a channel of the upper Nile between walls of papyrus, with blue water lilies, as the sun comes up behind
them, and with a gold moon just up. The plants are modelled in lakes_jungle.py. public/places/papyrus-marsh/CREDITS.md

    for l in day night; do python scripts/dev/papyrus-marsh-scene.py $l /tmp/marsh/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py papyrus-marsh /tmp/marsh eye=1.5 pitch=3 half=31 day=1.6 night=1.0 swell=0.012 sky=479517:0:0.95:0.75:0.85 dusk=1 nightsky=12141494:0:0.26:0.45:0.66:7,5.5
"""
import importlib
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_jungle as jungle  # noqa: E402
import lakes_sky  # noqa: E402
import lakes_water as water  # noqa: E402

kit, rng = lakes.kit, lakes.rng
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 1.5, 3.0, 31.0
DAY = 1.6, "479517:0:0.95:0.75:0.85"  # as for lakes-plate.py: the water shows it
DUSK = 1.0, "12141494:0:0.26:0.45:0.66:7,5.5"
wander = lakes.soft(4096, (70, 24, 9), 3)


def edge(x, y):
    """Metres into the papyrus, below zero on the open channel."""
    middle = 6 * np.sin(y / 34 + 0.9) - 3.5
    half = np.interp(y, [0, 10, 30, 70, 120, 170], [5.6, 6.4, 7.5, 9.0, 16.0, 34.0])
    return np.abs(x - middle) - half + 1.3 * np.interp((y * 14 + np.where(x > middle, 0, 2000)) % 4095, np.arange(4096), wander)


clumps = [jungle.papyrus(f"papyrus_{k}", 20 + k, stems, tall) for k, (stems, tall) in enumerate(((9, 3.0), (13, 2.6), (7, 3.5), (11, 2.2), (15, 3.1), (6, 2.0)))]
n = 60000
y = 3.2 + 210 * rng.uniform(size=n) ** 1.5
x = rng.uniform(-1, 1, n) * (y * 0.70 + 7)
d = edge(x, y)
keep = (d > 0) & (d < 26) & (rng.uniform(size=n) < np.clip(1.25 - y / 260, 0.35, 1)) & (rng.uniform(size=n) < 0.42)
x, y, d = x[keep], y[keep], d[keep]
# islands of it stand out in the bay
kit.scatter("papyrus", clumps, np.stack([x, y, -0.05 + 0 * x], -1), rng.uniform(0.72, 1.15, len(x)) * (0.75 + 0.25 * np.clip(d / 2, 0, 1)), [3, 3, 3, 2, 3, 1], 0.05)
# beyond the bay the marsh goes on, with palms far off
m = 9000
y = rng.uniform(215, 420, m)
x = rng.uniform(-1, 1, m) * y * 0.72
kit.scatter("far papyrus", clumps, np.stack([x, y, 0 * x], -1), rng.uniform(1.0, 1.7, m), [1] * 6, 0.05)
palms = [jungle.palm(f"palm_{k}", 40 + k, tall, long=2.4, clump=clump, green=(0.070, 0.095, 0.034)) for k, (tall, clump) in enumerate(((9.0, 3), (12.0, 1), (7.0, 4)))]
m = 60
y = rng.uniform(380, 640, m)
x = rng.normal(0, 1, m) * 0.10 * y + rng.choice((-0.33, -0.08, 0.27, 0.46), m) * y
jungle.alive("palms", palms, x, y, 0 * x + 0.5, rng.uniform(0.8, 1.4, m), [2, 2, 2], 0.04)

# ---- lilies: rafts along the edges, the middle left open
skin = jungle.pad_skin()
leaf = [jungle.small_pad(f"leaf_{k}", 60 + k, skin) for k in range(5)]


def afloat():
    while True:
        y = 1 / rng.uniform(1 / 60, 1 / 3.0)
        x = rng.uniform(-1, 1) * (y * 0.70 + 1)
        d = edge(np.array(x), np.array(y))
        if -5.0 + 2.6 * np.sin(y * 0.7) < d < -0.1:
            return x, y


spots = jungle.without_overlap(1100, np.clip(rng.normal(0.125, 0.035, 1100), 0.05, 0.22), afloat, rng, gap=0.9, tries=25)
x, y, size = spots.T
jungle.alive("leaves", leaf, x, y, 0 * x + 0.001, size, [1] * 5, 0.01)
stars = [jungle.blue_lily(f"star_{k}", 70 + k) for k in range(2)] + [jungle.blue_lily("star_2", 72, 0.45), jungle.blue_lily("bud", 73, 1.0)]
# they open in little companies
first = rng.permutation(len(x))[:13]
pick = np.unique(np.argsort(np.hypot(x[first, None] - x, y[first, None] - y), 1)[:, :4])
pick = pick[rng.uniform(size=len(pick)) < 0.85]
jungle.alive("stars", stars, x[pick] + 0.12, y[pick], 0 * pick, rng.uniform(0.8, 1.25, len(pick)), [2, 2, 2, 2], 0.10)

DARK = dict(left=((0.0, 0.0), (1.0, 0.0)), own=((0.0, (0.0045, 0.0055, 0.0030)), (1.0, (0.0045, 0.0055, 0.0030))))
lakes.deep(lakes.plain("floor", (0.05, 0.05, 0.04), look=DARK), 3000, -1.0)
water.still(EYE, HALF, 18, wind=0.00020, shortest=0.10, longest=2.4, breath=9.0, calm=0.05)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", -7, 6, 0.6, (1, 0.72, 0.40), 0.22)
    lakes_sky.mirrored(HALF, PITCH, DUSK[1], DUSK[0], night="dusk")
else:
    kit.sky("qwantani_morning_puresky", -34, 11, 8.0, (1, 0.74, 0.46), 0.95)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
