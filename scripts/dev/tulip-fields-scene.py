"""Tulip fields in the Dutch polders on an April evening, a windmill far off. Flat as the land there is; tulips and mill are
made in code (meadows-tulip.py), the grass and trees are scans.

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/tulip-fields/CREDITS.md>
    python scripts/dev/places/assets.py 2k dry_ground_rocks red_laterite_soil_stones leafy_grass red_brick_03 withered_grass
    python scripts/dev/places/assets.py 16k belfast_sunset_puresky kloppenheim_06_puresky
    python scripts/dev/tulip-fields-scene.py day /tmp/day.exr 2560 1600 128      (then night)
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
tulip = importlib.import_module("meadows-tulip")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 5.2, -1.2, 25.0  # from the dike: no flower is taller than a twentieth of the picture
kit.start()
lump, blot, small = m.soft(12, 3), m.soft(9, 6), m.soft(5, 7)
BED, PATH, TURN = 1.25, 0.45, math.radians(24.0)  # a bed, the path beside it, and how far right of the view they run
END = 420.0
RED, YELLOW, PINK, WHITE, PLUM, ORANGE, GREEN = (0.56, 0.018, 0.012), (0.74, 0.46, 0.018), (0.66, 0.150, 0.215), (0.74, 0.70, 0.60), (0.150, 0.020, 0.095), (0.70, 0.165, 0.014), (0.075, 0.120, 0.036)
# what was planted, from left to right: how many beds of each
PLAN = [(PINK, 3), (WHITE, 3), (RED, 6), (YELLOW, 8), (WHITE, 5), (RED, 5), (YELLOW, 6), (WHITE, 6), (RED, 5), (PLUM, 11), (YELLOW, 8), (GREEN, 3), (RED, 9), (PINK, 6), (YELLOW, 5), (ORANGE, 6), (PLUM, 7), (WHITE, 6), (RED, 7), (PINK, 8)]
TOTAL = sum(n for _, n in PLAN) * (BED + PATH)
SHIFT = 27.4 * (BED + PATH) + (BED + PATH) / 2  # where in the plan the camera stands: on a path


def rows(x, y):
    return y * math.cos(TURN) + x * math.sin(TURN), x * math.cos(TURN) - y * math.sin(TURN)


MILL = (-104.0, 352.0)


def yard(x, y):
    """1 on the miller's own ground, a low green mound, and on the track that leaves it between the beds."""
    u, v = rows(np.asarray(x) - MILL[0], np.asarray(y) - MILL[1])
    r = np.hypot(u * 0.8, v) + m.over(small, x, y, 60) * 1.4
    return np.clip(np.maximum((19 - r) / 5, np.where(u > 0, (3.4 - np.abs(v)) / 0.8, 0)), 0, 1)


def ground(x, y):
    """Flat, but never quite: a plough and forty winters."""
    r = np.hypot(x, y)
    near = np.hypot(np.asarray(x) - MILL[0], np.asarray(y) - MILL[1])
    return np.exp(-r / 300) * (m.over(lump, x, y, 26) * 0.02 + m.over(blot, x, y, 120) * 0.05) + 1.1 * np.clip((21 - near) / 12, 0, 1) ** 1.5


def planted_there(p, where):
    """The plan as a colour for any place in the world."""
    x, y, _ = p.node("ShaderNodeSeparateXYZ", where).outputs
    v = p.sum("SUBTRACT", p.sum("MULTIPLY", x, math.cos(TURN)), p.sum("MULTIPLY", y, math.sin(TURN)))
    stops, at = [], 0.0
    for c, n in PLAN:
        stops.append((min(at / TOTAL, 0.9999), c))
        at += n * (BED + PATH)
    n = p.node("ShaderNodeValToRGB", p.sum("FRACT", p.sum("ADD", p.sum("DIVIDE", p.sum("ADD", v, SHIFT), TOTAL), 8.0)))
    n.color_ramp.interpolation = "CONSTANT"
    while len(n.color_ramp.elements) < len(stops):
        n.color_ramp.elements.new(0.5)
    for e, (t, c) in zip(n.color_ramp.elements, stops):
        e.position, e.color = t, (*c, 1)
    return n.outputs[0]


ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.5, 520, 900), np.geomspace(522, 9000, 160)]), np.linspace(-1, 1, 1500), indexing="ij")
side = across * (ahead * 0.52 + 2)
u, v = rows(side, ahead)
place = ((v + SHIFT) / (BED + PATH)) % 1 * (BED + PATH)
bed = np.clip(np.minimum(place, BED - place) / 0.10, -1, 1)
z = ground(side, ahead) + np.where((ahead < 160) & (u < END), np.clip(bed, 0, 1) * 0.09, 0)
turf = m.sheet("land", side, ahead, z, [("field", np.clip((END - u) / 2, 0, 1) * (1 - yard(side, ahead))), ("far", np.clip((ahead - 60) / 200, 0, 1)), ("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 900) + 0.16 * m.over(small, side, ahead, 210), 0, 1))])
p = m.Paint("land")
sand = p.mix(p.relief("dry_ground_rocks", 4.1, 1.0), p.tone(p.scan("red_laterite_soil_stones", "diff", 1.6), 0.505, 0.45, 0.62), p.tone(p.scan("dry_ground_rocks", "diff", 2.2, 0.8), 0.5, 0.6, 0.72))
where = p.node("ShaderNodeNewGeometry").outputs["Position"]
sand = p.mix(p.sum("MULTIPLY", p.number("far"), 0.7), sand, p.mix(1.0, planted_there(p, where), (0.62, 0.62, 0.62, 1), "MULTIPLY"))
pasture = p.mix(1.0, p.mix(0.5, p.tone(p.scan("leafy_grass", "diff", 9), 0.505, 1.0, 0.9), (0.085, 0.130, 0.030, 1)), p.ramp(p.number("blot"), (0.3, 0.75), (0.7, 1.2)), "MULTIPLY")
p.put(p.mix(p.number("field"), pasture, sand), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", p.ramp(p.number("far"), (0.0, 0.9), (0.2, 0.0)))
bump.inputs["Distance"].default_value = 0.04
p.put(p.sum("ADD", p.relief("red_laterite_soil_stones", 1.6), p.relief("dry_ground_rocks", 2.2, 0.8)), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- the tulips, a length of bed at a time
flowers = tulip.colours(m, planted_there)
WIDE = math.tan(math.radians(HALF)) * 1.12
for close, near, far, long, thick in ((0, 9, 32, 0.8, 52), (1, 32, 110, 1.6, 48), (2, 110, 300, 4.0, 34), (2, 300, 700, 9.0, 20)):
    reach = far * WIDE + 6
    k = np.arange(-math.ceil((reach + far * 0.5) / (BED + PATH)), math.ceil(reach / (BED + PATH)) + 2)
    a, b = np.meshgrid(np.arange(-far * 0.5, min(far * 1.4, END), long) + long / 2, k * (BED + PATH) + BED / 2 - (SHIFT % (BED + PATH)), indexing="ij")
    a, b = a.ravel(), b.ravel()
    x, y = b * math.cos(TURN) + a * math.sin(TURN), a * math.cos(TURN) - b * math.sin(TURN)
    ok = (y > near) & (y <= far) & (np.abs(x) < y * WIDE + long + 1) & (rng.uniform(size=len(x)) > (0.0 if close < 2 else 0.01)) & (np.hypot(x, y) > 0.95 + long / 2) & (yard(x, y) < 0.05)
    x, y = x[ok], y[ok]
    print("beds", near, len(x), flush=True)
    vigour = np.clip(1 + 0.06 * m.over(blot, x, y, 60) + 0.05 * m.over(small, x, y, 14), 0.8, 1.2)
    at = m.spread(f"tulips {near}", tulip.beds(m, close, flowers, long * 1.02, BED * 0.96, thick, 6 if close < 2 else 4), x, y, lambda x, y: ground(x, y) + 0.07, vigour, None, 0.0, 0.0, 0.0)
    turn = np.zeros((len(x), 3), "f4")
    turn[:, 2] = math.pi / 2 - TURN + math.pi * rng.integers(0, 2, len(x))
    at.data.attributes["turn"].data.foreach_set("vector", turn.ravel())
    size = np.repeat(vigour[:, None], 3, 1).astype("f4")
    size[:, :2] = 1  # taller or shorter, but no bed grows over its path
    at.data.attributes["size"].data.foreach_set("vector", size.ravel())

    if near < 100:  # what fell from them lies on the paths
        x, y = x + (BED + PATH) / 2 * math.cos(TURN), y - (BED + PATH) / 2 * math.sin(TURN)
        at = m.spread(f"fallen {near}", tulip.fallen(m, flowers), x, y, lambda x, y: ground(x, y) + 0.004, 1.0, None, 0.0, 0.0, 0.0)
        turn = np.zeros((len(x), 3), "f4")
        turn[:, 2] = math.pi / 2 - TURN + math.pi * rng.integers(0, 2, len(x))
        at.data.attributes["turn"].data.foreach_set("vector", turn.ravel())

# ---- grass between the paths, a pasture beyond, trees along the far dykes
green = dict(hue=0.508, sat=1.0, value=1.5, through=0.5)
blade, far_blade = m.leaves("grass_medium_01", dry=0.12, **green), m.leaves("grass_medium_01", dry=0.10, cut="flat", **green)
on_path = lambda x, y: ((rows(x, y)[1] + SHIFT) / (BED + PATH)) % 1 * (BED + PATH) > BED - 0.02  # noqa: E731
weeds = lambda lod: lambda: [(m.plants("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), blade, 26, 0.25, 0.8, 0.95), (m.plants("weed_plant_02", "_LOD1"), m.leaves("weed_plant_02", hue=0.49, value=1.2), 1.6, 0.6, 1.5, 0.9)]  # noqa: E731
m.carpet("weeds", [(9, 60, 0.3, 5, weeds(1))], ground, EYE, HALF, lambda x, y: on_path(x, y) & (rng.uniform(size=len(x)) < 0.35 + 0.25 * m.over(small, x, y, 17)), vary=0.4)
m.carpet("pasture", [(300, 1300, 6, 4, lambda: [(m.plants("grass_medium_01", r"01_(large|tall)_._LOD2"), far_blade, 16, 1.0, 2.2, 0.5)])], ground, EYE, HALF, lambda x, y: (rows(x, y)[0] > END + 3) | (yard(x, y) > 0.4), vary=0.5)
trees = kit.grab("island_tree_01", ["island_tree_01_LOD1"]) + kit.grab("island_tree_02", ["island_tree_02_LOD1"]) + kit.grab("tree_small_02", ["tree_small_02_LOD1"])
m.freshen(trees, 0.507, 0.95, 1.25)
x, y = m.places(900, 4200, 5.2, HALF, 20)
line = np.minimum(np.abs(y - 1050 - 0.18 * x), np.minimum(np.abs(y - 1750 + 0.10 * x), np.abs(y - 2900 - 0.05 * x)))  # along dykes and roads
thick = m.over(small, x, y, 2600)  # whole stretches of dyke are bare, others a wood
ok = (line < 24) & (rng.uniform(size=len(x)) < np.clip(0.62 + 0.75 * thick + 0.25 * m.over(small, x, y, 700), 0.04, 1.0))
# old ones, young ones and scrub: no two stretches equally high
high = np.clip(rng.lognormal(np.log(10), 0.50, ok.sum()) * np.clip(1 + 0.45 * m.over(blot, x[ok], y[ok], 1700), 0.4, 2.0), 1.8, 25)
m.spread("trees", trees, x[ok], y[ok], ground, high / 4.6, None, 0.3, 0.0, 0.04)


def row_of(name, x0, y0, x1, y1, apart, tall, slim=1.0):
    """Trees that somebody planted, one beside the other: `slim` under 1 makes poplars."""
    n = int(math.hypot(x1 - x0, y1 - y0) / apart)
    t = (np.arange(n) + rng.uniform(-0.12, 0.12, n))[rng.uniform(size=n) > 0.09] / n
    size = np.clip(rng.normal(1, 0.10, len(t)), 0.7, 1.25) * tall / 4.6
    at = m.spread(name, trees[-1:] if slim < 1 else trees, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, ground, size, None, 0.3, 0.0, 0.02)
    at.data.attributes["size"].data.foreach_set("vector", np.stack([size * slim, size * slim, size], -1).astype("f4").ravel())


row_of("poplars", 95, 1290, 285, 1240, 5.5, 26, 0.55)
row_of("poplars far", -640, 2300, -330, 2260, 6, 28, 0.55)
row_of("yard trees", MILL[0] - 24, MILL[1] + 14, MILL[0] - 9, MILL[1] + 21, 5.0, 6.5)
row_of("yard scrub", MILL[0] + 9, MILL[1] + 13, MILL[0] + 22, MILL[1] + 5, 2.6, 2.4)


def farm(x0, y0, face, long, wide, wall, roof, red):
    """A long barn or house under one steep roof, as they stand all over the polders."""
    parts = dict(wall=[], roof=[], trim=[], window=[])
    a, b, e = long / 2, wide / 2, 0.5
    top = wall + roof
    for s in (-1, 1):
        parts["wall"].append([(-a * s, -b * s, 0), (a * s, -b * s, 0), (a * s, -b * s, wall), (-a * s, -b * s, wall)])
        parts["wall"] += [[(a * s, -b * s, 0), (a * s, b * s, 0), (a * s, b * s, wall), (a * s, -b * s, wall)], [(a * s, -b * s, wall), (a * s, b * s, wall), (a * s, 0, top), (a * s, 0, top)]]
        parts["roof"].append([((-a - e) * s, (-b - e) * s, wall - 0.4), ((a + e) * s, (-b - e) * s, wall - 0.4), ((a + e) * s, 0, top + 0.1), ((-a - e) * s, 0, top + 0.1)])
        for k in [k for k in np.arange(-a + 2.5, a - 1.5, 3.1) if rng.uniform() < 0.22]:
            parts["window"].append([(k, -b * s * 1.004, 0.9), (k + 1.1, -b * s * 1.004, 0.9), (k + 1.1, -b * s * 1.004, 2.3), (k, -b * s * 1.004, 2.3)])
    q = a * 0.55
    parts["wall"] += [[(q - 0.5, -0.5, top - 0.8), (q + 0.5, -0.5, top - 0.8), (q + 0.5, -0.5, top + 1.3), (q - 0.5, -0.5, top + 1.3)], [(q + 0.5, -0.5, top - 0.8), (q + 0.5, 0.5, top - 0.8), (q + 0.5, 0.5, top + 1.3), (q + 0.5, -0.5, top + 1.3)]]
    for part, quads in parts.items():
        if not quads:
            continue
        points = np.array(quads, "f8").reshape(-1, 3)
        mesh = bpy.data.meshes.new(f"farm {part}")
        m.fill(mesh, points, np.arange(len(points)), np.arange(0, len(points), 4))
        mesh.update(calc_edges=True)
        w = m.Paint(f"farm {part} {x0}")
        if part in ("wall", "roof"):
            tile = part == "roof"
            w.put(w.tone(w.scan("red_brick_03" if red or not tile else "withered_grass", "diff", 2.4), 0.5, 1.0, 0.75 if tile else 0.9), w.body.inputs["Base Color"])
        else:
            w.body.inputs["Base Color"].default_value = (0.03, 0.03, 0.035, 1)
            if light == "night" and red:  # somebody is at home
                w.body.inputs["Emission Color"].default_value, w.body.inputs["Emission Strength"].default_value = (1, 0.50, 0.17, 1), 1.6
        w.body.inputs["Roughness"].default_value = 0.85
        mesh.materials.append(w.m)
        o = bpy.data.objects.new(mesh.name, mesh)
        o.location, o.rotation_euler = (x0, y0, float(ground(np.array([x0]), np.array([y0]))[0]) - 0.1), (0, 0, face)
        bpy.context.scene.collection.objects.link(o)


for place in ((150, 1010, 0.2, 30, 13, 3.0, 8.5, True), (186, 1034, 1.5, 22, 11, 3.4, 6.5, True), (-318, 1180, -0.3, 34, 14, 3.0, 9.0, False), (395, 1620, 0.5, 32, 14, 3.2, 9.0, True), (-120, 1700, 0.1, 30, 13, 3.2, 8.5, True)):
    farm(*place)
    row_of(f"farm trees {place[0]}", place[0] - 34, place[1] + 16, place[0] + 40, place[1] + 22, 8.0, 12)


# ---- the mill: a brick foot, a thatched body with eight sides, a gallery, the cap, four sails of slats and laths
def mill(x0, y0, face):
    parts = {}

    def quad(kind, *points):
        parts.setdefault(kind, []).append(points)

    def ring(r, z, n=8):
        return [np.array([r * math.cos((k + 0.5) * math.tau / n), r * math.sin((k + 0.5) * math.tau / n), z]) for k in range(n)]

    def tube(kind, profile, n=8):
        for (r0, z0), (r1, z1) in zip(profile, profile[1:]):
            a, b = ring(r0, z0, n), ring(r1, z1, n)
            for k in range(n):
                quad(kind, a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])

    def bar(kind, a, b, w, t=None):
        a, b = np.asarray(a, "f8"), np.asarray(b, "f8")
        d = (b - a) / np.linalg.norm(b - a)
        s = np.cross(d, [0, 1, 0] if abs(d[1]) < 0.9 else [1, 0, 0])
        s /= np.linalg.norm(s)
        q = np.cross(d, s) * (t or w) / 2
        s = s * w / 2
        c = [s + q, s - q, -s - q, -s + q]
        for k in range(4):
            quad(kind, a + c[k], a + c[(k + 1) % 4], b + c[(k + 1) % 4], b + c[k])

    tube("brick", [(4.9, 0), (4.6, 4.6)])
    tube("wood", [(6.9, 4.6), (6.9, 4.8), (4.6, 4.8)])
    tube("wood", [(4.6, 4.55), (6.9, 4.6)])
    for a, b in zip(ring(6.8, 5.75, 24), ring(6.8, 5.75, 24)[1:] + ring(6.8, 5.75, 24)[:1]):
        bar("white", a, b, 0.09), bar("white", a - [0, 0, 1.0], a, 0.08), bar("white", a - [0, 0, 0.5], b - [0, 0, 0.5], 0.05)
    for a, b in zip(ring(6.6, 4.6), ring(4.7, 2.7)):
        bar("wood", a, b, 0.16)
    t = np.linspace(0, 1, 9)
    tube("thatch", [(4.45 - 2.05 * k**0.8, 4.8 + 9.6 * k) for k in t])
    tube("white", [(2.55, 14.4), (2.55, 14.75)])
    # the cap: a boat upside down, higher in front (toward -y)
    for k in range(12):
        s0, s1 = math.pi * k / 12, math.pi * (k + 1) / 12
        for j in range(6):
            f0, f1 = j / 6, (j + 1) / 6
            at = lambda s, f: np.array([-math.cos(s) * 2.6 * math.sin(math.pi * (0.24 + 0.66 * f)) ** 0.6, -3.0 + 6.2 * f, 14.7 + math.sin(s) * (3.3 - 1.7 * f) * (0.9 + 0.1 * math.cos(s))])  # noqa: E731
            quad("thatch", at(s0, f0), at(s1, f0), at(s1, f1), at(s0, f1))
        middle = np.array([0, -3.0, 14.7])
        quad("wood", at(s0, 0.0), at(s1, 0.0), middle, middle)
    hub = np.array([0, -3.9, 16.4])
    bar("wood", [0, -1.5, 16.6], hub + [0, -0.3, 0], 0.7)
    for k in range(4):
        a = math.radians(33) + k * math.pi / 2
        d, s = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)])
        end = 12.2
        bar("wood", hub, hub + d * end, 0.32, 0.26)
        for off in (0.62, 1.25, 1.85):
            bar("white", hub + d * 2.0 + s * off, hub + d * end + s * off, 0.07)
        bar("white", hub + d * 2.0 - s * 0.45, hub + d * end - s * 0.45, 0.10)
        for j in range(27):
            q = hub + d * (2.0 + (end - 2.0) * j / 26)
            bar("white", q - s * 0.45, q + s * 1.85, 0.06)
    for name in ("door", "window"):
        shape = [(-0.7, 0.1), (0.7, 0.1), (0.7, 2.3), (-0.7, 2.3)] if name == "door" else [(-0.38, 9.0), (0.38, 9.0), (0.36, 10.2), (-0.36, 10.2)]
        lean = lambda z: 4.62 if z < 4.6 else (4.45 - 2.05 * ((z - 4.8) / 9.6) ** 0.8)  # noqa: E731
        quad(name, *[np.array([a, -(lean(b) * math.cos(math.pi / 8) + 0.05), b]) for a, b in shape])
    tones = dict(wood=(0.060, 0.082, 0.056), white=(0.62, 0.60, 0.54), door=(0.030, 0.055, 0.035), window=(0.02, 0.02, 0.022))
    for name, quads in parts.items():
        points = np.array(quads, "f8").reshape(-1, 3)
        mesh = bpy.data.meshes.new(f"mill {name}")
        m.fill(mesh, points, np.arange(len(points)), np.arange(0, len(points), 4))
        mesh.update(calc_edges=True)
        mesh.polygons.foreach_set("use_smooth", np.zeros(len(mesh.polygons), bool))
        q = m.Paint(f"mill {name}")
        if name in ("brick", "thatch"):
            asset, metres = ("red_brick_03", 2.4) if name == "brick" else ("withered_grass", 3.0)
            c = q.tone(q.scan(asset, "diff", metres), 0.5, 0.8 if name == "brick" else 0.45, 0.8 if name == "brick" else 0.55)
            q.put(c, q.body.inputs["Base Color"])
            rough = q.node("ShaderNodeBump", 0.8)
            rough.inputs["Distance"].default_value = 0.06
            q.put(q.relief(asset, metres), rough.inputs["Height"])
            q.put(rough.outputs[0], q.body.inputs["Normal"])
        else:
            q.body.inputs["Base Color"].default_value = (*tones[name], 1)
        if name == "window" and light == "night":  # the miller is up
            q.body.inputs["Emission Color"].default_value, q.body.inputs["Emission Strength"].default_value = (1, 0.52, 0.18, 1), 6.0
        q.body.inputs["Roughness"].default_value = 0.85
        mesh.materials.append(q.m)
        o = bpy.data.objects.new(mesh.name, mesh)
        o.location, o.rotation_euler = (x0, y0, float(ground(np.array([x0]), np.array([y0]))[0]) - 0.1), (0, 0, face)
        bpy.context.scene.collection.objects.link(o)


mill(*MILL, 1.02)  # turned halfway into the wind, and stopped for the day

# the sun of the lamp stands where the photographed one does, just outside the picture: 360 * (`face` - where it is in the photograph)
if light == "night":  # the last sun, low from the side: it shines through the petals
    m.photographed("belfast_sunset_puresky", -27.5, 3.2, 4.2, (1, 0.46, 0.20), 0.30, face=0.528, shown=0.75, angle=1.2)
else:
    m.photographed("kloppenheim_06_puresky", 84, 13, 11.0, (1, 0.74, 0.46), 0.52, face=0.85, shown=1.25)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
