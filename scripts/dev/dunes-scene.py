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
import math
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
ahead = np.r_[np.geomspace(4, 2800, int(1700 * fine))[:-1], np.geomspace(2800, 9000, int(850 * fine))]  # the mountain needs them close
x, y = desert.fan(4, 9000, ahead, int(1900 * fine), 0.62, 6)
z = land.at(x, y)
crests = importlib.import_module("deserts-crests")
crests = crests.Crests(land, edge=0.95)
z, tufts = z + crests.lift(x, y), crests.tufts
bare = lambda x, y: land.at(x, y) + crests.lift(x, y)
e = 1.0
right, ahead = (bare(x + e, y) - bare(x - e, y)) / (2 * e), (bare(x, y + e) - bare(x, y - e)) / (2 * e)
steep, down = np.degrees(np.arctan(np.hypot(right, ahead))), np.arctan2(ahead, right)
del right, ahead
# where it is steepest sand has slid: tongues and runnels straight down the slope
slid = np.clip((steep - 27) / 5, 0, 1) * np.clip((700 - y) / 400, 0, 1)
way = float(np.median(down[(slid > 0.5) & (y < 200)])) if (slid > 0.5).any() else 0.0
slid = slid * np.clip(np.cos(down - way) * 2, 0, 1)  # on the lee side only
along, fall = x * np.sin(way) - y * np.cos(way), x * np.cos(way) + y * np.sin(way)
runs = desert.soft((1024, 1024), 3, 23)
tongue = desert.map_coordinates(runs, [along / 0.9 * 3 % 1024, fall / 22 * 3 % 1024], order=1, mode="grid-wrap")
z = z + slid * (0.14 * tongue + 0.03 * desert.map_coordinates(runs, [along / 0.3 * 3 % 1024, fall / 6 * 3 % 1024], order=1, mode="grid-wrap") * (y < 90))
slow = desert.soft((512, 512), 14, 3)
patch = desert.map_coordinates(slow, [y * 2.2 % 512, x * 2.2 % 512], order=1, mode="grid-wrap")
again = desert.map_coordinates(slow, [y * 5.3 % 512, x * 5.3 % 512 + 200], order=1, mode="grid-wrap")
# ripples everywhere but on the slip faces, where sand slides, and fainter here and there
lee = np.clip(np.cos(down - way) * 2, 0, 1) * np.clip((steep - 22) / 6, 0, 1)
ripple = np.clip((34 - steep) / 5, 0, 1) * (1 - 0.92 * lee) * np.clip(0.9 + 0.2 * patch, 0.7, 1.15)
# behind the dunes the Sangre de Cristo mountains rise: rock and dry grass, wooded in the hollows
e, n = land.spot(x, y)
mountain = np.clip((n - 4186200 + 0.9 * (e - 451400)) / 350 + 0.5 * patch + 0.35 * again, 0, 1) * np.clip((e - 451000) / 300, 0, 1)
# how far a spot lies below what is round it: redder in the hollows, paler on the crests
ring = [land.at(x + 22 * np.cos(a), y + 22 * np.sin(a)) for a in np.arange(6) * np.pi / 3]
hollow = np.clip(0.5 + (np.mean(ring, 0) - land.at(x, y)) / 3.2, 0, 1)
del ring
seen = importlib.import_module("deserts-truth").Seen("dunes")
sand = desert.sheet("sand", x, y, z, [("afar", np.clip((np.hypot(x, y) - 45) / 90, 0, 1) * np.clip((900 - np.hypot(x, y)) / 600, 0, 1) * ripple), ("ripple", ripple * (1 - mountain)), ("mountain", mountain), ("hollow", hollow), ("lee", lee), ("streak", np.clip(0.5 + 0.5 * tongue, 0, 1)), ("true", seen.colour(land, x, y)), ("which", np.clip(0.5 + patch * 1.4, 0, 1)), ("other", np.clip(0.5 + again * 1.4, 0, 1))])

p = desert.Paint("sand")
WIND = 1.05  # the way the wind blows, turned from straight right; the ripples lie across it
which = p.ramp(p.number("which"), (0.30, 0.0), (0.70, 1.0))
other = p.ramp(p.number("other"), (0.42, 0.0), (0.74, 1.0))
# their height in metres: small ones, then larger, and long ones of coarse grain in places
kinds = p.ripples("fine", WIND - 0.07), p.ripples("plain", WIND, (3.0, 7.0, 0)), p.ripples("broad", WIND + 0.10, (11.0, 2.0, 0))
share = lambda a, b, f: p.sum("ADD", p.sum("MULTIPLY", a, p.sum("SUBTRACT", 1.0, f)), p.sum("MULTIPLY", b, f))
waves = share(share(*(p.sum("MULTIPLY", k, m) for k, m in zip(kinds[:2], (0.0085, 0.0125))), which), p.sum("MULTIPLY", kinds[2], 0.0240), other)
grains = share(share(*kinds[:2], which), kinds[2], other)
colour = p.mix(0.80, p.scan("Ground097", "diff", 1.55, 1.1, long=1.5), (0.55, 0.358, 0.187))  # its own ripples would lie across ours
colour = p.mix(1.0, colour, (0.665, 0.685, 0.93), "MULTIPLY")  # the scan is yellow; this sand is a pinkish gray
colour = p.mix(1.0, colour, p.ramp(p.number("hollow"), (0.15, (1.06, 1.04, 1.02)), (0.5, (1.0, 0.98, 0.95)), (0.85, (0.90, 0.83, 0.77))), "MULTIPLY")
# the slides on the lee side are a little paler than what they cover
colour = p.mix(p.number("lee"), colour, p.mix(1.0, colour, p.ramp(p.number("streak"), (0.2, (0.90, 0.89, 0.88)), (0.8, (1.10, 1.10, 1.10))), "MULTIPLY"))
# dark heavy grains gather behind the crests of the ripples
colour = p.mix(0.5, colour, p.ramp(grains, (0.12, (0.74, 0.70, 0.67)), (0.55, (1.06, 1.05, 1.04))), "MULTIPLY")
rocky = p.mix(0.5, p.scan("aerial_rocks_02", "diff", 420, 0.3, True), p.scan("aerial_grass_rock", "diff", 160, 0.9, True))
# as the satellite saw it, with a scan's own fine detail
rocky = p.mix(0.75, p.colour("true"), p.ramp(p.shade(rocky, 0.5, 0.0, 1.0), (0.08, 0.55), (0.42, 1.4)), "MULTIPLY")
colour = p.mix(p.number("mountain"), colour, rocky)
p.put(colour, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.9
p.body.inputs["Specular IOR Level"].default_value = 0.15
wide = p.bump(p.scan("Ground093A", "disp", 23, 1.1), 0.012)
# broader ripples of coarser sand among the fine ones: what is left to see of them from far off
far = share(p.sum("MULTIPLY", p.ripples("plain", WIND + 0.05, (5.0, 9.0, 0), 3.4), 0.042), p.sum("MULTIPLY", p.ripples("broad", WIND - 0.06, (2.0, 31.0, 0), 4.5), 0.065), which)
wide = p.bump(far, 1.0, p.number("afar"), wide)
p.put(p.bump(waves, 1.0, p.number("ripple"), wide), p.body.inputs["Normal"])
sand.data.materials.append(p.m)

brush = importlib.import_module("deserts-brush")
r = np.random.default_rng(14)
i = np.repeat(np.arange(len(tufts)), r.integers(2, 7, len(tufts)))
by = tufts[i] + r.normal(0, 0.8, (len(i), 2))
kit.scatter("tufts", brush.grow("ricegrass", 8, seed=2) + brush.grow("snakeweed", 4, seed=3), np.c_[by, land.at(*by.T) + crests.lift(*by.T) - 0.03], r.uniform(0.7, 1.9, len(i)), [1] * 12, 0.12)
print(len(tufts), "tufts of grass", flush=True)

firs = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD2" for k in "abc"])
r = np.random.default_rng(6)
ty = np.sqrt(r.uniform(2800**2, 9500**2, 900000))
tx = r.uniform(-0.1, 1, len(ty)) * ty * 0.62
e, n = land.spot(tx, ty)
high, damp = land.at(tx, ty), desert.map_coordinates(slow, [ty / 21 % 512, tx / 21 % 512], order=1, mode="grid-wrap")
# they stand where the satellite's infrared shows woods
wooded = np.clip((seen.leafy(land, tx, ty) - 0.36) / 0.22 + 0.2 * damp, 0, 1) * np.clip((n - 4186200 + 0.9 * (e - 451400)) / 200, 0, 1) * (e > 451000)
ok = r.uniform(size=len(ty)) < wooded
# and on the bare hill in front of it stand single small ones, thicker in its folds
bare_hill = (n - 4186200 + 0.9 * (e - 451400) > 150) & (e > 451000) & ~ok & (r.uniform(size=len(ty)) < np.clip(0.045 + 0.09 * damp, 0.008, 0.2))
size = np.where(ok, 0.35 + 0.5 * r.uniform(size=len(ty)), r.uniform(0.10, 0.24, len(ty)))
ok |= bare_hill
kit.scatter("mountain firs", firs, np.stack([tx, ty, high - 0.4], -1)[ok], size[ok], [1, 1, 1], 0.04)

if light == "night":
    desert.sky("rogland_moonlit_night", 74, 20, 3.1, (0.66, 0.84, 1.0), 0.36, soft=0.008, tint=(0.75, 0.95, 1.2))
else:
    desert.sky("table_mountain_2_puresky", 74, 12.5, 8.8, (1, 0.75, 0.50), 1.2, soft=0.0093, tint=(0.82, 0.98, 1.22))
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
