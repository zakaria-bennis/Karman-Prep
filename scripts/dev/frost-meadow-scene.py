"""The frost meadow: low in white grass at sunrise on the Murnau moor in Bavaria (measured land), with bare frosted
trees in the mist and wooded mountains behind. Scanned grass, shrubs, trees and firs;
public/places/frost-meadow/CREDITS.md names them all.

    python scripts/dev/winter-land.py murnau 47.655 11.170 13,16000 11,50000
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01
    python scripts/dev/places/assets.py 2k grass_medium_01 grass_medium_02 grass_bermuda_01 tree_small_02 island_tree_02 snow_field_aerial snow_03
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_02 marble_cliff_05 snow_02 qwantani_sunrise_puresky qwantani_moonrise_puresky
    for l in day night; do python scripts/dev/frost-meadow-scene.py $l /tmp/fm/$l.exr 1920 1200 64; done
"""
import importlib
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
kit.start()
w = importlib.import_module("winter-kit")
bpy, rng = kit.bpy, kit.rng
EYE, PITCH, HALF = 0.62, 2.6, 28.0
fine = 1.0 if width > 1200 else 0.5
land = w.Land("murnau", 180, smooth=0.5)
land.level = land(0.0, 0.0)
FROST = (0.86, 0.885, 0.92)

# ---- the mountains behind, under dark woods white with frost
meet = lambda x, y, z: z - 45 * np.clip((1400 - y) / 600, 0, 1)  # noqa: E731    under the meadow, where they meet
hills = w.bare_rock("hills", 190, (0.95, 0.97, 1.0), 0.5)
w.mountains("hills", land, 700, 30000, HALF, 0.0014 / fine, int(1900 * fine), 3.1, 0.7, meet)[0].data.materials.append(hills.m)
patchy = w.soft((512, 512), (16, 6, 2), 4)


def wood(x, y, z):
    clump = w.map_coordinates(patchy, [y / 18 % 512, x / 18 % 512], order=1, mode="grid-wrap")
    return np.clip(np.where(z > 14, 0.95 + 0.4 * clump, 0.9 * (clump - 1.15)), 0, 0.95)


far = w.firs(2, 1.0)
w.grow("copses", far, [1] * 3, land, EYE, 900, 3000, 9, 0.7, 1.3, wood, HALF)
w.grow("slopes", far, [1] * 3, land, EYE, 3000, 9000, 11.5, 1.1, 1.9, wood, HALF)

# ---- the ground: a meadow that swells and dips a little
swell = w.relief("snow_field_aerial")


def ground(x, y):
    return 0.55 * w.lay(swell, x, y, 95, 0.7) + 0.16 * w.lay(swell, x + 7, y, 23, 0.2) - 0.55 * w.lay(swell, 0.0, 0.0, 95, 0.7) - 0.05


y = np.geomspace(0.5, 1500, int(700 * fine))
y, across = np.meshgrid(y, np.linspace(-1, 1, int(700 * fine)), indexing="ij")
x = across * (y * 0.62 + 1.0)
floor = w.sheet("floor", x, y, ground(x, y) * np.clip(1.4 - y / 700, 0, 1))
p = w.Paint("floor")
p.set(Base_Color=p.mix(0.65, p.tone(p.scan("snow_03", "colour", 1.7), 0.7, 0.75), (0.47, 0.45, 0.45)), Roughness=0.9)
floor.data.materials.append(p.m)


# ---- frost on what grows: white crystals, thickest at the tips
def frosted(o, foot=0.12, tip=0.85, reach=0.25, fur=0.0):
    co = w.points_of(o)
    high = np.clip((co[:, 2] - co[:, 2].min()) / reach, 0, 1)
    clump = w.map_coordinates(CLUMP, (co / 0.02 % 64).T, order=1, mode="grid-wrap")
    much = np.clip(foot + (tip - foot) * high + 0.22 * clump, 0, 1)
    o.data.attributes.new("snow", "FLOAT", "POINT").data.foreach_set("value", much.astype("f4"))
    if fur:  # hoar stands off the twigs and makes them thicker
        n = np.empty(len(co) * 3, "f4")
        o.data.vertices.foreach_get("normal", n)
        o.data.vertices.foreach_set("co", (co + n.reshape(-1, 3) * (fur * (0.7 + 0.5 * clump))[:, None]).astype("f4").ravel())
        o.data.update()
    for m in o.data.materials:
        if m and not m.get("white"):
            m["white"] = True
            q = w.Paint("", m)
            wood = "trunk" in m.name or m.name == "island_tree_02"  # bark shows through; twigs and blades hardly do
            w.whiten(q, None, FROST, 0.55, 0.62, 0.72, ((0.62, 0.0), (1.1, 0.75)) if wood else ((0.38, 0.03), (0.92, 0.92)), 0.03 if wood else 0.004)
    return o


CLUMP = w.soft((64, 64, 64), (2.2, 0.8), 8)


def grass(asset, names, **how):
    return [frosted(o, **how) for o in kit.grab(asset, [f"{asset}_{n}" for n in names])]


def sow(name, kinds, weights, start, end, count, low, high, flock=0.0, sink=0.01):
    """Plants over the meadow, as many to a part of the picture near and far."""
    y = 1 / rng.uniform(1 / end, 1 / start, count) if end < 40 else start * (end / start) ** rng.uniform(size=count)
    x = rng.uniform(-1, 1, count) * (y * 0.60 + 0.5)
    thick = w.map_coordinates(patchy, [y / 0.5 % 512, x / 0.5 % 512], order=1, mode="grid-wrap")
    keep = thick * flock + rng.uniform(size=count) > flock * 0.9
    x, y, thick = x[keep], y[keep], thick[keep]
    size = rng.uniform(low, high, len(x)) * (1 + 0.16 * np.clip(thick, -1.5, 1.5))
    kit.scatter(name, kinds, np.stack([x, y, ground(x, y) - sink], -1), size, weights, 0.16)


tufts = grass("grass_medium_01", [f"{k}_LOD0" for k in ("large_a", "large_b", "large_c", "mid_a", "mid_b", "tall_a", "tall_b", "tall_c")], reach=0.18)
thin = grass("grass_medium_01", [f"{k}_LOD2" for k in ("large_a", "large_b", "mid_a", "tall_a", "tall_b")], foot=0.45, tip=1.0, reach=0.15)
reeds = grass("grass_medium_02", ("b", "c", "d", "e"), foot=0.15, tip=0.95, reach=0.3)
seeds = grass("grass_bermuda_01", [f"seedling_{k}" for k in "abcd"] + ["single_a", "single_b"], foot=0.2, tip=1.0, reach=0.12)
many = 1.0 if width > 1200 else 0.6
sow("near", tufts, [3, 3, 3, 2, 2, 3, 3, 3], 1.0, 14, int(60000 * many), 0.8, 1.5)
sow("middle", thin, [3, 3, 2, 3, 3], 12, 160, int(420000 * many), 1.0, 1.9)
sow("reeds", reeds, [2, 3, 2, 3], 1.4, 70, 11000, 0.8, 1.9, 0.9)
sow("seeds", seeds, [3, 3, 3, 3, 2, 2], 1.2, 30, 9000, 1.6, 3.6, 0.7)


# ---- bare trees, every twig white
def bare(asset, name):
    o = kit.grab(asset, [name])[0]
    leaves = [i for i, m in enumerate(o.data.materials) if m and "leaves" in m.name]
    import bmesh

    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index in leaves], context="FACES")
    b.to_mesh(o.data)
    b.free()
    return frosted(o, foot=0.3, tip=0.95, reach=2.0, fur=0.002)


a, b = bare("tree_small_02", "tree_small_02_LOD0"), bare("island_tree_02", "island_tree_02_LOD0")
for o, x, y, size, turn in (
    (a, -9.5, 21.0, 1.55, 0.4), (b, -15.0, 31.0, 1.9, 2.0), (a, -27.0, 52.0, 2.2, 3.4), (b, 13.5, 27.0, 1.5, 4.4), (a, 25.0, 46.0, 2.1, 1.6),
    (a, 40.0, 75.0, 2.4, 5.2), (b, -14.0, 78.0, 2.3, 0.9), (a, -46.0, 95.0, 2.6, 2.6), (b, 60.0, 120.0, 2.8, 3.0), (a, 12.0, 130.0, 2.2, 4.0),
):  # fmt: skip
    w.stand(o, x, y, ground(x, y) - 0.06, size, turn)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", 74, 24, 3.6, (0.97, 0.98, 1), 0.2)
    w.deepen_sky(1.0, 1.0, (0.62, 0.90, 1.14))  # the shade is lit by the blue sky
else:
    kit.sky("qwantani_sunrise_puresky", 36, 5.5, 4.0, (1, 0.62, 0.36), 0.34)
bpy.context.scene.cycles.sample_clamp_indirect = 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
