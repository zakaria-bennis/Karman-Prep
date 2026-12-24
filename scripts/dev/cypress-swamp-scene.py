"""The cypress swamp: bald cypresses in still dark water, russet in November and hung with moss, with the sun low between them,
and in the last amber light. The trees are grown in lakes_swamp.py; bark and shore trees: Poly Haven, CC0.
public/places/cypress-swamp/CREDITS.md

    for l in day night; do python scripts/dev/cypress-swamp-scene.py $l /tmp/swamp/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py cypress-swamp /tmp/swamp eye=1.7 pitch=4 half=31 day=2.1 night=1.0 swell=0.02 sky=12141494:1:1:0.6:0.7 dusk=1 nightsky=18501117:1:0.75:0.95:0.95
"""
import importlib
import os
import sys

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_flowers as flowers  # noqa: E402
import lakes_jungle as jungle  # noqa: E402
import lakes_sky  # noqa: E402
import lakes_swamp as swamp  # noqa: E402
import lakes_water as water  # noqa: E402

kit, rng = lakes.kit, lakes.rng
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 1.7, 4.0, 31.0
DAY = 2.1, "12141494:1:1:0.6:0.7"  # as for lakes-plate.py: the water shows it
DUSK = 1.0, "18501117:1:0.75:0.95:0.95"

skin = swamp.bark()
RUST, RUBY, GOLD = (0.27, 0.115, 0.048), (0.25, 0.085, 0.045), (0.28, 0.165, 0.062)
kinds = [swamp.cypress(f"cypress_{k}", 10 + k, tall, foot, skin, moss, leaf, full) for k, (tall, foot, moss, leaf, full) in enumerate(((21, 1.15, 1.0, RUST, 1.0), (17, 0.85, 1.1, RUBY, 0.9), (24, 1.30, 0.8, RUST, 1.1), (14, 0.70, 1.0, GOLD, 0.8), (19, 0.95, 0.9, GOLD, 1.0)))]
feet = [swamp.knees(f"knees_{k}", 30 + k, skin) for k in range(4)]


def channel(y):
    """The middle of the open water, and half its width."""
    return 5.0 * np.sin(y / 38 + 0.5) - 1.2, np.interp(y, [0, 18, 50, 110, 170], [6.8, 7.2, 7.5, 6.0, 1.0])


# ---- the trees one looks at, by hand; the others keep their distance from each other and from the channel
near = [(-7.4, 12.5, 0, 0.98, 0.4), (8.9, 17.5, 2, 0.92, 2.2), (-12.6, 21.0, 1, 1.0, 4.0), (5.9, 30.0, 4, 1.0, 1.1), (-8.6, 33.0, 3, 1.05, 5.0), (14.6, 27.0, 3, 1.0, 3.0)]
done = [(x, y) for x, y, *_ in near]
trees = list(near)
for _ in range(9000):
    y = 1 / rng.uniform(1 / 230, 1 / 24)
    x = rng.uniform(-1, 1) * (y * 0.72 + 6)
    middle, half = channel(y)
    if abs(x - middle) > half and min(np.hypot(x - a, y - b) for a, b in done) > 2.4 + rng.exponential(3.2):
        done.append((x, y))
        trees.append((x, y, rng.integers(5), np.clip(np.exp(rng.normal(-0.08, 0.30)), 0.42, 1.5), rng.uniform(0, 6.3)))
    if len(trees) > 420:
        break
print("trees", len(trees), flush=True)
for x, y, k, size, turn in trees:
    lean = rng.normal(0, 0.05, 2) if y > 24 else (0, 0)
    for part in kinds[int(k)]:
        swamp.stand(part, x, y, size, turn, lean)
    if y < 90 and rng.random() < 0.8:
        swamp.stand(feet[rng.integers(4)], x + rng.normal(0, 1.5), y + rng.normal(0, 1.2), rng.uniform(0.7, 1.2), rng.uniform(0, 6.3))

# ---- a far wood closes the view
y, x = np.meshgrid(np.linspace(230, 330, 14), np.linspace(-240, 240, 90))
x, y = x.ravel() + rng.uniform(-3, 3, x.size), y.ravel() + rng.uniform(-3, 3, y.size)
which = rng.integers(0, 5, len(x))
for k in range(5):
    for part in kinds[k]:
        s = which == k
        kit.scatter(part.name + " far", [bpy.data.objects.new(part.name, part.data)], np.stack([x[s], y[s], 0 * x[s]], -1), rng.uniform(0.7, 1.1, s.sum()), [1], 0.02)

# ---- what has fallen: feathers of rust on the water, thick where it is stillest
leaf = []
for k in range(4):
    h = flowers.Heap(70 + k)
    c = np.array((RUST, RUBY, GOLD, (0.20, 0.10, 0.045))[k]) * 0.62
    for u in np.linspace(0.05, 1, 15):
        for w in (-1, 1):
            h.blade(np.array([0.09 * u, 0, 0.003]), np.array([0.6, w, 0.0]), flowers.UP, 0.030 * (1.1 - 0.5 * u), 0.004, c, droop=-0.05, rows=3)
    leaf.append(h.plant(f"fallen_{k}"))
n = 60000
y = 1 / rng.uniform(1 / 70, 1 / 3.2, n)
x = rng.uniform(-1, 1, n) * (y * 0.72 + 1)
middle, half = channel(y)
drift = lakes.soft((256, 256), (12, 4), 41)[(y * 6 % 256).astype(int), (x * 2.2 % 256).astype(int)]
keep = drift + np.clip((np.abs(x - middle) - half * 0.55) / 3, -1.2, 1.5) > rng.normal(0.9, 0.45, n)
x, y = x[keep], y[keep]
kit.scatter("fallen", leaf, np.stack([x, y, 0 * x + 0.004], -1), rng.uniform(0.45, 1.05, len(x)), [4, 2, 2, 2], 0.02)

# ---- and rafts of small lily leaves, some gone yellow
skin = jungle.pad_skin()
leaf = [jungle.small_pad(f"leaf_{k}", 60 + k, skin, tone) for k, tone in enumerate(((0.10, 0.145, 0.045), (0.085, 0.125, 0.040), (0.16, 0.15, 0.045), (0.20, 0.15, 0.05)))]
raft = lakes.soft((256, 256), (11, 5), 52)


def afloat():
    while True:
        y = 1 / rng.uniform(1 / 60, 1 / 4.0)
        x = rng.uniform(-1, 1) * (y * 0.70 + 1)
        middle, half = channel(y)
        if raft[int(y * 7) % 256, int(x * 5) % 256] + 0.9 * min(abs(x - middle) / half, 1.6) > 1.65:
            return x, y


x, y, size = jungle.without_overlap(1100, np.clip(rng.normal(0.085, 0.030, 1100), 0.03, 0.17), afloat, rng, gap=0.85, tries=20).T
jungle.alive("lily leaves", leaf, x, y, 0 * x + 0.001, size, [4, 4, 2, 1], 0.01)

DARK = dict(left=((0.0, 0.0), (1.0, 0.0)), own=((0.0, (0.0030, 0.0030, 0.0018)), (1.0, (0.0030, 0.0030, 0.0018))))
lakes.deep(lakes.plain("floor", (0.05, 0.05, 0.04), look=DARK), 3000, -1.5)
water.still(EYE, HALF, 19, wind=0.00018, shortest=0.10, longest=2.4, breath=8.0, calm=0.05)
if light == "night":
    kit.sky("qwantani_sunset_puresky", 4, 3.5, 3.2, (1, 0.46, 0.16), 0.55)
    lakes_sky.mirrored(HALF, PITCH, DUSK[1], DUSK[0], night="dusk")
else:
    kit.sky("qwantani_morning_puresky", 138, 27, 6.6, (1, 0.90, 0.76), 1.0)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
scene = bpy.context.scene
scene.render.use_simplify, scene.cycles.texture_limit_render = True, "2048"
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
