"""The arctic bay: at the water's edge at Reine, in the Lofoten islands (measured land), with broken sea ice drifting
under white mountains. Scanned snow and rock; public/places/arctic-bay/CREDITS.md names them all.

    python scripts/dev/winter-land.py reine 67.945 13.10 13,16000 11,50000 arctic,2,9000,3,39.5
    python scripts/dev/places/assets.py 2k snow_field_aerial
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_02 marble_cliff_05 snow_02 table_mountain_2_puresky qwantani_moonrise_puresky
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
rock = w.bare_rock("range", 64, (0.86, 0.93, 1.0), 0.40, 0.75)
w.true_mountains("range", land, 420, 8800, HALF, 0.00085 / fine, int(2700 * fine), 0.25, shore, bank=5).data.materials.append(rock.m)
distant = w.bare_rock("distant", 210, (0.86, 0.93, 1.0), 0.42, 0.75)
w.true_mountains("behind", land, 8800, 36000, HALF, 0.0025, 1600, 0.3, shore, relief_=3).data.materials.append(distant.m)

# ---- the drifting ice: plates broken by the swell, worn round where they rub, each with its snow
drifts, ripple, grain = w.relief("snow_field_aerial"), w.relief("Snow008A"), w.relief("snow_02", coarse=200)
warp = w.soft((1024, 1024), (22, 9, 4, 1.6), 5), w.soft((1024, 1024), (22, 9, 4, 1.6), 6)


def floes(x, y, cell, seed, cover):
    """How far each point is inside its plate, in metres (under zero is water), and a number for the plate."""
    q = np.random.default_rng(seed)
    n = int((420 / cell) * (760 / cell))
    at = np.stack([q.uniform(-380, 380, n), q.uniform(0, 420, n)], -1)
    size = q.uniform(0.55, 1.0, n) ** 1.3
    here = q.uniform(size=n) < cover(at[:, 0], at[:, 1])
    look = lambda f, k: w.map_coordinates(f, [y / 0.055 / k % 1024, x / 0.055 / k % 1024], order=1, mode="grid-wrap")  # noqa: E731
    p = np.stack([x + 0.16 * cell * look(warp[0], cell / 3), y + 0.16 * cell * look(warp[1], cell / 3)], -1)
    p += np.stack([look(warp[1], cell / 14), look(warp[0], cell / 14)], -1) * 0.022 * cell  # and small bites
    d, i = cKDTree(at).query(p.reshape(-1, 2), 3, workers=4)
    a, b = at[i[:, 0]], at[i[:, 1]]
    edge = ((b - a) * ((a + b) / 2 - p.reshape(-1, 2))).sum(-1) / np.linalg.norm(b - a, axis=1)
    c = at[i[:, 2]]
    third = ((c - a) * ((a + c) / 2 - p.reshape(-1, 2))).sum(-1) / np.linalg.norm(c - a, axis=1)
    k = 0.14 * cell  # corners rub off
    edge = -k * np.log(np.exp(-edge / k) + np.exp(-third / k))
    inside = np.minimum(edge - 0.05 * cell, size[i[:, 0]] * cell * 0.62 - d[:, 0])
    return np.where(here[i[:, 0]], inside, -1).reshape(x.shape), q.uniform(size=n)[i[:, 0]].reshape(x.shape)


def cover(x, y):
    """Open water ahead; more ice at the sides and far out."""
    lane = np.abs(x + 1 - 0.02 * y) / (3.0 + 0.24 * y)
    near = np.maximum(np.clip((y - 9) / 4, 0, 1), 1.5 * np.clip((np.abs(x + 0.5) - 3.6) / 1.5, 0, 1))  # and close by only in the corners
    return near * np.clip(0.10 + 0.62 * np.clip(lane - 0.45, 0, 1) + 0.5 * np.clip((y - 120) / 220, 0, 1), 0, 0.9)


y = 1 / np.linspace(1 / 5.5, 1 / 400, int(1900 * fine))
y, across = np.meshgrid(y, np.linspace(-1, 1, int(2100 * fine)), indexing="ij")
x = across * (y * 0.70 + 1.5)
big, which = floes(x, y, 7.5, 3, cover)
small, other = floes(x, y, 1.9, 4, lambda a, b: 0.34 * cover(a, b))
small = np.where((big > -0.25) | (y < 24), -1, small)
inside, which = np.where(big > small, big, small), np.where(big > small, which, other)
rise = 0.035 + 0.085 * which**2
up = np.clip(inside / 0.05, 0, 1) ** 0.5
snowy = np.clip((inside - 0.02) / 0.22, 0, 1)
top = rise * up + snowy * (0.04 + 0.07 * w.lay(drifts, x, y, 21, 0.4) + 0.025 * w.lay(ripple, x, y, 6.0, 0.3) + 0.008 * w.lay(grain, x, y, 2.0))
z = np.where(inside > 0, top - 0.02, np.maximum(-0.55, inside * 2.2 - 0.02))
ice = w.sheet("floes", x, y, z, [("snowy", snowy), ("which", which)], z > -0.5)
p = w.Paint("floes")
white = p.mix(0.8, p.tone(p.scan("snow_02", "colour", 2.0), 0.2, 1.7), w.WHITE)
level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
side = p.ramp(p.sum("ADD", 0.5, level), (0.10, (0.004, 0.045, 0.055)), (0.46, (0.03, 0.14, 0.18)), (0.52, (0.30, 0.45, 0.53)), (0.60, (0.62, 0.74, 0.80)))
much = p.ramp(p.sum("ADD", p.number("snowy"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("snow_02", "height", 0.9), 0.5), 0.5)), (0.25, 0.0), (0.5, 1.0))
p.set(Base_Color=p.mix(much, side, white), Roughness=p.sum("ADD", 0.22, p.sum("MULTIPLY", much, 0.42)))
p.set(Subsurface_Weight=0.15, Subsurface_Scale=0.04)
p.body.inputs["Subsurface Radius"].default_value = (0.25, 0.6, 1.0)
p.set(Normal=p.bump(p.scan("snow_02", "height", 1.3), 0.02, 0.7))
ice.data.materials.append(p.m)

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
    kit.sky("table_mountain_2_puresky", -74, 11, 5.0, (1, 0.72, 0.48), 0.9)
bpy.context.scene.cycles.sample_clamp_indirect = 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
