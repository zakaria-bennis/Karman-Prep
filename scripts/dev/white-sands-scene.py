"""The white sands at sunset: a crest of white gypsum leading out toward the San Andres Mountains. The land is measured
(White Sands, New Mexico, one metre survey), its crests mended (deserts-crests.py); the ripples are grown
(deserts-ripples.py), the soaptree yuccas too (deserts-yucca.py). public/places/white-sands/CREDITS.md names it all.

    python scripts/dev/deserts-kit.py land white-sands white-sands-near white-sands-wide
    python scripts/dev/deserts-kit.py scans 4K Ground061 Ground092A Ground093A
    python scripts/dev/places/assets.py 4k aerial_ground_rock rock_face_03 marble_cliff_02 marble_cliff_03
    python scripts/dev/places/assets.py 2k belfast_sunset_puresky rogland_moonlit_night
    for l in day night; do python scripts/dev/white-sands-scene.py $l /tmp/white/white-sands-$l.exr 2560 1600 192; done
    PLACE_SKY=<16k belfast_sunset_puresky.hdr>:0:1:0.5 PLACE_STARS=32.8:270:9:0.045:-60 \\
        python scripts/dev/deserts-plate.py white-sands /tmp/white 4.6 -3 30 1.35 0.8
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
EYE, PITCH, HALF = 4.6, -3.0, 30.0
kit.start()
land = desert.Land("white-sands", 380336, 3631503, 269.6, 0.6)

WIND = 0.62  # the way the wind blows, turned from straight right; the ripples lie across it
tools = importlib.import_module("deserts-crests")
crests = tools.Crests(land, left=-260, right=300, near=0, far=520, edge=0.9)
top = lambda x, y: land.at(x, y) + crests.lift(x, y)
fine = 1.3 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.r_[np.geomspace(5, 8, 30)[:-1], np.arange(8, 48, 0.045 / fine), np.geomspace(48, 9000, int(1200 * fine))[:-1], np.geomspace(9000, 60000, int(1300 * fine))]
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
x = across * (y * 0.62 + 6)
z = top(x, y)
e = 1.0
right, on = (top(x + e, y) - top(x - e, y)) / (2 * e), (top(x, y + e) - top(x, y - e)) / (2 * e)
steep, down = np.degrees(np.arctan(np.hypot(right, on))), np.arctan2(on, right)
del right, on
slow, mid = desert.soft((512, 512), 14, 3), desert.soft((512, 512), 8, 6)
patch = desert.map_coordinates(slow, [y * 2.4 % 512, x * 2.4 % 512], order=1, mode="grid-wrap")
again = desert.map_coordinates(mid, [y * 1.3 % 512, x * 1.3 % 512], order=1, mode="grid-wrap")
# the lee sides, where sand slides and no ripple holds
slid = np.clip((steep - 26) / 5, 0, 1) * np.clip((700 - y) / 400, 0, 1)
way = float(np.median(down[(slid > 0.5) & (y < 200)])) if (slid > 0.5).any() else 0.0
lee = np.clip(np.cos(down - way) * 2, 0, 1) * np.clip((steep - 21) / 6, 0, 1)
along, fall = x * np.sin(way) - y * np.cos(way), x * np.cos(way) + y * np.sin(way)
runs = desert.soft((1024, 1024), 3, 23)
some = np.clip(0.2 + 0.9 * desert.map_coordinates(runs, [along / 3 % 1024 + 300, fall / 13 % 1024], order=1, mode="grid-wrap"), 0, 1.3)
z = z + slid * lee * some * 0.13 * desert.map_coordinates(runs, [along / 0.3 % 1024, fall / 7 % 1024], order=1, mode="grid-wrap")
# between the dunes the ground is damp and level: darker, with a thin crust, and nothing blows there
ring = [land.at(x + 30 * np.cos(a), y + 30 * np.sin(a)) for a in np.arange(6) * np.pi / 3]
damp = np.clip((np.mean(ring, 0) - land.at(x, y)) / 1.6 - 0.1 + 0.25 * again, 0, 1) * np.clip((7 - steep) / 4, 0, 1) * np.clip((2500 - y) / 1000, 0, 1)
del ring
ripple = np.clip((34 - steep) / 5, 0, 1) * (1 - 0.92 * lee) * np.clip(0.9 + 0.2 * patch, 0.6, 1.15) * (1 - 0.85 * damp)

# ---- what grows: soaptree yuccas of every age, and a little brush in the hollows
r = np.random.default_rng(31)
n = 5200
by = np.sqrt(r.uniform(13**2, 430**2, n))
bx = r.uniform(-1, 1, n) * (by * 0.60 + 1)
much = desert.map_coordinates(desert.soft((512, 512), 10, 9), [by / 1.8 % 512, bx / 1.8 % 512], order=1, mode="grid-wrap")
keep = r.uniform(size=n) < np.clip((17 - land.slope(bx, by)) / 8, 0, 1) * np.clip(much * 1.2 - 0.85, 0, 1)
spots = np.concatenate([np.stack([bx, by], -1)[keep], [[8.6, 21], [11.2, 25.5], [5.4, 36], [16, 44], [13.6, 24.0]]])
girth = np.concatenate([0.35 + 1.1 * r.uniform(size=keep.sum()) ** 2.2, [1.35, 0.9, 1.0, 1.2, 0.5]])
heap = tools.heaps(x, y, rows, spots, girth, WIND, 0.30, 2.4)
z = z + heap
ripple = ripple * np.clip(1 - 4 * heap, 0.25, 1)

# close by the ripples are the sand's own shape
ramp = lambda v, low, high: np.clip((v - low) / (high - low), 0, 1)
kind, broader = ramp(np.clip(0.5 + patch * 1.4, 0, 1), 0.30, 0.70), ramp(np.clip(0.5 + again * 1.4, 0, 1), 0.45, 0.78)
grown = importlib.import_module("deserts-ripples").height
close = np.searchsorted(rows, 48)
nx, ny = x[:close], y[:close]
raised = (1 - kind[:close]) * 0.010 * grown("fine", nx, ny, WIND - 0.07) + kind[:close] * 0.0155 * grown("plain", nx, ny, WIND, (3.0, 7.0))
raised = raised * (1 - broader[:close]) + broader[:close] * 0.030 * grown("broad", nx, ny, WIND + 0.10, (11.0, 2.0))
solid = np.clip((48 - ny) / 12, 0, 1)
z[:close] += raised * solid * ripple[:close]
flat = ripple.copy()
flat[:close] *= 1 - 0.8 * solid

# ---- the mountains: beyond the sand, bare desert rock; their crags are finer than any survey of them
rock = np.clip((y - 9000) / 9000, 0, 1) * np.clip((z - 12) / 60 + 0.4, 0, 1)
for asset, metres, tall in (("marble_cliff_02", 1900, 85.0), ("marble_cliff_03", 620, 34.0), ("rock_face_03", 230, 13.0)):
    relief = desert.relief(asset, 1024)
    z += rock * np.clip((steep - 7) / 14, 0, 1) * tall * desert.map_coordinates(relief, [-(z * 1.6 + 0.35 * y) / metres * 1024 % 1024, (x + 0.35 * y) / metres * 1024 % 1024], order=1, mode="grid-wrap")
z = z - (y / 1000) ** 2 * 0.067  # the Earth is round
seen = importlib.import_module("deserts-truth").Seen("white-sands")
fields = [("true", seen.colour(land, x, y)), ("afar", np.clip((np.hypot(x, y) - 38) / 70, 0, 1) * np.clip((1100 - np.hypot(x, y)) / 700, 0, 1) * ripple), ("ripple", flat * (1 - rock)),
          ("which", np.clip(0.5 + patch * 1.4, 0, 1)), ("other", np.clip(0.5 + again * 1.4, 0, 1)), ("rock", rock), ("damp", damp)]  # fmt: skip
sand = desert.sheet("sand", x, y, z, fields)

p = desert.Paint("sand")
which = p.ramp(p.number("which"), (0.30, 0.0), (0.70, 1.0))
other = p.ramp(p.number("other"), (0.45, 0.0), (0.78, 1.0))
kinds = p.ripples("fine", WIND - 0.07), p.ripples("plain", WIND, (3.0, 7.0, 0)), p.ripples("broad", WIND + 0.10, (11.0, 2.0, 0))
share = lambda a, b, f: p.sum("ADD", p.sum("MULTIPLY", a, p.sum("SUBTRACT", 1.0, f)), p.sum("MULTIPLY", b, f))
waves = share(share(*(p.sum("MULTIPLY", k, m) for k, m in zip(kinds[:2], (0.0085, 0.0125))), which), p.sum("MULTIPLY", kinds[2], 0.0240), other)
grains = share(share(*kinds[:2], which), kinds[2], other)
speck = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
speck.inputs["Scale"].default_value, speck.inputs["Detail"].default_value, speck.inputs["Roughness"].default_value = 90.0, 3.0, 0.8
# gypsum is nearly as white as snow; only the coarse grains on the ripples' backs are a little darker
colour = p.mix(1.0, (0.80, 0.79, 0.77), p.ramp(grains, (0.12, (0.90, 0.89, 0.88)), (0.55, (1.0, 1.0, 1.0))), "MULTIPLY")
colour = p.mix(0.6, colour, p.ramp(speck.outputs[0], (0.36, (0.85, 0.84, 0.83)), (0.50, (1.0, 1.0, 1.0)), (0.64, (1.08, 1.08, 1.08))), "MULTIPLY")
crust = p.scan("Ground093A", "diff", 4.0, 0.3)
colour = p.mix(p.number("damp"), colour, p.mix(0.55, p.shade(crust, 0.5, 0.25, 1.3), (0.50, 0.47, 0.43)))
stone = p.mix(0.8, p.colour("true"), p.ramp(p.shade(p.scan("aerial_ground_rock", "diff", 900, 0.4), 0.5, 0.0, 1.0), (0.05, 0.5), (0.4, 1.4)), "MULTIPLY")
p.put(p.mix(p.number("rock"), colour, stone), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.85
p.body.inputs["Specular IOR Level"].default_value = 0.2
wide = p.bump(p.scan("Ground093A", "disp", 4.0, 0.3), 0.03, p.number("damp"))
far = share(p.sum("MULTIPLY", p.ripples("plain", WIND + 0.05, (5.0, 9.0, 0), 3.4), 0.042), p.sum("MULTIPLY", p.ripples("broad", WIND - 0.06, (2.0, 31.0, 0), 4.5), 0.065), which)
wide = p.bump(far, 1.0, p.number("afar"), wide)
p.put(p.bump(waves, 1.0, p.number("ripple"), wide), p.body.inputs["Normal"])
sand.data.materials.append(p.m)

brush, yucca = importlib.import_module("deserts-brush"), importlib.import_module("deserts-yucca").grow
height = top(*spots.T) + 0.26 * girth
at = np.c_[spots, height]
r = np.random.default_rng(32)
sort = r.uniform(size=len(spots))
sort[-5:] = 0
plants = [yucca(1, 0.25), yucca(2, 0.12), yucca(3, 0.55), yucca(4, 0.8, 1.9), yucca(5, 0.35, 1.5), yucca(6, 0.7, 0.0, 3)]
big = sort < 0.55
kit.scatter("yuccas", plants, at[big][:-5], 0.65 + 0.42 * girth[big][:-5], [3, 3, 2, 1, 1, 1], 0.07)
for k, spot, size, turn in ((3, at[-5], 1.15, 0.4), (0, at[-4], 1.1, 2.0), (5, at[-3], 0.95, 1.0), (4, at[-2], 1.0, 4.0), (1, at[-1], 0.9, 5.0)):
    o = plants[k].copy()
    o.location, o.scale, o.rotation_euler = spot - [0, 0, 0.03], (size,) * 3, (0, 0, turn)
    kit.bpy.context.scene.collection.objects.link(o)
kit.scatter("brush", brush.grow("rabbitbrush", 6, seed=4) + brush.grow("skeleton", 3, seed=6) + brush.grow("ricegrass", 6, seed=5), at[~big], girth[~big], [1] * 6 + [0.7] * 3 + [1] * 6, 0.12)
i = np.repeat(np.arange(len(spots)), 5)
by = spots[i] + r.normal(0, 1.3, (len(i), 2)) * girth[i, None]
kit.scatter("tufts", brush.grow("ricegrass", 8, seed=8), np.c_[by, top(*by.T) - 0.03], r.uniform(0.3, 1.0, len(i)), [1] * 8, 0.15)
i = np.repeat(np.arange(len(spots)), 4)
by = spots[i] + r.normal(0, 0.7, (len(i), 2)) * girth[i, None]
kit.scatter("litter", brush.grow("litter", 6, seed=9), np.c_[by, top(*by.T) + 0.16 * girth[i]], r.uniform(0.4, 1.0, len(i)), [1] * 6, 0.12)
print(len(spots), "plants", flush=True)

if light == "night":
    desert.sky("rogland_moonlit_night", 60, 22, 2.3, (0.72, 0.87, 1.0), 0.26, soft=0.008, tint=(0.75, 0.95, 1.2))
else:  # the sun is almost down: rose on what still sees it, the blue and lavender of the sky on the rest
    desert.sky("belfast_sunset_puresky", 60, 5.5, 5.2, (1, 0.47, 0.25), 0.8, soft=0.012)
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
