"""The flower meadow: balsamroot, lupine and grass under the Grand Teton, Wyoming, on a June morning (true land: a laser
survey of the range; its colours, snow and woods from above).

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/flower-meadow/CREDITS.md>
    python scripts/dev/places/assets.py 2k marble_cliff_05 leafy_grass qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 16k kloofendal_48d_partly_cloudy_puresky
    python scripts/dev/flower-meadow-scene.py day /tmp/day.exr 2560 1600 128      (then night)
"""
import importlib
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
lupine = importlib.import_module("meadows-lupine")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 1.1, 4.6, 25.0
kit.start()
land = m.Truth(43.705, -110.715, 300.0, ["12/T/WP/2018/6/S2A_12TWP_20180612_1_L2A"], 16000, tall=1.05)
land.sharpen(["WY_GrandTetonNP_D22"], 12, (-6500, 6500, 2000, 12500), 2.0).facing().unlit(135.7, 63.8).aerial((-6000, 6000, 500, 11500), 1.5)
lump, swell, blot, small = m.soft(14, 3), m.soft(30, 4), m.soft(9, 6), m.soft(5, 7)


def ground(x, y):
    """The true valley floor, with the small rise and fall of turf on it, seen from a low swell."""
    r = np.hypot(x, y)
    near = np.exp(-r / 260)
    rise = 11 * np.exp(-r / 360)  # it flattens out as it falls and has no crest, so the meadow ends nowhere
    return land(x, y) * np.clip((r - 90) / 900, 0, 1) + rise + near * (m.over(lump, x, y, 34) * 0.08 + m.over(swell, x, y, 150) * 0.42) - BASE


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])

# ---- the land: turf near by, sagebrush and woods, then rock and June's snow
ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.6, 3600, 380), np.linspace(3608, 11500, 1500), np.geomspace(11530, 15500, 90)]), np.linspace(-1, 1, 1700), indexing="ij")
side = across * (ahead * 0.52 + 2)
z = ground(side, ahead)
steep = np.clip((m.slope(land, side, ahead, 14) - 33) / 14, 0, 1) * np.clip((ahead - 3300) / 900, 0, 1)
# a little broken rock where it is steep; the survey's own shape stays in charge
shattered = np.clip(0.4 + 0.55 * m.over(blot, side + z, ahead * 0.6 + z, 1300) + 0.4 * m.over(small, side + 0.5 * z, z, 430), 0, 1.6)
z += steep * shattered * m.craggy(m.crags(smooth=45), side, ahead, z, ((240, 2.6), (88, 1.1)))
dips = np.clip(m.hollow(land, side, ahead, 36) / 8, -1, 1) * np.clip((ahead - 3300) / 900, 0, 1)
turf = m.sheet("land", side, ahead, z, [("steep", steep), ("dips", 0.5 + 0.5 * dips), ("plain", np.clip((4200 - ahead) / 900, 0, 1)), ("near", np.clip(1.4 - ahead / 420, 0, 1)), ("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 1900) + 0.16 * m.over(small, side, ahead, 420), 0, 1))])
p = m.Paint("land")
c = p.tone(p.seen(land), 0.503, 0.86, 0.78)
crack, coarse, fine = p.relief("marble_cliff_05", 62, 0.4), p.relief("marble_cliff_05", 210, 1.1), p.relief("marble_cliff_05", 23, 1.9)
both = p.sum("ADD", p.sum("MULTIPLY", crack, 0.40), p.sum("ADD", p.sum("MULTIPLY", coarse, 0.28), p.sum("MULTIPLY", fine, 0.32)))
bright = p.node("ShaderNodeRGBToBW", c).outputs[0]
true = p.grain(land)  # ledges, chutes, scree and single trees, from the air
fleck = p.sum("SUBTRACT", p.sum("MINIMUM", p.node("ShaderNodeRGBToBW", true).outputs[0], 1.6), 1.0)
faces, up = p.facing(land)
holds = p.sum("MULTIPLY", p.sum("MINIMUM", p.sum("SUBTRACT", up, 0.66), 0.0), 2.0)  # too steep for snow to lie: ledge by ledge, as measured
snow = p.ramp(p.sum("ADD", p.sum("ADD", bright, holds), p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", p.sum("ADD", both, p.sum("MULTIPLY", p.number("dips"), 0.7)), 0.85), 0.30), p.sum("MULTIPLY", fleck, 0.22))), (0.345, 0.0), (0.38, 1.0))
stone = p.mix(0.5, p.tone(p.scan("marble_cliff_05", "diff", 110, 0.3), 0.5, 0.35, 0.50), (0.118, 0.108, 0.102, 1))
bare = p.mix(p.sum("MULTIPLY", p.number("steep"), p.ramp(bright, (0.10, 0.25), (0.35, 0.95))), c, stone)
bare = p.mix(1.0, p.mix(1.0, bare, true, "MULTIPLY"), p.ramp(both, (0.25, 0.66), (0.75, 1.22)), "MULTIPLY")
c = p.mix(snow, bare, p.mix(0.35, c, (0.84, 0.87, 0.91, 1)))
grass = p.mix(p.relief("leafy_grass", 47), p.tone(p.scan("leafy_grass", "diff", 5), 0.5, 0.85, 0.9), p.tone(p.scan("leafy_grass", "diff", 23, 0.8), 0.49, 0.9, 1.0))
# the valley in June is green, with gray sagebrush over it
valley = p.ramp(p.number("blot"), (0.25, (0.060, 0.084, 0.028)), (0.5, (0.088, 0.116, 0.036)), (0.75, (0.118, 0.132, 0.050)))
c = p.mix(p.sum("MULTIPLY", p.number("plain"), 0.88), c, p.mix(1.0, valley, p.mix(0.45, true, (1, 1, 1, 1)), "MULTIPLY"))
grass = p.mix(1.0, grass, p.ramp(p.number("blot"), (0.3, 0.7), (0.7, 1.12)), "MULTIPLY")
p.put(p.mix(p.number("near"), c, grass), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", p.ramp(p.number("steep"), (0.0, 0.12), (0.5, 0.9)))
bump.inputs["Distance"].default_value = 7.0
p.put(p.sum("ADD", both, p.sum("MULTIPLY", fleck, 0.45)), bump.inputs["Height"])
p.put(faces, bump.inputs["Normal"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- the woods, where they truly stand
firs = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD2" for k in "abc"]) + kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD2" for k in "abc"])
m.dress(firs, land)
m.forest("valley trees", firs[:3], land, ground, EYE, HALF, (520, 3600), 0, 14, 3000, dark=0.44, apart=5.0, most=90000)
m.forest("slope trees", firs[:3], land, ground, EYE, HALF, (3600, 6500, 9800), 0, 11, 1250, dark=0.50, apart=4.6, most=330000)


def wood(x, y):
    return np.where(y < 400, 0, np.clip((land.leafy(x, y) - 0.5) * 4, 0, 1))


# ---- the meadow
green = dict(hue=0.514, sat=1.0, value=1.75, through=0.5)
blade, tuft = m.leaves("grass_medium_01", dry=0.12, **green), m.leaves("grass_medium_02", dry=0.18, **green)
far_blade, far_tuft = m.leaves("grass_medium_01", dry=0.08, cut="flat", **{**green, "value": 2.5}), m.leaves("grass_medium_02", dry=0.15, cut="flat", **{**green, "value": 2.2})
wide_blade = m.leaves("grass_bermuda_01", hue=0.505, sat=0.85, value=1.45)
herb = dict(value=1.35, through=0.35)
YELLOW, WHITE = (0.90, 0.58, 0.03), (0.95, 0.92, 0.86)
M = {
    "balsamroot": m.leaves("flower_ursinia", patches=False, petals=(YELLOW, 1.12), vary=0.5, **herb),
    "daisy": m.leaves("flower_ursinia", patches=False, petals=(WHITE, 1.12), vary=0.4, **herb),
    "lupine": lupine.colours(m),
    "paintbrush": lupine.colours(m, lupine.SCARLET),
    "geranium": m.leaves("shrub_sorrel_01", patches=False, vary=0.5, **herb),
    "gold": m.leaves("flower_stinkkruid", patches=False, vary=0.5, **herb),
    "dandelion": m.leaves("dandelion_01", patches=False, hue=0.49, vary=0.4, **herb),
    "celandine": m.leaves("celandine_01", patches=False, vary=0.4, **herb),
    "spike": m.leaves("shrub_03", patches=False, hue=0.49, value=1.3),
}


def meadow(lod, thin=1.0, big=1.0):
    """What a square metre of it holds, at one closeness."""
    g, f = m.plants, min(lod, 2)
    a, b = (far_blade, far_tuft) if lod == 2 else (blade, tuft)
    return [
        (g("grass_medium_01", rf"01_(large|mid)_._LOD{f}"), a, 34 * thin, 1.1 * big, 1.9 * big),
        (g("grass_medium_01", rf"01_tall_._LOD{f}"), a, 75 * thin, 1.0 * big, 1.8 * big),
        (g("grass_medium_02", r"02_[cde]$"), b, 9 * thin, 0.8 * big, 1.35 * big, 0.5),
        (g("grass_bermuda_01", r"01_medium"), wide_blade, 60 * thin, 1.5 * big, 3.0 * big),
    ]


def bloom(kind, lod, number, wide, low, high, seed, clump=0.6):
    if kind in ("lupine", "paintbrush"):
        return m.patch(kind, [(lupine.plants(m, lod == 2), M[kind], number, low, high, clump)], wide, 0.24, seed, True)  # leaning every way
    asset, pattern = {
        "balsamroot": ("flower_ursinia", "_[abcd]_LOD"), "daisy": ("flower_ursinia", "_[abcd]_LOD"), "geranium": ("shrub_sorrel_01", "_[abcdefgh]$"), "gold": ("flower_stinkkruid", "_[abcd]_LOD"),
        "dandelion": ("dandelion_01", "_[abc]_LOD"), "celandine": ("celandine_01", "_[abcd]_LOD"), "spike": ("shrub_03", "_[abcd]_LOD"),
    }[kind]  # fmt: skip
    kinds = m.plants(asset, pattern + (str(lod) if pattern.endswith("LOD") else ""))
    return m.patch(kind, [(kinds, M[kind], number, low, high, clump)], wide, 0.24, seed, True)


tiers = [(0.9, 7, 0.55, 0, 1.0, 1.0, 3), (7, 34, 1.5, 1, 0.85, 1.05, 3), (34, 150, 4.5, 2, 0.42, 1.25, 2), (150, 900, 9, 2, 0.12, 1.9, 3), (900, 2600, 14, 2, 0.04, 2.4, 2)]
for start, end, wide, lod, thin, big, kinds in tiers:
    x, y = m.places(start, end, wide * 1.22, HALF, wide)
    keep = m.seen(x, y, ground, EYE, 0.8, 0.3) & (wood(x, y) < (0.35 if start < 150 else 0.95))
    m.spread(f"grass {lod}", [m.patch("grass", meadow(lod, thin, big), wide, seed=k) for k in range(kinds)], x[keep], y[keep], ground, 1.0, None, 0.01 + wide * 0.004, wide=wide * 0.7)

# taller growth and small bushes break up the open ground
bush = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abcd"]) + kit.grab("searsia_burchellii", ["searsia_burchellii_medium_LOD2", "searsia_burchellii_small_LOD2"])
m.freshen(bush, 0.49, 0.45, 1.5)  # sagebrush is gray
x, y = m.places(75, 1500, 8, HALF, 20)
gather = m.over(m.soft(16, 21), x, y, 520) + 0.6 * m.over(m.soft(6, 22), x, y, 300)
ok = rng.uniform(size=len(x)) < np.clip((gather - 1.0) * 0.5, 0.003, 0.5)
x, y = x[ok], y[ok]
ok = m.seen(x, y, ground, EYE, 2, 0.5)
m.spread("bushes", bush, x[ok], y[ok], ground, rng.uniform(0.5, 1.15, ok.sum()), None, 0.1, 0.0, 0.05)
for start, end, apart in ((260, 1200, 4.6), (1200, 3400, 8)):  # sagebrush over the whole valley floor, thicker where the photograph is darker
    x, y = m.places(start, end, apart, HALF, 20)
    red, green_, _ = np.moveaxis(land.from_air(x, y), -1, 0)
    ok = (rng.uniform(size=len(x)) < np.where(red < 0, 0.12, np.clip(0.06 + (0.68 - red) * 1.6, 0.05, 0.7)) * np.clip((y - 200) / 500, 0, 1)) & (wood(x, y) < 0.6)
    x, y = x[ok], y[ok]
    print("sagebrush", len(x), flush=True)
    m.spread(f"sagebrush {start}", bush, x, y, ground, np.clip(rng.lognormal(-0.1, 0.35, len(x)), 0.4, 1.8), None, 0.1, 0.0, 0.08)
rank = [(m.plants("grass_medium_02", "02_[de]$"), far_tuft, 7, 1.6, 2.6), (m.plants("grass_medium_01", "01_tall_._LOD2"), far_blade, 28, 1.9, 2.9), (m.plants("nettle_plant", "tall_._LOD2"), m.leaves("nettle_plant", patches=False, hue=0.49, value=1.5), 7, 2.2, 3.6), (m.plants("shrub_03", "_[abcd]_LOD2"), M["spike"], 4, 1.2, 2.2)]
x, y = m.places(40, 700, 6, HALF, 10)
gather = m.over(m.soft(12, 23), x, y, 260)
ok = (rng.uniform(size=len(x)) < np.clip((gather - 0.45) * 0.8, 0.02, 0.85)) & m.seen(x, y, ground, EYE, 0.8, 0.3)
m.spread("tall growth", [m.patch("rank", rank, 3.2, 0.12, k, True) for k in range(3)], x[ok], y[ok], ground, 1.0, wide=2)

# flowers stand in drifts: each kind has its own map of where it likes to be
drift = {k: m.soft(26, 40 + i) for i, k in enumerate(M)}
for kind, number, low, high, like, close in (
    ("balsamroot", 13, 1.4, 2.8, 0.75, 1.0), ("lupine", 14, 0.55, 1.35, 0.80, 1.1), ("paintbrush", 11, 0.38, 0.75, 0.45, 1.0), ("geranium", 22, 2.4, 4.4, 0.55, 0.9), ("daisy", 10, 1.3, 2.3, 0.50, 0.9), ("gold", 7, 1.2, 1.9, 0.35, 0.8),
    ("dandelion", 5, 1.6, 2.3, 0.3, 0.6), ("celandine", 5, 1.6, 2.4, 0.25, 0.7), ("spike", 6, 0.8, 1.5, 0.3, 1.3),
):  # fmt: skip
    for start, end, wide, lod, thin in ((close, 9, 0.55, 0, 0.7), (9, 45, 1.6, 1, 0.45), (45, 420, 6.0, 2, 0.18), (420, 1100, 10.0, 2, 0.13)):
        x, y = m.places(start, end, wide * (1.2 if start < 9 else 0.8), HALF, wide)
        much = np.clip(0.34 + 0.42 * (m.over(drift[kind], x, y, 75) + 0.5 * m.over(drift[kind], x + 31, y, 260) + like - 0.5), 0.02, 1)
        keep = (rng.uniform(size=len(x)) < much) & m.seen(x, y, ground, EYE, 0.8, 0.3) & (wood(x, y) < 0.35)
        if keep.any():
            m.spread(f"{kind} {lod}", [bloom(kind, lod, number * thin, wide, low, high, k) for k in range(2)], x[keep], y[keep], ground, 1.0, wide=wide * 0.7)

if light == "night":
    m.photographed("qwantani_moonrise_puresky", 106, 24, 4.6, (0.94, 0.97, 1.0), 0.09, stars=False, angle=0.5)
else:
    m.photographed("kloofendal_48d_partly_cloudy_puresky", 116, 27, 9.0, (1, 0.90, 0.74), 0.60, face=0.87, shown=1.45)
m.shoot(out, width, height, samples, EYE, PITCH, HALF, light == "night")
