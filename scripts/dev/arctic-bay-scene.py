"""The arctic bay: at the water's edge at Reine, in the Lofoten islands (measured land), with broken sea ice drifting
under white mountains. Scanned snow and rock; public/places/arctic-bay/CREDITS.md names them all.

    python scripts/dev/winter-land.py reine 67.945 13.10 13,16000 11,50000 arctic,2,9000,3,39.5
    python scripts/dev/places/assets.py 2k snow_field_aerial boulder_01 namaqualand_boulder_0{3,4}
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_02 marble_cliff_05 snow_02 syferfontein_0d_clear_puresky qwantani_moonrise_puresky
    python scripts/dev/winter-kit.py ambient 2K Snow008A
    for l in day night; do python scripts/dev/arctic-bay-scene.py $l /tmp/ab/$l.exr 1920 1200 64; done
"""
import importlib
import os
import sys

import numpy as np
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
kit.start()
w = importlib.import_module("winter-kit")
bpy = kit.bpy
EYE, PITCH, HALF = 2.6, 4.2, 31.0
fine = 1.0 if width > 1200 else 0.5
land = w.Land("reine", 338, 250, -150)

shore = w.under_water(3.0, 18)
rock = w.bare_rock("range", 90, (0.88, 0.94, 1.0), 0.45, 0.45, 0.30, grain=0.75)
w.true_mountains("range", land, 420, 8800, HALF, 0.00085 / fine, int(2700 * fine), 0.1, shore, bank=5, relief_=0.7, gullies=1.0).data.materials.append(rock.m)
distant = w.bare_rock("distant", 210, (0.86, 0.93, 1.0), 0.42, 0.22, grain=0.45)
w.true_mountains("behind", land, 8800, 36000, HALF, 0.0025, 1600, 0.2, shore, relief_=1.2, gullies=1.0).data.materials.append(distant.m)

# ---- the drifting ice: a sheet the swell has broken, angular where it is freshly cracked, worn where it rubs; every size
# from a room to a hand, some plates tipped, and crumbs of ice between them
drifts, ripple, grain = w.relief("snow_field_aerial"), w.relief("Snow008A"), w.relief("snow_02", coarse=200)
packed = w.gaussian_filter(drifts, 6, mode="wrap")
warp = w.soft((1024, 1024), (22, 9, 4, 1.6), 5), w.soft((1024, 1024), (22, 9, 4, 1.6), 6)


def floes(x, y, cell, seed, cover, wide=420.0):
    """How far each point is inside its plate, in metres (under zero is water), numbers for the plate, and where on it
    the point lies."""
    q = np.random.default_rng(seed)
    n = int((wide / cell) * (wide * 1.8 / cell))
    at = np.stack([q.uniform(-0.9 * wide, 0.9 * wide, n), q.uniform(0, wide, n)], -1)
    pull = q.lognormal(0, 0.75, n).clip(0, 4) * cell * 0.34  # large plates beside small ones
    here = q.uniform(size=n) < cover(at[:, 0], at[:, 1])
    look = lambda f, k: w.map_coordinates(f, [y / 0.055 / k % 1024, x / 0.055 / k % 1024], order=1, mode="grid-wrap")  # noqa: E731
    p = np.stack([x + 0.045 * cell * look(warp[0], cell / 3), y + 0.045 * cell * look(warp[1], cell / 3)], -1)
    p += np.stack([look(warp[1], cell / 16), look(warp[0], cell / 16)], -1) * 0.0045 * cell
    d, i = cKDTree(at).query(p.reshape(-1, 2), 9, workers=4)
    a, flat = at[i[:, 0]], p.reshape(-1, 2)
    own = np.argmin(d - pull[i], 1)
    me = i[np.arange(len(i)), own]
    a = at[me]
    inside = np.full(len(flat), 1e9)
    for k in range(9):
        b = at[i[:, k]]
        gap = np.linalg.norm(b - a, axis=1)
        edge = ((b - a) * ((a + b) / 2 - flat)).sum(-1) / np.maximum(gap, 1e-6) + (pull[me] - pull[i[:, k]]) / 2
        inside = np.where(i[:, k] == me, inside, np.minimum(inside, edge))
    ends = q.uniform(0.02, 0.11, n)[me] * cell
    away = flat - a
    corner = 0.80 * cell + 0.9 * pull[me] - np.linalg.norm(away * q.uniform(0.8, 1.3, (n, 2))[me], axis=1)
    inside = np.minimum(inside - ends, corner)
    tip = (away * q.normal(0, 0.018, (n, 2))[me]).sum(-1) * (q.uniform(size=n) < 0.3)[me]
    shape = lambda v: v.reshape(x.shape)  # noqa: E731
    return shape(np.where(here[me], inside, -1)), shape(q.uniform(size=n)[me]), shape(tip)


def cover(x, y):
    """Open water ahead; more ice at the sides and far out."""
    lane = np.abs(x + 1 - 0.02 * y) / (3.0 + 0.24 * y)
    near = np.maximum(np.clip((y - 9) / 4, 0, 1), 1.5 * np.clip((np.abs(x + 0.5) - 3.6) / 1.5, 0, 1))  # and close by only in the corners
    open_ = np.clip(1.15 + 0.75 * w.map_coordinates(warp[0], [np.log(np.maximum(y, 5)) * 90 % 1024, x / np.maximum(y, 5) * 160 % 1024], order=1, mode="grid-wrap"), 0.1, 1.25)
    return open_ * near * np.clip(0.12 + 0.75 * np.clip(lane - 0.42, 0, 1) + 0.5 * np.clip((y - 120) / 220, 0, 1), 0, 0.93)


y = 1 / np.linspace(1 / 5.5, 1 / 400, int(2100 * fine))
y, across = np.meshgrid(y, np.linspace(-1, 1, int(2300 * fine)), indexing="ij")
x = across * (y * 0.70 + 1.5)
inside, which, tip = floes(x, y, 9.0, 3, cover)
thick = np.ones_like(x)  # small pieces are thin ones
for cell, seed, much, reach in ((3.1, 4, 0.62, 260), (1.05, 5, 0.5, 90), (0.38, 6, 0.42, 34)):
    more, other, lean = floes(x, y, cell, seed, lambda a, b: much * cover(a, b), reach + 5.0)  # noqa: B023
    use = (inside < -0.02 * cell) & (more > inside) & (y < reach)
    inside, which, tip = np.where(use, more, inside), np.where(use, other, which), np.where(use, lean, tip)
    thick = np.where(use, (cell / 9.0) ** 0.62, thick)
rise = (0.05 + 0.17 * which**3) * thick
inside = inside + (0.05 + 0.004 * y) * (0.8 * w.lay(drifts, x, y, 9.0, 1.1) + 0.5 * w.lay(grain, x, y, 3.1)) * thick * (inside > -0.5)  # broken, not cut
rise = rise * np.clip(0.75 + 1.5 * w.lay(drifts, x, y, 14.0, 2.0), 0.15, 1.7)  # and nowhere as high as a step further on
row = y * y * (1 / 5.5 - 1 / 400) / int(2100 * fine)  # metres between two rows of points: an edge needs several, or it shows them as a comb
up = np.clip(inside / (0.035 + np.maximum(0.010 * y, 4 * row)), 0, 1)
up = np.where(row > 0.05, up * up * (3 - 2 * up), up**0.6)
snowy = np.clip((inside - 0.03) / (0.10 + np.maximum(0.003 * y, 4 * row)), 0, 1) * np.clip(0.75 + 1.6 * w.lay(packed, x, y, 5.5, 0.4), 0, 1)
steps = 4 * w.lay(packed, x + 9, y + 3, 11, 0.5, 2.2)
cut = np.floor(steps) + np.clip((steps - np.floor(steps) - 0.8) / 0.2, 0, 1)
rim = 0.05 * np.exp(-(((inside - 0.10) / 0.07) ** 2)) * (which > 0.5)  # where plates have ground together
gentle = np.clip(0.55 + 2.6 * w.lay(packed, x + 60, y + 25, 41, 0.9), 0.12, 1.15)  # heaped here, blown smooth there
top = rise * up + tip * up * thick + snowy * thick * gentle * (0.05 + 0.035 * cut + 0.10 * w.lay(drifts, x, y, 17, 0.4) + 0.05 * w.lay(ripple, x, y, 5.0, 0.3) + 0.010 * w.lay(grain, x, y, 2.0)) + rim * (1 + 2 * w.lay(grain, x, y, 1.4))
z = np.where(inside > 0, np.maximum(top - 0.02, -0.1), np.maximum(-0.55, inside * 9.0 - 0.02))
ice = w.sheet("floes", x, y, z, [("snowy", snowy)], z > -0.5)
p = w.Paint("floes")
white = p.mix(0.8, p.tone(p.scan("snow_02", "colour", 2.0), 0.2, 1.7), w.WHITE)
level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
side = p.ramp(p.sum("ADD", 0.5, level), (0.10, (0.003, 0.022, 0.030)), (0.46, (0.02, 0.09, 0.12)), (0.52, (0.30, 0.45, 0.53)), (0.60, (0.62, 0.74, 0.80)))
much = p.ramp(p.sum("ADD", p.number("snowy"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("snow_02", "height", 0.9), 0.5), 0.5)), (0.25, 0.0), (0.5, 1.0))
p.set(Base_Color=p.mix(much, side, white), Roughness=p.sum("ADD", 0.22, p.sum("MULTIPLY", much, 0.42)))
p.set(Subsurface_Weight=0.15, Subsurface_Scale=0.04)
p.body.inputs["Subsurface Radius"].default_value = (0.25, 0.6, 1.0)
p.set(Normal=p.bump(p.scan("snow_02", "height", 1.3), 0.02, 0.7))
ice.data.materials.append(p.m)

# ---- boulders along the far shore, where the ice ends and the mountain begins
r = np.random.default_rng(5)
rocks = [o for a in ("boulder_01", "namaqualand_boulder_03", "namaqualand_boulder_04") for o in w.stones(a, 0.4)]
spots = []
for a in np.linspace(-0.62, 0.62, 900):
    a += r.normal(0, 0.002)
    ahead = np.arange(300.0, 5200.0, 6.0)
    dry = np.flatnonzero(shore(a * ahead, ahead, land(a * ahead, ahead)) > 0.2)
    if len(dry):
        b = ahead[dry[0]] + r.uniform(-7, 14)
        spots.append((a * b, b, -0.3, 0.9 * r.pareto(1.5) + 0.7))
spots = np.array(spots)
kit.scatter("shore", rocks, spots[:, :3], np.minimum(spots[:, 3], 8.0), [1] * len(rocks), 0.3)
blocks = []  # and ice the tide has pushed up against them and left there, in heaps
for o in rocks:
    b = o.copy()
    b.data = o.data.copy()
    b.data.materials.clear()
    b.data.materials.append(p.m)
    blocks.append(b)
heap = np.repeat(spots[r.random(len(spots)) < 0.30 + 0.45 * np.sin(np.arange(len(spots)) / 23.0)], 4, axis=0)
heap[:, 0] += r.normal(0, 7, len(heap))
heap[:, 1] -= r.uniform(2, 30, len(heap))
kit.scatter("stranded", blocks, heap[:, :3] - [0, 0, 0.2], np.clip(0.8 + 0.8 * r.pareto(2.0, len(heap)), 0, 5.0), [1] * len(blocks), 0.5)

# ---- the sea: nearly still, dark, a mirror at a low angle, with a long low swell
w.still_water(EYE, 9000, (0.0, 0.020, 0.030), 0.9)
bed = w.sheet("bed", *np.meshgrid([-9000.0, 9000.0], [1.0, 9000.0]), np.full((2, 2), -5.0))
p = w.Paint("bed")
p.set(Base_Color=(0.004, 0.022, 0.028, 1), Roughness=1.0)
bed.data.materials.append(p.m)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", -74, 24, 3.6, (0.97, 0.98, 1), 0.2)
    w.deepen_sky(1.0, 1.0, (0.62, 0.90, 1.14))  # the shade is lit by the blue sky
else:
    kit.sky("syferfontein_0d_clear_puresky", -74, 9.5, 8.0, (1, 0.75, 0.53), 0.34)
    w.one_sun(5.0)
    w.deepen_sky(0.52)  # the page's camera adds the colour
bpy.context.scene.cycles.sample_clamp_indirect = 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
