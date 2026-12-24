"""The lake: a still alpine lake under the Teton range. Measured land; scanned rock, snow, trees, boulders and
pebbles (Poly Haven, CC0). public/places/lake/CREDITS.md names them all.

    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01
    python scripts/dev/places/assets.py 2k boulder_01 namaqualand_boulder_0{2,3,4,5,6} rock_07 rock_09 stone_01 qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 4k ganges_river_pebbles marble_cliff_05 gray_rocks kloofendal_48d_partly_cloudy_puresky
    for l in day night lights; do python scripts/dev/lake-scene.py $l /tmp/lake/$l.exr 1920 1200 64; done
    python scripts/dev/lakes-plate.py lake /tmp/lake eye=2.7 pitch=4.6 half=33

`lights` is the same view lit by the northern lights alone: light adds up, so lakes-plate.py lays it over the night.
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
lakes = importlib.import_module("lakes-kit")
kit, rng, Paint, sheet = lakes.kit, lakes.rng, lakes.Paint, lakes.sheet
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 2.7, 4.6, 33.0
kit.start()
land = importlib.import_module("lake-land").LAND
fine = 1.0 if width > 1200 else 0.6

# ---- the range and its trees
lakes.hills(land, 420, 11000, 0.74, fine).data.materials.append(lakes.range_paint())
mix = [4, 4, 4, 1, 1, 1]
lakes.grow("point", land, lakes.trees(1), mix, 640, 1080, 5.2, 0.9, 1.9, EYE, 0.7)
far = lakes.trees(2)
lakes.grow("shore", land, far, mix, 1080, 3000, 7.0, 1.0, 1.9, EYE, 0.7)
lakes.grow("slopes", land, far, mix, 3000, 6500, 10.5, 1.2, 2.1, EYE, 0.7)

# ---- the near shore: a bed of scanned pebbles going down into the water
wander = gaussian_filter(rng.normal(size=4096), 60, mode="wrap")
wander /= wander.std()


def water_edge(x):
    sides = np.clip((np.abs(x + 1) - 7) / 5, 0, 1)
    return 10.4 + 0.75 * np.interp((x + 60) * 24, np.arange(4096), wander) + 9.0 * sides * sides * (3 - 2 * sides)


def bed(x, y):
    q = y - water_edge(x)
    return np.where(q < 0, -q * 0.075, np.maximum(-0.055 * q - 0.0011 * q * q, -9.0))


pebble = lakes.height_picture("ganges_river_pebbles")
patch = gaussian_filter(rng.normal(size=(512, 512)), 9, mode="wrap")
patch = np.clip(0.5 + patch / patch.std() * 1.6, 0, 1)
y = 1 / np.linspace(1 / 4.6, 1 / 95, int(1100 * fine))
y, across = np.meshgrid(y, np.linspace(-1, 1, int(1500 * fine)), indexing="ij")
x = across * (y * 0.78 + 1.5)
which = map_coordinates(patch, [y * 9 % 512, x * 9 % 512], order=1, mode="wrap")
one = lakes.lay(pebble, x, y, 2.16)
c, s = math.cos(0.9), math.sin(0.9)
two = lakes.lay(pebble, c * x - s * y + 0.7, s * x + c * y, 2.16 * 1.35)
bottom = sheet("bed", x, y, bed(x, y) + ((one * which + two * (1 - which)) - 0.5) * 0.085, [("which", which)])


p = Paint("bed")
turned = p.scan("ganges_river_pebbles", "diff", 2.16 * 1.35, 0.9, False)
turned.node.inputs[0].links[0].from_node.inputs["Location"].default_value = (0.7 / 2.916, 0, 0)
p.put(p.mix(p.number("which"), turned, p.scan("ganges_river_pebbles", "diff", 2.16, 0, False)), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.8
lakes.wetted(p)
bottom.data.materials.append(p.m)
y, across = np.meshgrid(np.geomspace(94, 9000, 40), np.linspace(-1, 1, 30), indexing="ij")
sheet("deep", across * y, y, np.full(y.shape, -9.0)).data.materials.append(p.m)


# ---- its loose stones and boulders
small = lakes.stones("stone_01") + lakes.stones("rock_07") + lakes.stones("rock_09") + lakes.stones("namaqualand_boulder_05")
big = [o for a in ("boulder_01", *(f"namaqualand_boulder_0{k}" for k in (2, 3, 4, 6))) for o in lakes.stones(a)]


def strew(name, kinds, n, low, high, power, near, far, sink, spread=0.8):
    y = 1 / rng.uniform(1 / far, 1 / near, n)
    x = rng.uniform(-1, 1, n) * (y * spread + 1)
    keep = map_coordinates(patch, [y * 14 % 512, x * 14 % 512], order=1, mode="wrap") > rng.uniform(-0.3, 0.9, n)
    x, y = x[keep], y[keep]
    size = low + (high - low) * rng.uniform(size=len(x)) ** power
    kit.scatter(name, kinds, np.stack([x, y, bed(x, y) - size * sink], -1), size, [1] * len(kinds), 0.25)


strew("cobbles", small, 5200, 0.06, 0.24, 2.5, 5, 40, 0.12)
strew("stones", small + big, 420, 0.22, 0.55, 2.2, 6, 45, 0.16)
# boulders are placed by hand: they make the picture
for k, (x, y, size, turn) in enumerate((
    (-6.6, 12.2, 2.0, 0.4), (-8.6, 15.5, 2.9, 2.0), (-4.9, 10.0, 0.9, 1.2), (-5.4, 17.5, 1.3, 3.0),
    (6.9, 11.6, 1.7, 5.1), (9.8, 16.0, 3.1, 0.9), (5.2, 9.4, 0.7, 2.2), (6.8, 20.5, 1.5, 4.0),
    (2.2, 24.0, 1.1, 0.3), (-13.5, 27.0, 2.6, 1.0), (15.5, 30.0, 2.2, 3.3), (-1.6, 8.3, 0.55, 1.9),
)):  # fmt: skip
    o = big[k % len(big)].copy()
    o.location, o.scale, o.rotation_euler = (x, y, float(bed(np.array(x), np.array(y))) - size * 0.13), (size,) * 3, (0.05, 0.08, turn)
    bpy.context.scene.collection.objects.link(o)

# a few trees at the sides, close enough to see their needles
for name, x, y, size, turn in (("fir_tree_01_b", -11.6, 17.5, 0.62, 0.5), ("fir_tree_01_c", -9.9, 14.6, 0.36, 2.5), ("fir_tree_01_a", 12.6, 19.0, 0.50, 1.0)):
    o = kit.grab("fir_tree_01", [name + "_LOD0"])[0]
    o.location, o.scale, o.rotation_euler = (x, y, float(bed(np.array(x), np.array(y))) - 0.1), (size,) * 3, (0, 0, turn)
    bpy.context.scene.collection.objects.link(o)

lakes.lake()

# ---- the northern lights: glowing curtains far behind the range
def curtain(points, foot, tall, power, seed):
    """`points`: where it hangs on the map, in kilometres. It glows from a soft lower edge upward, in rays."""
    points = np.array(points, float) * 1000
    t = np.linspace(0, len(points) - 1, 1600)
    from scipy.interpolate import CubicSpline

    path = CubicSpline(np.arange(len(points)), points)(t)
    r = np.random.default_rng(seed)

    def along(size):
        n = gaussian_filter(r.normal(size=1600), size)
        return n / n.std()

    path[:, 1] += 500 * along(40) + 170 * along(14)
    v = np.linspace(0, 1, 140) ** 1.5
    lower = foot * 1000 + 500 * along(120) + 90 * along(30)
    rise = v[:, None] * tall * 1000
    reach = 0.20 * np.exp(0.30 * along(70) + 0.22 * along(16) + 0.10 * along(5))
    glow = np.exp(0.95 * along(110) + 0.36 * along(26) + 0.20 * along(9) + 0.10 * along(3))
    ends = np.clip(np.minimum(t, t[-1] - t) / 0.7, 0, 1) ** 2
    h = v[:, None]
    body = np.clip(h / 0.045, 0, 1) ** 1.6 * (np.exp(-h / reach * 1.5) + 0.16 * np.exp(-h / reach / 1.7)) * (1 - h) ** 1.5
    high = np.clip((h - 0.10) / 0.45, 0, 1)
    glow = body * glow * ends * power / 9
    p = Paint("curtain")
    c = p.ramp(p.number("high"), (0.0, (0.40, 1.0, 0.50)), (0.35, (0.42, 0.95, 0.64)), (0.75, (0.58, 0.50, 0.62)), (1.0, (0.62, 0.34, 0.55)))
    add = p.node("ShaderNodeAddShader", p.node("ShaderNodeEmission", c, p.number("glow")).outputs[0], p.node("ShaderNodeBsdfTransparent").outputs[0])
    p.put(add.outputs[0], next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
    p.m.cycles.emission_sampling = "NONE"  # else every triangle is a lamp to remember: too much memory
    # it is a few kilometres deep, so its folds have no hard edge
    for k in range(9):
        x, y = path[:, 0] + 190 * (k - 4), path[:, 1] + 260 * (k * 4 % 9 - 4)
        fields = [("glow", glow), ("high", np.broadcast_to(high, glow.shape))]
        thin = lambda a: np.array(a)[::2, ::2]  # noqa: E731
        o = sheet("curtain", thin(np.tile(x, (140, 1))), thin(np.tile(y, (140, 1))), thin(lower + rise), [(k, thin(a)) for k, a in fields])
        o.data.materials.append(p.m)


if light == "lights":
    curtain([(-34, 26), (-20, 33), (-9, 38), (-1, 33), (5, 37), (3, 44), (12, 46), (24, 38), (40, 40)], 5.2, 26, 1.0, 3)
    curtain([(-46, 50), (-28, 52), (-12, 56), (6, 54), (26, 56), (50, 50)], 6.4, 24, 0.35, 8)
    world = bpy.data.worlds.new("dark")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[1].default_value = 0
elif light == "night":
    kit.sky("qwantani_moonrise_puresky", 97, 24, 1.3, (0.62, 0.76, 1), 0.32)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 97, 19, 7.0, (1, 0.79, 0.56), 0.5)
bpy.context.scene.cycles.sample_clamp_indirect = 6
kit.render(out, width, height, samples, EYE, PITCH, HALF)
lakes.memory()
