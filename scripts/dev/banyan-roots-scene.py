"""A temple pond in Cambodia: a banyan older than the walls lets its roots down over the water in curtains, holds the fallen
stones in its fingers, and the sun comes gold and green through its leaves; at dusk copper light on the water.

    python scripts/dev/places/assets.py 2k forest_floor mossy_rock trident_maple_bark fern_02 moss_01 \\
        kloofendal_misty_morning_puresky
    (and from ambientCG, 2K-JPG, unpacked beside them: LeafSet018 022 024)
    python scripts/dev/banyan-roots-scene.py day /tmp/day.exr 2560 1600 192      (then night)
"""
import importlib.util
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))


def beside(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(here, f"woods-{name}.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


trees, flowers, tropics, olives, banyan = (beside(n) for n in ("trees", "flowers", "tropics", "olives", "banyan"))
for module in (flowers, tropics, olives, banyan):
    module.trees, module.flowers = trees, flowers
banyan.olives = olives
woods, bpy = trees.woods, trees.bpy
kit, rng = woods.kit, woods.rng

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.5, 6.0, 33.0
kit.start()
r = np.random.default_rng(77)
POND = (-11.0, 9.5, 1.2, 12.2)  # left, right, near, far: its stone rim


def land(x, y):
    """Level ground about the pond, which is cut into it a metre deep; a slow rise behind."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    rough = 0.05 * np.sin(x * 1.7 + 1.6 * np.sin(y * 1.1)) * np.sin(y * 1.5 + 1.3 * np.sin(x))
    inside = np.clip(np.minimum(np.minimum(x - POND[0], POND[1] - x), np.minimum(y - POND[2], POND[3] - y)) / 0.3, 0, 1)
    return 0.45 * (1 - inside) + rough * (1 - inside) - 1.2 * inside + 0.05 * np.maximum(y - 17, 0) ** 1.1


woods.ground(land, woods.surface("forest_floor", 2.0, 0.42, 0.85, (1, 0.90, 0.66), bump=0.03), "forest_floor", 2.0, 0.05, far=140, spread=1.0)
banyan.water(0.0, (POND[0] - 0.4, POND[1] + 0.4, -3.0, POND[3] + 0.4))

# hewn stone: the pond's steps, and what is left of a wall behind it
stone = olives.boxed(woods.surface("mossy_rock", 1.7, 0.95, 0.35, (1.0, 0.97, 0.90), bump=0.02, own=0.0))
woods.whiten(stone, 0.45, 0.5, 0.7, (0.30, 0.38, 0.12), "mossy_rock")
laid = []
for step in range(3):  # down into the water, on the far side and to the left
    top, back = 0.50 - 0.27 * step, 0.42 * step
    x = POND[0] - 1
    while x < POND[1] + 1:
        long = r.uniform(0.7, 1.35)
        if r.uniform() > 0.05 * (step == 0):
            laid.append((x + long / 2, POND[3] + 0.25 - back + r.normal(0, 0.02), top - 0.15 + r.normal(0, 0.012), (long - 0.015, 0.62, 0.30), r.normal(0, 0.012)))
        x += long
    y = 4.0
    while y < POND[3]:
        long = r.uniform(0.7, 1.35)
        laid.append((POND[0] + 0.1 + back + r.normal(0, 0.02), y + long / 2, top - 0.15, (0.62, long - 0.015, 0.30), r.normal(0, 0.012)))
        y += long
for course in range(7):  # the wall, its middle fallen, with a doorway; no stone has kept its place quite
    x = -9.0 + (course % 2) * 0.5
    while x < 13:
        long = r.uniform(0.55, 1.5)
        middle = x + long / 2
        stands = 3.1 + 0.8 * np.sin(middle * 0.55 + 2.2) + 0.45 * np.sin(middle * 1.9) + r.normal(0, 0.2) - 2.6 * np.exp(-(((middle - 0.4) / 2.2) ** 2))
        door = abs(middle - 5.6) < 0.75 and course < 5
        if 0.5 * course < stands and not door and r.uniform() > 0.03:
            laid.append((middle, 17.2 + r.normal(0, 0.06), 0.66 + 0.5 * course + r.normal(0, 0.012), (long - r.uniform(0.01, 0.06), 0.62, 0.49 - r.uniform(0, 0.03)), r.normal(0, 0.035)))
        x += long
laid += [(5.6, 17.15, 0.66 + 0.5 * 5, (2.4, 0.72, 0.46), 0.0)]
for x, y, size in ((0.4, 15.6, 0.8), (1.5, 14.9, 0.65), (-0.6, 15.0, 0.6), (2.3, 16.0, 0.75), (0.9, 13.9, 0.5), (-1.9, 16.2, 0.7), (3.2, 13.6, 0.45), (7.9, 14.2, 0.6)):
    laid.append((x, y, float(land(x, y)) + size * 0.16, (size * 1.3, size * 0.85, size * 0.6), r.uniform(0, 3)))
banyan.blocks("temple", r, laid, stone)

# the banyan: a trunk of many grown together, and limbs that run out over the pond
pale = olives.boxed(woods.surface("trident_maple_bark", 1.1, 1.0, 0.10, (0.97, 1.0, 0.93), bump=0.02))
woods.whiten(pale, 0.55, 0.5, 0.5, (0.32, 0.40, 0.15), "mossy_rock", (-0.4, -0.3, 0.7))
root = woods.surface("trident_maple_bark", 0.5, 1.05, 0.22, (1.0, 0.98, 0.92), bump=0.012, uv=True)
limb = woods.surface("trident_maple_bark", 0.9, 1.0, 0.10, (0.97, 1.0, 0.93), bump=0.02, uv=True)
woods.whiten(limb, 0.45, 0.5, 0.5, (0.32, 0.40, 0.15), "mossy_rock")
FOOT = (-5.6, 14.9)
bole, ends = olives.trunk("banyan trunk", 71, 1.25, 3.3, 4, pale, 0.022)
woods.put(bole, *FOOT, 0.42)
X, Y = FOOT
lines = [
    ([(X, Y, 3.6), (X + 2.0, Y - 2.2, 5.0), (X + 5.0, Y - 4.6, 5.5), (X + 9.0, Y - 6.0, 5.7), (X + 13.5, Y - 6.2, 6.6)], 0.46, 0.13),
    ([(X, Y, 3.8), (X + 2.6, Y - 0.6, 5.6), (X + 7.0, Y - 0.8, 6.3), (X + 12.0, Y - 1.2, 6.4), (X + 17.0, Y - 2.2, 7.6)], 0.42, 0.14),
    ([(X, Y, 3.6), (X - 0.6, Y - 2.6, 4.9), (X - 1.4, Y - 6.0, 5.3), (X - 1.6, Y - 10.0, 6.2)], 0.40, 0.13),
    ([(X, Y, 3.6), (X - 2.6, Y - 1.0, 5.2), (X - 7.0, Y - 1.6, 6.2)], 0.38, 0.12),
    ([(X + 3.4, Y - 3.4, 5.25), (X + 5.0, Y - 6.6, 6.2), (X + 7.6, Y - 9.4, 6.9)], 0.20, 0.08),
    ([(X, Y, 3.8), (X + 1.5, Y + 2.5, 6.0), (X + 6.0, Y + 5.0, 7.5), (X + 12.0, Y + 6.0, 8.5)], 0.36, 0.12),
]
_, fine = banyan.limbs(r, lines, limb)
floor = lambda x, y: np.maximum(land(x, y), -0.05)  # noqa: E731
banyan.curtains(r, fine, land, root, 165, 9, floor, lambda x, y: abs(x / y - 0.03) < 0.17)
paths = []
for _ in range(26):  # over the ground and down the steps
    a, far = r.uniform(-2.6, 0.9), r.uniform(1.8, 4.2)
    s = np.linspace(0.9, far, 12)
    x, y = X + np.cos(a) * s + 0.25 * np.sin(s * 2 + a * 3), Y + np.sin(a) * s
    down = np.where(y < POND[3] + 0.55, np.clip(0.52 - 0.64 * (POND[3] + 0.55 - y), -0.3, 0.52), land(x, y))
    paths.append((np.stack([x, y, down + 0.03 + 0.35 * np.exp(-(s - 0.9) * 2)], -1), r.uniform(0.04, 0.13)))
for x in (-3.4, -2.7, 7.3, 8.4, 9.1):  # over the wall
    h = 3.4 + 0.7 * np.sin(x * 0.55 + 2.2)
    paths.append(([(x + 0.3, 18.2, h + 0.2), (x, 17.2, h + 0.15), (x - 0.1, 16.83, h - 0.3), (x + r.normal(0, 0.25), 16.82, 1.8), (x + r.normal(0, 0.4), 16.78, 0.6), (x + r.normal(0, 0.6), 15.6, 0.50)], r.uniform(0.05, 0.12)))
banyan.gripping(r, paths, root)

# its leaves, and the forest behind
green = {n: trees.sheet(f"LeafSet{n}", *how, turn=0.03, sheen=0.5) for n, how in {"022": (0.95, 1.0, 0.55, 0.485), "018": (0.85, 0.95, 0.55, 0.485), "024": (1.0, 1.0, 0.5, 0.48)}.items()}
fig = trees.leaves("LeafSet018", 0.14, 0.05)
sprig = []
for k in range(10):
    parts = []
    for i in range(int(r.integers(6, 11))):
        flat, uv, tris = fig[r.integers(len(fig))]
        a, h = i * 2.4 + r.normal(0, 0.3), 0.03 * i
        d = np.array([np.cos(a), np.sin(a), r.uniform(-0.1, 0.9)])
        parts.append((np.array([0, 0, h]) + trees.bent(flat, r, 0.8) * r.uniform(0.6, 1.1) @ flowers.frame(d, r)[[0, 2, 1]], uv, tris, r.uniform(size=3)))
    sprig.append(trees.surface_of(f"fig {k}", parts, green["018"]))
starts = []
for line, wide in fine:
    for k in range(int(len(line) * 0.15), len(line), 9):
        d = np.array([r.normal(0, 0.8), r.normal(0, 0.8), r.uniform(0.3, 1.2)])
        starts.append((line[k], d / np.linalg.norm(d), wide[k] * 0.35))
    starts.append((line[-1], line[-1] - line[-3], wide[-1]))
_, tips = olives.crown("banyan twigs", 5, [(a, b / np.linalg.norm(b), c) for a, b, c in starts], limb, 1.9, 0.62)
bpy.context.scene.collection.objects.link(bpy.data.objects["banyan twigs"])
flowers.grown("banyan leaves", sprig, np.array([t[0] for t in tips]), np.array([t[1] for t in tips]), r.uniform(0.8, 1.3, len(tips)), r)
print("banyan", len(tips), "sprigs", flush=True)

broad = [(trees.leaves("LeafSet022", 0.20, 0.05), green["022"], 2), (fig, green["018"], 2)]
small = [(trees.leaves("LeafSet024", 0.12, 0.05), green["024"], 1)]
bark = woods.surface("trident_maple_bark", 1.4, 0.7, 0.5, (1, 0.95, 0.84), bump=0.02, uv=True, own=0.35)
storey = [trees.tree(f"under {k}", 50 + k, tall, 0.012 * tall, what, bark, 1.2, wide, first, 1.2, 0.5, 0.08, 0.9, forks, 7)
          for k, (tall, what, wide, first, forks) in enumerate(((17, broad, 5.0, 0.40, 1), (12, small, 4.0, 0.32, 1), (8, broad, 3.0, 0.25, 0), (4, small, 1.6, 0.12, 1)))]  # fmt: skip
p = trees.apart([(X, Y)], (-70, 70, 19.5, 120), 1300, 3.6, lambda x, y: float(abs(x) < y * 0.75 + 7 and not (abs(x - 1.5) < 3.0 and y < 30)))
kit.scatter("forest", storey, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.1], -1), rng.uniform(0.8, 1.3, len(p)), [3, 3, 3, 3], 0.04)
q = np.stack([rng.uniform(-24, 24, 40), rng.uniform(-22, 0, 40)], -1)
q = q[np.hypot(q[:, 0], q[:, 1]) > 6]
kit.scatter("behind", storey[:3], np.stack([q[:, 0], q[:, 1], np.full(len(q), 0.3)], -1), rng.uniform(0.9, 1.3, len(q)), [1, 1, 1], 0.04)

dry = lambda x, y: ((x < POND[0] - 0.2) | (x > POND[1] + 0.2) | (y > POND[3] + 0.7)).astype(float)  # noqa: E731
ferns, palms = trees.fernery(np.random.default_rng(3), 14), tropics.palms(r, 5)
woods.strew("ferns", ferns, land, 2600, (-40, 40, 9, 60), (0.4, 1.4), None, lambda x, y: dry(x, y) * np.clip(0.4 + 0.7 * np.sin(x * 1.1 + np.sin(y)), 0.05, 1), 0.0, 0.15)
woods.strew("palms", palms, land, 240, (-45, 45, 18.5, 70), (0.6, 1.2), None, lambda x, y: (np.abs(x - 1.5) > 2.0).astype(float), 0.0, 0.08)
near = bpy.data.objects["temple"]
moss = trees.cushions(r, 3, 0.13, 1500, 1.0, 0.035)
trees.clothe("moss on stone", [near], moss, 15000, r, (0, -0.35, 1), 0.2, (0.3, 0.9), 6.0)
trees.clothe("ferns on stone", [near], ferns, 420, r, (0, -0.4, 0.9), 0.3, (0.12, 0.42), 6.0)
trees.clothe("moss on limbs", [bpy.data.objects["limbs"], bole], moss, 7000, r, (0, 0, 1), 0.3, (0.4, 1.0), 9.0)
brown = [(fig, trees.sheet("LeafSet018", 0.9, 0.9, 0.2, 0.42, sheen=0.25), 3), (trees.leaves("LeafSet022", 0.17, 0.03), trees.sheet("LeafSet022", 0.7, 0.8, 0.2, 0.43, sheen=0.25), 2)]
trees.fallen("old leaves", land, brown, 24000, (-16, 16, 12.6, 30), r, (0.6, 1.2), dry)
afloat = lambda x, y: np.full(np.shape(x), 0.012)  # noqa: E731
trees.fallen("leaves on the water", afloat, brown, 420, (POND[0] + 1.2, POND[1] - 0.4, 2.4, POND[3] - 1.2), r, (0.6, 1.1), lambda x, y: np.clip(np.sin(x * 0.9 + 1) + np.sin(y * 1.3 + x * 0.4) - 0.5, 0, 1))
woods.grade("fern_02", 1.2, 0.95, (0.95, 1.0, 0.7), 0.4)

if light == "night":
    woods.evening((0.20, 0.19, 0.25), (0.52, 0.27, 0.17), (-8, 6, 50, (1.7, 0.72, 0.26)))  # copper, the sun just under
else:
    kit.sky("kloofendal_misty_morning_puresky", -34, 40, 0.0, (1, 1, 1), 1.0)
    woods.lamp(-34, 40, 90, (1, 0.88, 0.64), 0.5)
woods.corner()
woods.steady()
woods.lens(HALF, 12, 2.8)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
