"""The red arches: looking out through an arch of red rock over a canyon at sunrise. The canyon and the mountains are
measured (Canyonlands, Utah: one metre and ten metre surveys), their colours are the satellite's, and the walls are
carved out as solid rock (deserts-rock.py); the rock is scanned. The arch's plan is ours (red-arches-rock.py), for no
survey sees the underside of one. public/places/red-arches/CREDITS.md names it all.

    python scripts/dev/deserts-kit.py land red-arches red-arches-near red-arches-wide
    python scripts/dev/deserts-kit.py scans 4K Rock056 Rock026
    python scripts/dev/places/assets.py 4k marble_cliff_02 marble_cliff_03 marble_cliff_04 rock_face rock_face_03 cliff_side \
        red_sand red_laterite_soil_stones
    python scripts/dev/places/assets.py 2k namaqualand_stones_01 sand_rocks_small_01
    python scripts/dev/deserts-photo.py <Pexels 19371344, "Stone Wall on a Desert" by Alfo Medeiros> photo-sandstone
    python scripts/dev/places/assets.py 2k kloppenheim_05_puresky rogland_moonlit_night
    for l in day night; do python scripts/dev/red-arches-scene.py $l /tmp/arches/red-arches-$l.exr 2560 1600 192; done
    PLACE_SKY=<16k kloppenheim_05_puresky.hdr>:218:0:0.5 PLACE_STARS=38.37:60:21:0.045:68 \
        python scripts/dev/deserts-plate.py red-arches /tmp/arches 12 0 31 1.62 1.0 0.6
"""
import importlib
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert = importlib.import_module("deserts-kit")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 12.0, 0.0, 31.0
kit.start()
land = desert.Land("red-arches", 599360, 4247925, 60)

# ---- the canyon's walls and towers, as solid rock: x and y from the eye, lowest height, size of a cube
cliffs = importlib.import_module("deserts-rock")
seen = importlib.import_module("deserts-truth").Seen("red-arches")
round_ = lambda x, y: land.at(x, y) - (y / 1000) ** 2 * 0.067  # the Earth is round
skin = desert.red_rock("canyon")
BLOCKS = {
    "spires": (-1050, -80, 2520, 2980, -430, 1.5, -190, (30, 11)), "wall": (-1450, -740, 2040, 2640, -350, 1.8, -190, (48, 17)),
    "headland": (-1000, 40, 3820, 4460, -330, 2.4, -200, (55, 20)), "tower": (130, 700, 4930, 5390, -330, 2.4, -190, (50, 18)),
}  # fmt: skip
for name, (x0, x1, y0, y1, low, cell, split, joints) in BLOCKS.items():
    points, faces = cliffs.carve("arches-" + name, round_, x0, x1, y0, y1, low, cell, split, joints=joints)
    px, py, pz = points.T
    fields = [("steep", land.slope(px, py, 4) / 90), ("patch", np.full(len(px), 0.4)), ("close", np.zeros(len(px))), ("true", seen.colour(land, px, py))]
    cliffs.solid(name, points, faces, fields).data.materials.append(skin)


def under(x, y):
    """How far the plain sheet of land sinks below the carved rock."""
    deep = 0
    for x0, x1, y0, y1, low, *_ in BLOCKS.values():
        deep = np.maximum(deep, np.clip(np.minimum.reduce([x - x0, x1 - x, y - y0, y1 - y, round_(x, y) - low - 3]) / 18, 0, 1))
    return deep * np.clip((land.slope(x, y, 5) - 12) / 14, 0.12, 1) * 11


fine = 1.2 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(60, 900, int(500 * fine)), np.arange(901, 6500, 3.2 / fine), np.geomspace(6500, 60000, int(700 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
x = across * (y * 0.66 + 5)
z = round_(x, y) - under(x, y)
z = np.where(y < 300, np.minimum(z, EYE - 8 - (y - 60) * 0.3), z)
# a headland on the right stands square across the edge of the view: it goes down to the canyon floor
z = np.where((y < 990) & (x > 0.3 * y), np.minimum(z, EYE - 0.21 * y), z)
steep = land.slope(x, y, 4)
# slopes step down in their own beds, and scanned rock breaks their edges
step, tone = cliffs.beds(low=-700, high=260, thin=1.0, thick=16)
wander = desert.soft((512, 512), 8, 71)
shift = 4.0 * desert.map_coordinates(wander, [y / 9 % 512, x / 9 % 512], order=1, mode="grid-wrap")
z = z + np.clip((steep - 10) / 10, 0, 1) * np.clip((6500 - y) / 1500, 0, 1) * 0.6 * (step(z + shift) - z - shift)
fields = [("steep", steep / 90), ("patch", 0.3 + 0.0 * z), ("close", 0 * z), ("bed", tone(z + shift)), ("true", seen.colour(land, x, y))]
desert.sheet("canyon", x, y, z, fields).data.materials.append(skin)

# ---- the arch
points, faces = importlib.import_module("red-arches-rock").build()
m = bpy.data.meshes.new("arch")
m.vertices.add(len(points))
m.vertices.foreach_set("co", (points + [0, 0, EYE]).astype("f4").ravel())
m.loops.add(faces.size)
m.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
m.polygons.add(len(faces))
m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 3, dtype="i4"))
m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
m.update(calc_edges=True)
arch = bpy.data.objects.new("arch", m)
bpy.context.scene.collection.objects.link(arch)

p = desert.Paint("arch")
spot = p.node("NewGeometry").outputs["Position"]


def noise(size, seed=0.0, detail=5.0, wander=0.0, tilt=(0, 0, 0)):
    """Unevenness of its own size (metres) every way."""
    place = p.node("Mapping", spot, vector_type="TEXTURE")
    place.inputs["Scale"].default_value, place.inputs["Location"].default_value, place.inputs["Rotation"].default_value = size, (seed,) * 3, tilt
    n = p.node("TexNoise", place.outputs[0])
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Distortion"].default_value = 1.0, detail, wander
    return n.outputs[0]


# one photograph of a sandstone wall, laid on twice at different sizes and places, so that no crack comes back
here = p.ramp(noise((2.6, 2.6, 2.0), 5.0, 4), (0.46, 0.0), (0.54, 1.0))
first, second = dict(metres=5.1, box=True, long=0.665, shift=(0.4, 0.9, 0.2)), dict(metres=3.3, turn=0.0, box=True, long=0.665, shift=(1.9, 0.3, 1.1))
stone = p.mix(here, p.scan("photo-sandstone", "diff", **first), p.scan("photo-sandstone", "diff", **second))
stone = p.mix(1.0, stone, (1.62, 1.42, 1.38), "MULTIPLY")
# the old dunes this rock was: thin slanting layers in every bed, each bed leaning its own way, through roof and pillars alike
layers = p.mix(p.ramp(noise((60, 60, 0.75), 3.0, 1), (0.47, 0.0), (0.50, 1.0)), noise((30, 30, 0.085), 1.0, 3, 0.2, (0.16, 0.10, 0)), noise((30, 30, 0.12), 8.0, 3, 0.2, (-0.05, -0.19, 0)))
stone = p.mix(0.85, stone, p.ramp(layers, (0.34, (0.70, 0.60, 0.55)), (0.50, (1.0, 1.0, 1.0)), (0.68, (1.20, 1.24, 1.26))), "MULTIPLY")
stone = p.mix(0.8, stone, p.ramp(noise((50, 50, 0.9), 14.0, 2), (0.36, (0.86, 0.68, 0.60)), (0.54, (1.0, 1.0, 1.0)), (0.66, (1.14, 1.20, 1.26))), "MULTIPLY")
# desert varnish where water runs down, and gray lichen in spots
varnish = p.sum("MULTIPLY", p.ramp(noise((0.55, 0.55, 5.0), 21.0, 6), (0.52, 0.0), (0.66, 1.0)), p.ramp(noise((3.5, 3.5, 3.5), 33.0, 3), (0.46, 0.0), (0.60, 0.75)))
stone = p.mix(varnish, stone, p.mix(1.0, stone, (0.36, 0.32, 0.33), "MULTIPLY"))
lichen = p.sum("MULTIPLY", p.ramp(noise((0.06, 0.06, 0.06), 2.0, 4), (0.60, 0.0), (0.64, 0.6)), p.ramp(noise((0.9, 0.9, 0.9), 40.0, 3), (0.54, 0.0), (0.62, 1.0)))
stone = p.mix(lichen, stone, (0.23, 0.22, 0.17))
# blown sand lies where the ledge is level
level = p.ramp(p.node("SeparateXYZ", p.node("NewGeometry").outputs["Normal"]).outputs[2], (0.80, 0.0), (0.97, 1.0))
sandy = p.sum("MULTIPLY", level, p.ramp(noise((1.1, 1.1, 1.1), 50.0, 5), (0.44, 0.0), (0.56, 0.9)))
stone = p.mix(sandy, stone, p.shade(p.scan("red_sand", "diff", 1.7), 0.505, 1.25, 1.35))
p.put(stone, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.92
p.body.inputs["Specular IOR Level"].default_value = 0.2
rocky = p.sum("SUBTRACT", 1.0, sandy)
grain = p.mix(here, p.scan("photo-sandstone", "disp", **first), p.scan("photo-sandstone", "disp", **second))
seams = p.bump(layers, 0.030, rocky)
grain = p.bump(grain, 0.016, rocky, p.bump(p.scan("rock_face", "disp", 1.3, 1.0, True), 0.022, rocky, seams))
p.put(p.bump(p.scan("red_sand", "disp", 1.7), 0.012, sandy, grain), p.body.inputs["Normal"])
m.materials.append(p.m)

# what fell from the roof lies on the ledge: grit, chips and a few stones, gathered in its hollows
a, b, c = ((points + [0, 0, EYE])[faces[:, k]] for k in range(3))
way = np.cross(b - a, c - a)
area = np.linalg.norm(way, axis=1)
floor = np.nonzero((way[:, 2] > 0.86 * area) & (a[:, 2] < EYE - 1.2) & (a[:, 1] < 11))[0]
r = np.random.default_rng(31)
pick = r.choice(floor, 60000, p=area[floor] / area[floor].sum())
u = r.uniform(size=(len(pick), 2))
u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u)
spots = a[pick] + (b - a)[pick] * u[:, :1] + (c - a)[pick] * u[:, 1:]
drift = desert.soft((256, 256), 5, 9)
thick = desert.map_coordinates(drift, [spots[:, 1] * 12 % 256, spots[:, 0] * 12 % 256], order=1, mode="grid-wrap")
spots = spots[r.uniform(size=len(spots)) < np.clip(0.28 + 0.4 * thick, 0.03, 1)]
chips = desert.models("namaqualand_stones_01", 1.0) + desert.models("sand_rocks_small_01", 1.0)
own = desert.Paint("chips")
own.put(own.mix(0.55, own.shade(own.scan("rock_face", "diff", 0.5, 0.3, True), 0.5, 1.2, 1.1), (0.36, 0.15, 0.075)), own.body.inputs["Base Color"])
own.body.inputs["Roughness"].default_value = 0.95
for o in chips:
    o.data.materials.clear()
    o.data.materials.append(own.m)
kit.scatter("chips", chips, spots, 0.006 + 0.085 * r.uniform(size=len(spots)) ** 7, [1] * len(chips), 0.4)
print(len(spots), "chips on the ledge", flush=True)

if light == "night":
    desert.sky("rogland_moonlit_night", -68, 22, 3.3, (0.70, 0.86, 1.0), 0.34, soft=0.008, tint=(0.75, 0.95, 1.2))
else:
    desert.sky("kloppenheim_05_puresky", -62, 9, 11.0, (1, 0.62, 0.33), 0.62, soft=0.0093, tint=(0.80, 0.96, 1.22))


@bpy.app.handlers.persistent
def more_light(scene, *_):  # the shaded side is lit only by what the sunlit rock throws back
    scene.cycles.max_bounces = scene.cycles.diffuse_bounces = 7


bpy.app.handlers.render_pre.append(more_light)
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
