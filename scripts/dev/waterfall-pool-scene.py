"""The waterfall pool: a thin fall coming over a mossy cliff into a clear green pool, seen from the pool's edge.

    python scripts/dev/waterfall-pool-scene.py <day|night> <out.exr> <width> <height> <samples>

The cliff wants its scan at 4k (assets.py 4k mountainside), everything else at 2k.
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d, minimum_filter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s = importlib.import_module("streams-kit")
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.6, 6.5, 31.0
LIP = np.array([1.1, 13.6, 7.6])  # the middle of the edge it comes over
FOOT = np.array([1.56, 13.9])  # and where it meets the pool
kit.start()
fine = 1.0 if width > 1200 else 0.6
big, mid, small = s.Wander(9, 1), s.Wander(2.6, 2), s.Wander(0.8, 3)


# ---- the pool in its bowl
def outside(x, y):
    d = np.hypot((x - 0.8) / 1.05, y - 9.2) - 6.3
    return d + 0.5 * mid(x, y) + 0.16 * small(x, y)


def ground(x, y):
    d = outside(x, y)
    bank = 0.5 * smooth(-0.3, 1.6, d) + 0.16 * np.maximum(0, d - 0.6)
    side = 0.55 * np.maximum(0, np.abs(x - 0.6) - 6.5)
    behind = 7.2 * smooth(17.0, 18.5, y)
    return -1.7 * smooth(0.6, -4.2, d) - 0.05 + bank + side + behind + 0.06 * small(x, y) + 0.16 * mid(x, y) * smooth(0.5, 3, d)


rocks = s.Rocks()
MOSSY = [("rock_moss_set_01", f"rock_moss_set_01_rock0{k}") for k in (1, 2, 3, 4, 5, 6)]
MOSSY += [("rock_moss_set_02", f"rock_moss_set_02_rock{k:02d}") for k in (7, 8, 9, 10, 11, 12, 13)]
CLIFFS = (  # which, x, y, z, longest side, turn
    ("mountainside", 1.2, 16.4, -1.0, 9.4, 0.0), ("mountainside", -6.6, 15.4, -1.4, 13.2, 0.42), ("mountainside", 9.2, 15.0, -1.6, 13.0, 2.62),
    ("mountainside", -11.8, 9.0, -1.4, 12.0, 1.15), ("mountainside", 13.4, 8.6, -1.4, 12.0, -1.2),
    ("rock_face_01", 4.6, 14.3, -1.6, 5.2, -0.2), ("rock_face_02", -2.4, 14.2, -1.4, 4.6, 0.25),
    ("mountainside", -3.0, 18.0, -0.8, 10.6, 0.2), ("mountainside", 6.4, 18.6, -0.8, 11.5, 0.1), ("rock_face_01", 8.2, 13.2, -0.9, 7.0, -0.5), ("rock_face_02", -7.0, 11.6, -1.2, 5.0, 0.8),
)  # fmt: skip
cliffs = [rocks.put(a, x, y, z, size, turn) for a, x, y, z, size, turn in CLIFFS]
for x, y, size, turn, k, sink in (
    (-4.9, 5.4, 2.4, 0.5, 0, 0.3), (5.6, 4.9, 2.6, 2.0, 3, 0.3), (-4.2, 13.2, 2.2, 1.1, 6, 0.35), (5.2, 13.2, 2.0, 4.0, 8, 0.35), (-1.6, 14.4, 1.7, 3.0, 9, 0.4),
    (3.4, 14.4, 1.8, 0.3, 4, 0.35), (-2.6, 3.7, 1.2, 5.2, 7, 0.4), (3.3, 3.4, 1.3, 0.8, 10, 0.4), (-6.2, 9.6, 2.2, 2.6, 2, 0.3), (7.6, 9.4, 2.4, 1.7, 5, 0.3),
    (0.1, 13.4, 0.9, 1.5, 12, 0.5),  (-1.9, 8.8, 0.9, 0.2, 11, 0.55), (4.3, 7.3, 0.8, 2.9, 9, 0.5),
):  # fmt: skip
    a, n = MOSSY[k]
    z = max(float(ground(np.array(x), np.array(y))), -0.45)
    rocks.put(a, x, y, z - size * sink * 0.45, size, turn, n, tuple(rng.normal(0, 0.12, 2)))
for x, y, z, size, turn, k in ((-0.55, 13.3, -0.35, 1.7, 2.2, 8), (0.02, 13.1, -0.25, 0.8, 0.6, 7), (-0.75, 14.0, 0.5, 1.3, 4.0, 4), (-5.9, 11.6, -0.2, 2.2, 1.2, 4)):  # over the ends of the slabs
    rocks.put(MOSSY[k][0], x, y, z, size, turn, MOSSY[k][1], tuple(rng.normal(0, 0.12, 2)))
for _ in range(150):  # broken rock along the foot of the cliff
    turn_ = rng.uniform(-0.15, math.pi + 0.15)
    far_ = 6.3 + rng.normal(0.35, 0.55)
    x, y = 0.8 + 1.05 * far_ * math.cos(turn_), 9.2 + far_ * math.sin(turn_)
    if abs(x - FOOT[0]) < 0.9 and y > 12:
        continue
    size = 0.35 + 1.3 * rng.uniform() ** 2.2
    a, n = MOSSY[rng.integers(13)]
    rocks.put(a, x, y, float(ground(np.array(x), np.array(y))) - size * 0.2, size, rng.uniform(0, 6.3), n, tuple(rng.normal(0, 0.2, 2)))
for _ in range(230):
    x, y = (float(v[0]) for v in s.sow(1, 2.3, 14, 0.7))
    if abs(float(outside(np.array(x), np.array(y)))) < 1.0 or rng.uniform() < 0.15:
        size = 0.14 + 0.5 * rng.uniform() ** 2.2
        a, n = MOSSY[rng.integers(13)]
        rocks.put(a, x, y, float(ground(np.array(x), np.array(y))) - size * 0.22, size, rng.uniform(0, 6.3), n)

# ---- the pool's own surface: rings going out from the fall, foam near it
CELL, X0, Y0 = 0.02, -8.0, 1.0
gy, gx = np.meshgrid(Y0 + np.arange(760) * CELL, X0 + np.arange(860) * CELL, indexing="ij")
away = np.hypot((gx - FOOT[0]) / 1.25, gy - FOOT[1])
turn = np.arctan2(gy - FOOT[1], gx - FOOT[0])
wave = sum(a * np.sin(away * 6.28 / l + 1.9 * mid(gx * 0.7 + k * 9, gy * 0.7) + k) for k, (l, a) in enumerate(((0.62, 1.0), (0.37, 0.6), (0.95, 0.9))))
top = 0.0085 * wave * np.exp(-away / 3.4)
threads = gaussian_filter(rng.normal(size=gx.shape), 2.0)
threads = threads / threads.std() * 0.55 + small(gx * 2.2, gy * 2.2) * 0.5
foam = np.exp(-((away / 0.85) ** 2)) * 1.3 + 0.42 * np.exp(-away / 0.95) * np.clip(1 + 0.9 * small(gx * 1.6, gy * 1.6), 0, 2)
level = s.Map("water", (top, np.clip(foam, 0, 1.2), np.maximum(0, -ground(gx, gy)), threads), X0, Y0, CELL)
speed = 0.75 * np.exp(-away / 2.6)
level.wet = np.ones_like(top)
os.makedirs(s.KEPT, exist_ok=True)
np.savez(f"{s.KEPT}/waterfall-pool-made-made.npz", top=top, white=np.clip(foam, 0, 1), u=speed * np.cos(turn), v=speed * np.sin(turn), wet=level.wet)
y, x = np.meshgrid(np.linspace(1.0, 16.0, 540), np.linspace(-7.9, 9.1, 600), indexing="ij")
water = s.sheet("water", x, y, level.at(0, x, y))
water.data.materials.append(s.water_material(level, painted=0.35, ridge=0.0016, ripple=0.0013, tint=(0.92, 0.96, 0.93), roughness=0.02))


# ---- the fall: threads of water that slide over the rock where it stands out and drop free where it does not
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

bpy.context.view_layer.update()
solid = [BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()) for o in cliffs]
ways = [(o.matrix_world.copy(), o.matrix_world.inverted()) for o in cliffs]




def strike(x, y, z, way):
    """Where a ray from here first meets the cliffs."""
    best = None
    for t, (to, back) in zip(solid, ways):
        hit, normal, _, _ = t.ray_cast(back @ Vector((x, y, z)), (back.to_3x3() @ Vector(way)).normalized())
        if hit is not None:
            w = to @ hit
            far = (w - Vector((x, y, z))).length
            if best is None or far < best[0]:
                best = (far, w, (back.to_3x3().transposed() @ normal).normalized())
    return best


FX, FZ = np.arange(-1.6, 3.8, 0.05), np.arange(-0.2, 9.6, 0.05)
FRONT = np.array([[(lambda h: h[1].y if h else 30.0)(strike(x, 5.0, z, (0, 1, 0))) for x in FX] for z in FZ])
FRONT = minimum_filter(FRONT, 3)
TOPS = np.array([max((z for z, f in zip(FZ, FRONT[:, k]) if f < 18.0), default=7.0) for k in range(len(FX))])
TOPS = gaussian_filter1d(TOPS, 2.0)
np.savez(f"{s.KEPT}/waterfall-rock.npz", front=FRONT, fx=FX, fz=FZ, tops=TOPS)  # for streams-spray.py


def front(x, z):
    at = [(z - FZ[0]) / (FZ[1] - FZ[0]), (x - FX[0]) / (FX[1] - FX[0])]
    return s.map_coordinates(FRONT, at, order=1, mode="nearest")


p = s.Paint("silk")
thick = p.number("thick")
soft = p.node("ShaderNodeBsdfDiffuse", (0.90, 0.93, 0.95, 1))
glow = p.node("ShaderNodeBsdfTranslucent", (0.90, 0.93, 0.95, 1))
milk = p.node("ShaderNodeMixShader", 0.5, soft.outputs[0], glow.outputs[0]).outputs[0]
p.put(p.node("ShaderNodeMixShader", 1.0 if s.WHITE else p.sum("MULTIPLY", thick, 0.85), p.node("ShaderNodeBsdfTransparent").outputs[0], milk).outputs[0], p.out.inputs[0])
SILK = p.m


def veil(name, middle, wide, begin, throw, seed, cover, spread):
    """`begin`: how far below the edge it starts; it widens by `spread` on the way down."""
    r = np.random.default_rng(seed)
    n, m = 300, 200
    across, t = np.linspace(-1, 1, m), np.linspace(0, 1, n)[:, None]
    sway = gaussian_filter1d(r.normal(size=n), 26)
    sway = (sway / sway.std() * 0.09)[:, None] * t + 0.40 * t  # it leans to the right on its way down, as the film does
    x = middle + across * wide * (1 + spread * t**0.8) + sway
    lip = np.interp(x[0], FX, TOPS) - begin + 0.04
    z = lip * (1 - t**1.35)
    fall = np.sqrt(2 * np.maximum(lip - z, 0) / 9.81)
    rock = np.minimum(front(x, z), 18.0)
    y = rock[2] - 0.03 - throw * fall * 0.55 - 0.03 * (seed % 5)
    y = np.minimum(y, rock - 0.20 - 0.012 * (seed % 5))  # clear of every edge the coarse look missed
    y = gaussian_filter(np.minimum.accumulate(y, axis=0), (5, 2))
    fields = 0
    for down, side, weight in ((70, 2.6, 0.55), (34, 5.5, 1.0), (90, 13.0, 1.5), (14, 5.0, 0.6)):
        f = gaussian_filter(r.normal(size=(n, m)), (down, side))
        fields = fields + weight * f / f.std()
    fields /= 2.0
    drops = gaussian_filter(r.normal(size=(n, m)), (5, 1.3))
    fields = fields * (1 - 0.45 * t) + drops / drops.std() * 0.22 * t
    rim = 0.16 * gaussian_filter(r.normal(size=(n, m)), (30, 6)) * 60
    edge = smooth(1.0, 0.45, np.abs(across) + rim)
    hits = gaussian_filter(np.clip(-np.gradient(y, axis=0) * 26, 0, 1), (6, 2))  # whiter where it strikes a ledge
    body = np.clip(cover + 0.34 * fields + 0.5 * hits, 0, 1) * edge * smooth(0.0, 0.03, t)
    o = s.sheet(name, *np.broadcast_arrays(x, y, z), [("thick", np.broadcast_to(body, (n, m)))])
    o.data.materials.append(SILK)
    o.pass_index = 8
    o.visible_camera = s.WHITE  # streams-spray.py draws the drops themselves; this is what the pool mirrors


for k in range(4):
    veil(f"fall-{k}", LIP[0] + (k - 1.5) * 0.10, 0.46 - 0.04 * k, 0.0, 1.0 - 0.15 * k, 40 + k, 0.30, 0.75)
veil("fall-right", LIP[0] + 0.80, 0.30, 0.9, 0.5, 51, 0.10, 0.9)
veil("fall-left", LIP[0] - 0.70, 0.24, 1.6, 0.5, 52, 0.06, 0.9)
print("edge", TOPS[::10].round(1), flush=True)

# ---- ground, rock and moss
dirt = s.height_picture("ganges_river_pebbles")
x, y = s.view_grid(1.6, 60, int(1000 * fine), int(1400 * fine), 0.8, 2.5)
z = ground(x, y)
under = smooth(0.4, -0.2, outside(x, y))
z += smooth(20, 10, y) * (s.lay(dirt, x, y, 1.6) - 0.5) * 0.075 * (0.3 + 0.7 * under)
land = s.sheet("land", x, y, z, [("bed", under)])
p = s.Paint("land")
green = p.mix(0.5, p.scan("Ground037", "diff", 1.7), p.scan("Moss003", "diff", 0.9, 0.7))
litter = p.tone(p.scan("forest_leaves_02", "diff", 2.2, 0.5), 0.6, 0.5)
green = p.mix(p.step(p.scan("Ground037", "disp", 1.7), 0.35, 0.6), litter, p.mix(1.0, green, (0.44, 0.50, 0.38, 1), "MULTIPLY"))
stones = p.tone(p.scan("ganges_river_pebbles", "diff", 1.6), 0.5, 0.85)
p.put(p.mix(p.step(p.number("bed"), 0.3, 0.7), green, stones), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.92
p.put(p.bump(p.scan("Moss003", "disp", 0.45), 0.02, 0.7), p.body.inputs["Normal"])
s.wetted(p, level, (0.44, 0.70, 0.54), 1.5)
land.data.materials.append(p.m)
steep = {m for o in cliffs for m in o.data.materials}
for m in rocks.materials:
    q = s.Paint("", m)
    q.put(q.mix(1.0, q.tone(q.current("Base Color"), 0.42, 0.85), (0.94, 0.98, 1.0, 1), "MULTIPLY"), q.body.inputs["Base Color"])
    if m in steep:  # dark with spray near the fall
        near = q.node("ShaderNodeVectorMath", q.spot, (LIP[0], LIP[1] + 1, 3.0), operation="DISTANCE").outputs["Value"]
        dry = q.step(near, 2.5, 7.0)
        q.put(q.mix(dry, q.mix(1.0, q.current("Base Color"), (0.42, 0.43, 0.45, 1), "MULTIPLY"), q.current("Base Color")), q.body.inputs["Base Color"])
        q.put(q.sum("ADD", 0.25, q.sum("MULTIPLY", dry, 0.6)), q.body.inputs["Roughness"])
    s.grained(q)
    s.varied(q, (0.7, 1.2), (0.85, 1.25))
    s.mossy(q, 0.46 if m in steep else 0.6, tint=(0.66, 0.60, 0.38))
    s.wetted(q, level, (0.44, 0.70, 0.54), 1.5)

# real moss on every face that looks up, the wall's ledges too
rocks.moss("moss", 1100000, 19, level, (1.2, 3.4), 0.0)

# ---- plants: where they can hold, on the ledges too (dropped straight down onto the rock)
def ledges(n, x0, x1, y0, y1, flat):
    found = []
    for x, y in zip(rng.uniform(x0, x1, n), rng.uniform(y0, y1, n)):
        hit = strike(x, y, 14.0, (0, 0, -1))
        if hit and hit[2].z > flat and hit[1].z > 0.4 and not (abs(x - LIP[0]) < 1.3 and y < 17.5):
            found.append(tuple(hit[1]))
    return np.array(found)


ferns = s.leaves(s.tinted(kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), 0.9, 0.9, 0.485))
at = ledges(2600, -13, 14, 8, 20, 0.45)
s.plant("ledge ferns", ferns, at[:, 0], at[:, 1], at[:, 2] - 0.04, 0.5, 1.25, None, 0.35)
herbs = s.leaves(s.tinted(kit.grab("shrub_04", [f"shrub_04_{k}_LOD0" for k in "abcd"]), 0.95, 0.9))
at = ledges(2200, -13, 14, 8, 20, 0.35)
s.plant("ledge herbs", herbs, at[:, 0], at[:, 1], at[:, 2] - 0.02, 0.6, 1.5, None, 0.4)
# growth hanging down the open edge of the right-hand cliff
edge = []
for z in np.arange(4.0, 12.0, 0.10):
    row = [(x, strike(x, 5.0, z, (0, 1, 0))) for x in np.arange(2.3, 5.4, 0.08)]
    ys = [h[1].y if h else 40.0 for _, h in row]
    jump = int(np.argmax(np.array(ys[:-1]) - np.array(ys[1:])))
    if ys[jump] - ys[jump + 1] > 0.8:
        edge += [(row[jump + 1][0] + rng.uniform(-0.12, 0.35), ys[jump + 1] - 0.05, z + rng.uniform(-0.1, 0.1)) for _ in range(3)]
edge = np.array(edge).reshape(-1, 3)
print("cliff edge", len(edge), flush=True)
if len(edge):
    half_ = rng.uniform(size=len(edge)) < 0.5
    s.plant("edge ferns", ferns, *edge[half_].T, 0.5, 1.1, None, 0.8)
    s.plant("edge herbs", herbs, *edge[~half_].T, 1.0, 2.2, None, 0.8)
x, y = s.sow(7000, 2.2, 18, 0.75, 1.5, 0.3)
ok = (outside(x, y) > 0.35) & (mid(x + 20, y) > -0.7)
s.plant("ferns", ferns, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, 0.55, 1.2, None, 0.16)
grass = s.leaves(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "mid_c", "small_a")]))
x, y = s.sow(16000, 1.9, 18, 0.75, 1.5, 0.4)
ok = outside(x, y) > 0.1
s.plant("grass", grass, x[ok], y[ok], ground(x[ok], y[ok]), 0.6, 1.3, None, 0.2)
for x, y, size, turn, k in ((-2.3, 2.7, 1.2, 0.3, 1), (-3.3, 3.3, 1.4, 2.0, 2), (2.7, 2.6, 1.2, 4.0, 1), (3.7, 3.2, 1.4, 1.0, 2)):
    o = s.link(ferns[k].copy())
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array(x), np.array(y))) - 0.02), (size,) * 3, (0.1, 0.05, turn)
# trees over the edge, the light coming down between them
tree = s.leaves(s.tinted(kit.grab("tree_small_02", ["tree_small_02_LOD0"]) + kit.grab("island_tree_02", ["island_tree_02_LOD0"]), 0.95, 0.9))
for x, y, z, size, k, turn in (
    (-5.5, 17.5, 7.6, 1.7, 0, 0.3), (-2.2, 18.8, 7.8, 1.5, 1, 1.0), (4.8, 18.0, 7.7, 1.6, 0, 2.6), (8.0, 17.0, 8.2, 1.7, 1, 4.0), (-9.5, 15.0, 8.2, 1.8, 0, 5.0),
    (11.5, 14.5, 8.0, 1.8, 0, 1.5), (2.6, 21.0, 7.2, 2.0, 0, 3.6), (-0.6, 23.5, 7.2, 2.2, 0, 1.6), (6.5, 24.0, 7.2, 2.3, 1, 0.6), (-4.5, 25.0, 7.2, 2.3, 1, 2.6), (-11.5, 9.5, 4.0, 1.7, 1, 2.2), (13.0, 9.0, 4.0, 1.7, 0, 0.8),
):  # fmt: skip
    o = s.link(tree[k].copy())
    o.location, o.scale, o.rotation_euler = (x, y, z), (size,) * 3, (0.03, 0.03, turn)

s.light_up(
    light,
    ("kloofendal_43d_clear_puresky", 75, 62, 13.0, (1, 0.90, 0.74), 3.6),
    ("qwantani_moonrise_puresky", 75, 60, 8.0, (1, 1, 1), 0.6),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
