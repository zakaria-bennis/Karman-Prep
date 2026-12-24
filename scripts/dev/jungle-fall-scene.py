"""The jungle fall: a tall thin fall into a green pool, looked at from under huge wet leaves.

    python scripts/dev/jungle-fall-scene.py <day|night> <out.exr> <width> <height> <samples>
"""
import importlib
import math
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s = importlib.import_module("streams-kit")
j_, f_ = importlib.import_module("streams-jungle"), importlib.import_module("streams-fall")
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF, SUN, MOON = 1.35, 8.0, 32.0, -62, 148
FOOT = np.array([-1.6, 17.0])
kit.start()
fine = 1.0 if width > 1200 else 0.6
big, mid, small = s.Wander(9, 1), s.Wander(2.6, 2), s.Wander(0.8, 3)


def outside(x, y):
    """How far beyond the pool's edge (below 0: in the water)."""
    return np.hypot((x + 0.6) / 1.12 * (1 + 0.95 * smooth(9, 3, y)), y - 10.8) - 8.0 + 0.6 * mid(x, y) + 0.2 * small(x, y)


def ground(x, y):
    d = outside(x, y)
    bank = 0.45 * smooth(-0.3, 1.4, d) * (0.35 + 0.65 * smooth(3, 6, y)) + 0.24 * np.maximum(0, d - 0.6) + 0.9 * np.maximum(0, d - 5)
    return -2.2 * smooth(0.5, -4.4, d) - 0.05 + np.minimum(bank, 16) + 0.06 * small(x, y) + 0.22 * mid(x, y) * smooth(0.5, 3, d) * smooth(2, 7, y)


rocks = s.Rocks()
MOSSY = [("rock_moss_set_01", f"rock_moss_set_01_rock0{k}") for k in (1, 2, 3, 4, 5, 6)]
MOSSY += [("rock_moss_set_02", f"rock_moss_set_02_rock{k:02d}") for k in (7, 8, 9, 10, 11, 12, 13)]
# the cliff: a wide bay of rock, higher than the picture on both sides
wall = [rocks.put(a, x, y, z, size, turn) for a, x, y, z, size, turn in (
    ("mountainside", -1.6, 21.0, -2.0, 17.5, 0.15), ("mountainside", -11.5, 18.5, -2.4, 19.0, 0.75), ("mountainside", 9.5, 19.5, -2.6, 20.0, 2.5),
    ("mountainside", -16.5, 10.0, -2.0, 17.0, 1.35), ("mountainside", 17.0, 11.0, -2.0, 17.0, -1.3), ("rock_face_01", 2.6, 18.6, -1.4, 6.4, -0.25), ("rock_face_02", -6.2, 17.4, -1.4, 6.0, 0.35),
)]  # fmt: skip
for x, y, size, turn, k in (
    (-4.6, 5.8, 1.9, 0.5, 0), (4.9, 6.6, 2.3, 2.0, 3), (-3.9, 16.2, 1.9, 1.1, 6), (1.2, 16.9, 1.7, 4.0, 8), (3.6, 16.2, 2.4, 3.0, 9), (-6.6, 13.6, 2.6, 0.3, 4), (6.6, 12.5, 2.7, 5.2, 7),
    (2.3, 10.2, 1.0, 0.8, 10), (3.1, 9.4, 0.7, 2.6, 2), (-2.9, 9.0, 0.8, 1.7, 5),
):  # fmt: skip
    a, n = MOSSY[k]
    rocks.put(a, x, y, max(float(ground(np.array(x), np.array(y))), -0.5) - size * 0.16, size, turn, n, tuple(rng.normal(0, 0.12, 2)))
for _ in range(240):
    a_, r_ = rng.uniform(0, math.tau), 8.0 + rng.normal(0.2, 0.6)
    x, y, size = -0.6 + 1.12 * r_ * math.cos(a_), 10.6 + r_ * math.sin(a_), 0.2 + 1.0 * rng.uniform() ** 2.4
    if y > 2.6:
        a, n = MOSSY[rng.integers(13)]
        rocks.put(a, x, y, float(ground(np.array(x), np.array(y))) - size * 0.2, size, rng.uniform(0, 6.3), n, tuple(rng.normal(0, 0.2, 2)))

# ---- the pool: rings from the foot of the fall
CELL, X0, Y0 = 0.03, -10.5, 1.0
gy, gx = np.meshgrid(Y0 + np.arange(640) * CELL, X0 + np.arange(680) * CELL, indexing="ij")
away = np.hypot((gx - FOOT[0]) / 1.3, gy - FOOT[1])
wave = sum(a * np.sin(away * math.tau / l + 1.9 * mid(gx * 0.7 + k * 9, gy * 0.7) + k) for k, (l, a) in enumerate(((0.62, 1.0), (0.37, 0.6), (0.95, 0.9))))
top = 0.0045 * wave * np.exp(-away / 4.0)
threads = gaussian_filter(rng.normal(size=gx.shape), 2.0)
foam = np.exp(-((away / 1.1) ** 2)) * 1.2 + 0.35 * np.exp(-away / 1.2) * np.clip(1 + 0.9 * small(gx * 1.6, gy * 1.6), 0, 2)
level = s.Map("water", (top, np.clip(foam, 0, 1.2), np.maximum(0, -ground(gx, gy)), threads / threads.std() * 0.55), X0, Y0, CELL)
y, x = np.meshgrid(np.linspace(1.1, 19.5, 620), np.linspace(-10.4, 9.4, 660), indexing="ij")
water = s.sheet("water", x, y, level.at(0, x, y))
water.data.materials.append(s.water_material(level, painted=0.35, ridge=0.0014, ripple=0.0010, tint=(0.88, 0.97, 0.92), roughness=0.015))
os.makedirs(s.KEPT, exist_ok=True)
turn_ = np.arctan2(gy - FOOT[1], gx - FOOT[0])
speed = 0.7 * np.exp(-away / 3.0)
np.savez(f"{s.KEPT}/jungle-fall-made-made.npz", top=top, white=np.clip(foam, 0, 1), u=speed * np.cos(turn_), v=speed * np.sin(turn_), wet=np.ones_like(top))

cliff = f_.Cliff(wall)
cliff.face(-5.0, 2.0, -0.2, 17.0, 24.0)
SILK = f_.silk()
edge = float(np.interp(FOOT[0], cliff.fx, cliff.tops))
print("edge", cliff.tops[::12].round(1), flush=True)
for k in range(4):
    o = cliff.veil(f"fall-{k}", FOOT[0] + (k - 1.5) * 0.14, 0.50 - 0.05 * k, 0.0, 1.0 - 0.15 * k, 40 + k, 0.36, 0.7, SILK)
    o.visible_camera = s.WHITE  # what the pool mirrors; the fall itself is filmed (streams-photo.py)

# ---- ground and rock: black, wet, and green wherever anything can hold
x, y = s.view_grid(1.4, 60, int(900 * fine), int(1300 * fine), 0.85, 2.5)
under = smooth(0.12, -0.15, outside(x, y))
dirt = s.height_picture("ganges_river_pebbles")
land = s.sheet("land", x, y, ground(x, y) + smooth(20, 10, y) * (s.lay(dirt, x, y, 1.6) - 0.5) * 0.06, [("bed", under)])
p = s.Paint("land")
soil = p.mix(0.5, p.scan("forest_leaves_02", "diff", 1.8, 0.5), p.scan("Moss003", "diff", 0.9))
p.put(p.mix(p.step(p.number("bed"), 0.3, 0.7), p.mix(1.0, soil, (0.30, 0.32, 0.18, 1), "MULTIPLY"), p.tone(p.scan("ganges_river_pebbles", "diff", 1.6), 0.5, 1.0)), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.8
s.wetted(p, level, (0.34, 0.68, 0.54), 1.3)
land.data.materials.append(p.m)
for m in rocks.materials:
    q = s.Paint("", m)
    q.put(q.mix(1.0, q.tone(q.current("Base Color"), 0.5, 0.60), (0.92, 0.95, 0.90, 1), "MULTIPLY"), q.body.inputs["Base Color"])
    q.put(q.sum("MULTIPLY", q.current("Roughness"), 0.55), q.body.inputs["Roughness"])
    s.grained(q)
    s.mossy(q, 0.58, tint=(0.95, 0.95, 0.60))
    s.wetted(q, level, (0.34, 0.68, 0.54), 1.3)
rocks.moss("moss", 700000, 20, level, (1.4, 3.6), 0.0)


# ---- plants
def shiny(objects, rough=0.24):
    """Wet leaves: they mirror the sky."""
    for m in {m for o in objects for m in o.data.materials}:
        for n in m.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                for wire in list(n.inputs["Roughness"].links):
                    m.node_tree.links.remove(wire)
                n.inputs["Roughness"].default_value = rough
    return objects


broad = shiny(s.leaves(s.tinted(kit.grab("anthurium_botany_01", ["anthurium_botany_01_a", "anthurium_botany_01_b", "anthurium_botany_01_c", "anthurium_botany_04_d"]), (0.75, 0.95), (0.7, 1.05), (0.47, 0.495))))
striped = shiny(s.leaves(s.tinted(kit.grab("calathea_orbifolia_01", [f"calathea_orbifolia_01_{k}" for k in "abc"]), 0.85, 0.85, 0.49)))
hands = shiny(s.leaves(s.tinted(kit.grab("pachira_aquatica_01", [f"pachira_aquatica_01_leaves_{k}" for k in "abcd"]), (0.75, 0.95), (0.7, 1.05), (0.47, 0.495))), 0.32)
ferns = s.leaves(s.tinted(kit.grab("fern_02", j_.FERNS), (0.70, 0.90), (0.6, 0.95), (0.465, 0.492)))


def bankside(name, objects, n, near, far, low, high, clump, cut, by=0.5, lean=0.2, bend=0.7, open_=1.0):
    x, y = s.sow(n, near, far, 0.8, 2.0, bend)
    ok = (outside(x, y) > by) & (clump(x, y) > cut + rng.normal(0, 0.3, n)) & (np.hypot(x, y) > 1.9)
    ok &= (np.abs(x + 0.02 * y) > open_ * (0.55 + 0.44 * y)) | (y > 13)  # a window through them to the water
    s.plant(name, objects, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, low, high, None, lean)


bankside("broad", broad, 2600, 2.2, 26, 0.7, 1.9, s.Wander(2.0, 5), -0.1)
bankside("striped", striped, 1500, 2.2, 16, 0.8, 1.7, s.Wander(1.4, 6), 0.3)
bankside("hands", hands, 2600, 3.5, 30, 1.0, 2.6, s.Wander(2.6, 7), -0.2, 1.0, open_=1.25)
bankside("ferns", ferns, 5200, 2.2, 28, 0.6, 1.7, s.Wander(1.8, 8), -0.2, 0.3)
at = cliff.ledges(11000, -17, 17, 8, 24, 0.12)
at = at[(np.abs(at[:, 0] - FOOT[0]) > 1.25) | (at[:, 1] > 22)]
kind = rng.integers(0, 10, len(at))
for name, objects, some, low, high in (("ledge ferns", ferns, kind < 5, 0.7, 1.9), ("ledge broad", broad, (kind >= 5) & (kind < 7), 0.6, 1.5), ("ledge hands", hands, kind >= 7, 0.9, 2.2)):
    q = at[some]
    s.plant(name, objects, q[:, 0], q[:, 1], q[:, 2] - 0.05, low, high, None, 0.45)
# the bank at our feet: moss, small ferns, seedlings, all low enough to look over
x, y = s.sow(60000, 1.6, 9, 0.8, 1.5)
ok = outside(x, y) > 0.02
strands = s.tinted(kit.grab("moss_01", [f"moss_strand_{k}_LOD1" for k in ("tall_a", "tall_b", *"abcdefghij")]), (0.70, 0.90), (0.55, 0.85), (0.478, 0.497))
s.plant("floor moss", s.tufts(strands, 26, 0.05, 8, 6), x[ok], y[ok], ground(x[ok], y[ok]) - 0.003, 0.9, 2.2, None, 0.15)
for name, objects, n, low, high in (("low ferns", ferns, 900, 0.18, 0.42), ("low striped", striped, 420, 0.35, 0.75), ("low broad", broad, 260, 0.16, 0.38)):
    x, y = s.sow(n, 1.9, 8, 0.8, 1.5)
    ok = (outside(x, y) > 0.05) & (mid(x * 1.7 + 9, y * 1.7) > -0.5)
    s.plant(name, objects, x[ok], y[ok], ground(x[ok], y[ok]) - 0.02, low, high, None, 0.25)
# the big leaves we look out from under
for x, y, z, size, turn, tip, k in (
    (-1.75, 2.0, 0.05, 1.05, 0.4, 0.25, 0), (-2.5, 2.7, 0.30, 1.35, 2.1, 0.2, 1), (2.05, 2.1, 0.0, 1.0, 3.6, -0.25, 0), (2.9, 3.0, 0.25, 1.45, 5.0, -0.2, 2), (-3.6, 4.0, 0.5, 1.6, 1.0, 0.1, 0), (4.1, 4.3, 0.5, 1.7, 4.1, -0.1, 1),
):  # fmt: skip
    o = s.link(broad[k].copy())
    o.location, o.scale, o.rotation_euler = (x, y, z), (size,) * 3, (0.15, tip, turn)
for x, y, size, turn, k, lean in (  # and the young trees beside us that frame it
    (-2.75, 4.0, 1.9, 0.4, 3, 0.10), (-3.3, 5.0, 2.3, 2.6, 2, 0.05), (-4.3, 6.0, 2.6, 1.2, 3, 0.05), (2.75, 4.1, 1.8, 3.9, 3, -0.10), (3.5, 4.9, 2.4, 5.2, 2, -0.05), (4.5, 6.2, 2.7, 0.9, 3, -0.05), (3.0, 3.1, 1.5, 1.9, 1, -0.05), (-2.7, 3.0, 1.4, 4.4, 1, 0.05),
):  # fmt: skip
    o = s.link(hands[k].copy())
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array(x), np.array(y))) - 0.05), (size,) * 3, (0.0, lean, turn)
fern_trees = j_.TreeFerns()
for k, (x, y, tall, crown, lean) in enumerate((
    (-5.4, 7.2, 3.6, 3.6, (0.16, 0.05)), (6.4, 8.6, 4.4, 3.8, (-0.14, 0.02)), (-8.2, 11.6, 5.2, 3.8, (0.10, -0.05)), (8.6, 13.2, 5.6, 3.9, (-0.12, -0.05)), (5.4, 15.6, 3.2, 3.3, (-0.10, -0.08)), (-6.4, 16.4, 4.2, 3.5, (0.05, -0.12)),
)):  # fmt: skip
    while float(outside(np.array(x), np.array(y))) < 0.7:  # on the bank, never in the water
        x *= 1.04
    fern_trees.at(x, y, float(ground(np.array(x), np.array(y))) - 0.1, tall, crown, lean, k)
trees = s.leaves(s.tinted(kit.grab("tree_small_02", ["tree_small_02_LOD0"]) + kit.grab("island_tree_01", ["island_tree_01_LOD0"]) + kit.grab("island_tree_02", ["island_tree_02_LOD0"]), (0.75, 0.95), (0.6, 0.95), (0.47, 0.495)))
for k in range(46):  # the forest's edge above, all round, open only where the light falls in
    a = rng.uniform(-1.9, 1.9)
    r_ = rng.uniform(21, 34)
    x, y = r_ * math.sin(a) * 0.95, 6 + r_ * math.cos(a) * 0.85
    hit = cliff.strike(x, y, 40.0, (0, 0, -1))
    z = hit[1].z if hit else 12.0
    if abs(x - FOOT[0]) > 1.8:
        o = s.link(trees[k % 3].copy())
        o.location, o.scale, o.rotation_euler = (x, y, z - 0.3), (rng.uniform(1.6, 2.6),) * 3, (rng.normal(0, 0.12), rng.normal(0, 0.12), rng.uniform(0, 6.3))
# roots and vines let down over the edge
tops = at[(at[:, 2] > 7.5) & (at[:, 1] < 20)]
tops = tops[rng.permutation(len(tops))[:90]] + np.column_stack([np.zeros(min(90, len(tops))), np.full(min(90, len(tops)), -0.35), np.zeros(min(90, len(tops)))])
vine_leaves = s.leaves(s.cut_leaves("LeafSet024", 0.07, 0.4, colour=(0.55, 0.7, 0.4)))
j_.hanging("vine", tops, 1.5, 5.5, j_.bark("vine", (0.05, 0.045, 0.025)), vine_leaves)

s.focus(9.0, 6.0)
s.light_up(
    light,
    ("kloofendal_43d_clear_puresky", SUN, 60, 16.0, (1, 0.92, 0.78), 3.4),
    ("qwantani_moonrise_puresky", MOON, 50, 7.0, (0.94, 0.97, 1), 0.7),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
