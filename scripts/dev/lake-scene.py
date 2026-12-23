"""The lake: a still alpine lake under the Teton range. Measured land; scanned rock, snow, trees, boulders and
pebbles (Poly Haven, CC0). public/places/lake/CREDITS.md names them all.

    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01
    python scripts/dev/places/assets.py 2k boulder_01 namaqualand_boulder_0{2,3,4,5,6} rock_07 rock_09 stone_01 qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 4k ganges_river_pebbles marble_cliff_05 gray_rocks kloofendal_48d_partly_cloudy_puresky
    for l in day night lights; do python scripts/dev/lake-scene.py $l /tmp/lake/$l.exr 1920 1200 64; done
    python scripts/dev/lake-plate.py /tmp/lake

`lights` is the same view lit by the northern lights alone: light adds up, so lake-plate.py lays it over the night.
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

land = importlib.import_module("lake-land")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 2.7, 4.6, 33.0
kit.start()
rng = kit.rng


def sheet(name, x, y, z, fields=()):
    """A surface from a grid of points, with numbers on every point for its material."""
    m = bpy.data.meshes.new(name)
    rows, cols = x.shape
    i = np.arange(rows * cols).reshape(rows, cols)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    m.vertices.add(x.size)
    m.vertices.foreach_set("co", np.stack([x, y, z], -1).astype("f4").ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    for key, values in fields:
        m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", values.astype("f4").ravel())
    m.update(calc_edges=True)
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    return o


class Paint:
    """A material, one node at a time."""

    def __init__(self, name, material=None):
        self.m = material or bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree

    def node(self, kind, *into, **settings):
        n = self.t.nodes.new(kind)
        for k, v in settings.items():
            setattr(n, k, v)
        for k, v in enumerate(into):
            self.put(v, n.inputs[k])
        return n

    def put(self, v, socket):
        if v is None:
            return
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, socket)
        else:
            socket.default_value = v

    def sum(self, op, *v):
        return self.node("ShaderNodeMath", *v, operation=op).outputs[0]

    def mix(self, f, a, b, how="MIX"):
        n = self.node("ShaderNodeMix", data_type="RGBA", blend_type=how)
        for v, key in ((f, 0), (a, 6), (b, 7)):
            self.put(v, n.inputs[key])
        return n.outputs[2]

    def ramp(self, v, *stops):
        n = self.node("ShaderNodeValToRGB", v)
        while len(n.color_ramp.elements) < len(stops):
            n.color_ramp.elements.new(0.5)
        for e, (p, c) in zip(n.color_ramp.elements, stops):
            e.position, e.color = p, (*c, 1) if isinstance(c, tuple) else (c, c, c, 1)
        return n.outputs[0]

    def number(self, key):
        return self.node("ShaderNodeAttribute", attribute_name=key).outputs["Fac"]

    def scan(self, asset, what, metres, turn=0.0, box=True):
        """A scanned picture laid over the world, `metres` wide."""
        folder = f"{kit.ASSETS}/{asset}/textures"
        file = next(f for f in sorted(os.listdir(folder)) if f"_{what}" in f)
        img = bpy.data.images.load(f"{folder}/{file}", check_existing=True)
        if what != "diff":
            img.colorspace_settings.name = "Non-Color"
        where = self.node("ShaderNodeNewGeometry").outputs["Position"]
        place = self.node("ShaderNodeMapping", where)
        place.inputs["Rotation"].default_value = (0, 0, turn)
        place.inputs["Scale"].default_value = (1 / metres,) * 3
        n = self.node("ShaderNodeTexImage", place.outputs[0], image=img)
        if box:
            n.projection, n.projection_blend = "BOX", 0.3
        return n.outputs[0]

    @property
    def body(self):
        return next(n for n in self.t.nodes if n.type == "BSDF_PRINCIPLED")


def height_picture(asset, size=2048):
    folder = f"{kit.ASSETS}/{asset}/textures"
    img = bpy.data.images.load(f"{folder}/{next(f for f in sorted(os.listdir(folder)) if '_disp' in f)}")
    img.colorspace_settings.name = "Non-Color"
    img.scale(size, size)
    return np.array(img.pixels[:], "f4").reshape(size, size, 4)[..., 0]


def lay(picture, x, y, metres):
    n = len(picture)
    return map_coordinates(picture, [y / metres * n % n, x / metres * n % n], order=1, mode="wrap")


# ---- the range
cliff = height_picture("marble_cliff_05")
cliff -= gaussian_filter(cliff, 45, mode="wrap")  # only its cracks and ledges: the measured land has the shape
cliff /= cliff.std()
fine = 1.0 if width > 1200 else 0.6
ahead, across = np.meshgrid(np.geomspace(420, 11000, int(1500 * fine)), np.linspace(-1, 1, int(1700 * fine)), indexing="ij")
side = across * ahead * 0.74
z = land.at(land.Z, side, ahead, 3)
steep = np.clip((land.at(land.SLANT, side, ahead) - 24) / 22, 0, 1)
up = ahead + z * 1.4
z += steep * (lay(cliff, side, up, 900) * 3.4 + lay(cliff, up * 0.8, side, 380) * 1.8)
snowy = land.at(land.SNOW, side, ahead) + 0.17 - 0.05 * steep * lay(cliff, side, up, 900)
hills = sheet("range", side, ahead, z, [("snow", snowy), ("wood", land.at(land.WOOD, side, ahead)), ("steep", steep)])
p = Paint("range")
crack, coarse = p.scan("marble_cliff_05", "disp", 85, 0.4), p.scan("marble_cliff_05", "disp", 290, 1.1)
stone = p.mix(0.5, p.scan("marble_cliff_05", "diff", 130, 0.3), p.scan("marble_cliff_05", "diff", 420, 1.3))
stone = p.node("ShaderNodeHueSaturation", None, 0.25, 0.47, 1.0, stone).outputs[0]
stone = p.node("ShaderNodeBrightContrast", stone, -0.01, 0.20).outputs[0]  # its dark cracks, darker
stone = p.mix(1.0, stone, (0.88, 0.97, 1.10, 1), "MULTIPLY")
stone = p.mix(0.75, stone, p.ramp(coarse, (0.3, 0.45), (0.7, 1.0)), "MULTIPLY")
loose = p.node("ShaderNodeHueSaturation", None, 0.7, 0.55, 1.0, p.scan("gray_rocks", "diff", 34)).outputs[0]
stone = p.mix(p.ramp(p.number("steep"), (0.1, 0.0), (0.5, 1.0)), loose, stone)
edge = p.sum("ADD", p.number("snow"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.sum("ADD", crack, coarse), 1.0), -0.55))
snow = p.ramp(edge, (0.48, 0.0), (0.535, 1.0))
floor = p.mix(p.scan("gray_rocks", "disp", 90), (0.018, 0.024, 0.010, 1), (0.050, 0.055, 0.026, 1))
colour = p.mix(p.ramp(p.number("wood"), (0.30, 0.0), (0.50, 1.0)), p.mix(snow, stone, (0.80, 0.83, 0.88, 1)), floor)
level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
colour = p.mix(1.0, colour, p.ramp(p.sum("DIVIDE", level, 10.0), (0.05, 0.22), (0.7, 1.0)), "MULTIPLY")
p.put(colour, p.body.inputs["Base Color"])
p.put(p.sum("SUBTRACT", 0.95, p.sum("MULTIPLY", snow, 0.35)), p.body.inputs["Roughness"])
bump = p.node("ShaderNodeBump", None)
bump.inputs["Distance"].default_value = 5.0
p.put(p.sum("SUBTRACT", 0.85, p.sum("MULTIPLY", snow, 0.6)), bump.inputs["Strength"])
p.put(p.sum("ADD", crack, coarse), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
hills.data.materials.append(p.m)


# ---- its trees
def grow(name, trees, weights, start, end, apart, low, high):
    rows = [np.stack([x := np.arange(-(y * 0.7 + 30), y * 0.7 + 30, apart), np.full(len(x), y)], -1) for y in np.arange(start, end, apart)]
    q = np.concatenate(rows)
    q += rng.uniform(-0.5, 0.5, q.shape) * apart
    thick = land.at(land.WOOD, q[:, 0], q[:, 1])
    q = q[rng.uniform(size=len(q)) < np.clip((thick - 0.28) * 2.2, 0, 0.93)]
    h = land.at(land.Z, q[:, 0], q[:, 1])
    seen = h > 0.7
    for k in np.linspace(0.04, 0.97, 30):
        x, y = q[:, 0] * k, q[:, 1] * k
        seen &= EYE + (h + 30 - EYE) * k > np.where(y > 420, land.at(land.Z, x, y), -9) - 2
    q, h = q[seen], h[seen]
    size = rng.normal((low + high) / 2, (high - low) / 3, len(q)) * np.clip(1.15 - h / 1500, 0.55, 1.1)
    kit.scatter(name, trees, np.stack([q[:, 0], q[:, 1], h - 0.5], -1), np.clip(size, low * 0.5, high * 1.2), weights)


def trees(level):
    return [t for kind in ("fir", "pine") for t in kit.grab(f"{kind}_tree_01", [f"{kind}_tree_01_{k}_LOD{level}" for k in "abc"])]


mix = [4, 4, 4, 1, 1, 1]
grow("point", trees(1), mix, 640, 1080, 5.2, 0.9, 1.9)
far = trees(2)
grow("shore", far, mix, 1080, 3000, 7.0, 1.0, 1.9)
grow("slopes", far, mix, 3000, 6500, 10.5, 1.2, 2.1)

# ---- the near shore: a bed of scanned pebbles going down into the water
wander = gaussian_filter(rng.normal(size=4096), 60, mode="wrap")
wander /= wander.std()


def water_edge(x):
    sides = np.clip((np.abs(x + 1) - 7) / 5, 0, 1)
    return 10.4 + 0.75 * np.interp((x + 60) * 24, np.arange(4096), wander) + 9.0 * sides * sides * (3 - 2 * sides)


def bed(x, y):
    q = y - water_edge(x)
    return np.where(q < 0, -q * 0.075, np.maximum(-0.055 * q - 0.0011 * q * q, -9.0))


pebble = height_picture("ganges_river_pebbles")
patch = gaussian_filter(rng.normal(size=(512, 512)), 9, mode="wrap")
patch = np.clip(0.5 + patch / patch.std() * 1.6, 0, 1)
y = 1 / np.linspace(1 / 4.6, 1 / 95, int(1100 * fine))
y, across = np.meshgrid(y, np.linspace(-1, 1, int(1500 * fine)), indexing="ij")
x = across * (y * 0.78 + 1.5)
which = map_coordinates(patch, [y * 9 % 512, x * 9 % 512], order=1, mode="wrap")
one = lay(pebble, x, y, 2.16)
c, s = math.cos(0.9), math.sin(0.9)
two = lay(pebble, c * x - s * y + 0.7, s * x + c * y, 2.16 * 1.35)
bottom = sheet("bed", x, y, bed(x, y) + ((one * which + two * (1 - which)) - 0.5) * 0.085, [("which", which)])


def wetted(p):
    """Stones darken and shine at the water's edge; under it the water takes the red out and gives its own colour."""
    body = p.body
    base = body.inputs["Base Color"]
    c = base.links[0].from_socket if base.links else tuple(base.default_value)
    c = p.node("ShaderNodeHueSaturation", None, 0.45, 0.62, 1.0, c).outputs[0]
    level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
    dry = p.node("ShaderNodeMapRange", level, 0.015, 0.085).outputs[0]
    c = p.mix(dry, p.mix(1.0, c, (0.40, 0.41, 0.43, 1), "MULTIPLY"), c)
    deep = p.sum("DIVIDE", p.sum("MULTIPLY", level, -1.0), 9.0)
    c = p.mix(1.0, c, p.ramp(deep, (0.0, (1.0, 1.0, 1.0)), (0.05, (0.62, 0.95, 0.92)), (0.16, (0.20, 0.66, 0.64)), (0.45, (0.02, 0.22, 0.25)), (1.0, 0.0)), "MULTIPLY")
    own = p.ramp(deep, (0.0, 0.0), (0.05, (0.008, 0.045, 0.045)), (0.16, (0.016, 0.150, 0.155)), (0.40, (0.012, 0.170, 0.205)), (1.0, (0.004, 0.060, 0.110)))
    p.put(p.mix(1.0, c, own, "ADD"), base)
    rough = body.inputs["Roughness"]
    r = rough.links[0].from_socket if rough.links else rough.default_value
    p.put(p.sum("ADD", p.sum("MULTIPLY", dry, r), p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, dry), 0.16)), rough)


p = Paint("bed")
turned = p.scan("ganges_river_pebbles", "diff", 2.16 * 1.35, 0.9, False)
turned.node.inputs[0].links[0].from_node.inputs["Location"].default_value = (0.7 / 2.916, 0, 0)
p.put(p.mix(p.number("which"), turned, p.scan("ganges_river_pebbles", "diff", 2.16, 0, False)), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.8
wetted(p)
bottom.data.materials.append(p.m)
y, across = np.meshgrid(np.geomspace(94, 9000, 40), np.linspace(-1, 1, 30), indexing="ij")
sheet("deep", across * y, y, np.full(y.shape, -9.0)).data.materials.append(p.m)


# ---- its loose stones and boulders
def stones(asset):
    """A scanned stone, a metre across, sitting on the ground."""
    with bpy.data.libraries.load(f"{kit.ASSETS}/{asset}/{asset}.blend") as (there, _):
        names = [n for n in there.objects if "LOD" not in n or "LOD0" in n]
    found = [o for o in kit.grab(asset, names) if o.type == "MESH"]
    for o in found:
        co = np.empty(len(o.data.vertices) * 3, "f4")
        o.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3) * np.array(o.scale)
        low, high = co.min(0), co.max(0)
        co = (co - [*((low + high) / 2)[:2], low[2]]) / max(high - low)
        o.data.vertices.foreach_set("co", co.astype("f4").ravel())
        o.data.update()
        o.scale, o.rotation_euler, o.parent = (1, 1, 1), (0, 0, 0), None
        for m in o.data.materials:
            if m and not m.get("wet"):
                m["wet"] = True
                wetted(Paint("", m))
    return found


small = stones("stone_01") + stones("rock_07") + stones("rock_09") + stones("namaqualand_boulder_05")
big = [o for a in ("boulder_01", *(f"namaqualand_boulder_0{k}" for k in (2, 3, 4, 6))) for o in stones(a)]


def strew(name, kinds, n, low, high, power, near, far, sink, spread=0.8):
    y = 1 / rng.uniform(1 / far, 1 / near, n)
    x = rng.uniform(-1, 1, n) * (y * spread + 1)
    keep = map_coordinates(patch, [y * 14 % 512, x * 14 % 512], order=1, mode="wrap") > rng.uniform(-0.3, 0.9, n)
    x, y = x[keep], y[keep]
    size = low + (high - low) * rng.uniform(size=len(x)) ** power
    kit.scatter(name, kinds, np.stack([x, y, bed(x, y) - size * sink], -1), size, [1] * len(kinds), 0.25)


strew("cobbles", small, 5200, 0.06, 0.24, 2.5, 5, 40, 0.12)
strew("stones", small + big, 420, 0.22, 0.55, 2.2, 6, 45, 0.16)
# boulders are placed by hand: they make the picture
for k, (x, y, size, turn) in enumerate((
    (-6.6, 12.2, 2.0, 0.4), (-8.6, 15.5, 2.9, 2.0), (-4.9, 10.0, 0.9, 1.2), (-5.4, 17.5, 1.3, 3.0),
    (6.9, 11.6, 1.7, 5.1), (9.8, 16.0, 3.1, 0.9), (5.2, 9.4, 0.7, 2.2), (6.8, 20.5, 1.5, 4.0),
    (2.2, 24.0, 1.1, 0.3), (-13.5, 27.0, 2.6, 1.0), (15.5, 30.0, 2.2, 3.3), (-1.6, 8.3, 0.55, 1.9),
)):  # fmt: skip
    o = big[k % len(big)].copy()
    o.location, o.scale, o.rotation_euler = (x, y, float(bed(np.array(x), np.array(y))) - size * 0.13), (size,) * 3, (0.05, 0.08, turn)
    bpy.context.scene.collection.objects.link(o)

# a few trees at the sides, close enough to see their needles
for name, x, y, size, turn in (("fir_tree_01_b", -11.6, 17.5, 0.62, 0.5), ("fir_tree_01_c", -9.9, 14.6, 0.36, 2.5), ("fir_tree_01_a", 12.6, 19.0, 0.50, 1.0)):
    o = kit.grab("fir_tree_01", [name + "_LOD0"])[0]
    o.location, o.scale, o.rotation_euler = (x, y, float(bed(np.array(x), np.array(y))) - 0.1), (size,) * 3, (0, 0, turn)
    bpy.context.scene.collection.objects.link(o)

# ---- the water: clear from above, a mirror at a low angle, with small true waves
N = 1024
fy, fx = np.meshgrid(np.fft.fftfreq(N, 1 / N), np.fft.fftfreq(N, 1 / N), indexing="ij")
k = np.hypot(fx, fy) + 1e-9
power = np.where((k > 2.5) & (k < 260), k**-2.0, 0) * (0.25 + (fy / k) ** 2)
waves = np.fft.ifft2(np.fft.fft2(rng.normal(size=(N, N))) * power).real
waves /= np.hypot(*np.gradient(waves, 1 / N)).std()  # one metre wide, its slope would be about 1
img = bpy.data.images.new("waves", N, N, float_buffer=True, is_data=True)
img.pixels.foreach_set(np.repeat(waves.astype("f4").ravel(), 4))
y, across = np.meshgrid(np.geomspace(3, 12000, 60), np.linspace(-1, 1, 30), indexing="ij")
water = sheet("water", across * (y + 5), y, np.zeros_like(y))
p = Paint("water")
where = p.node("ShaderNodeNewGeometry").outputs["Position"]
wide = p.node("ShaderNodeMapping", where)
wide.inputs["Scale"].default_value = (1 / 420, 1 / 150, 1)
wind = p.ramp(p.node("ShaderNodeTexNoise", wide.outputs[0], None, 1.0, 4.0).outputs[0], (0.50, 0.0), (0.68, 1.0))
total = None
for metres, turn, slope in ((3.1, 0.3, 0.0016), (11.0, -0.4, 0.0016), (47.0, 0.15, 0.0010)):
    place = p.node("ShaderNodeMapping", where)
    place.inputs["Rotation"].default_value, place.inputs["Scale"].default_value = (0, 0, turn), (1 / metres,) * 3
    tall = p.sum("MULTIPLY", p.node("ShaderNodeTexImage", place.outputs[0], image=img).outputs[0], metres * slope)
    total = tall if total is None else p.sum("ADD", total, tall)
bump = p.node("ShaderNodeBump")
bump.inputs["Distance"].default_value, bump.inputs["Strength"].default_value = 1.0, 1.0
p.put(p.sum("MULTIPLY", total, p.sum("ADD", 1.0, p.sum("MULTIPLY", wind, 1.6))), bump.inputs["Height"])
distance = p.node("ShaderNodeCameraData").outputs["View Distance"]
rough = p.node("ShaderNodeMapRange", distance, 15.0, 500.0, 0.008, 0.040).outputs[0]
rough = p.sum("ADD", rough, p.sum("MULTIPLY", p.sum("MULTIPLY", wind, rough), 1.3))
mirror = p.node("ShaderNodeBsdfAnisotropic", (1, 1, 1, 1), rough)
clear = p.node("ShaderNodeBsdfRefraction", (1, 1, 1, 1), 0.0, 1.33)
for n in (mirror, clear):
    p.put(bump.outputs[0], n.inputs["Normal"])
fresnel = p.node("ShaderNodeFresnel", 1.33, bump.outputs[0]).outputs[0]
surface = p.node("ShaderNodeMixShader", fresnel, clear.outputs[0], mirror.outputs[0]).outputs[0]
shadow = p.node("ShaderNodeLightPath").outputs["Is Shadow Ray"]
surface = p.node("ShaderNodeMixShader", shadow, surface, p.node("ShaderNodeBsdfTransparent").outputs[0]).outputs[0]
p.put(surface, next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
water.data.materials.append(p.m)


# ---- the northern lights: glowing curtains far behind the range
def curtain(points, foot, tall, power, seed):
    """`points`: where it hangs on the map, in kilometres. It glows from a soft lower edge upward, in rays."""
    points = np.array(points, float) * 1000
    t = np.linspace(0, len(points) - 1, 1600)
    from scipy.interpolate import CubicSpline

    path = CubicSpline(np.arange(len(points)), points)(t)
    r = np.random.default_rng(seed)

    def along(size):
        n = gaussian_filter(r.normal(size=1600), size)
        return n / n.std()

    path[:, 1] += 500 * along(40) + 170 * along(14)
    v = np.linspace(0, 1, 140) ** 1.5
    lower = foot * 1000 + 500 * along(120) + 90 * along(30)
    rise = v[:, None] * tall * 1000
    reach = 0.20 * np.exp(0.30 * along(70) + 0.22 * along(16) + 0.10 * along(5))
    glow = np.exp(0.95 * along(110) + 0.36 * along(26) + 0.20 * along(9) + 0.10 * along(3))
    ends = np.clip(np.minimum(t, t[-1] - t) / 0.7, 0, 1) ** 2
    h = v[:, None]
    body = np.clip(h / 0.045, 0, 1) ** 1.6 * (np.exp(-h / reach * 1.5) + 0.16 * np.exp(-h / reach / 1.7)) * (1 - h) ** 1.5
    high = np.clip((h - 0.10) / 0.45, 0, 1)
    glow = body * glow * ends * power / 9
    p = Paint("curtain")
    c = p.ramp(p.number("high"), (0.0, (0.40, 1.0, 0.50)), (0.35, (0.42, 0.95, 0.64)), (0.75, (0.58, 0.50, 0.62)), (1.0, (0.62, 0.34, 0.55)))
    add = p.node("ShaderNodeAddShader", p.node("ShaderNodeEmission", c, p.number("glow")).outputs[0], p.node("ShaderNodeBsdfTransparent").outputs[0])
    p.put(add.outputs[0], next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
    p.m.cycles.emission_sampling = "NONE"  # else every triangle is a lamp to remember: too much memory
    # it is a few kilometres deep, so its folds have no hard edge
    for k in range(9):
        x, y = path[:, 0] + 190 * (k - 4), path[:, 1] + 260 * (k * 4 % 9 - 4)
        fields = [("glow", glow), ("high", np.broadcast_to(high, glow.shape))]
        thin = lambda a: np.array(a)[::2, ::2]  # noqa: E731
        o = sheet("curtain", thin(np.tile(x, (140, 1))), thin(np.tile(y, (140, 1))), thin(lower + rise), [(k, thin(a)) for k, a in fields])
        o.data.materials.append(p.m)


if light == "lights":
    curtain([(-34, 26), (-20, 33), (-9, 38), (-1, 33), (5, 37), (3, 44), (12, 46), (24, 38), (40, 40)], 5.2, 26, 1.0, 3)
    curtain([(-46, 50), (-28, 52), (-12, 56), (6, 54), (26, 56), (50, 50)], 6.4, 24, 0.35, 8)
    world = bpy.data.worlds.new("dark")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[1].default_value = 0
elif light == "night":
    kit.sky("qwantani_moonrise_puresky", 97, 24, 1.3, (0.62, 0.76, 1), 0.32)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 97, 19, 7.0, (1, 0.79, 0.56), 0.5)
bpy.context.scene.cycles.sample_clamp_indirect = 6
kit.render(out, width, height, samples, EYE, PITCH, HALF)
