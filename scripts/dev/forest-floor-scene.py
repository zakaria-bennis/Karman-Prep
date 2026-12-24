"""On a fallen trunk in an old wood in Poland, from a hand's breadth away: a family of ochre mushrooms in deep moss, wet from the
night, the wood behind them only light and colour; after dark, fireflies.

Everything here is built five times its size, so that a hand's breadth is a metre: the page counts in metres.

    python scripts/dev/places/assets.py 2k leaves_forest_ground dead_tree_trunk_02 moss_01 mossy_rock fern_02 bark_brown_02 \\
        dry_branches_medium_01 kloofendal_misty_morning_puresky
    (and from ambientCG, 2K-JPG, unpacked beside them: LeafSet011 012 014 024)
    python scripts/dev/forest-floor-scene.py day /tmp/day.exr 2560 1600 192      (then night)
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


trees, flowers = beside("trees"), beside("flowers")
flowers.trees = trees
woods, bpy = trees.woods, trees.bpy
kit, rng = woods.kit, woods.rng

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 3.0, -5.0, 27.0
BIG = 5.0
kit.start()
r = np.random.default_rng(13)


def land(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    return 0.22 * np.sin(x * 0.5 + 1) * np.sin(y * 0.4) + 0.08 * np.sin(x * 1.7 + 1.5 * np.sin(y)) * np.sin(y * 1.4) + 0.012 * np.maximum(y - 12, 0)


woods.ground(land, woods.surface("leaves_forest_ground", 2.4 * BIG, 0.34, 0.85, (1, 0.94, 0.72), bump=0.05), "leaves_forest_ground", 2.4 * BIG, 0.2, far=260, spread=1.0)

# the trunk they grow on, lying across the picture
log = woods.put(woods.every("dead_tree_trunk_02", "LOD0")[0], 0.6, 6.4, 0.30, 0.08, BIG * 0.95)
bpy.context.view_layer.update()
box = np.array([log.matrix_world @ v.co for v in log.data.vertices], "f4")
print("log", box.min(0).round(2), box.max(0).round(2), flush=True)


def top_of(x, y):
    """How high the trunk stands there, or the ground beside it."""
    near = np.hypot(box[:, 0] - x, box[:, 1] - y) < 0.12
    return float(box[near, 2].max()) if near.any() else float(land(x, y))


# mushrooms: caps from buttons to parasols, honey to fox, darker in the middle, wet; pale gills, curved stems grown together at the foot
flesh = flowers.silk("mushroom", 0.18, 0.45)
flesh.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.32
flesh.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 0.6
flesh.node_tree.nodes["Principled BSDF"].inputs["Coat Roughness"].default_value = 0.12


def mushroom(foot, head, wide, age, tone):
    """From its foot to under its cap; `age` 0 is a closed button, 1 an open cap whose rim turns up."""
    n, m_ = 26, 64
    u, a = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, np.pi * 2, m_, endpoint=False), indexing="ij")
    wave = 1 + 0.035 * np.sin(3 * a + r.uniform(0, 6)) * u**2 + 0.02 * np.sin(7 * a + r.uniform(0, 6)) * u**4
    arc = u * (np.pi * (0.62 - 0.22 * age))
    x = wide * np.sin(arc) / np.sin(np.pi * 0.5 if age < 0.55 else np.pi * (0.62 - 0.22 * age)) * wave
    z = wide * (0.95 - 0.45 * age) * np.cos(arc) + wide * 0.10 * np.exp(-((u / 0.16) ** 2)) * age - wide * (0.95 - 0.45 * age) * np.cos(np.pi * (0.62 - 0.22 * age))
    z = z + wide * 0.03 * np.sin(5 * a + r.uniform(0, 6)) * u**6
    cap = np.stack([x * np.cos(a), x * np.sin(a), z], -1)
    lines = 0.93 + 0.07 * np.cos(a * 46) * np.clip((u - 0.6) * 3, 0, 1)  # the gills show through at the rim
    paint = tone * ((0.46 + 0.62 * np.clip(u * 1.6, 0, 1)) * lines * (1 + 0.06 * np.sin(a * 11 + u * 9)))[..., None]
    paint = paint + (np.array([0.52, 0.36, 0.15]) - paint) * (np.clip((u - 0.80) * 4, 0, 1) * 0.55)[..., None]
    flecks = (np.sin(a * 23 + 40 * u) * np.sin(u * 60 + 5 * np.sin(a * 4)) > 0.80) & (u < 0.62)
    paint = np.where(flecks[..., None], paint * 0.62, paint)
    g, b = np.meshgrid(np.linspace(0, 1, 8), np.linspace(0, np.pi * 2, 360, endpoint=False), indexing="ij")
    rim_x, rim_z = np.interp(b, np.append(a[0], np.pi * 2), np.append(x[-1], x[-1][0])), np.interp(b, np.append(a[0], np.pi * 2), np.append(z[-1], z[-1][0]))
    fold = np.where(np.arange(360) % 4 < 2, 1.0, 0.0)[None] * np.sin(np.pi * np.clip(g * 0.96 + 0.02, 0, 1)) * wide * 0.10
    q = 1 - g * 0.86
    gills = np.stack([rim_x * q * np.cos(b), rim_x * q * np.sin(b), rim_z + wide * 0.16 * np.sin(g * np.pi / 2) - fold], -1)
    gpaint = np.array([0.50, 0.38, 0.22]) * (0.62 + 0.38 * (fold > wide * 0.02))[..., None]
    foot, head = np.asarray(foot, float), np.asarray(head, float)
    t = np.linspace(0, 1, 22)[:, None]
    middle = (foot + head) / 2 + np.array([head[0] - foot[0], head[1] - foot[1], 0]) * 0.30
    line = foot * (1 - t) ** 2 + 2 * middle * t * (1 - t) + head * t**2
    thick = wide * (0.13 + 0.05 * (1 - age)) * (1.25 - 0.35 * t[:, 0])
    sv, sf, _ = trees.tube(line, thick, 16, 1.0)
    st = np.repeat(np.linspace(0, 1, 22), len(sv) // 22)
    stem = np.array([0.46, 0.34, 0.17]) * (1 - st[:, None]) * 0.35 + np.array([0.56, 0.45, 0.27]) * st[:, None] + 0.02 * np.sin(np.arange(len(sv)) * 2.3)[:, None]
    ring = np.exp(-(((st - 0.80) / 0.025) ** 2))[:, None]
    stem = stem * (1 - 0.4 * ring)
    way = line[-1] - line[-4]
    turn = flowers.frame(way / np.linalg.norm(way) + r.normal(0, 0.10, 3), r)
    parts = [((cap.reshape(-1, 3) + [0, 0, -wide * 0.04]) @ turn + head, flowers.sheet_of(n, m_, True), np.clip(paint, 0.004, 0.9).reshape(-1, 3)),
             ((gills.reshape(-1, 3) + [0, 0, -wide * 0.05]) @ turn + head, flowers.sheet_of(8, 360, True), np.clip(gpaint, 0.004, 0.9).reshape(-1, 3)),
             (sv, sf, np.clip(stem, 0.004, 0.9))]  # fmt: skip
    rim = (cap[-1] + [0, 0, -wide * 0.04]) @ turn + head
    return parts, rim


def family(x, y, many, spread, tall, wide):
    """A tuft of them from one foot, the grown ones outside and above, buttons between."""
    parts, rims, z = [], [], top_of(x, y)
    taken = []
    for i in range(many * 6):
        if len(taken) == many:
            break
        age = float(np.clip(r.beta(2.0, 1.4), 0.03, 1)) if len(taken) < many * 0.65 else r.uniform(0, 0.25)
        a, far = r.uniform(0, 6.28), spread * r.uniform(0.15, 1.0)
        size = wide * (0.32 + 0.80 * age) * r.uniform(0.8, 1.15)
        head = np.array([x + far * np.cos(a), y + far * np.sin(a) * 0.7, z + tall * (0.35 + 0.75 * age) * r.uniform(0.8, 1.2)])
        if any(np.linalg.norm((head - h) * [1, 1, 1.6]) < (size + s) * 0.80 for h, s in taken):
            continue
        taken.append((head, size))
        tone = np.array([0.40, 0.185, 0.040]) * (1 - age * 0.30) * r.uniform(0.75, 1.15) + np.array([0.10, 0.085, 0.02]) * age
        made, rim = mushroom((x + (head[0] - x) * 0.28, y + (head[1] - y) * 0.28, z - 0.12), head, size, age, tone)
        parts += made
        rims.append(rim)
    o = flowers.painted("mushrooms", parts, flesh)
    bpy.context.scene.collection.objects.link(o)
    return rims


rims = family(-1.55, 6.15, 15, 0.62, 1.00, 0.29) + family(2.45, 6.35, 9, 0.44, 0.72, 0.24) + family(0.95, 7.0, 5, 0.25, 0.40, 0.13) + family(-3.7, 7.1, 7, 0.4, 0.7, 0.2)
# last night's water at their rims
glass = bpy.data.materials.new("drop")
glass.use_nodes = True
skin = glass.node_tree.nodes["Principled BSDF"]
skin.inputs["Transmission Weight"].default_value, skin.inputs["IOR"].default_value, skin.inputs["Roughness"].default_value = 1.0, 1.333, 0.0
bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1)
drop = bpy.context.object
drop.data.polygons.foreach_set("use_smooth", np.ones(len(drop.data.polygons), bool))
drop.data.materials.append(glass)
bpy.context.scene.collection.objects.unlink(drop)
hang = np.concatenate([rim[[r.integers(len(rim))]] for rim in rims for _ in range(int(r.integers(0, 4)))])
size = r.uniform(0.012, 0.026, len(hang))
kit.scatter("drops", [drop], hang - np.stack([0 * size, 0 * size, size * 0.7], -1), size, [1], 0.0)

# moss, deep and of three kinds, on the trunk and about it
short, plump = trees.cushions(r, 3, 0.13, 2600, 1.1, 0.04, 0.8), trees.cushions(r, 3, 0.12, 2600, 1.0, 0.09, 0.8)
gold = woods.turned(short, "moss", 1.25, 1.0, (1.0, 0.92, 0.55), 0.3, 0.47)
moss = short + plump + gold
woods.grade("moss_01", 1.5, 0.95, (0.98, 1.0, 0.62))
trees.clothe("moss on the trunk", [log], moss, 5200, r, (0, -0.25, 1), 0.05, (1.0, 3.0), 9.0)
woods.strew("moss", moss, land, 5200, (-22, 22, 2.6, 40), (1.6, 4.6), None, lambda x, y: np.clip(0.4 + 0.6 * np.sin(x * 0.5 + 1.6 * np.sin(y * 0.3)), 0.05, 1), 0.05, 0.2)
brown = [(trees.leaves("LeafSet011", 0.09 * BIG, 0.012), trees.sheet("LeafSet011", 0.85, 0.95, 0.25, sheen=0.35), 2), (trees.leaves("LeafSet012", 0.11 * BIG, 0.012), trees.sheet("LeafSet012", 0.75, 1.0, 0.25, sheen=0.35), 1)]
trees.fallen("old leaves", land, brown, 7000, (-24, 24, 2.4, 60), r, (0.6, 1.2))
trees.fallen("leaves on the trunk", lambda x, y: np.array([top_of(a, b) + 0.05 for a, b in zip(np.ravel(x), np.ravel(y), strict=True)]), brown, 26, (-5, 5, 5.7, 7.2), r, (0.4, 0.9))
ferns = trees.fernery(np.random.default_rng(3), 14)
woods.grade("fern_02", 1.1, 0.95, (0.95, 1.0, 0.7), 0.45)
woods.strew("ferns", ferns, land, 190, (-34, 34, 9, 70), (2.6, 6.0), None, None, 0.0, 0.15)
woods.strew("twigs", woods.every("dry_branches_medium_01", ("_a", "_b", "_c")), land, 60, (-14, 14, 4, 30), (1.2, 3.0), None, None, -0.02, 0.2)

# the wood behind, out of focus
bark = woods.surface("bark_brown_02", 1.1, 0.5, 0.7, (1, 0.95, 0.85), bump=0.04, uv=True, own=0.3)
green = [(trees.leaves("LeafSet014", 0.085, 0.05), trees.sheet("LeafSet014", 1.0, 0.95, 0.55, 0.47, 0.03, 0.3), 2), (trees.leaves("LeafSet024", 0.09, 0.05), trees.sheet("LeafSet024", 1.1, 1.0, 0.55, 0.44, 0.03, 0.3), 1)]
wood = [trees.tree(f"tree {k}", 330 + k, tall, thick, green, bark, 1.0, wide, first, 1.4, 0.7, 0.05, 0.85, 0, 8) for k, (tall, thick, wide, first) in enumerate(((16, 0.24, 4.6, 0.30), (13, 0.16, 3.8, 0.24), (6, 0.05, 2.0, 0.15)))]
q = trees.apart([(0, 0)], (-150, 150, 26, 260), 900, 11, lambda x, y: float(abs(x) < y * 0.62 + 20))
kit.scatter("wood", wood, np.stack([q[:, 0], q[:, 1], land(q[:, 0], q[:, 1]) - 0.4], -1), rng.uniform(3.8, 5.6, len(q)), [3, 3, 4], 0.03)
q = np.stack([rng.uniform(-90, 90, 34), rng.uniform(-90, 10, 34)], -1)
q = q[np.hypot(q[:, 0], q[:, 1]) > 24]
kit.scatter("behind", wood, np.stack([q[:, 0], q[:, 1], np.full(len(q), -0.3)], -1), rng.uniform(4, 5.4, len(q)), [1, 1, 1], 0.03)

if light == "night":
    woods.evening((0.050, 0.075, 0.085), (0.075, 0.100, 0.085), (-20, 40, 50, (0.09, 0.11, 0.085)))
else:
    kit.sky("kloofendal_misty_morning_puresky", -40, 38, 0.0, (1, 1, 1), 1.3)
    woods.lamp(-40, 36, 80, (1, 0.87, 0.64), 0.6)
woods.corner()
woods.steady()
woods.lens(HALF, 5.9, 0.30)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
