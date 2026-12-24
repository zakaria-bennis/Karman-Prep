"""The dunes: a long crest winding toward a great dune, late in the day. The shapes are measured (Great Sand Dunes,
Colorado, one metre survey); its crests mended (deserts-crests.py), the ripples and the brush
grown (deserts-ripples.py, deserts-brush.py), the sand's colour scanned (ambientCG, CC0). public/places/dunes/CREDITS.md.

    python scripts/dev/deserts-kit.py land dunes dunes-near
    python scripts/dev/deserts-kit.py scans 4K Ground093A Ground097 Ground098
    python scripts/dev/places/assets.py 4k aerial_rocks_02 aerial_grass_rock; python scripts/dev/places/assets.py 1k fir_tree_01
    python scripts/dev/places/assets.py 2k table_mountain_2_puresky rogland_moonlit_night
    for l in day night; do python scripts/dev/dunes-scene.py $l /tmp/dunes/dunes-$l.exr 2560 1600 192; done
    PLACE_SKY=<16k rustig_koppie_puresky.hdr>:152:6:0.30 PLACE_STARS=37.8:350:22:0.018:-74 PLACE_CALM=0.72:0.45:0.36:0.62 PLACE_GRAIN=1.1 PLACE_HARD=0.42 \\
        python scripts/dev/deserts-plate.py dunes /tmp/dunes 5 -4 30 1.5 1.75 0.2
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
ahead = np.r_[np.geomspace(4, 9, 60)[:-1], np.arange(9, 52, 0.045 / fine), np.geomspace(52, 2800, int(1050 * fine))[:-1], np.geomspace(2800, 9000, int(850 * fine))]  # the mountain needs them close
x, y = desert.fan(4, 9000, ahead, int(1900 * fine), 0.62, 6)
z = land.at(x, y)
crests = importlib.import_module("deserts-crests")
crests = crests.Crests(land, edge=0.95)
z, tufts = z + crests.lift(x, y) + crests.keen(x, y), crests.tufts
bare = lambda x, y: land.at(x, y) + crests.lift(x, y)
e = 1.0
across_, along_ = (bare(x + e, y) - bare(x - e, y)) / (2 * e), (bare(x, y + e) - bare(x, y - e)) / (2 * e)
steep, down = np.degrees(np.arctan(np.hypot(across_, along_))), np.arctan2(along_, across_)
del across_, along_
# where it is steepest sand has slid: tongues and runnels straight down the slope
slid = np.clip((steep - 27) / 5, 0, 1) * np.clip((700 - y) / 400, 0, 1)
way = float(np.median(down[(slid > 0.5) & (y < 200)])) if (slid > 0.5).any() else 0.0
slid = slid * np.clip(np.cos(down - way) * 2, 0, 1)  # on the lee side only
along, fall = x * np.sin(way) - y * np.cos(way), x * np.cos(way) + y * np.sin(way)
runs = desert.soft((1024, 1024), 3, 23)
tongue = desert.map_coordinates(runs, [along / 0.9 * 3 % 1024, fall / 22 * 3 % 1024], order=1, mode="grid-wrap")
some = np.clip(0.2 + 0.9 * desert.map_coordinates(runs, [along / 9 * 3 % 1024 + 300, fall / 40 * 3 % 1024], order=1, mode="grid-wrap"), 0, 1.3)
z = z + slid * some * (0.17 * tongue + 0.03 * desert.map_coordinates(runs, [along / 0.3 * 3 % 1024, fall / 6 * 3 % 1024], order=1, mode="grid-wrap") * (y < 90))
slow = desert.soft((512, 512), 14, 3)
patch = desert.map_coordinates(slow, [y * 2.2 % 512, x * 2.2 % 512], order=1, mode="grid-wrap")
again = desert.map_coordinates(slow, [y * 5.3 % 512, x * 5.3 % 512 + 200], order=1, mode="grid-wrap")
# ripples everywhere but on the slip faces, where sand slides, and fainter here and there
lee = np.clip(np.cos(down - way) * 2, 0, 1) * np.clip((steep - 22) / 6, 0, 1)
ripple = np.clip((34 - steep) / 5, 0, 1) * (1 - 0.92 * lee) * np.clip(0.9 + 0.2 * patch, 0.7, 1.15)
# behind the dunes the Sangre de Cristo mountains rise: rock and dry grass, wooded in the hollows
e, n = land.spot(x, y)
mountain = np.clip((n - 4186200 + 0.9 * (e - 451400)) / 900 + 1.5 + 0.6 * patch + 0.45 * again, 0, 1) * np.clip((e - 451000) / 300, 0, 1)
# how far a spot lies below what is round it: redder in the hollows, paler on the crests
ring = [land.at(x + 22 * np.cos(a), y + 22 * np.sin(a)) for a in np.arange(6) * np.pi / 3]
hollow = np.clip(0.5 + (np.mean(ring, 0) - land.at(x, y)) / 3.2, 0, 1)
del ring
# where grass and brush hold the sand, it piles up at their feet and trails off behind them
r = np.random.default_rng(14)
WIND = 0.35  # the way the wind blows, turned from straight right; the ripples lie across it, and across the low sun
keep = tufts[(r.uniform(size=len(tufts)) < 0.20) & (tufts[:, 1] > 60)]
i = np.repeat(np.arange(len(keep)), r.integers(1, 4, len(keep)))
bushes = keep[i] + r.normal(0, 3.2, (len(i), 2))
girth = 0.5 + 2.3 * r.uniform(size=len(bushes)) ** 1.9
bushes = np.concatenate([bushes, [[25.5, 47.5], [27.8, 49.5], [-31, 62], [-36, 70], [22, 78]]])
girth = np.concatenate([girth, [1.5, 0.8, 1.6, 0.9, 1.9]])
heap = importlib.import_module("deserts-crests").heaps(x, y, ahead, bushes, girth, WIND)
z = z + heap
# a crest is a clean edge, and the ripples run right up to it; here and there a hand's breadth of it has slid
edge = crests.off(x, y)
gone = np.clip(desert.map_coordinates(slow, [y * 9.1 % 512, x * 9.1 % 512 + 90], order=1, mode="grid-wrap") - 1.25, 0, 1)
z = z - 0.16 * gone * np.exp(-((edge / 0.55) ** 2)) * np.clip((260 - y) / 100, 0, 1)
ripple = ripple * np.clip(edge / 0.7, 0.35, 1)
ripple = ripple * np.clip(1 - 4 * heap, 0.25, 1)
seen = importlib.import_module("deserts-truth").Seen("dunes")
# close by the ripples are the sand's own shape, and nibble at every shadow's edge
soft_ = lambda v, low, high: np.clip((v - low) / (high - low), 0, 1)
kind, broader = soft_(np.clip(0.5 + patch * 1.4, 0, 1), 0.30, 0.70), soft_(np.clip(0.5 + again * 1.4, 0, 1), 0.42, 0.74)
grown = importlib.import_module("deserts-ripples").height
close = np.searchsorted(ahead, 52)
nx, ny = x[:close], y[:close]
raised = (1 - kind[:close]) * 0.012 * grown("fine", nx, ny, WIND - 0.07) + kind[:close] * 0.019 * grown("plain", nx, ny, WIND, (3.0, 7.0))
raised = raised * (1 - broader[:close]) + broader[:close] * 0.036 * grown("broad", nx, ny, WIND + 0.10, (11.0, 2.0))
solid = np.clip((52 - ny) / 12, 0, 1)
z[:close] += raised * solid * ripple[:close]
flat = ripple.copy()
flat[:close] *= 1 - 0.8 * solid
# the mountain's crags are finer than its survey
for asset, metres, tall in (("marble_cliff_02", 210, 9.0), ("rock_face_03", 70, 3.2)):
    relief = desert.relief(asset, 1024)
    z += mountain * np.clip((steep - 14) / 14, 0, 1) * tall * desert.map_coordinates(relief, [-(z * 1.3 + 0.4 * y) / metres * 1024 % 1024, (x + 0.35 * y) / metres * 1024 % 1024], order=1, mode="grid-wrap")
sand = desert.sheet("sand", x, y, z, [("afar", np.clip((np.hypot(x, y) - 45) / 90, 0, 1) * np.clip((900 - np.hypot(x, y)) / 600, 0, 1) * ripple), ("ripple", flat * (1 - mountain)), ("mountain", mountain), ("hollow", hollow), ("lee", lee), ("streak", np.clip(0.5 + 0.5 * tongue, 0, 1)), ("true", seen.colour(land, x, y)), ("which", np.clip(0.5 + patch * 1.4, 0, 1)), ("other", np.clip(0.5 + again * 1.4, 0, 1))])

p = desert.Paint("sand")
which = p.ramp(p.number("which"), (0.30, 0.0), (0.70, 1.0))
other = p.ramp(p.number("other"), (0.42, 0.0), (0.74, 1.0))
# their height in metres: small ones, then larger, and long ones of coarse grain in places
kinds = p.ripples("fine", WIND - 0.07), p.ripples("plain", WIND, (3.0, 7.0, 0)), p.ripples("broad", WIND + 0.10, (11.0, 2.0, 0))
share = lambda a, b, f: p.sum("ADD", p.sum("MULTIPLY", a, p.sum("SUBTRACT", 1.0, f)), p.sum("MULTIPLY", b, f))
waves = share(share(*(p.sum("MULTIPLY", k, m) for k, m in zip(kinds[:2], (0.0085, 0.0125))), which), p.sum("MULTIPLY", kinds[2], 0.0240), other)
grains = share(share(*kinds[:2], which), kinds[2], other)
colour = p.mix(0.80, p.scan("Ground097", "diff", 1.55, 1.1, long=1.5), (0.55, 0.358, 0.187))  # its own ripples would lie across ours
colour = p.mix(1.0, colour, (0.74, 0.68, 0.78), "MULTIPLY")  # the scan is yellow; this sand is a reddish gold
colour = p.mix(1.0, colour, p.ramp(p.number("hollow"), (0.15, (1.06, 1.04, 1.02)), (0.5, (1.0, 0.98, 0.95)), (0.85, (0.90, 0.83, 0.77))), "MULTIPLY")
# the slides on the lee side are a little paler than what they cover
colour = p.mix(p.number("lee"), colour, p.mix(1.0, colour, p.ramp(p.number("streak"), (0.2, (0.90, 0.89, 0.88)), (0.8, (1.10, 1.10, 1.10))), "MULTIPLY"))
# dark heavy grains gather behind the crests of the ripples
colour = p.mix(0.5, colour, p.ramp(grains, (0.12, (0.74, 0.70, 0.67)), (0.55, (1.06, 1.05, 1.04))), "MULTIPLY")
grain = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value, grain.inputs["Roughness"].default_value = 90.0, 3.0, 0.8
colour = p.mix(0.8, colour, p.ramp(grain.outputs[0], (0.36, (0.72, 0.69, 0.67)), (0.50, (1.0, 1.0, 1.0)), (0.64, (1.18, 1.17, 1.15))), "MULTIPLY")
rocky = p.mix(0.5, p.scan("aerial_rocks_02", "diff", 420, 0.3, True), p.scan("aerial_grass_rock", "diff", 160, 0.9, True))
# as the satellite saw it, with a scan's own fine detail
rocky = p.mix(0.75, p.colour("true"), p.ramp(p.shade(rocky, 0.5, 0.0, 1.0), (0.08, 0.55), (0.42, 1.4)), "MULTIPLY")
colour = p.mix(p.number("mountain"), colour, rocky)
p.put(colour, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.9
p.body.inputs["Specular IOR Level"].default_value = 0.15
wide = p.bump(p.scan("Ground093A", "disp", 23, 1.1), 0.012)
# broader ripples of coarser sand among the fine ones: what is left to see of them from far off
far = share(p.sum("MULTIPLY", p.ripples("plain", WIND + 0.05, (5.0, 9.0, 0), 3.4), 0.062), p.sum("MULTIPLY", p.ripples("broad", WIND - 0.06, (2.0, 31.0, 0), 4.5), 0.095), which)
wide = p.bump(far, 1.0, p.number("afar"), wide)
p.put(p.bump(waves, 1.0, p.number("ripple"), wide), p.body.inputs["Normal"])
sand.data.materials.append(p.m)

brush = importlib.import_module("deserts-brush")
kinds = brush.grow("blackbrush", 5, seed=2) + brush.grow("rabbitbrush", 6, seed=5) + brush.grow("skeleton", 3, seed=4) + brush.grow("ricegrass", 6, seed=3)
top = land.at(*bushes.T) + crests.lift(*bushes.T) + 0.30 * girth
kit.scatter("brush", kinds, np.c_[bushes, top], girth, [0.3] * 5 + [1.2] * 6 + [1.0] * 3 + [2.6] * 6, 0.18)
i = np.repeat(np.arange(len(bushes)), r.integers(0, 4, len(bushes)))
by = bushes[i] + r.normal(0, 1.5, (len(i), 2)) * girth[i, None]
kit.scatter("tufts", brush.grow("ricegrass", 8, seed=8) + brush.grow("snakeweed", 4, seed=3), np.c_[by, land.at(*by.T) + crests.lift(*by.T) - 0.03], r.uniform(1.0, 2.2, len(i)), [1] * 12, 0.28)
print(len(bushes), "bushes", flush=True)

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
bare_hill = (n - 4186200 + 0.9 * (e - 451400) > 150) & (e > 451000) & ~ok & (r.uniform(size=len(ty)) < np.clip(0.10 + 0.16 * damp, 0.02, 0.4))
size = np.where(ok, 0.35 + 0.5 * r.uniform(size=len(ty)), r.uniform(0.10, 0.24, len(ty)))
ok |= bare_hill
kit.scatter("mountain firs", firs, np.stack([tx, ty, high - 0.4], -1)[ok], size[ok], [1, 1, 1], 0.04)

if light == "night":
    desert.sky("rogland_moonlit_night", 74, 20, 3.1, (0.66, 0.84, 1.0), 0.36, soft=0.008, tint=(0.75, 0.95, 1.2))
else:
    desert.sky("table_mountain_2_puresky", 74, 9, 11.5, (1, 0.63, 0.33), 1.05, soft=0.0093, tint=(0.46, 0.86, 1.70))
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
