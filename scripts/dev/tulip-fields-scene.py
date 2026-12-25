"""Tulip fields in the Dutch polders on an April evening, seen from high above a dike: parcels between ditches, some in flower, some
headed already, some bare; farms along a road, a windmill far off. Flat as the land there is; everything that grows or stands
there is made in code (meadows-tulip.py, meadows-polder.py), the ground and the grass are scans.

    python scripts/dev/places/assets.py 1k grass_medium_01
    python scripts/dev/places/assets.py 2k dry_ground_rocks red_laterite_soil_stones leafy_grass red_brick_03 withered_grass clay_roof_tiles
    python scripts/dev/places/assets.py 16k belfast_sunset_puresky farm_field_puresky
    python scripts/dev/tulip-fields-scene.py day /tmp/day.exr 2560 1600 192      (then night)
"""
import importlib
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
tulip = importlib.import_module("meadows-tulip")
polder = importlib.import_module("meadows-polder")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF, TURN, MILL_U, MILL_V = (float(v) for v in os.environ.get("TULIP_VIEW", "42 -7.6 25 26 720 -318").split())
TURN = math.radians(TURN)  # how far right of the view the rows run
kit.start()
lump, blot, small = m.soft(12, 3), m.soft(9, 6), m.soft(5, 7)
C, S = math.cos(TURN), math.sin(TURN)


def rows(x, y):
    """Along the rows, and across them to the right."""
    return np.asarray(y) * C + np.asarray(x) * S, np.asarray(x) * C - np.asarray(y) * S


def world(u, v):
    return v * C + u * S, u * C - v * S


# ---- the parcels, as they were laid out when the lake was pumped dry: long strips between ditches, cut by two roads
ACROSS = np.array([-2600, -2300, -1990, -1700, -1420, -1130, -905, -690, -500, -372, -262, -138, -42, 74, 168, 290, 402, 560, 760, 990, 1260, 1600, 2000, 2500], "f8")
ALONG = np.array([-900, -420, 512, 1010, 1560, 2150, 2800, 3600], "f8")
WET = np.array([1.6, 1.2, 1.4, 1.2, 1.5, 1.3, 1.2, 2.2, 1.2, 1.3, 0.0, 1.3, 2.4, 0.0, 1.4, 1.3, 1.2, 2.0, 1.3, 1.3, 1.2, 1.4, 1.2, 1.2])  # half the width of the water
ROAD = {2: 2.6, 4: 2.4}  # which cross lines are roads; the others are ditches
TULIPS, GRASS, BARE, WHEAT = 0, 1, 2, 3
plan = np.random.default_rng(12)
KIND = plan.choice([TULIPS, GRASS, BARE, WHEAT], (len(ALONG) - 1, len(ACROSS) - 1), p=[0.40, 0.34, 0.10, 0.16])
near_strip = int(np.searchsorted(ACROSS, 0)) - 1
KIND[1, near_strip - 5 : near_strip + 5] = [TULIPS, GRASS, TULIPS, TULIPS, TULIPS, TULIPS, TULIPS, WHEAT, TULIPS, TULIPS]
KIND[2, near_strip - 6 : near_strip + 4] = [GRASS, TULIPS, WHEAT, GRASS, TULIPS, GRASS, TULIPS, BARE, TULIPS, GRASS]
CROSSED = plan.uniform(size=KIND.shape) < 0.25  # rows that run the other way
CROSSED[1] = False
TINT = plan.uniform(0, 1, KIND.shape)
WATER = -0.95
FARMS = [(566, 232, 1, False), (570, -560, 3, True), (568, 880, 5, False), (1064, -90, 4, False), (1068, 640, 7, True), (1066, -1050, 6, False), (1612, 260, 8, False), (1612, -1300, 9, False)]


def yard(u, v, wide=52, deep=62):
    """Above 0 on the land that belongs to a farm or to the mill, 1 well inside it."""
    all_ = [(a, b + 6, 1.0) for a, b, *_ in FARMS] + [(MILL_U + 8, MILL_V + 8, 0.62)]
    return np.max([np.clip(np.minimum(wide * k - np.abs(u - a), deep * k - np.abs(v - b)) / 6, 0, 1) for a, b, k in all_], axis=0)


def parcel(x, y):
    """Which parcel a place lies in, how far it is from the side lines and the cross lines, and which lines those are."""
    u, v = rows(x, y)
    v = v + 0.35 * m.over(small, u, v, 260)  # no ditch was dug with a ruler
    v = v + 0.22 * m.over(small, u, v, 75)
    u = u + 0.25 * m.over(small, v, u, 300)
    i, j = np.clip(np.searchsorted(ALONG, u) - 1, 0, len(ALONG) - 2), np.clip(np.searchsorted(ACROSS, v) - 1, 0, len(ACROSS) - 2)
    left, right = v - ACROSS[j], ACROSS[j + 1] - v
    low, high = u - ALONG[i], ALONG[i + 1] - u
    return u, v, i, j, np.minimum(left, right), np.where(left < right, j, j + 1), np.minimum(low, high), np.where(low < high, i, i + 1)


IS_ROAD = np.array([ROAD.get(k, 0.0) for k in range(len(ALONG))])


def relief(x, y):
    u, v, i, j, dv, kv, du, ku = parcel(x, y)
    # planks and earth lie across each ditch near the road, to drive over
    dam = np.clip(np.abs(du - 13) / 1.2 - 3.0, 0, 1)
    side = np.where(WET[kv] > 0, np.clip((WET[kv] + 1.5 - dv) / 1.5, 0, 1) * dam, 0)
    cross = np.where(IS_ROAD[ku] > 0, np.clip((1.1 - np.abs(du - 6.6)) / 0.9, 0, 1), np.clip((1.3 + 1.5 - du) / 1.5, 0, 1))
    cut = np.maximum(side, cross)
    crown = np.where(IS_ROAD[ku] > 0, np.clip((4.4 - du) / 1.6, 0, 1) * 0.35, 0)
    return u, v, i, j, dv, kv, du, ku, cut, crown


def ground(x, y):
    """Flat, but never quite: a plough and forty winters."""
    *_, cut, crown = relief(x, y)
    r = np.hypot(x, y)
    dunes = np.clip((r - 6300) / 1500, 0, 1) ** 1.3 * np.clip(16 + 9 * m.over(lump, x, y, 52000) + 5 * m.over(lump, y, x, 17000), 1, 50)
    return m.over(lump, x, y, 60) * 0.03 + m.over(blot, x, y, 300) * 0.06 - 1.75 * cut**0.8 * (r < 5500) + crown + dunes


ahead, across = np.meshgrid(np.concatenate([np.geomspace(60, 1300, 2300), np.geomspace(1303, 14000, 260)]), np.linspace(-1, 1, 2300), indexing="ij")
side = across * (ahead * math.tan(math.radians(HALF)) * 1.13 + 3)
u, v, i, j, dv, kv, du, ku, cut, crown = relief(side, ahead)
kind = KIND[i, j]
noise1, noise2, noise3 = m.over(small, side, ahead, 45), m.over(small, side, ahead, 210), m.over(blot, side, ahead, 1100)
verge = 2.6 + WET[kv] + 0.5 * noise1  # grass along the water; at the ends bare earth, where the tractor turns
road = np.where(IS_ROAD[ku] > 0, np.clip((IS_ROAD[ku] - du + 0.12 * noise1) / 0.25, 0, 1), 0)
out_of = np.where(IS_ROAD[ku] > 0, 9.5, 4.2) + 0.7 * noise1
home = yard(u, v)
lane = (np.abs(v - MILL_V - 9 - 2.5 * np.sin(u / 31)) < 1.5) & (u > 516) & (u < MILL_U + 4)
gravel = np.maximum(lane * 0.9, np.clip((yard(u, v, 32, 44) + 0.25 * noise1 - 0.5) * 3, 0, 1) * (np.hypot(u - MILL_U, v - MILL_V) > 70))
grassy = np.maximum.reduce([np.clip(home * 1.6 + 0.2 * noise1, 0, 1) * (home > 0), np.clip((verge - dv) / 0.8, 0, 1), np.clip((out_of - du) / 0.9, 0, 1), (kind == GRASS) * 1.0])
END = 9.0  # how much of each end lies bare
inside = (dv > verge) & (du > out_of)
turning = np.clip((out_of + END - du) / 2, 0, 1) * inside
wheat = (kind == WHEAT) & inside & (turning < 0.5)
a_, b_ = np.where(CROSSED[i, j], v, u), np.where(CROSSED[i, j], u, v)
drill = 0.5 + 0.5 * np.cos(b_ * math.tau / 3.0)
tram = np.minimum(np.abs((b_ % 27) - 12.6), np.abs((b_ % 27) - 14.4))  # where the sprayer drives, every 27 metres
wheels = np.clip((0.34 - tram) / 0.12, 0, 1) * inside * np.clip((1500 - ahead) / 900, 0, 1)
# and along the ditch, where he goes with the mower
along = np.abs(np.abs(dv - WET[kv] - 3.5 + 0.25 * noise2) - 0.85)
wheels = np.maximum(wheels, np.clip((0.30 - along) / 0.14, 0, 1) * (du > out_of) * (0.55 + 0.35 * noise1).clip(0, 1) * (ahead < 900))
# wide arcs of wheels at the ends
for k in range(5):
    c = 27 * np.round(b_ / 27 + 0.2 * k) - 5.4 * k
    ring = np.abs(np.hypot(b_ - c, du - out_of - END - 2) - 6.4 - 0.5 * k)
    wheels = np.maximum(wheels, np.clip((0.26 - np.minimum(ring, np.abs(ring - 1.8))) / 0.12, 0, 1) * turning * 0.8)
z = ground(side, ahead) + np.where(kind == BARE, 0.10 * np.cos(b_ * math.tau / 0.75) * inside * (ahead < 260), 0)
turf = m.sheet("land", side, ahead, z, [("grassy", grassy), ("dune", np.clip((ahead - 5200) / 1200, 0, 1)), ("gravel", gravel), ("road", road), ("wheels", wheels), ("wheat", wheat * (0.72 + 0.28 * np.clip(noise2, -1, 1)) * (1 - 0.35 * drill * (ahead < 500))), ("tint", TINT[i, j]), ("damp", np.clip(0.5 + 0.25 * noise1 + 0.25 * noise2, 0, 1)), ("blot", np.clip(0.5 + 0.28 * noise3 + 0.16 * noise2, 0, 1)), ("bank", np.clip(cut * 1.4, 0, 1)), ("far", np.clip((ahead - 90) / 500, 0, 1))])
p = m.Paint("land")
where = p.node("ShaderNodeNewGeometry").outputs["Position"]
soil = p.mix(p.relief("dry_ground_rocks", 4.1, 1.0), p.tone(p.scan("red_laterite_soil_stones", "diff", 1.6), 0.535, 0.26, 0.62), p.tone(p.scan("dry_ground_rocks", "diff", 2.2, 0.8), 0.505, 0.55, 0.74))
clods = p.node("ShaderNodeTexNoise", where, None, 1.3, 8.0).outputs[0]
soil = p.mix(1.0, soil, p.ramp(clods, (0.34, 0.45), (0.5, 1.0), (0.66, 1.45)), "MULTIPLY")
soil = p.mix(1.0, soil, p.ramp(p.number("damp"), (0.15, (0.50, 0.46, 0.44)), (0.55, (1.0, 1.0, 1.0)), (0.9, (1.32, 1.27, 1.18))), "MULTIPLY")
soil = p.mix(p.sum("MULTIPLY", p.number("wheels"), 0.62), soil, (0.052, 0.043, 0.035, 1))
turfy = p.node("ShaderNodeTexNoise", where, None, 0.55, 8.0).outputs[0]
grass = p.mix(1.0, p.mix(0.45, p.tone(p.scan("leafy_grass", "diff", 7), 0.545, 0.88, 0.80), (0.040, 0.105, 0.036, 1)), p.ramp(turfy, (0.32, (0.55, 0.60, 0.55)), (0.5, (1, 1, 1)), (0.68, (1.36, 1.28, 1.05))), "MULTIPLY")
grass = p.mix(1.0, grass, p.ramp(p.number("blot"), (0.25, (0.66, 0.74, 0.70)), (0.75, (1.16, 1.14, 0.98))), "MULTIPLY")
grass = p.mix(1.0, grass, p.ramp(p.number("tint"), (0.0, (0.72, 0.85, 0.80)), (0.5, (1.0, 1.0, 0.9)), (1.0, (1.26, 1.18, 0.92))), "MULTIPLY")
grass = p.mix(p.sum("MULTIPLY", p.number("bank"), 0.55), grass, (0.105, 0.090, 0.042, 1))  # last year's reed and sedge
crop = p.mix(1.0, (0.046, 0.098, 0.030, 1), p.ramp(turfy, (0.35, 0.75), (0.65, 1.25)), "MULTIPLY")
tar = p.mix(p.ramp(clods, (0.4, 0.0), (0.7, 1.0)), (0.105, 0.102, 0.098, 1), (0.165, 0.158, 0.150, 1))
grass = p.mix(p.number("dune"), grass, (0.060, 0.066, 0.040, 1))
c = p.mix(p.number("wheat"), soil, crop)
c = p.mix(p.number("grassy"), c, grass)
c = p.mix(p.number("gravel"), c, p.mix(1.0, (0.215, 0.200, 0.175, 1), p.ramp(clods, (0.35, 0.6), (0.65, 1.25)), "MULTIPLY"))
p.put(p.mix(p.number("road"), c, tar), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", p.ramp(p.number("far"), (0.0, 1.0), (1.0, 0.25)))
bump.inputs["Distance"].default_value = 0.10
p.put(p.sum("ADD", p.sum("ADD", p.relief("red_laterite_soil_stones", 1.6), p.relief("dry_ground_rocks", 2.2, 0.8)), p.sum("MULTIPLY", clods, 1.6)), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# the water in the ditches: brown and still, with a breath of wind on it here and there
far_out = np.array([[-9000, 9000], [-9000, 9000]], "f8")
pond = m.sheet("water", far_out, np.array([[50, 50], [9000, 9000]], "f8"), np.full((2, 2), WATER))
w = m.Paint("water")
at = w.node("ShaderNodeNewGeometry").outputs["Position"]
breath = w.node("ShaderNodeTexNoise", at, None, 0.06, 4.0).outputs[0]
w.body.inputs["Base Color"].default_value = (0.020, 0.019, 0.011, 1)
w.put(w.ramp(breath, (0.42, 0.05), (0.62, 0.24)), w.body.inputs["Roughness"])
w.body.inputs["IOR"].default_value = 1.333
ripple = w.node("ShaderNodeBump", w.ramp(breath, (0.40, 0.06), (0.60, 0.55)))
ripple.inputs["Distance"].default_value = 0.03
w.put(w.node("ShaderNodeTexNoise", at, None, 2.4, 3.0).outputs[0], ripple.inputs["Height"])
w.put(ripple.outputs[0], w.body.inputs["Normal"])
pond.data.materials.append(w.m)

# ---- the tulips: every parcel in lots of its own sorts, each a few beds wide, not all of them the whole length
RED, SCARLET, YELLOW, LEMON, PINK, ROSE, WHITE, CREAM, PLUM, LILAC, ORANGE, SALMON = (0.40, 0.020, 0.022), (0.52, 0.045, 0.024), (0.74, 0.52, 0.060), (0.74, 0.64, 0.24), (0.58, 0.140, 0.210), (0.72, 0.30, 0.34), (0.72, 0.69, 0.60), (0.72, 0.61, 0.38), (0.110, 0.014, 0.070), (0.36, 0.130, 0.360), (0.66, 0.190, 0.040), (0.68, 0.240, 0.160)
SORTS = [(RED, RED), (RED, RED), (SCARLET, SCARLET), (SCARLET, YELLOW), (YELLOW, YELLOW), (YELLOW, YELLOW), (YELLOW, ORANGE), (LEMON, LEMON), (PINK, PINK), (PINK, ROSE), (ROSE, WHITE), (WHITE, WHITE), (WHITE, WHITE), (CREAM, CREAM), (PLUM, PLUM), (LILAC, LILAC), (LILAC, ROSE), (ORANGE, ORANGE), (SALMON, ROSE), (WHITE, PINK)]
STATES = ["full"] * 5 + ["small"] * 4 + ["big"] * 4 + ["open"] * 4 + ["thin"] * 2 + ["bud"] * 2 + ["headed"] * 3
BED, STEP = 1.16, 1.50
# the parcels at our feet, from left to right: sort, state, how many beds
R, SC, Y, L, P, PR, W, PL, LI, O, SA, WP = 0, 2, 4, 7, 8, 9, 11, 14, 15, 17, 18, 19
PLANNED = {
    near_strip - 2: [(Y, "big", 14), (W, "small", 20), (P, "full", 11), (SC, "small", 20), (W, "headed", 9), (Y, "open", 12)],
    near_strip - 1: [(R, "full", 19), (LI, "small", 12), (R, "headed", 8), (PR, "big", 9), (L, "full", 10), (PL, "small", 8)],
    near_strip: [(PR, "small", 6), (Y, "big", 15), (SA, "bud", 7), (R, "small", 20), (W, "full", 9), (PL, "full", 20)],
}
beds = []  # along, across (of the world's rows), length, turned, sort, state, height, shade
TIERS = ((1, 60, 250, 2.0, 82), (2, 250, 760, 4.5, 60), (2, 760, 2100, 18.0, 34))
at_all = {(t, s): [] for t in range(3) for s in tulip.STYLES}
lots = np.random.default_rng(int(os.environ.get("TULIP_LOTS", "21")))
WIDE = math.tan(math.radians(HALF)) * 1.12
for i in range(1, len(ALONG) - 3):
    for j in range(len(ACROSS) - 1):
        turned = CROSSED[i, j]
        ends = [(ALONG[i], ALONG[i + 1]), (ACROSS[j], ACROSS[j + 1])][:: -1 if turned else 1]
        (a0, a1), (b0, b1) = ends
        x, y = world(*np.array([(ALONG[i], ACROSS[j]), (ALONG[i], ACROSS[j + 1]), (ALONG[i + 1], ACROSS[j]), (ALONG[i + 1], ACROSS[j + 1]), ((ALONG[i] + ALONG[i + 1]) / 2, (ACROSS[j] + ACROSS[j + 1]) / 2)]).T)
        if KIND[i, j] != TULIPS or y.max() < 60:
            continue
        n = int((b1 - b0) / STEP)
        b_at, k, last = b0 + STEP * (np.arange(n) + 0.5), 0, -1
        planned = list(PLANNED.get(j, [])) if i == 1 else []
        while k < n:
            many = int(np.clip(lots.lognormal(1.95, 0.75), 2, 34))
            many = planned[0][2] if planned else many
            cut = a1 + 99 if lots.uniform() < 0.55 else a0 + (a1 - a0) * lots.uniform(0.2, 0.8) + 999 * bool(planned)
            two = []
            for _ in range(2):
                sort = int(lots.integers(len(SORTS)))
                while SORTS[sort][0] == last:
                    sort = int(lots.integers(len(SORTS)))
                last = SORTS[sort][0]
                two.append((sort, lots.integers(len(STATES)), lots.uniform(0.84, 1.18), lots.uniform(0.80, 1.14)))
            if planned:
                sort, state, many = planned.pop(0)
                two[0] = (sort, STATES.index(state), *two[0][2:])
                last = SORTS[two[1][0]][0]
            two = np.array(two)
            ran_out = cut + np.cumsum(lots.normal(0, 0.9, many)) + lots.normal(0, 1.6, many)  # the bulbs of one sort ran out at another place in every bed
            for t, (close, near, far, long, _) in enumerate(TIERS):
                a, w = (q.ravel() for q in np.meshgrid(np.arange(a0 + long / 2, a1, long), np.arange(len(b_at[k : k + many])), indexing="ij"))
                b = b_at[k + w]
                block = np.floor((a - a0) / 18) * 18 + 9 + a0
                y_there = world(b, block)[1] if turned else world(block, b)[1]
                uu, vv = (b, a) if turned else (a, b)
                x, y = world(uu, vv)
                ok = (y_there > near) & (y_there <= far) & (np.abs(x) < y * WIDE + long + 2)
                lot = two[(a > ran_out[w]).astype(int)]
                # inside a lot, too, it is not one: later in the wet, thinner on the sand
                state = np.array(STATES)[lot[:, 1].astype(int)]
                poor = m.over(blot, x, y, 330) + 0.6 * m.over(small, x, y, 60) + lots.normal(0, 0.5, len(x))
                state = np.where((state == "full") & (poor < -2.0), "thin", state)
                for name in np.unique(state[ok]):
                    q = ok & (state == name)
                    at_all[t, str(name)].append(np.stack([uu[q], vv[q], lot[q, 0], lot[q, 2], lot[q, 3], np.full(q.sum(), float(turned))], -1))
            k += many
paint = tulip.colours(m)
for (t, state), found in at_all.items():
    if not found:
        continue
    close, near, far, long, thick = TIERS[t]
    uu, vv, sort, tall, shade, turned = np.concatenate(found).T
    x, y = world(uu, vv)
    _, _, _, _, dv, kv, du, ku, _, _ = relief(x, y)
    b = np.where(turned > 0, uu, vv)
    n1, n2 = m.over(small, x, y, 45), m.over(small, x, y, 210)
    ragged = 1.8 * m.over(small, b * 7.3, x * 0, 64)  # no two beds end at the same place
    ends = np.where(turned > 0, dv - 2.6 - WET[kv], du - np.where(IS_ROAD[ku] > 0, 9.5, 4.2)) - END - ragged
    edge = np.where(turned > 0, du - np.where(IS_ROAD[ku] > 0, 10.5, 5.2), np.abs(vv[:, None] - ACROSS[None]).min(1) - 4.3 - WET[np.abs(vv[:, None] - ACROSS[None]).argmin(1)])  # a whole bed or none
    # where water stood in winter nothing came up, and round it little
    drowned = m.over(blot, x, y, 510) + 0.55 * m.over(small, x, y, 38) + 0.25 * rng.normal(size=len(x)) > 2.75
    driven = np.abs((b % 27) - 13.5) < 0.76  # one bed in eighteen is left out, for the tractor
    ok = ~driven & ~drowned & (yard(uu, vv) <= 0) & (ends > long / 2) & (edge > 0.4)
    x, y, b, sort, tall, shade, turned, n1, n2 = (q[ok] for q in (x, y, b, sort, tall, shade, turned, n1, n2))
    print("beds", near, state, len(x), flush=True)
    if not len(x):
        continue
    vigour = np.clip(tall * (1.05 + 0.08 * n1 + 0.08 * n2), 0.6, 1.4)
    at = m.spread(f"tulips {near} {state}", tulip.beds(m, close, state, paint, long * 1.02, BED, thick, 12 if long < 3 else 7 if long < 10 else 3), x, y, lambda x, y: ground(x, y) + 0.05, vigour, None, 0.0, 0.0, 0.0)
    turn = np.zeros((len(x), 3), "f4")
    turn[:, 2] = math.pi / 2 - TURN + math.pi * rng.integers(0, 2, len(x)) + np.where(turned > 0, math.pi / 2, 0)
    at.data.attributes["turn"].data.foreach_set("vector", turn.ravel())
    size = np.repeat(vigour[:, None], 3, 1).astype("f4")
    size[:, 0] = 1  # taller or shorter, wider or narrower, but as long as its place in the row
    size[:, 1] = np.clip(1 + 0.05 * n1 + 0.07 * m.over(small, b * 11.7, x * 0, 64), 0.74, 1.16)
    at.data.attributes["size"].data.foreach_set("vector", size.ravel())
    pair = np.array(SORTS)[sort.astype(int)] * (shade * (1 + 0.12 * n2 + 0.03 * n1 + 0.05 * m.over(small, b * 17.3, x * 0, 64)))[:, None, None]
    for key, c in (("hue_of", pair[:, 0]), ("tip_of", pair[:, 1])):
        at.data.attributes.new(key, "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.clip(c, 0, 0.9).astype("f4").ravel())

# ---- rough grass on banks and verges, and tufts that the cows leave
green = dict(hue=0.548, sat=0.85, value=1.35, through=0.4)
blade, reed = m.leaves("grass_medium_01", dry=0.15, cut="flat", **green), m.leaves("grass_medium_01", dry=0.85, cut="flat", hue=0.49, sat=0.8, value=1.7, through=0.4)
tuft = lambda lod: m.plants("grass_medium_01", rf"01_(large|tall)_._LOD{lod}")  # noqa: E731


def on_verge(x, y):
    _, _, i, j, dv, kv, du, ku, cut, _ = relief(x, y)
    return ((dv < 2.4 + WET[kv]) | ((du < np.where(IS_ROAD[ku] > 0, 9.0, 3.8)) & (du > IS_ROAD[ku] + 0.6))) & (ground(x, y) > WATER + 0.12)


def reeds(x, y):
    *_, cut, _ = relief(x, y)
    return (cut > 0.35) & (ground(x, y) > WATER - 0.1) & (rng.uniform(size=len(x)) < 0.10 + 1.1 * m.over(small, x, y, 2100))


m.carpet("verge", [(60, 210, 0.7, 3, lambda: [(tuft(1), blade, 62, 0.25, 0.75, 0.5), (tuft(1), reed, 7, 0.4, 1.2, 1.2)]), (210, 700, 1.3, 3, lambda: [(tuft(2), blade, 9, 0.8, 1.8, 0.6)])], ground, EYE, HALF, on_verge, vary=0.5)
m.carpet("reeds", [(60, 260, 0.45, 3, lambda: [(tuft(1), reed, 34, 1.2, 4.2, 0.7), (tuft(1), blade, 26, 0.6, 1.8, 0.7)]), (260, 800, 0.9, 3, lambda: [(tuft(2), reed, 10, 1.4, 3.0, 0.6)])], ground, EYE, HALF, reeds, vary=0.5)
m.carpet("pasture", [(60, 420, 1.6, 3, lambda: [(tuft(2), blade, 3.5, 0.6, 1.5, 0.9)])], ground, EYE, HALF, lambda x, y: (KIND[relief(x, y)[2], relief(x, y)[3]] == GRASS) & ~on_verge(x, y) & (relief(x, y)[8] < 0.05) & (rng.uniform(size=len(x)) < 0.45 + 0.4 * m.over(small, x, y, 38)), vary=0.6)

# ---- trees: along roads and round the farms, woods and villages far off
wood = polder.trees(m)
upright = lambda x, y: np.where(np.hypot(x, y) > 6000, ground(x, y), 0)  # noqa: E731


def put(name, group, x, y, high, slim=1.0, weights=None, sunk=0.0):
    x, y, high = np.asarray(x, "f8"), np.asarray(y, "f8"), np.asarray(high, "f8")
    ok = (y > 60) & (np.abs(x) < y * WIDE + 40)
    if ok.any():
        at = m.spread(name, wood[group], x[ok], y[ok], upright, high[ok], weights, 0.05 + sunk * high[ok], 0.0, 0.03)
        size = np.empty(ok.sum() * 3, "f4")
        at.data.attributes["size"].data.foreach_get("vector", size)
        size = size.reshape(-1, 3)
        size[:, :2] *= slim * rng.uniform(0.85, 1.25, (len(size), 1))
        at.data.attributes["size"].data.foreach_set("vector", size.ravel())


def line(u0, v0, u1, v1, apart, loss=0.08):
    n = max(int(math.hypot(u1 - u0, v1 - v0) / apart), 2)
    t = (np.arange(n) + rng.uniform(-0.15, 0.15, n))[rng.uniform(size=n) > loss] / n
    return world(u0 + (u1 - u0) * t + rng.normal(0, 0.25, len(t)), v0 + (v1 - v0) * t + rng.normal(0, 0.25, len(t)))


def rows_of(name, group, *way, tall, spread=0.12, slim=1.0, **more):
    x, y = line(*way, **more)
    put(name, group, x, y, np.clip(rng.normal(1, spread, len(x)), 0.5, 1.5) * tall, slim)


q = np.array([262, 371, 384, 452, 487], "f8")
put("willows", "willow", *world(q, -42 + 4.3 + rng.normal(0, 0.5, len(q))), np.array([6.8, 3.6, 7.0, 5.0, 6.2]))
rows_of("willows 2", "willow", 560, -690 + 4, 990, -690 + 4, tall=6.0, spread=0.18, apart=13, loss=0.2)
rows_of("road trees", "wood", 520, 170, 520, 760, tall=13, apart=15, loss=0.25)
rows_of("road trees 2", "wood", 520, -1300, 520, -780, tall=12, apart=14, loss=0.2)
rows_of("poplars", "poplar", 1024, 60, 1024, 560, tall=24, apart=8, loss=0.06)
rows_of("poplars 2", "poplar", 1550, -1500, 1550, -700, tall=23, apart=9, loss=0.12)
rows_of("poplars 3", "poplar", 2150, -300, 2150, 1500, tall=22, apart=11, loss=0.2)
rows_of("dyke trees", "wood", 1560, -260, 1560, 1700, tall=14, spread=0.25, apart=16, loss=0.35)
# farther off: broken lines along roads, small woods, gardens
x, y = m.places(1100, 9000, 11, HALF, 40)
uu, vv = rows(x, y)
lines = np.minimum(np.abs(uu - 2800 - 0.10 * vv), np.minimum(np.abs(uu - 4100 + 0.16 * vv), np.minimum(np.abs(uu - 5100 - 0.05 * vv), np.abs(uu - 6400))))
dense = m.over(small, x, y, 4200) + 0.5 * m.over(small, x, y, 1300)
ok = ((lines < 26) & (rng.uniform(size=len(x)) < np.clip(0.55 + 0.55 * dense, 0.0, 1))) | ((dense > 1.7) & (rng.uniform(size=len(x)) < 0.85)) | (rng.uniform(size=len(x)) < 0.0002)
put("far trees", "wood", x[ok], y[ok], np.clip(rng.lognormal(math.log(11), 0.38, ok.sum()), 3, 24) * 1.2, 1.5, sunk=0.2)
ok = ((lines < 30) & (rng.uniform(size=len(x)) < 0.55) & (dense > -0.8)) | (dense > 1.6)
put("far scrub", "scrub", x[ok] + 5, y[ok], rng.uniform(2, 7, ok.sum()), 1.5)


def grove(name, u0, v0, wide_u, wide_v, many, tall):
    """The wind break round a farm: large trees behind it and beside it, bushes between."""
    q = rng.uniform(-1, 1, (many, 2))
    edge = (np.abs(q).max(1) > 0.72) & ~((q[:, 0] < -0.72) & (np.abs(q[:, 1]) < 0.75))
    x, y = world(u0 + q[edge, 0] * wide_u, v0 + q[edge, 1] * wide_v)
    put(name, "wood", x, y, np.clip(rng.normal(1, 0.28, len(x)), 0.4, 1.6) * tall)
    q = rng.uniform(-1, 1, (many, 2))
    edge = np.abs(q).max(1) > 0.70
    x, y = world(u0 + q[edge, 0] * wide_u, v0 + q[edge, 1] * wide_v)
    put(name + " scrub", "scrub", x, y, rng.uniform(1.2, 4.5, len(x)))


def farm(u0, v0, seed, white=False):
    """House, barn, shed, crates: never the same yard twice."""
    r = np.random.default_rng(seed)
    along = -TURN + math.pi / 2

    def stand(du, dv, turn, *size, **more):
        x, y = world(u0 + du, v0 + dv)
        polder.house(m, ground, light, x, y, along + turn, *size, seed=int(r.integers(999)), **more)

    stand(-14, -12, math.pi / 2 * (seed % 2), 15, 9, 3.0, 5.6, skin="plaster" if white else "brick", cover="thatch" if seed % 3 == 0 else "tiles", lit=0.34, hip=0.35)
    stand(12, 6, r.normal(0, 0.03), 34, 16, 3.4, 7.6, skin="brown", cover="tiles" if seed % 2 else "slate", kind="barn", hip=0.28)
    stand(10, 34, r.normal(0, 0.02), 42, 20, 5.2, 3.4, skin="sheet", cover="sheet", kind="barn", lit=0.1)
    stand(-20, 12, math.pi / 2, 9, 6, 2.6, 2.8, skin="tar", cover="tiles", kind="barn")
    x, y = world(u0 - 24, v0 + 26)
    polder.crates(m, ground, light, x, y, along + 0.03, 9, 3, 5, seed)
    grove(f"yard {seed}", u0, v0 + 6, 44, 52, 90, 13)


for place in FARMS:
    farm(*place)
polder.church(m, ground, light, *world(2770, 470), 0.2 - TURN)
polder.church(m, ground, light, *world(4300, -1150), 0.1 - TURN)
for k in range(46):  # a village and scattered houses, far off
    uu, vv = (rng.normal(2790, 55), rng.normal(420, 260)) if k < 26 else (rng.choice([2170, 2820, 4080]), rng.uniform(-2600, 2600))
    x, y = world(uu, vv)
    if abs(x) < y * WIDE:
        polder.house(m, ground, light, x, y, rng.choice([0, math.pi / 2]) - TURN, rng.uniform(9, 22), rng.uniform(7, 11), 3.0, rng.uniform(3.6, 6), skin=str(rng.choice(["brick", "brown", "plaster"])), cover=str(rng.choice(["tiles", "tiles", "slate"])), lit=0.25, seed=k)
        put(f"garden {k}", "wood", x + rng.normal(0, 16, 5), y + rng.normal(6, 14, 5), rng.uniform(5, 15, 5))

x, y = world(MILL_U, MILL_V)
polder.mill(m, ground, light, x, y, -0.62)
polder.house(m, ground, light, *world(MILL_U + 4, MILL_V + 24), 0.3 - TURN, 13, 7.5, 2.7, 4.6, cover="tiles", lit=0.5, seed=77)
polder.house(m, ground, light, *world(MILL_U + 22, MILL_V + 14), 1.8 - TURN, 9, 5, 2.4, 2.6, skin="tar", cover="slate", kind="barn", seed=78)
put("mill scrub", "scrub", *world(MILL_U + rng.normal(8, 12, 16), MILL_V + rng.normal(22, 13, 16)), rng.uniform(1.2, 3.8, 16))
put("mill trees", "wood", *world(MILL_U + rng.normal(30, 6, 6), MILL_V + rng.normal(26, 13, 6)), rng.uniform(6, 11, 6))

polder.poles(m, ground, light, [world(524.5, q) for q in np.arange(-900, 1100, 46.0)], 8.5)
polder.poles(m, ground, light, [world(1005, q) for q in np.arange(-1300, 1300, 52.0)], 8.5)
posts = [world(q, ACROSS[near_strip - 4] + 3.4) for q in np.arange(60, 500, 4.0)] + [world(541 + k * 4.0, -42 - 5.0) for k in range(110)] + [world(503.5, q) for q in np.arange(-262, -138, 4.0)]
polder.fence(m, ground, light, posts, rng)
polder.crates(m, ground, light, *world(501, -122), math.pi / 2 - TURN, 7, 2, 3, 41)
polder.crates(m, ground, light, *world(499, 52), math.pi / 2 - TURN, 4, 2, 4, 42)

# the sun of the lamp stands where the photographed one does, just outside the picture: 360 * (`face` - where it is in the photograph)
if light == "night":  # the sun has just gone: only the glow where it went, wide and soft
    m.photographed("belfast_sunset_puresky", -27.5, 7, 1.5, (1, 0.55, 0.30), 0.42, face=0.528, shown=0.57, angle=22)
else:
    m.photographed("farm_field_puresky", 97, 23, 10.5, (1, 0.90, 0.75), 0.52, face=0.975, shown=1.45)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
