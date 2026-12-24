"""The dunes: a long crest winding toward a great dune, late in the day. The shapes are measured (Great Sand Dunes,
Colorado, one metre survey); the ripples and the sand are scanned (ambientCG, CC0). public/places/dunes/CREDITS.md.

    python scripts/dev/deserts-kit.py land dunes dunes-near
    python scripts/dev/deserts-kit.py scans 4K Ground093A Ground097 Ground098
    python scripts/dev/places/assets.py 4k aerial_rocks_02 aerial_grass_rock; python scripts/dev/places/assets.py 1k fir_tree_01
    python scripts/dev/places/assets.py 2k table_mountain_2_puresky rogland_moonlit_night
    for l in day night; do python scripts/dev/dunes-scene.py $l /tmp/dunes/dunes-$l.exr 2560 1600 192; done
    PLACE_SKY=<16k rustig_koppie_puresky.hdr>:142:2.5:0.45 PLACE_STARS=37.8:350:15:0.045:-74 \\
        python scripts/dev/deserts-plate.py dunes /tmp/dunes 5 -4 30 1.42 1.0 0.18
"""
import importlib
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert = importlib.import_module("deserts-kit")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 5.0, -4.0, 30.0
kit.start()
land = desert.Land("dunes", 450457, 4182750, 350, 1.35, combed=0.07)

fine = 1.35 if width > 2000 else 1.0 if width > 1200 else 0.6
x, y = desert.fan(4, 9000, int(2600 * fine), int(1900 * fine), 0.62, 6)
z = land.at(x, y)
steep = land.slope(x, y)
# where it is steepest sand has slid: tongues and runnels straight down the slope
slid = np.clip((steep - 27) / 5, 0, 1) * np.clip((700 - y) / 400, 0, 1)
e = 2.0
down = np.arctan2(land.at(x, y + e) - land.at(x, y - e), land.at(x + e, y) - land.at(x - e, y))
way = float(np.median(down[(slid > 0.5) & (y < 200)])) if (slid > 0.5).any() else 0.0
along, fall = x * np.sin(way) - y * np.cos(way), x * np.cos(way) + y * np.sin(way)
runs = desert.soft((1024, 1024), 3, 23)
tongue = desert.map_coordinates(runs, [along / 0.9 * 3 % 1024, fall / 14 * 3 % 1024], order=1, mode="grid-wrap")
z = z + slid * (0.035 * tongue + 0.02 * desert.map_coordinates(runs, [along / 0.3 * 3 % 1024, fall / 6 * 3 % 1024], order=1, mode="grid-wrap") * (y < 90))
slow = desert.soft((512, 512), 14, 3)
patch = desert.map_coordinates(slow, [y * 2.2 % 512, x * 2.2 % 512], order=1, mode="grid-wrap")
again = desert.map_coordinates(slow, [y * 5.3 % 512, x * 5.3 % 512 + 200], order=1, mode="grid-wrap")
# ripples everywhere but on the slip faces, where sand slides, and fainter here and there
ripple = np.clip((33 - steep) / 6, 0, 1) * np.clip(0.72 + 0.3 * patch, 0.45, 1.15)
# behind the dunes the Sangre de Cristo mountains rise: rock and dry grass, wooded in the hollows
e, n = land.spot(x, y)
mountain = np.clip((n - 4186200 + 0.9 * (e - 451400)) / 350, 0, 1) * np.clip((e - 451000) / 300, 0, 1)
seen = importlib.import_module("deserts-truth").Seen("dunes")
sand = desert.sheet("sand", x, y, z, [("afar", np.clip((np.hypot(x, y) - 45) / 90, 0, 1) * np.clip((900 - np.hypot(x, y)) / 600, 0, 1) * ripple), ("ripple", ripple * (1 - mountain)), ("mountain", mountain), ("true", seen.colour(land, x, y)), ("which", np.clip(0.5 + patch * 1.4, 0, 1)), ("other", np.clip(0.5 + again * 1.4, 0, 1))])

p = desert.Paint("sand")
WIND = 0.62  # the ripples lie across the wind
# two scans at sizes that never fall together again, each strong where the other is weak
lay = (("Ground097", 1.55, WIND), ("Ground098", 1.90, WIND - 0.16), ("Ground097", 2.65, WIND + 0.13))
which = p.ramp(p.number("which"), (0.35, 0.0), (0.65, 1.0))
other = p.ramp(p.number("other"), (0.35, 0.0), (0.65, 1.0))
waves, colour = [p.mix(other, p.mix(which, *(p.scan(a, w, m, t, long=1.5) for a, m, t in lay[:2])), p.scan(lay[2][0], w, *lay[2][1:], long=1.5)) for w in ("disp", "diff")]
broad = p.scan("Ground093A", "disp", 61, 0.3)
colour = p.mix(0.35, colour, p.ramp(broad, (0.2, (0.80, 0.77, 0.74)), (0.8, (1.08, 1.06, 1.03))), "MULTIPLY")
colour = p.mix(1.0, colour, (0.62, 0.70, 0.92), "MULTIPLY")  # the scan is yellow; this sand is a pinkish gray
rocky = p.mix(0.5, p.scan("aerial_rocks_02", "diff", 420, 0.3, True), p.scan("aerial_grass_rock", "diff", 160, 0.9, True))
# as the satellite saw it, with a scan's own fine detail
rocky = p.mix(0.75, p.colour("true"), p.ramp(p.shade(rocky, 0.5, 0.0, 1.0), (0.08, 0.55), (0.42, 1.4)), "MULTIPLY")
colour = p.mix(p.number("mountain"), colour, rocky)
p.put(colour, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.9
p.body.inputs["Specular IOR Level"].default_value = 0.15
wide = p.bump(p.scan("Ground093A", "disp", 23, 1.1), 0.012)
# broader ripples of coarser sand among the fine ones: what is left to see of them from far off
def crests(across, along, turn, seed):
    """Ripples that never repeat: long ridges of noise lying across the wind."""
    place = p.node("Mapping", p.node("NewGeometry").outputs["Position"], vector_type="TEXTURE")
    place.inputs["Rotation"].default_value, place.inputs["Scale"].default_value = (0, 0, turn), (along, across, across * 3)
    place.inputs["Location"].default_value = (seed, seed * 1.7, 0)
    n = p.node("TexNoise", place.outputs[0])
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Distortion"].default_value = 1.0, 3.0, 0.35
    return p.ramp(n.outputs[0], (0.34, 0.0), (0.66, 1.0))


wide = p.bump(p.mix(0.4, crests(0.42, 3.6, WIND + 0.05, 11.0), crests(1.3, 9.0, WIND - 0.08, 47.0)), 0.075, p.number("afar"), wide)
p.put(p.bump(waves, 0.034, p.number("ripple"), wide), p.body.inputs["Normal"])
sand.data.materials.append(p.m)

firs = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD2" for k in "abc"])
r = np.random.default_rng(6)
ty = np.sqrt(r.uniform(2800**2, 9500**2, 900000))
tx = r.uniform(-0.1, 1, len(ty)) * ty * 0.62
e, n = land.spot(tx, ty)
high, damp = land.at(tx, ty), desert.map_coordinates(slow, [ty / 21 % 512, tx / 21 % 512], order=1, mode="grid-wrap")
# they stand where the satellite's infrared shows woods
wooded = np.clip((seen.leafy(land, tx, ty) - 0.36) / 0.22 + 0.2 * damp, 0, 1) * np.clip((n - 4186200 + 0.9 * (e - 451400)) / 200, 0, 1) * (e > 451000)
ok = r.uniform(size=len(ty)) < wooded
kit.scatter("mountain firs", firs, np.stack([tx, ty, high - 0.4], -1)[ok], 0.35 + 0.5 * r.uniform(size=ok.sum()), [1, 1, 1], 0.04)

if light == "night":
    desert.sky("rogland_moonlit_night", 74, 20, 3.0, (1, 1, 1), 0.30, soft=0.008)
else:
    desert.sky("table_mountain_2_puresky", 74, 15, 7.0, (1, 0.80, 0.58), 0.72, soft=0.0093)
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
