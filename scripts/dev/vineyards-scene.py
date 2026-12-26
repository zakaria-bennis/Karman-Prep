"""The bend of the Mosel at Trittenheim in the last days of October, from high over the south bank, looking north down the river. River,
hills, woods and open fields stand where they truly stand (vineyards_land.py: Copernicus GLO-30 and a Sentinel-2 picture of October 10,
2018). Within three and a half kilometres every row of vines is there, some 1.1 million metres of them, in plots of our own. The village is smaller than the true one, its
houses are ours, and the bridge, the road signs and the cars are left out.

    scripts/dev/places/cloud.sh assets 16k kloofendal_48d_partly_cloudy_puresky drackenstein_quarry_puresky
    scripts/dev/places/cloud.sh assets 1k clay_roof_tiles red_brick_03
    for l in day night; do scripts/dev/places/cloud.sh draw $l vine-$l scripts/dev/vineyards-scene.py 2560 1600 192; done
    (from here on every line begins with: scripts/dev/places/cloud.sh py; the skies also lie, or are linked, in <assets>/8k)
    scripts/dev/vineyards-scene.py mask vine-day.exr 2560 1600 1
    scripts/dev/vineyards-mend.py vine-day.exr vine-day-mask.png d.exr      (and vine-night.exr, the same mask, n.exr)
    PLACE_MASK=vine-day-mask.png PLACE_DUSK=1 PLACE_QUALITY="83 88" scripts/dev/places/plate.py vineyards d.exr n.exr 460 -9 26 1.4 0.78
    scripts/dev/places/sky.py vineyards kloofendal_48d_partly_cloudy_puresky day --fine --span 140 --glare 5
    scripts/dev/places/sky.py vineyards vineyards-dusk night --fine --span 112 --glare 5 --way left
    scripts/dev/places/mirror.py vineyards kloofendal_48d_partly_cloudy_puresky vineyards-dusk --drawn-calm
    scripts/dev/vineyards-depth.py public/places/vineyards
    (day-small.webp was then packed once more at quality 84, for the phone's limit)
"""
import importlib
import math
import os
import sys

import bpy
import cv2
import numpy as np
import OpenEXR


sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
polder = importlib.import_module("meadows-polder")
import vineyards_plants as plants  # noqa: E402
from vineyards_land import BROWN, GOLD, GREEN, LEMON, RUST, Valley, lumps, smooth  # noqa: E402

kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
get = lambda key, value: float(os.environ.get(key, value))  # noqa: E731
EYE, PITCH, HALF = get("EYE", 460), get("PITCH", -9), get("HALF", 26)
VILLAGE = (-120.0, 1520.0)  # on the inner bank
fine = 1.0 if width > 2000 else 0.62 if width > 1200 else 0.45
WIDE = math.tan(math.radians(HALF)) * 1.10
kit.start()
truth = m.Truth(49.809, 6.9025, 4, ["32/U/LA/2018/10/S2B_32ULA_20181010_0_L2A"], 30000, soft=0.8)
v = Valley(truth, VILLAGE)
R = v.level
ground = lambda x, y: v.ground(x, y) - (np.asarray(x) ** 2 + np.asarray(y) ** 2) / 14.9e6  # noqa: E731


def sheet(name, points, fields=(), keep=None):
    """A grid of points as a surface, without the squares that `keep` leaves out."""
    rows, cols = points.shape[:2]
    i = np.arange(rows * cols).reshape(rows, cols)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1)
    faces = faces[keep[:-1, :-1]] if keep is not None else faces.reshape(-1, 4)
    mesh = bpy.data.meshes.new(name)
    m.fill(mesh, points.reshape(-1, 3), faces.ravel(), np.arange(0, faces.size, 4))
    for key, values in fields:
        mesh.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.asarray(values, "f4").ravel())
    mesh.update(calc_edges=True)
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    return o


if light == "mask":  # <finished day.exr>: for plate.py's $PLACE_MASK. 0 what lies still, .45 what grows, .7 to 1 the river, and which way it runs there
    at = {}
    for part in OpenEXR.File(out).parts:
        for key, channel in part.channels.items():
            if "Position" in f"{part.name() or ''}.{key}":
                at[key[-1]] = channel.pixels.astype("f8")
    x, y, z = (at[k] for k in "XYZ") if "X" in at else np.moveaxis(channel.pixels.astype("f8"), -1, 0)
    on = np.abs(x) + np.abs(y) > 1
    bend = (x**2 + y**2) / 14.9e6
    water = on & (np.abs(z + bend - R) < 0.25 + np.hypot(x, y) / 15000) & (v.look(v.t, x, y) < 0.5) & (y < 11000)
    bare = v.ground(x, y) - bend
    grows = on & ~water & (z - bare > 0.6)
    way = np.gradient(v.path, axis=0)
    k = np.abs(v.path[:, 1] - 1500).argmin()  # north, away from us, at the village
    way = way * np.sign(way[np.hypot(v.path[:, 0] - 60, v.path[:, 1] - 1500).argmin(), 1])
    near = np.clip((v.look(v.s, x[water], y[water]) / 4).astype(int), 0, len(way) - 1)
    turn = np.degrees(np.arctan2(way[near, 0], way[near, 1]))
    mask = np.where(grows, 0.45, 0.0)
    mask[water] = 0.70 + 0.30 * np.clip((turn + 60) / 200, 0, 1)
    cv2.imwrite(out[:-4] + "-mask.png", (mask * 255).astype("u1"))
    print("turns", np.percentile(turn, (0, 5, 50, 95, 100)).round(), "river at", R)
    ahead = v.path[(v.path[:, 1] > -200) & (np.abs(v.path[:, 0]) < 0.6 * v.path[:, 1] + 500)]
    print("middle", ahead[::75].round().astype(int).tolist())
    sys.exit(print("water", water.mean().round(3), "plants", grows.mean().round(3)))

# ---- the ground, as fine as the picture
y = np.concatenate([np.geomspace(230, 11500, int(2150 * fine)), np.geomspace(11550, 29000, int(400 * fine))])
Y, U = np.meshgrid(y, np.linspace(-1, 1, int(2500 * fine)) * WIDE, indexing="ij")
X = U * Y
far = np.hypot(X, Y)
Z = ground(X, Y)
inside = smooth(11300, 10600, Y) * smooth(4500, 4000, np.abs(X))
which, along, across, lane = v.plot(X, Y)
own = v.own[which]
patch, small, tiny, wide_ = lumps(70, 21)(X, Y), lumps(16, 22, 3)(X, Y), lumps(4, 23, 2)(X, Y), lumps(400, 24)(X, Y)
t, steep = v.look(v.t, X, Y), v.look(v.steep, X, Y)
wood, field, vines, town = (v.look(q, X, Y) for q in (v.wood, v.field, v.vines, v.town))
SLATE, EARTH, GRASS, DRY = (np.array(c, "f4") for c in ((0.105, 0.098, 0.092), (0.120, 0.092, 0.066), (0.068, 0.081, 0.031), (0.170, 0.148, 0.072)))
one = lambda a: np.asarray(a, "f4")[..., None]  # noqa: E731
mix = lambda a, b, f: a + (b - a) * one(np.clip(f, 0, 1))  # noqa: E731
turf = mix(GRASS, DRY, 0.30 + 0.22 * patch + 0.16 * small) * one(np.clip(1 + 0.16 * tiny + 0.10 * small, 0.5, 1.6))
soil = mix(EARTH, SLATE, 0.35 + 1.2 * smooth(0.15, 0.45, steep) + 0.2 * patch) * one(np.clip(1 + 0.20 * tiny + 0.13 * small, 0.5, 1.6))
bed = mix(turf, soil, own[..., 3] + 0.25 * small)
bed = np.where(one(own[..., 6]) < 0.2, mix(turf, DRY * 0.9, 0.4 + 0.3 * patch), bed)  # a plot nobody works
# past where single rows stand, a plot has the colour of its leaves and what lies between them
rows_far = v.dye[which] * one(0.62 * np.clip(1 + 0.16 * small + 0.14 * patch + 0.10 * tiny, 0.4, 1.7))
bed = mix(bed, mix(bed, rows_far, 0.80 * own[..., 6]), smooth(3000, 3500, Y))
# tracks: two pale wheel lines of gravel, grass between and beside them; some are paved with old concrete
way = np.minimum(np.abs(along), np.where(lane, across + 0.4, 99))
wheel = np.maximum(smooth(0.55, 0.25, np.abs(way - 0.85)), 0.75 * smooth(1.9, 1.5, way) * (which % 5 < 2))
GRAVEL = np.array((0.235, 0.215, 0.180), "f4")
path = mix(turf * 0.95, GRAVEL * one(np.clip(1 + 0.18 * small + 0.1 * tiny, 0.5, 1.5)), wheel * np.clip(0.72 + 0.25 * patch, 0.1, 1))
bed = mix(bed, path, smooth(3.2, 2.4, way))
# walls of slate over the tracks where the hill is steep
wall = smooth(1.5, 1.9, along) * smooth(3.0, 2.5, along) * smooth(0.24, 0.5, steep) * v.kept_up(X, Y)
bed = mix(bed, SLATE * one(np.clip(0.75 + 0.3 * tiny + 0.2 * small, 0.2, 1.5)), wall * 0.9)
# rock breaks through where nothing holds on
bed = mix(bed, SLATE * one(np.clip(0.95 + 0.4 * small + 0.25 * tiny, 0.3, 1.8)), smooth(0.85, 1.15, steep + 0.12 * patch) * 0.8)
c = mix(turf * 0.9, bed, vines)
# the open fields of the heights keep their true colours: stubble, new wheat, bare earth
true = truth.colour(X, Y).astype("f4")
c = mix(c, true * one(np.clip(1 + 0.10 * patch + 0.08 * small, 0.5, 1.5)) * np.array((1.35, 1.25, 0.95), "f4"), field * inside)
# under the trees: leaves on the ground; far off, the tops of the woods themselves
FLOOR = np.array((0.062, 0.040, 0.020), "f4")
c = mix(c, FLOOR * one(np.clip(1 + 0.3 * small, 0.3, 1.8)), wood * inside)
# the village: streets of pale stone along the river and lanes down to it, yards, and gardens behind
along_, STONE = v.look(v.s, X, Y) - v.s0, np.array((0.200, 0.186, 0.166), "f4")
lanes = np.min([np.abs(t + 2.2 * patch - q) / w for q, w in ((73, 1.0), (136, 0.8), (203, 0.7))] + [np.abs(along_ + 5 * patch - q) / 0.65 for q in (-215, -118, -22, 84, 190)], 0)
yards = smooth(0.1, 1.0, small + 0.5 * tiny) * smooth(22, 5, lanes)
c = mix(c, mix(mix(turf * 0.9, soil * 0.9, smooth(0.3, 1.2, patch - 0.5 * small)), STONE * 0.72, yards * 0.7), town)
c = mix(c, STONE * one(np.clip(1 + 0.12 * small + 0.08 * tiny, 0.6, 1.3)), smooth(3.4, 2.5, lanes) * smooth(0.2, 0.6, town))
# the banks: rough grass, pale broken stones along the water, dark where they are wet
edge = t + 1.6 * small + 0.8 * tiny
c = mix(c, turf * 1.05, smooth(34, 26, t) * (t > 0))
STONES = np.array((0.150, 0.140, 0.122), "f4")
c = mix(c, STONES * one(np.clip(1 + 0.35 * tiny + 0.25 * small, 0.3, 1.9)), smooth(4.6, 2.6, edge) * smooth(-0.5, 1.1, patch + 0.3 * small) * 0.85)
c = mix(c, STONES * 0.30, smooth(1.5, 0.4, edge))
# beyond the mapped valley: the satellite's own land, its woods in the colour of the season
shade = true.mean(-1)
grove = smooth(0.044, 0.034, shade) * smooth(0.45, 0.6, truth.leafy(X, Y))
tops = mix(np.array((0.070, 0.050, 0.016), "f4"), np.array((0.022, 0.030, 0.014), "f4"), smooth(-0.3, 0.5, wide_ + 0.6 * patch)) * one(np.clip(1 + 0.35 * small + 0.30 * patch, 0.25, 1.9))
c = mix(c, mix(true * np.array((1.35, 1.2, 0.9), "f4"), tops, grove), 1 - inside)
rough = 6.0 * grove * (1 - inside) * (0.6 + 0.5 * patch + 0.4 * small)
Z = Z + rough + 0.10 * tiny * inside * (t > 3)
land = sheet("ground", np.stack([X, Y, Z], -1), [(k, c[..., i]) for i, k in enumerate(("red", "green", "blue"))])
p = m.Paint("ground")
earth = p.node("ShaderNodeCombineColor", p.number("red"), p.number("green"), p.number("blue")).outputs[0]
where = p.node("ShaderNodeNewGeometry").outputs["Position"]
grain = p.node("ShaderNodeTexNoise", where, None, 0.9, 5.0, 0.7).outputs[0]
p.put(p.mix(1.0, earth, p.ramp(grain, (0.30, 0.55), (0.70, 1.45)), "MULTIPLY"), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.12
bump = p.node("ShaderNodeBump", 0.6)
bump.inputs["Distance"].default_value = 0.5
p.put(p.node("ShaderNodeTexNoise", where, None, 0.45, 6.0, 0.7).outputs[0], bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
land.data.materials.append(p.m)

# ---- the river: dark green, slow, with patches a breath of wind has touched
k = slice(None, None, 2)
near = (t[k, k] < 9) & (inside[k, k] > 0.02)
flow = sheet("river", np.stack([X[k, k], Y[k, k], np.full(X[k, k].shape, R) - far[k, k] ** 2 / 14.9e6], -1), [("deep", smooth(2, -9, t[k, k]))], near)
q = m.Paint("river")
where = q.node("ShaderNodeNewGeometry").outputs["Position"]
q.put(q.mix(q.number("deep"), (0.045, 0.044, 0.028, 1), (0.014, 0.026, 0.020, 1)), q.body.inputs["Base Color"])
q.body.inputs["Roughness"].default_value, q.body.inputs["IOR"].default_value = 0.09, 1.333
breath = q.ramp(q.node("ShaderNodeTexNoise", where, None, 0.006, 5.0, 0.6).outputs[0], (0.40, 0.25), (0.62, 1.0))
ripple = q.sum("ADD", q.node("ShaderNodeTexNoise", where, None, 0.35, 4.0, 0.6).outputs[0], q.sum("MULTIPLY", 1.6, q.node("ShaderNodeTexNoise", where, None, 0.09, 3.0, 0.5).outputs[0]))
bump = q.node("ShaderNodeBump", 1.0)
bump.inputs["Distance"].default_value = 0.085
q.put(q.sum("MULTIPLY", ripple, breath), bump.inputs["Height"])
q.put(bump.outputs[0], q.body.inputs["Normal"])
flow.data.materials.append(q.m)
del X, Y, U, Z, c, true, shade, grove, tops, rough, far, which, along, across, lane, own, patch, small, tiny, wide_, t, steep, wood, field, vines, town, bed, turf, soil, path, wall, rows_far, wheel, way, inside, near, edge


# ---- what grows
def seen(x, y, tall):
    """Not behind a nearer hill."""
    z, ok = ground(x, y) + tall, np.ones(len(x), bool)
    for part in np.linspace(0.12, 0.97, 18):
        ok &= EYE + (z - EYE) * part > v.truth(x * part, y * part, 1) + v.truth.sea - 3
    return ok


def planted(name, kinds, x, y, size, tones, wide=(0.8, 1.25), sink=0.03, lean=0.04, tall=20.0):
    ok = seen(x, y, tall)
    x, y, size, tones = x[ok], y[ok], size[ok], tones[ok]
    if not len(x):
        return
    at = kit.scatter(name, kinds, np.stack([x, y, ground(x, y) - sink * size], -1), size, [1] * len(kinds), lean)
    grown = np.stack([size * rng.uniform(*wide, len(x)), size * rng.uniform(*wide, len(x)), size], -1)
    at.data.attributes["size"].data.foreach_set("vector", grown.astype("f4").ravel())
    at.data.attributes.new("tone", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", tones.astype("f4").ravel())


def dyed(names, share, x, y, seed, metres=60, spread=0.20):
    """A colour for each: mostly what grows beside it, now and then another."""
    p = np.log(np.array(share))[:, None] + np.stack([1.1 * lumps(metres, seed + k, 3)(x, y) for k in range(len(names))]) + rng.gumbel(size=(len(names), len(x))) * 0.75
    return np.array(names, "f4")[p.argmax(0)] * np.exp(rng.normal(0, spread, len(x)))[:, None] * (1 + rng.normal(0, 0.07, (len(x), 3)))


homes = []
if os.environ.get("ONLY") != "land":
    LONG = 2.4
    found = v.rows(LONG, 3400)
    x, y, turn, w = found.T
    w = w.astype(int)
    ok = seen(x, y, 2.0) & (rng.uniform(size=len(x)) < v.own[w, 6])
    x, y, turn, w = x[ok], y[ok], turn[ok], w[ok]
    z = ground(x, y)
    rise = np.arctan2(v.look(v.high, x + np.cos(turn) * 6, y + np.sin(turn) * 6) - v.look(v.high, x - np.cos(turn) * 6, y - np.sin(turn) * 6), 12)
    # in one plot the leaves turn first at the dry top, or by the wet foot, and every vine in its own week
    tone = v.dye[w] * 1.25
    ripe = 0.9 * lumps(24, 41, 3)(x, y) + 0.7 * rng.normal(size=len(x)) + 0.5 * lumps(110, 45, 2)(x, y)
    later = np.where((w % 3 == 0)[:, None], RUST, np.where((w % 3 == 1)[:, None], GOLD, BROWN))
    tone = tone + (later - tone) * (0.55 * smooth(0.4, 2.2, ripe))[:, None] + (GREEN * 1.2 - tone) * (0.45 * smooth(-0.6, -2.0, ripe))[:, None]
    tone = tone * np.exp(rng.normal(0, 0.15, len(x)))[:, None]
    far = np.hypot(x, y)
    for name, start, end, leaves, leaf in (("near", 0, 1100, 420, 0.17), ("middle", 1100, 1900, 190, 0.25), ("far", 1900, 9000, 90, 0.36)):
        on = (far >= start) & (far < end)
        n = int(on.sum())
        if not n:
            continue
        size = np.clip(rng.normal(1, 0.09, n), 0.7, 1.3) * (0.82 + 0.30 * (w[on] * 7919 % 100) / 100)
        at = kit.scatter("vines " + name, plants.rows("vines " + name, 9, leaves, leaf, LONG), np.stack([x[on], y[on], z[on] - 0.05], -1), size, [1] * 9, 0)
        flip = np.where(rng.uniform(size=n) < 0.5, 0, math.pi)
        at.data.attributes["turn"].data.foreach_set("vector", np.stack([rng.normal(0, 0.03, n), np.where(flip > 0, rise[on], -rise[on]), turn[on] + flip], -1).astype("f4").ravel())
        at.data.attributes["size"].data.foreach_set("vector", np.stack([np.full(n, 1.02), rng.uniform(0.8, 1.35, n), size], -1).astype("f4").ravel())
        at.data.attributes.new("tone", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", tone[on].astype("f4").ravel())
    del found, x, y, z, turn, w, tone, ripe, later, far, rise

    # ---- the village: streets along the river, houses with their gable or their eaves to it
    # a street keeps its distance from the river: walk along it, and set house beside house
    vx, vy = VILLAGE
    r = np.random.default_rng(8)
    s0 = v.s0
    polder.PLAIN.update(cream=(0.50, 0.45, 0.35), ochre=(0.40, 0.31, 0.19), rose=(0.44, 0.34, 0.29), sand=(0.40, 0.36, 0.29), stone=(0.150, 0.135, 0.118), white=(0.56, 0.55, 0.51))
    cy, cx = np.nonzero(v.town > 0.1)
    spots = np.stack([v.gx[cy, cx], v.gy[cy, cx], v.s[cy, cx], v.t[cy, cx]], -1)
    church_at = None
    for row, dist in enumerate((56, 90, 118, 155, 184, 222)):
        at = s0 - (300, 285, 250, 215, 160, 90)[row] + r.uniform(0, 12)
        while at < s0 + (270, 290, 240, 200, 150, 60)[row]:
            long, wide = r.uniform(8.5, 15.5), r.uniform(6.8, 10.5)
            gable = r.uniform() < 0.45
            step = (wide if gable else long) + r.choice((1.2, 3.5, 8.0, 17.0), p=(0.35, 0.3, 0.2, 0.15))
            i = np.hypot(spots[:, 2] - at, spots[:, 3] - dist - r.normal(0, 5)).argmin()
            x, y = spots[i, 0] + r.uniform(-3, 3), spots[i, 1] + r.uniform(-3, 3)
            at += step
            if row == 2 and church_at is None and at > s0 - 20:
                church_at = (x, y)
                continue
            if church_at and math.hypot(x - church_at[0], y - church_at[1]) < 27 or any(math.hypot(x - a, y - b) < 0.45 * (long + wide) + 0.3 for a, b in homes):
                continue
            if r.uniform() < 0.10:
                continue
            homes.append((x, y))
            face = math.atan2(float(v.look(v.up_y, np.array([x]), np.array([y]))[0]), float(v.look(v.up_x, np.array([x]), np.array([y]))[0])) + (0 if gable else math.pi / 2) + r.normal(0, 0.13)
            barn = row > 1 and r.uniform() < 0.18
            polder.house(m, ground, light, x, y, face, long * (1.25 if barn else 1), wide, r.uniform(3.4, 4.4) if barn else r.uniform(4.6, 7.6), wide * r.uniform(0.42, 0.72), skin=str(r.choice(("white", "plaster", "cream", "sand", "ochre", "rose", "stone"), p=(0.27, 0.26, 0.16, 0.09, 0.06, 0.05, 0.11))), cover=str(r.choice(("slate", "old", "tiles"), p=(0.78, 0.15, 0.07))), kind="barn" if barn else "house", lit=0.24, seed=300 + len(homes), hip=float(r.choice((0, 0, 0, 0.3, 0.45))))
    print("houses", len(homes), "church", church_at, flush=True)
    x, y = church_at
    plants.church(m, polder, ground, light, x, y, math.atan2(float(v.look(v.up_y, np.array([x]), np.array([y]))[0]), float(v.look(v.up_x, np.array([x]), np.array([y]))[0])) + math.pi / 2)

    # ---- the woods over the vines: beech, oak and hornbeam turning, dark firs in stands of their own
    BEECH, OAK, HORN, LATE, ASH, FIR, LARCH = ((0.125, 0.078, 0.034), (0.088, 0.072, 0.031), (0.185, 0.145, 0.036), (0.056, 0.066, 0.024), (0.120, 0.118, 0.040), (0.018, 0.027, 0.016), (0.165, 0.115, 0.036))
    broad, slim, fir = plants.crowns("wood", 20, 1500, 0.062), plants.crowns("slim", 9, 1000, 0.055, 0.55, 0.3), plants.firs("fir", 12)
    close = plants.crowns("close", 14, 9000, 0.024) + plants.crowns("close slim", 5, 5000, 0.024, 0.55, 0.3)
    stand = lumps(330, 61, 3)
    for name, start, end, apart in (("closest", 300, 1250, 7.0), ("near", 1250, 2300, 7.0), ("middle", 2300, 4300, 8.6), ("far", 4300, 7400, 12.5), ("farthest", 7400, 11200, 19.0)):
        x, y = m.places(start, end, apart, HALF, 20)
        here = v.look(v.wood, x, y) + 0.10 * rng.normal(size=len(x))
        ok = (here > 0.5) & (rng.uniform(size=len(x)) < 0.93)
        x, y, here = x[ok], y[ok], here[ok]
        dark = stand(x, y) + 0.25 * rng.normal(size=len(x)) + 0.5 * smooth(0.45, 0.2, v.look(v.steep, x, y)) > 0.95
        tall = np.clip(rng.lognormal(math.log(17), 0.24, len(x)), 6, 29) * (0.55 + 0.45 * smooth(0.5, 0.95, here)) * (1 + 0.12 * lumps(90, 64, 2)(x, y)) * {"far": 1.15, "farthest": 1.35}.get(name, 1.0)
        tones = dyed((BEECH, OAK, HORN, LATE, ASH), (0.30, 0.27, 0.13, 0.20, 0.10), x, y, 70, 75, 0.22)
        planted("woods " + name, close if name == "closest" else broad + slim[:4], x[~dark], y[~dark], tall[~dark], tones[~dark], (0.95, 1.6))
        tones = np.where(rng.uniform(size=(dark.sum(), 1)) < 0.10, LARCH, FIR) * np.exp(rng.normal(0, 0.25, dark.sum()))[:, None]
        planted("firs " + name, fir, x[dark], y[dark], tall[dark] * 1.2, tones, (0.85, 1.25))

    # ---- along the river: willows, poplars, alders, with gaps where one sees the bank; then bushes at the water
    x, y = m.places(300, 7000, 6.0, HALF, 10)
    t = v.look(v.t, x, y)
    ok = (t > 2) & (t < 27)
    x, y, t = x[ok], y[ok], t[ok]
    gap = lumps(85, 81, 3)(x, y)
    ok = rng.uniform(size=len(x)) < smooth(-1.3, 0.2, gap) * np.where(t < 16, 0.86, 0.36)
    x, y, t = x[ok], y[ok], t[ok]
    tones = dyed(((0.150, 0.140, 0.034), LEMON, (0.075, 0.084, 0.024), GOLD * 0.8, (0.110, 0.082, 0.028)), (0.34, 0.18, 0.28, 0.10, 0.10), x, y, 90, 40)
    tall, near = np.clip(rng.lognormal(math.log(7.5), 0.45, len(x)), 2.0, 19) * (0.75 + 0.35 * smooth(-1, 1, gap[ok])), np.hypot(x, y) < 1500
    for name, kinds, on in (("bank close", close, near), ("bank", broad + slim, ~near)):
        planted(name, kinds, x[on], y[on], tall[on], tones[on], (0.8, 1.7), 0.08)
    x, y = m.places(300, 4500, 3.2, HALF, 10)
    t = v.look(v.t, x, y)
    ok = (t > 0.8) & (t < 9) & (rng.uniform(size=len(x)) < 0.42 * smooth(-0.6, 1.1, lumps(50, 83, 3)(x, y)))
    x, y = x[ok], y[ok]
    planted("bushes", broad, x, y, rng.uniform(1.0, 3.2, len(x)), dyed(((0.105, 0.105, 0.030), (0.065, 0.075, 0.024), (0.17, 0.14, 0.05)), (0.4, 0.35, 0.25), x, y, 95, 30), (1.0, 1.9), 0.12)

    # ---- walnuts, cherries and bramble on what the vines left: by the tracks, on fallow plots, round the houses, on the open heights
    x, y = m.places(300, 5000, 7.5, HALF, 10)
    which, along, across, lane = v.plot(x, y)
    vines, field, town, wood = (v.look(q, x, y) for q in (v.vines, v.field, v.town, v.wood))
    idle = v.own[which, 6] < 0.2
    chance = vines * np.where(idle, 0.16, np.where((np.abs(along) < 6) & (np.abs(along) > 2.6), 0.030, 0.0015))
    chance = np.maximum(chance, 0.05 * smooth(0.9, 1.1, v.look(v.steep, x, y)))
    chance = np.maximum(chance, 0.42 * smooth(0.35, 0.5, wood) * (wood < 0.6)) + (vines < 0.2) * (field < 0.3) * (wood < 0.3) * (town < 0.2) * (v.look(v.t, x, y) > 34) * 0.35
    homes_ = np.array(homes + [church_at])
    clear = np.min(np.hypot(x[:, None] - homes_[:, 0], y[:, None] - homes_[:, 1]), 1)
    chance = np.where(town > 0.25, np.where(clear > 11, 0.40, 0), chance) + field * 0.012 * smooth(0.6, 1.3, lumps(140, 87, 2)(x, y))
    ok = (rng.uniform(size=len(x)) < chance) & (clear > 10)
    x, y = x[ok], y[ok]
    tones = dyed(((0.120, 0.078, 0.034), LEMON * 0.75, (0.074, 0.080, 0.028), (0.150, 0.074, 0.032), (0.102, 0.090, 0.036)), (0.17, 0.18, 0.40, 0.03, 0.22), x, y, 97, 40)
    tall, near = np.clip(rng.lognormal(math.log(4.2), 0.55, len(x)), 1.0, 14), np.hypot(x, y) < 1500
    for name, kinds, on in (("single close", close, near), ("single", broad + slim, ~near)):
        planted(name, kinds, x[on], y[on], tall[on], tones[on], (0.8, 1.7), 0.09)

# ---- the light
def wine(asset, to):
    """A photographed evening turned round, left for right, so that its sunset lies on the side it truly has here, and seen some minutes
    later: rose low down, where the earth's own shadow rises, lilac above it."""
    file = f"{kit.ASSETS}/{to}/{to}.hdr"
    if os.path.exists(file):
        return to
    os.makedirs(os.path.dirname(file), exist_ok=True)
    photo = cv2.imread(f"{kit.ASSETS}/{asset}/{asset}.hdr", cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[:, ::-1]
    up = np.clip(90 - np.arange(len(photo)) / len(photo) * 180, 0, 90)[:, None, None]
    low, high = np.array((0.90, 0.70, 1.20), "f4"), np.array((1.12, 0.78, 0.92), "f4")  # blue, green, red
    share = np.exp(-up / 11).astype("f4")
    cv2.imwrite(file, photo * (high * (1 - share) + low * share))
    return to


if light == "night":  # some minutes after sunset: it went down far to the left, out of the picture
    SKY = wine("drackenstein_quarry_puresky", "vineyards-dusk")
    m.photographed(SKY, get("SIDE", 114), get("SUN", 9), get("LAMP", 1.9), (1, 0.66, 0.38), get("AIR", 0.8), shown=get("SHOWN", 0.62), angle=22)
else:  # a quarter to eleven in the morning: the sun south-east of south, behind the right shoulder
    SKY = "kloofendal_48d_partly_cloudy_puresky"
    m.photographed(SKY, get("SIDE", -138), get("SUN", 26), get("LAMP", 7.0), (1, 0.90, 0.75), get("AIR", 1.15), angle=0.6)
if light == "night" and homes:
    lamp = bpy.data.materials.get("glass lit")
    if lamp:
        g = m.Paint("", lamp)
        lit = g.body.inputs["Emission Strength"]
        g.put(g.sum("MULTIPLY", lit.links[0].from_socket, get("WINDOWS", 20.0)), lit)


def calm_mirror(asset):
    """The river is drawn with a sky without clouds in it, for its clouds must sail with the ones above (scene.ts lays them back)."""
    kept = f"{kit.ASSETS}/{asset}/{asset}-still-small.exr"
    a = np.array(next(iter(OpenEXR.File(kept).parts[0].channels.values())).pixels[..., :3], "f4")
    dot = a.shape[1] / 360
    top = np.log(np.maximum(a[: len(a) // 2], 1e-4))
    round_ = np.concatenate([top[:, -400:], top, top[:, :400]], 1)
    a[: len(a) // 2] = np.exp(cv2.GaussianBlur(round_, (0, 0), 26 * dot, sigmaY=9 * dot, borderType=cv2.BORDER_REPLICATE))[:, 400:-400]
    file = kept[:-4] + "-calm.exr"
    OpenEXR.File({"type": OpenEXR.scanlineimage}, {"RGB": np.ascontiguousarray(a, "f2")}).write(file)
    tree = bpy.context.scene.world.node_tree
    into = tree.nodes["Background"].inputs[0]
    photo = next(n for n in tree.nodes if n.type == "TEX_ENVIRONMENT")
    calm = tree.nodes.new("ShaderNodeTexEnvironment")
    calm.image = bpy.data.images.load(file)
    calm.image.colorspace_settings.name = "Linear Rec.709"
    mixed, path = tree.nodes.new("ShaderNodeMix"), tree.nodes.new("ShaderNodeLightPath")
    mixed.data_type = "RGBA"
    drawn = into.links[0].from_socket
    tree.links.new(photo.inputs[0].links[0].from_socket, calm.inputs[0])
    tree.links.new(path.outputs["Is Glossy Ray"], mixed.inputs[0])
    tree.links.new(drawn, mixed.inputs[6])
    tree.links.new(calm.outputs[0], mixed.inputs[7])
    tree.links.new(mixed.outputs[2], into)


calm_mirror(SKY)
del v, truth
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
