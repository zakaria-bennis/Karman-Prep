"""The river: a gorge built from scanned cliffs, boulders, stones and plants (Poly Haven, CC0), with clear green water
over a real bed. Needs scripts/dev/places/ and the assets named in public/places/river/CREDITS.md.

    python scripts/dev/river-scene.py day /tmp/day.exr 1920 1200 64
"""
import importlib.util
import math
import os
import sys
import time

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import canyons_rock as cut  # noqa: E402
import scene_kit as kit  # noqa: E402

spec = importlib.util.spec_from_file_location("river_walls", os.path.join(os.path.dirname(os.path.abspath(__file__)), "river-walls.py"))
walls = importlib.util.module_from_spec(spec)
spec.loader.exec_module(walls)

began = time.time()
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 6.4, -3.0, 31.0
scene = kit.start()
rng = kit.rng
link_in = scene.collection.objects.link


def middle(y):
    """The river's middle: ahead of the camera, then away to the right. src/lib/places/river/scene.ts has it too."""
    y = np.asarray(y, float)
    return -0.6 + 1.6 * np.sin(y / 17 + 0.6) + 0.0062 * np.maximum(0, y - 32) ** 2


def pool(y):
    """Where the river widens and deepens into a pool."""
    return np.exp(-(((np.asarray(y) - 19) / 11) ** 2))


def half(y, side):
    """From the river's middle to the foot of the wall."""
    return 9.6 + 2.6 * pool(y) + 1.5 * np.sin(y / 9 + side * 2) + 0.8 * np.sin(y / 4.1 + side)


def back(h, y, side):
    """The wall climbs in steps: steep courses with ledges between."""
    q = h / 6.2 + 0.35 * np.sin(y / 13 + side) + 0.2 * np.sin(y / 5.3 + 2 * side)
    f = q - np.floor(q)
    f = np.clip((f - 0.72) / 0.28, 0, 1)
    return 2.1 * (np.floor(q) + f * f * (3 - 2 * f)) + 0.06 * h


# ---- materials: one family of rock, and everything under water seen through green water

def wash(material, tint, grey=0.0, bright=1.0):
    """Brings a scan's colour toward its neighbours', and drowns what lies below the water."""
    tree = material.node_tree
    bsdf = next((n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not bsdf or not bsdf.inputs["Base Color"].links or "washed" in material:
        return
    material["washed"] = 1
    new, link = tree.nodes.new, tree.links.new
    source = bsdf.inputs["Base Color"].links[0].from_socket
    hue = new("ShaderNodeHueSaturation")
    hue.inputs["Saturation"].default_value = 1 - grey
    hue.inputs["Value"].default_value = bright
    link(source, hue.inputs["Color"])
    mult = new("ShaderNodeMix")
    mult.data_type, mult.blend_type = "RGBA", "MULTIPLY"
    mult.inputs["Factor"].default_value = 1
    link(hue.outputs[0], mult.inputs["A"])
    mult.inputs["B"].default_value = (*tint, 1)
    where, split = new("ShaderNodeNewGeometry"), new("ShaderNodeSeparateXYZ")
    link(where.outputs["Position"], split.inputs[0])
    # wet and dark up to a hand above the water, then green with depth
    wet = new("ShaderNodeMapRange")
    wet.inputs["From Min"].default_value, wet.inputs["From Max"].default_value = 0.03, 0.22
    wet.inputs["To Min"].default_value, wet.inputs["To Max"].default_value = 0.52, 1.0
    link(split.outputs["Z"], wet.inputs["Value"])
    damp = new("ShaderNodeVectorMath")
    damp.operation = "SCALE"
    link(mult.outputs["Result"], damp.inputs[0])
    link(wet.outputs[0], damp.inputs["Scale"])
    down = new("ShaderNodeMath")
    down.operation, down.use_clamp = "MULTIPLY", False
    link(split.outputs["Z"], down.inputs[0])
    down.inputs[1].default_value = -1
    pos = new("ShaderNodeMath")
    pos.operation = "MAXIMUM"
    link(down.outputs[0], pos.inputs[0])
    pos.inputs[1].default_value = 0
    each = new("ShaderNodeCombineXYZ")
    for i, k in enumerate((1.20, 0.33, 0.40)):
        e = new("ShaderNodeMath")
        e.operation = "MULTIPLY"
        link(pos.outputs[0], e.inputs[0])
        e.inputs[1].default_value = -k
        x = new("ShaderNodeMath")
        x.operation = "EXPONENT"
        link(e.outputs[0], x.inputs[0])
        link(x.outputs[0], each.inputs[i])
    through = new("ShaderNodeVectorMath")
    through.operation = "MULTIPLY"
    link(damp.outputs[0], through.inputs[0])
    link(each.outputs[0], through.inputs[1])
    inv = new("ShaderNodeVectorMath")
    inv.operation = "SUBTRACT"
    inv.inputs[0].default_value = (1, 1, 1)
    link(each.outputs[0], inv.inputs[1])
    body = new("ShaderNodeVectorMath")
    body.operation = "MULTIPLY"
    link(inv.outputs[0], body.inputs[0])
    body.inputs[1].default_value = (0.016, 0.088, 0.080)
    total = new("ShaderNodeVectorMath")
    link(through.outputs[0], total.inputs[0])
    link(body.outputs[0], total.inputs[1])
    link(total.outputs[0], bsdf.inputs["Base Color"])


def scan(asset, names, tint=(1, 1, 1), grey=0.0, bright=1.0):
    objects = kit.grab(asset, names)
    for o in objects:
        for m in o.data.materials:
            wash(m, tint, grey, bright)
    return objects


WARM = np.array([1.12, 0.95, 0.84])  # red sandstone: these scans are of grayer rock


def cliff(asset, near, far, tint, grey, bright=1.0):
    both = scan(asset, list(dict.fromkeys([near, far])), tuple(np.array(tint) * WARM), grey + 0.15, bright)
    cut.stained(both, damp=0.30, much=0.6)
    return walls.Scan(both[0], both[-1])


scans = {
    "jointed": (cliff("namaqualand_cliff_02", "namaqualand_cliff_02_LOD1", "namaqualand_cliff_02_LOD3", (1.0, 0.97, 0.93), 0.15), (1.0, 1.5)),
    "layered": (cliff("rock_face_01", "rock_face_01", "rock_face_01", (1.0, 0.94, 0.86), 0.25), (1.4, 2.2)),
    "mossy": (cliff("rock_face_02", "rock_face_02", "rock_face_02", (1.0, 0.92, 0.84), 0.45, 0.9), (1.5, 2.2)),
    "slaty": (cliff("mountainside", "mountainside_LOD1", "mountainside_LOD3", (1.05, 0.98, 0.90), 0.2, 1.25), (1.0, 1.5)),
    "long": (cliff("coastal_cliff_02", "coastal_cliff_02_LOD2", "coastal_cliff_02_LOD3", (1.12, 0.98, 0.84), 0.1, 1.1), (0.75, 1.0)),
}
chance = {"jointed": 0.40, "layered": 0.05, "mossy": 0.13, "slaty": 0.20, "long": 0.22}
gorge = walls.Gorge(middle, half, back, rng)


def rim(y, side):
    return 31 - 8 * np.clip((np.asarray(y) - 45) / 60, 0, 1) + 2.0 * np.sin(np.asarray(y) / 12 + 2 * side)


for side, end in ((-1, 175), (1, 130)):
    gorge.build(scans, side, -8, end, -1.5, lambda y, side=side: rim(y, side), 42, chance)
with bpy.data.libraries.load(f"{kit.ASSETS}/cliff_side/cliff_side.blend") as (there, here):
    here.materials = [there.materials[0]]
behind = here.materials[0]
for node in behind.node_tree.nodes:
    if node.type == "MAPPING":
        node.inputs["Scale"].default_value = (1, 1, 1)
wash(behind, (1.10, 0.95, 0.80), 0.55, 0.9)

# solid ground behind it all, so no light comes through, and the land above the rim
for side, end in ((-1, 175), (1, 130)):
    gy = np.linspace(-10, end, 150)
    gb = np.concatenate([np.full(24, 1.7), np.linspace(1.9, 40, 14)])
    gh = np.concatenate([np.linspace(-2, 1, 24), np.full(14, 1.0)])
    rows = []
    for y in gy:
        top = float(rim(y, side)) - 0.6
        h = np.where(gb < 1.8, -2 + (gh + 2) / 3 * (top + 2), top)
        rows.append(gorge.bend(side, np.full(len(h), y), h, -gb))
    n, m = len(gy), len(gb)
    q = np.arange(n * m).reshape(n, m)
    core = kit.mesh("core", np.concatenate(rows), np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4))
    core_uv = core.data.uv_layers.new(name="UVMap")
    which = np.empty(len(core.data.loops), "i4")
    core.data.loops.foreach_get("vertex_index", which)
    lies = np.stack([np.repeat(gy, m), np.tile(np.concatenate([np.linspace(0, 30, 24), 30 + gb[24:]]), n)], -1) / 3.2
    core_uv.data.foreach_set("uv", lies[which].astype("f4").ravel())
    core.data.materials.append(behind)
print("walls", gorge.count, round(time.time() - began), "s", flush=True)

# ---- the bed: a scanned river floor, shaped into a channel and gravel banks
ys = np.concatenate([np.linspace(-4, 30, 900), np.geomspace(30.05, 200, 700)])
us = np.linspace(-15.5, 15.5, 740)
Y, U = np.meshgrid(ys, us, indexing="ij")
lumps = gaussian_filter(rng.normal(size=(512, 512)), 7, mode="wrap")
lumps /= lumps.std()


def rough(x, y, scale):
    return map_coordinates(lumps, [np.asarray(y) / scale * 30 % 512, np.asarray(x) / scale * 30 % 512], order=1, mode="wrap")


def bed(u, y):
    edge = 4.7 + 2.9 * pool(y) + 1.0 * np.sin(y / 11 + 1) + 0.7 * rough(0 * y, y, 9) * 0.5
    lean = 1.1 * np.sin(y / 14 + 2.2)
    q = np.abs(u - lean) / edge
    deep = -(1.3 + 1.1 * pool(y)) * np.clip(1 - q**2.2, 0, 1)
    bank = 0.55 * np.clip(q - 1, 0, 3) ** 0.8
    return deep + bank + 0.13 * rough(u, y, 5) + 0.05 * rough(u + 50, y, 1.3)


pebbles = bpy.data.libraries
path = f"{kit.ASSETS}/ganges_river_pebbles/ganges_river_pebbles.blend"
with bpy.data.libraries.load(path) as (there, here):
    here.materials = [there.materials[0]]
stones_mat = here.materials[0]
disp = next(n.image for n in stones_mat.node_tree.nodes if n.type == "TEX_IMAGE" and "disp" in n.image.name.lower())
dw, dh = disp.size
D = np.array(disp.pixels[:], "f4").reshape(dh, dw, 4)[..., 0]
SPAN = 2.9
X = middle(Y) + U
raised = map_coordinates(D, [Y / SPAN * dh % dh, X / SPAN * dw % dw], order=1, mode="wrap")
i = np.arange(Y.size).reshape(Y.shape)
faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
floor = kit.mesh("bed", np.stack([X, Y, bed(U, Y) + (raised - 0.5) * 0.16], -1).reshape(-1, 3), faces)
uv = floor.data.uv_layers.new(name="UVMap")
corner = np.empty(len(floor.data.loops), "i4")
floor.data.loops.foreach_get("vertex_index", corner)
uv.data.foreach_set("uv", np.stack([X.ravel()[corner] / SPAN, Y.ravel()[corner] / SPAN], -1).astype("f4").ravel())
floor.data.shade_smooth()
for n in stones_mat.node_tree.nodes:
    if n.type == "OUTPUT_MATERIAL":
        for l in list(n.inputs["Displacement"].links):
            stones_mat.node_tree.links.remove(l)
    if n.type == "MAPPING":
        n.inputs["Scale"].default_value = (1, 1, 1)
wash(stones_mat, (1.03, 0.96, 0.88), 0.25, 1.15)
floor.data.materials.append(stones_mat)

# ---- loose stones and boulders, thickest along the water's edge
boulders = [scan(f"namaqualand_boulder_0{k}", [f"namaqualand_boulder_0{k}_LOD0"], (1.03, 0.97, 0.88), 0.50, 0.95)[0] for k in (2, 3, 4, 5, 6)]
boulders += scan("boulder_01", ["boulder_01_LOD0"], (1, 0.95, 0.88), 0.2)
small = scan("namaqualand_rocks_01", [f"namaqualand_rocks_01_{k}_LOD0" for k in "abcd"], (1, 0.95, 0.88), 0.2)
small += scan("namaqualand_boulders_01", [f"namaqualand_boulders_01_{k}_LOD0" for k in "ab"], (1, 0.95, 0.88), 0.2)
tiny = scan("namaqualand_stones_01", [f"namaqualand_stones_01_{k}_LOD3" for k in "abcde"], (1, 0.95, 0.88), 0.2)


def strew(name, objects, count, ends, low, high, sink, edge_only=0.0, weights=None):
    y = ends[0] + (ends[1] - ends[0]) * rng.random(count) ** 1.5
    side = rng.choice([-1, 1], count)
    u = side * np.where(rng.random(count) < edge_only, rng.normal(5.9, 1.1, count) + 2.9 * pool(y), rng.uniform(0, 9, count) * (1 + 0.3 * pool(y)))
    size = low * (high / low) ** (rng.random(count) ** 1.8)
    x, z = middle(y) + u, bed(u, y) - sink * size
    kit.scatter(name, objects, np.stack([x, y, z], -1), size, weights or [1] * len(objects), 0.25)


strew("boulders", boulders, 130, (7, 150), 0.45, 1.7, 0.25, 0.9)
my = np.array([25.0, 31, 38, 47])
mu = np.array([-3.4, 2.6, -0.6, 1.8])
kit.scatter("midstream", boulders, np.stack([middle(my) + mu, my, bed(mu, my) - 0.1], -1), np.array([1.0, 1.05, 1.15, 1.3]), [0, 1, 1, 0, 0, 0], 0.2)
strew("stones", small, 2600, (2, 120), 0.6, 2.6, 0.05, 0.6)
strew("pebbles", tiny, 9000, (2, 60), 0.7, 2.2, 0.01, 0.5)

# ---- the water: glass over it all, with small waves that lean downstream and stand behind the boulders
wy = np.concatenate([np.linspace(-3, 26, 1000), np.geomspace(26.03, 200, 700)])
wu = np.linspace(-12.5, 12.5, 860)
WY, WU = np.meshgrid(wy, wu, indexing="ij")
LOOP = 11.0  # seconds after which the moving water is back where it began
# glassy in places, ruffled in others, and lively where a rock or a bank stands in the current
calm = np.clip(0.62 * np.exp(0.85 * rough(WU * 1.2, WY * 0.22, 5) + 0.45 * rough(WU * 0.7, WY * 0.5, 14)), 0.10, 2.3)
for y0, u0 in zip(my, mu):
    calm = calm + 1.5 * np.exp(-(((WU - u0) / 1.3) ** 2) - (((WY - y0 + 2.2) / 2.6) ** 2))
bent = rough(WU, WY, 7)
waves = []
for _ in range(70):
    length = 0.16 * (3.6 / 0.16) ** rng.random()
    a, start = rng.normal(0, 0.75), rng.uniform(0, 6.28)
    fade = np.exp(-((np.maximum(WY, 1) * 0.0035 / length) ** 2))
    high = (3.2 * 0.0019 * length**0.9 * calm * fade / 2).astype("f4")
    phase = (math.tau / length * (math.sin(a) * WU + math.cos(a) * WY) + start + 0.8 * bent).astype("f4")
    # carried toward the eye by the current; every wave comes round a whole number of times in one loop
    waves.append((high, phase, math.tau * max(1, round(LOOP * (0.45 + 0.35 * math.sqrt(length)) / length))))


def surface(part):
    """The water's height, `part` of the way through the loop."""
    return sum(high * np.sin(phase + turns * part) for high, phase, turns in waves)


W = surface(0)
wi = np.arange(WY.size).reshape(WY.shape)
wf = np.stack([wi[:-1, :-1], wi[:-1, 1:], wi[1:, 1:], wi[1:, :-1]], -1).reshape(-1, 4)
water = kit.mesh("water", np.stack([middle(WY) + WU, WY, W], -1).reshape(-1, 3), wf)
water.data.shade_smooth()
water.pass_index = 1
glass = bpy.data.materials.new("water")
glass.use_nodes = True
t = glass.node_tree
b = t.nodes["Principled BSDF"]
b.inputs["Base Color"].default_value = (1, 1, 1, 1)
b.inputs["Roughness"].default_value = 0.03
b.inputs["IOR"].default_value = 1.33
b.inputs["Transmission Weight"].default_value = 1
clear, mix, ray = t.nodes.new("ShaderNodeBsdfTransparent"), t.nodes.new("ShaderNodeMixShader"), t.nodes.new("ShaderNodeLightPath")
either = t.nodes.new("ShaderNodeMath")
either.operation = "MAXIMUM"
t.links.new(ray.outputs["Is Shadow Ray"], either.inputs[0])
t.links.new(ray.outputs["Is Diffuse Ray"], either.inputs[1])
t.links.new(either.outputs[0], mix.inputs[0])
t.links.new(b.outputs[0], mix.inputs[1])
t.links.new(clear.outputs[0], mix.inputs[2])
t.links.new(mix.outputs[0], t.nodes["Material Output"].inputs["Surface"])
water.data.materials.append(glass)

# ---- what grows on the ledges: found by dropping lines from above onto the finished rock
if "bare" not in sys.argv:
    spots = np.concatenate(gorge.found)
    spots = spots[(spots[:, 1] < 150) & (spots[:, 2] < 40)]
    print("ledges", len(spots), flush=True)
    clump = rough(spots[:, 0] * 1.0 + spots[:, 2] * 0.7, spots[:, 1], 10)
    keep = rng.random(len(spots)) < np.clip(0.30 + 0.5 * clump, 0.03, 0.95) * min(1, 30000 / len(spots))
    spots = spots[keep]
    r = rng.random(len(spots))
    deals = (
        ("bushes", [*scan("searsia_lucida", [f"searsia_lucida_{k}_LOD0" for k in "abcdef"], (0.86, 0.80, 0.66), 0.3, 0.8)], (0.0, 0.06), 0.35, 1.9),
        ("scrub", cut.vary(kit.grab("shrub_02", [f"shrub_02_{k}_LOD0" for k in "abcd"]), (0.80, 0.72, 0.58), 0.45, share=0.6), (0.06, 0.24), 0.6, 1.9),
        ("tufts", kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("large_a", "large_b", "large_c", "tall_a", "tall_b", "mid_a")]), (0.24, 1.0), 1.6, 3.6),
    )
    # green along the banks, out of the water's reach
    by = 5 + 85 * rng.random(9500) ** 1.4
    bs = rng.choice([-1, 1], len(by))
    bu = bs * (half(by, bs) - 3.4 * rng.random(len(by)) ** 1.6 + 0.4)
    bz = bed(bu, by)
    fine = (bz > 0.16) & (rng.random(len(by)) < np.clip(0.55 + 0.5 * rough(bu, by, 6), 0.02, 1))
    banks = np.stack([middle(by) + bu, by, bz - 0.02], -1)[fine]
    luck = rng.random(len(banks))
    for name, objects, (a, z), low, high in (
        ("sedge", kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("large_a", "large_b", "tall_a", "tall_b", "tall_c")]), (0.0, 0.72), 1.8, 3.8),
        ("ferns", kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), (0.72, 0.90), 1.0, 1.9),
        ("thicket", kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD0" for k in "cdefg"]), (0.90, 1.0), 0.7, 1.3),
    ):
        p = banks[(luck >= a) & (luck < z)]
        kit.scatter(name, objects, p, rng.uniform(low, high, len(p)), [1] * len(objects), 0.14)
    # one tree leaning over the pool from the left bank
    tree = scan("tree_small_02", ["tree_small_02_LOD1"], (1.02, 0.94, 0.80), 0.32, 0.80)[0]
    link_in(tree)
    tree.location = (float(middle(24)) - 10.4, 24, float(bed(np.array([-10.4]), np.array([24.0]))[0]) - 0.1)
    tree.rotation_euler, tree.scale = (0.05, 0.30, 2.2), (1.55, 1.55, 1.6)
    # and others of other kinds on the banks further up, fresh green in the sun
    for asset, side, y, off, turn, size in (("island_tree_01", 1, 44, 7.6, 1.0, 0.62), ("jacaranda_tree", -1, 42, 8.4, 4.0, 0.42), ("island_tree_03", -1, 60, 8.0, 2.6, 0.70),
                                            ("tree_small_02", 1, 66, 7.4, 5.1, 1.35), ("jacaranda_tree", 1, 88, 7.5, 0.4, 0.40), ("island_tree_01", -1, 84, 8.2, 3.3, 0.60)):
        one = cut.vary(scan(asset, [f"{asset}_LOD1"], (1.02, 1.0, 0.80), 0.12, 0.95), (0.95, 0.95, 0.85), 0.2, share=0)[0]
        o = bpy.data.objects.new(asset, one.data)
        link_in(o)
        o.location = (float(middle(y)) + side * off, y, float(bed(np.array([side * off]), np.array([float(y)]))[0]) - 0.1)
        o.rotation_euler, o.scale = (0.05 * side, -0.08 * side, turn), (size,) * 3
    # the rim: woods standing back from the edge
    ty = np.concatenate([-2 + 170 * rng.random(300), rng.uniform(60, 170, 160)])
    ts = rng.choice([-1, 1], len(ty), p=[0.62, 0.38])
    tz = rim(ty, ts) + 1.0
    at = [gorge.bend(s, np.array([y]), np.array([z]), np.array([-b]))[0] for s, y, z, b in zip(ts, ty, tz, 0.5 + 9 * rng.random(len(ty)) ** 1.5)]
    woods = kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD2" for k in "abc"])
    woods += kit.grab("pine_sapling_medium", [f"pine_sapling_medium_{k}_LOD2" for k in "abc"])
    kit.scatter("woods", woods, np.array(at), rng.uniform(0.55, 1.25, len(ty)), [2, 2, 2, 1, 1, 1], 0.05)
    cut.vary(deals[0][1], (1, 1, 1), 0.45, share=0.3)
    for name, objects, (a, z), low, high in deals:
        p = spots[(r >= a) & (r < z)]
        if len(p) and objects:
            kit.scatter(name, objects, p[:, :3] - [0, 0, 0.04], rng.uniform(low, high, len(p)), [1] * len(objects), 0.12)

if light == "night":
    kit.sky("qwantani_dusk_2_puresky", -120, 17, 5.5, (1, 0.40, 0.15), 0.36)
    # the shade of a clear evening is bluer than this photograph of one
    nodes, link = scene.world.node_tree.nodes, scene.world.node_tree.links.new
    cool = nodes.new("ShaderNodeMix")
    cool.data_type, cool.blend_type = "RGBA", "MULTIPLY"
    cool.inputs["Factor"].default_value = 1
    cool.inputs["B"].default_value = (0.70, 0.84, 1.15, 1)
    link(nodes["Background"].inputs[0].links[0].from_socket, cool.inputs["A"])
    link(cool.outputs["Result"], nodes["Background"].inputs[0])
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -148, 45, 8.0, (1, 0.93, 0.83), 1.15)
import gc  # noqa: E402

del X, faces, raised, corner, i, wf, wi, D, spots
if "film" not in sys.argv:
    del waves, bent, calm
gc.collect()
print("ready", round(time.time() - began), "s", flush=True)
scene.view_layers[0].use_pass_object_index = True
cut.only(os.environ.get("CROP"))
if "film" not in sys.argv:
    kit.render(out, width, height, samples, EYE, PITCH, HALF)
    sys.exit()

# ---- the water alone, moving: one picture for every moment of the loop, into the folder `out`
first, step, count, top = (int(v) for v in sys.argv[sys.argv.index("film") + 1 :][:4])
os.makedirs(out, exist_ok=True)
kit.render(f"{out}/setup.exr", 64, 40, 1, EYE, PITCH, HALF)
r = scene.render
r.resolution_x, r.resolution_y, r.use_persistent_data = width, height, True
r.use_border, r.use_crop_to_border = True, True
r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = 0, 1, 0, 1 - top / height
scene.cycles.samples = samples
co = np.stack([middle(WY) + WU, WY, W], -1).reshape(-1, 3).astype("f4")
for n in range(first, count, step):
    if os.path.exists(f"{out}/{n:03}.exr"):
        continue
    co[:, 2] = surface(n / count).ravel()
    water.data.vertices.foreach_set("co", co.ravel())
    water.data.update()
    r.filepath = os.path.abspath(f"{out}/{n:03}.exr")
    bpy.ops.render.render(write_still=True)
    print("moment", n, round(time.time() - began), "s", flush=True)
