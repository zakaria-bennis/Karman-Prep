"""A birch wood in Karelia in the last week of September: slim white stems, lemon leaves that come down one by one onto
bilberry and moss, a pale lake between the trees, the sun behind thin high cloud; at dusk the last ember over the water.

    python scripts/dev/places/assets.py 2k forest_floor bark_brown_02 mossy_rock moss_01 fern_02 grass_medium_02 grass_bermuda_01 shrub_sorrel_01 dry_branches_medium_01 \\
        rock_moss_set_01 fir_tree_01 kloofendal_misty_morning_puresky
    (and from ambientCG, 2K-JPG, unpacked beside them: LeafSet007 008 021)
    python scripts/dev/golden-birches-scene.py day /tmp/day.exr 2560 1600 192      (then night)
"""
import importlib
import importlib.util
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)


def beside(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(here, f"woods-{name}.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


trees, banyan = beside("trees"), beside("banyan")
banyan.trees = trees
woods, bpy = trees.woods, trees.bpy
kit, rng = woods.kit, woods.rng
m = importlib.import_module("meadows-kit")

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.35, 9.0, 32.0
SHORE = 44.0
kit.start()
r = np.random.default_rng(91)


def land(x, y):
    """Soft hummocks that sink slowly to a lake."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    rough = 0.13 * np.sin(x * 0.9 + 1.7 * np.sin(y * 0.7)) * np.sin(y * 0.8 + 1.4 * np.sin(x * 0.6)) + 0.04 * np.sin(x * 3.1 + 2 * np.sin(y * 2.3)) * np.sin(y * 2.7 + x)
    edge = SHORE + 3 * np.sin(x * 0.12 + 1) + 1.2 * np.sin(x * 0.37)
    beyond = 3.4 * np.clip((y - 620) / 160, 0, 1.6) * (1 + 0.5 * np.sin(x / 70))
    return np.where(y < edge + 4, rough * np.clip((edge - y) / 8, 0, 1) - 1.25 * np.clip((y - 6) / (edge - 6), 0, 1.12) ** 1.5, -1.8) + beyond


woods.ground(land, woods.surface("forest_floor", 2.1, 0.42, 0.7, (1.0, 0.95, 0.75), bump=0.03), "forest_floor", 2.1, 0.05, far=900, spread=1.0)
banyan.water(-1.32, (-900, 900, SHORE - 9, 900), (0.004, 0.006, 0.008), 0.03)


def birch(name="bark_brown_02"):
    """White paper bark: fine dark lines across it, black scars where boughs were, pink where it has peeled, and rough and dark
    at the foot; the twigs are brown."""
    skin = woods.surface(name, 0.8, 0.55, 0.45, (1, 0.95, 0.9), bump=0.006, uv=True)
    p = m.Paint("birch", skin)
    base = next(n for n in p.t.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"]
    rough = base.links[0].from_socket
    where = p.node("ShaderNodeTexCoord").outputs["Object"]
    x, y, z = p.node("ShaderNodeSeparateXYZ", where).outputs
    round_ = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeTexCoord").outputs["UV"]).outputs[0]
    uv = p.node("ShaderNodeCombineXYZ", round_, z, 0.0).outputs[0]  # what marks a birch lies level, however it grows

    def cloud(source, scale, across, up, detail, low, high):
        place = p.node("ShaderNodeMapping", source)
        place.inputs["Scale"].default_value = (across, up, 1 if source is uv else across)
        n = p.node("ShaderNodeTexNoise")
        p.put(place.outputs[0], n.inputs["Vector"])
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, detail
        ramp = p.node("ShaderNodeMapRange", n.outputs[0], low, high)
        return ramp.outputs[0]

    lines = p.sum("MULTIPLY", cloud(uv, 1.0, 9, 120, 1, 0.57, 0.62), cloud(uv, 1.0, 3, 6, 2, 0.40, 0.60))
    fine = p.sum("MULTIPLY", cloud(uv, 1.0, 22, 300, 1, 0.56, 0.66), 0.55)
    scars = cloud(uv, 1.0, 5.0, 5.5, 4, 0.62, 0.65)
    peeled = p.sum("MULTIPLY", cloud(uv, 1.0, 4, 9, 3, 0.62, 0.70), 0.4)
    white = p.mix(cloud(uv, 1.0, 5, 3, 3, 0.35, 0.7), (0.62, 0.625, 0.61, 1), (0.47, 0.47, 0.455, 1))
    white = p.mix(peeled, white, (0.46, 0.36, 0.29, 1))
    white = p.mix(p.sum("MAXIMUM", lines, fine), white, (0.075, 0.062, 0.055, 1))
    white = p.mix(scars, white, (0.028, 0.024, 0.022, 1))
    foot = p.sum("SUBTRACT", p.sum("MULTIPLY", cloud(uv, 1.0, 9, 3, 4, 0.3, 0.7), 1.5), p.sum("MULTIPLY", z, 1.1))
    white = p.mix(p.node("ShaderNodeMapRange", foot, 0.0, 0.25).outputs[0], white, rough)
    away = p.node("ShaderNodeVectorMath", p.node("ShaderNodeCombineXYZ", x, y, 0.0).outputs[0], operation="LENGTH").outputs["Value"]
    white = p.mix(p.node("ShaderNodeMapRange", away, 0.75, 1.25).outputs[0], white, (0.065, 0.045, 0.036, 1))
    p.put(white, base)
    return skin


bark = birch()
lemon = trees.sheet("LeafSet007", 0.95, 1.0, 0.55, 0.524, 0.010, 0.35)
pale = trees.sheet("LeafSet007", 0.85, 0.88, 0.55, 0.545, 0.014, 0.35)  # not all have turned
leaf = trees.leaves("LeafSet007", 0.062, 0.05)
gold = [(leaf, lemon, 5), (leaf, pale, 1)]
high = [trees.tree(f"birch {k}", 140 + k, tall, thick, gold, bark, 0.8, wide, first, full, 0.8, lean, leafy, forks, 11, wander=crook, deep=0.008, foot=0.9, rise=1.6)
        for k, (tall, thick, wide, first, full, lean, leafy, forks, crook) in enumerate((
            (19, 0.150, 3.0, 0.34, 1.6, 0.03, 0.75, 0, 0.30), (17, 0.120, 2.7, 0.38, 1.6, 0.05, 0.6, 0, 0.42), (21, 0.185, 3.4, 0.36, 1.5, 0.03, 0.7, 1, 0.32), (14, 0.085, 2.0, 0.40, 1.5, 0.09, 0.65, 0, 0.5),
            (18, 0.135, 2.8, 0.42, 1.4, 0.04, 0.35, 0, 0.35), (11, 0.060, 1.6, 0.35, 1.4, 0.12, 0.8, 0, 0.6)))]  # fmt: skip
sapling = [trees.tree(f"young {k}", 160 + k, tall, 0.007 * tall, gold, bark, 0.8, 0.28 * tall, 0.15, 1.3, 0.3, 0.1, 0.8, 0, 6, deep=0.003) for k, tall in enumerate((3.4, 2.2, 1.3))]
near = ((-3.1, 6.2, 1.0, 0.3, 2), (-3.75, 6.7, 0.95, 2.1, 1), (4.3, 7.4, 1.0, 1.2, 0), (-6.3, 10.0, 1.0, 4.0, 0), (2.5, 12.8, 0.95, 3.2, 3), (6.4, 11.4, 1.0, 5.1, 2), (7.0, 12.1, 0.9, 0.8, 5), (-2.2, 15.4, 1.0, 2.7, 4), (-8.6, 15.5, 1.0, 1.9, 2), (10.6, 17.0, 1.0, 0.3, 1))
for x, y, s, turn, k in near:
    woods.put(woods.again(high[k]), x, y, float(land(x, y)) - 0.05, turn, s, (0.03 * r.normal(), 0.03 * r.normal()))
p = trees.apart(near, (-60, 60, 15, SHORE - 4), 1500, 2.3, lambda x, y: float(abs(x) < y * 0.75 + 7) * (0.35 if abs(x - 0.6) < 2.2 + y * 0.05 else 0.85))
kit.scatter("wood", high, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.08], -1), rng.uniform(0.75, 1.1, len(p)), [3, 3, 2, 3, 2, 3], 0.05)
q = np.stack([rng.uniform(-24, 24, 60), rng.uniform(-24, 2, 60)], -1)
q = q[np.hypot(q[:, 0], q[:, 1]) > 4.5]
kit.scatter("behind", high, np.stack([q[:, 0], q[:, 1], land(q[:, 0], q[:, 1]) - 0.1], -1), rng.uniform(0.8, 1.1, len(q)), [1] * 6, 0.05)
woods.strew("young", sapling, land, 130, (-36, 36, 8, SHORE - 5), (0.7, 1.2), None, lambda x, y: (np.abs(x - 0.6) > 1.8).astype(float), 0.02, 0.05)
# the other shore: spruce-dark and gold, small and far
p = np.stack([rng.uniform(-620, 620, 9000), rng.uniform(600, 860, 9000)], -1)
firs = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD2" for k in "abc"])
kit.scatter("far shore", firs + high[:2], np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.3], -1), rng.uniform(0.7, 1.2, len(p)), [3, 3, 3, 1, 1], 0.02)

# the floor: bilberry gone wine red, moss, thin yellow grass, and what has come down
low = m.soft(16, 8)
beds = lambda x, y: np.clip(0.55 + 0.6 * m.over(low, x, y, 24), 0.03, 1)  # noqa: E731
berry = kit.grab("shrub_sorrel_01", [f"shrub_sorrel_01_{k}" for k in "abcde"])
wine = woods.turned(berry, "sorrel", 0.75, 0.9, (1.0, 0.60, 0.42), 0.4, 0.43)
woods.strew("bilberry", berry + wine, land, 62000, (-30, 30, 1.5, 42), (1.0, 2.3), None, beds, 0.0, 0.25)
moss = trees.cushions(r, 3, 0.14, 1600, 1.1, 0.06)
woods.strew("moss", moss, land, 26000, (-20, 20, 1.4, 36), (0.6, 1.8), None, lambda x, y: 1.05 - beds(x, y), 0.012, 0.2)
straw, blade = m.leaves("grass_medium_02", hue=0.475, sat=0.75, value=1.6, through=0.45), m.leaves("grass_bermuda_01", hue=0.48, sat=0.8, value=1.5)
for start, end, wide, lod, thin in ((1.4, 9, 0.5, 0, 0.8), (9, 40, 1.5, 1, 0.6)):
    x, y = m.places(start, end, wide * 1.2, HALF, wide)
    ok = rng.uniform(size=len(x)) < np.clip(0.5 - 0.5 * m.over(low, x + 40, y, 20), 0.05, 0.9)
    mixes = [(m.plants("grass_medium_02", r"02_[cde]$"), straw, 5 * thin, 0.5, 1.0, 0.6), (m.plants("grass_bermuda_01", r"01_medium"), blade, 26 * thin, 1.2, 2.4, 0.5)]
    m.spread(f"grass {lod}", [m.patch("grass", mixes, wide, seed=k, fades=True) for k in range(3)], x[ok], y[ok], land, 1.0, None, 0.01, wide=wide * 0.7)
lain = trees.sheet("LeafSet007", 0.85, 1.0, 0.3, 0.514, sheen=0.2)
old = trees.sheet("LeafSet008", 0.7, 0.9, 0.2, sheen=0.15)
down = [(trees.leaves("LeafSet007", 0.062, 0.03), lain, 6), (trees.leaves("LeafSet008", 0.07, 0.03), old, 1)]
trees.fallen("leaves near", lambda x, y: land(x, y) + rng.uniform(0, 0.09, np.shape(x)), down, 60000, (-9, 9, 1.4, 16), r, (0.6, 1.1))
trees.fallen("leaves far", lambda x, y: land(x, y) + rng.uniform(0, 0.12, np.shape(x)), down, 160000, (-36, 36, 9, 42), r, (0.9, 1.6))
trees.banked("banked", land, down, near, 420, r, 1.0, 0.07)
woods.strew("twigs", woods.every("dry_branches_medium_01", ("_a", "_b", "_c")), land, 340, (-20, 20, 2.6, 34), (0.2, 1.0), None, None, -0.012, 0.2)
woods.grade("dry_branches", 0.7, 0.7, (1, 0.96, 0.92))
woods.strew("stones", [o for o in woods.every("rock_moss_set_01", "") if o.type == "MESH"], land, 26, (-22, 22, 6, 38), (0.10, 0.28), None, None, 0.12, 0.1)

if light == "night":
    woods.evening((0.040, 0.052, 0.105), (0.17, 0.085, 0.075), (-5, -3, 24, (1.05, 0.34, 0.075)))  # the last ember over the lake
else:
    kit.sky("kloofendal_misty_morning_puresky", -36, 34, 0.0, (1, 1, 1), 1.15)
    woods.lamp(-36, 34, 11, (1, 0.96, 0.89), 14)  # soft: the sun is a pale patch in the cloud
    woods.milk(420, (-900, 900, SHORE - 6, 899, -3, 5), (0.62, 0.64, 0.66))  # what the night left lying on the water
woods.corner()
woods.steady()
woods.lens(HALF, 8, 2.8)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
