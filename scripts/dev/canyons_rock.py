"""Sandstone as it really breaks, for land measured at 1 m, which rounds every cliff off: hard beds that stand out over
soft ones, straight joints between blocks, thin slanting layers inside each bed, and dark varnish run down the
faces. canyons_kit.py lays the land out; this cuts it. World: metres, the camera at (0, 0, eye), y ahead."""
import math
import os

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter, median_filter

import canyons_kit as canyon


def mended(z, step=1.0, crisp=1.0):
    """A 1 m survey tears where a cliff overhangs: its rows jump between the lip and the foot. There, and only there,
    the middle of what is around stands in for each height."""
    gy, gx = np.gradient(z)
    torn = maximum_filter(np.hypot(gx, gy) > 2.2 * step, 5)  # steeper than 65 degrees
    soft = gaussian_filter(torn.astype("f4"), 2)
    z = z * (1 - soft) + gaussian_filter(median_filter(z, 5), 0.9) * soft
    # the survey's own blur taken back: lips and cracks sharper than it left them
    return z + crisp * (0.7 * np.clip(z - gaussian_filter(z, 3), -4, 4) + 0.9 * np.clip(z - gaussian_filter(z, 12), -7, 7))


class Field:
    """Smooth noise over the world, the same wherever it is asked for (mean 0, spread 1)."""

    def __init__(self, seed, n=512):
        r = np.random.default_rng(seed)
        self.t = []
        for s in (9, 4, 1.8):
            q = gaussian_filter(r.normal(size=(n, n)).astype("f4"), s, mode="wrap")
            self.t.append(q / q.std())
        self.n = n

    def __call__(self, x, y, size, keep=0.5):
        """`size`: metres across one swelling."""
        k = 18 / size
        at = [y * k % self.n, x * k % self.n]
        return sum(map_coordinates(t, at, order=1, mode="wrap") * keep**i for i, t in enumerate(self.t)) / 1.25


class Beds:
    """Layers from `low` to `high`: where each begins, how far it stands out, how its thin layers slant."""

    def __init__(self, seed, low, high, thick=(3.0, 9.0, 22.0), share=(0.35, 0.4, 0.25), slant=18):
        r = np.random.default_rng(seed)
        z, edges = low, []
        while z < high:
            edges.append(z)
            z += r.choice(thick, p=share) * r.lognormal(0, 0.35)
        self.edge, n = np.array(edges + [z]), len(edges)
        self.out = r.uniform(-1, 1, n)
        self.shade = r.normal(0, 1, (n, 2))
        self.slant = np.tan(np.radians(r.uniform(-slant, slant, n)))
        self.way = r.uniform(0, math.tau, n)
        self.sill = r.uniform(0.25, 0.75, n)
        self.dip = Field(seed + 1)

    def at(self, x, y, z):
        """Which bed a place belongs to, and how far up in it (0 to 1). The beds roll gently over the land."""
        z = z + 5.0 * self.dip(x, y, 420) + 1.2 * self.dip(x, y, 60)
        k = np.clip(np.searchsorted(self.edge, z) - 1, 0, len(self.out) - 1)
        return k, np.clip((z - self.edge[k]) / (self.edge[k + 1] - self.edge[k]), 0, 1)


class Cut:
    """A Ground whose slopes go up in steps, one to a bed, steep risers and narrow sills."""

    def __init__(self, ground, beds, much=0.75, slope=(0.45, 1.1), d=2.5, quiet=0):
        self.ground, self.beds, self.much, self.slope, self.d, self.quiet = ground, beds, much, slope, d, quiet

    def __call__(self, x, y):
        z, d = self.ground(x, y), self.d
        tilt = np.hypot(self.ground(x + d, y) - z, self.ground(x, y + d) - z) / d
        z0 = z + np.hypot(x, y) ** 2 / 14.9e6
        k, t = self.beds.at(x, y, z0)
        s = self.beds.sill[k]
        # a riser between two sills
        q = np.clip((t - s * 0.55) / 0.45, 0, 1)
        q = q * q * (3 - 2 * q)
        how = self.much * np.clip((tilt - self.slope[0]) / (self.slope[1] - self.slope[0]), 0, 1)
        if self.quiet:  # nearer than this it is the valley's floor
            how = how * np.clip(np.hypot(x, y) / self.quiet - 1, 0, 1)
        return z + how * (q - t) * (self.beds.edge[k + 1] - self.beds.edge[k])


def joints(x, y, seed, ways, apart, wander):
    """Straight cracks in a few directions. For every place: how far its block stands out (-1 to 1) and how close the
    nearest crack is, in metres."""
    r, bend = np.random.default_rng(seed), Field(seed + 7)
    out, near = np.zeros(x.shape, "f4"), np.full(x.shape, 1e9, "f4")
    for j, way in enumerate(ways):
        a = math.radians(way)
        c = x * math.cos(a) + y * math.sin(a) + wander * bend(x + 900 * j, y, 160)
        cuts = np.cumsum(apart * r.lognormal(0, 0.7, 4000))
        cuts -= cuts[2000]
        k = np.clip(np.searchsorted(cuts, c), 1, len(cuts) - 1)
        out += r.uniform(-1, 1, len(cuts))[k]
        near = np.minimum(near, np.minimum(c - cuts[k - 1], cuts[k] - c))
    return out / len(ways), np.maximum(near, 0)


def land(ground, beds, eye, half, start, end, grid, material, colour, scans, low, sizes=(40, 160, 700), scale=420.0,
         ways=(20, 78, 131), apart=14.0, out=1.3, block=1.6, crack=1.6, rough=1.0, seed=3, name="land", even=160, slick=None, quiet=0):
    """The land the picture shows, cut into rock. `colour(x, y, z, n, steep, bed, field)` gives its tint."""
    p, seen = canyon.fan(ground, eye, half, start, end, int(grid[0]), int(grid[1]), low, even)
    n = canyon.facing(p)
    far = np.hypot(p[..., 0], p[..., 1])
    rise = gaussian_filter(n[..., 2], 1.0)
    steep = np.clip((0.86 - rise) / 0.24, 0, 1)
    x, y = p[..., 0].astype("f8"), p[..., 1].astype("f8")
    z0 = p[..., 2] + far**2 / 14.9e6
    field = Field(seed)
    k, t = beds.at(x, y, z0)
    side, near = joints(x, y, seed, ways, apart, 9.0)
    # beds stand out or stand back, and the top of each overhangs the soft seam under it
    push = out * beds.out[k] * np.clip(t * 6, 0, 1) * np.clip((1 - t) * 9, 0, 1) - 0.9 * out * np.exp(-t * (beds.edge[k + 1] - beds.edge[k]) / 0.8)
    push += block * side - crack * np.exp(-near / np.clip(far / 900, 0.7, 5)) * (field(x, y, 120) > -0.5)
    size = np.clip(np.log(far / scale) / math.log(9), 0, 2)
    deep = np.zeros(far.shape, "f4")
    for j, wide in enumerate(sizes):
        w = np.clip(1 - np.abs(size - j), 0, 1)
        if w.max() > 0:
            q = canyon.bent(p, wide)
            deep += w * wide * (0.040 * canyon.laid(scans[0], q, n, wide) + 0.030 * canyon.laid(scans[1], q @ canyon.TURNED, n, wide * 0.43))
    # a far cliff shows no more than its larger pieces: push grows with the size of a dot there
    wide = np.clip(far / 900, 0.6, 4)
    firm = np.clip((0.80 - rise) / 0.14, 0, 1)  # loose slopes lie at 35 degrees and have no cracks
    if quiet:  # nearer than this many metres it is the valley's floor, never rock
        still = np.clip(far / quiet - 1, 0, 1)
        firm, steep = firm * still, steep * still
    p = p + n * ((push * wide * firm + rough * deep * steep))[..., None].astype("f4")
    split = 0
    if slick is not None:
        # bare rock that is not a cliff parts along a few long straight cracks, where soil and bushes gather
        bare = slick(x, y, z0) * np.clip((n[..., 2] - 0.55) / 0.1, 0, 1)
        side, near = joints(x, y, seed + 50, (33, 118), 85.0, 14.0)
        width = np.clip(far / 700, 0.8, 5)
        split = bare * np.exp(-((near / width) ** 2)) * np.clip(0.15 + 0.9 * field(x, y, 90), 0, 1)
        p[..., 2] += (bare * 1.2 * side - 3.0 * split).astype("f4")
    a = beds.way[k]
    lay = z0 + beds.slant[k] * (x * np.cos(a) + y * np.sin(a)) + 37.0 * k
    o = canyon.shell(name, p, seen, tint=colour(x, y, z0, n, steep, k, field) * (1 - 0.6 * np.asarray(split)[..., None]), steep=steep, size=size, lay=lay)
    o.data.materials.append(material)
    return o


def stone(name, cliffs, grounds, varnish=(0.36, 0.30, 0.31), stain=1.0, layers=1.0, drip=(3.0, 60.0), bump=1.0, calm=0.5, rich=0.5, stony=0.006):
    """The rock's skin. `cliffs` and `grounds`: three (scan, metres to a repeat) each, for near, middle and far. Over the
    land's own tint: the scans' grain and relief, thin layers, and varnish run down from the ledges."""
    import bpy

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    body = nodes["Principled BSDF"]
    root = os.path.realpath(os.environ["PLACE_ASSETS"])
    where = nodes.new("ShaderNodeNewGeometry").outputs["Position"]

    def feed(socket, v):
        link(v, socket) if isinstance(v, bpy.types.NodeSocket) else setattr(socket, "default_value", v)

    def value(key, socket="Fac"):
        node = nodes.new("ShaderNodeAttribute")
        node.attribute_name = key
        return node.outputs[socket]

    def do(kind, *vs):
        node = nodes.new("ShaderNodeMath")
        node.operation = kind
        for s, v in zip(node.inputs, vs):
            feed(s, v)
        return node.outputs[0]

    def times(v, k):
        node = nodes.new("ShaderNodeVectorMath")
        node.operation = "MULTIPLY"
        feed(node.inputs[0], v)
        feed(node.inputs[1], k)
        return node.outputs[0]

    def mix(a, b, how, kind="MIX"):
        node = nodes.new("ShaderNodeMix")
        node.data_type, node.blend_type, node.clamp_factor = "RGBA", kind, True
        for s, v in ((node.inputs[0], how), (node.inputs[6], a), (node.inputs[7], b)):
            feed(s, v)
        return node.outputs[2]

    def ramp(v, a, b):
        node = nodes.new("ShaderNodeMapRange")
        node.interpolation_type = "SMOOTHSTEP"
        feed(node.inputs[0], v)
        node.inputs[1].default_value, node.inputs[2].default_value = a, b
        return node.outputs[0]

    def cloud(at, detail=4, rough=0.6):
        node = nodes.new("ShaderNodeTexNoise")
        feed(node.inputs["Vector"], at)
        node.inputs["Scale"].default_value, node.inputs["Detail"].default_value, node.inputs["Roughness"].default_value = 1, detail, rough
        return node.outputs[0]

    def picture(asset, word, metres, at):
        folder = f"{root}/{asset}/textures/"
        img = bpy.data.images.load(folder + next(f for f in os.listdir(folder) if word in f), check_existing=True)
        if word == "_disp_":
            img.colorspace_settings.name = "Non-Color"
        size, tex = nodes.new("ShaderNodeMapping"), nodes.new("ShaderNodeTexImage")
        size.inputs["Scale"].default_value = (1 / metres,) * 3
        size.inputs["Location"].default_value = (metres % 1.7, metres % 2.3, metres % 0.9)
        size.inputs["Rotation"].default_value = (0, 0, metres % 1.1)
        tex.image, tex.projection, tex.projection_blend = img, "BOX", 0.25
        link(at, size.inputs[0])
        link(size.outputs[0], tex.inputs[0])
        if word == "_disp_":
            return tex.outputs[0]
        px = np.empty(img.size[0] * img.size[1] * 4, "f4")
        img.pixels.foreach_get(px)
        px = px.reshape(-1, 4)[::97, :3]
        mean = np.where(px <= 0.04045, px / 12.92, ((px + 0.055) / 1.055) ** 2.4).mean(0)
        return times(tex.outputs[0], tuple(1 / mean))

    warp = nodes.new("ShaderNodeTexNoise")
    warp.inputs["Scale"].default_value, warp.inputs["Detail"].default_value = 0.012, 1
    link(where, warp.inputs["Vector"])
    push = nodes.new("ShaderNodeVectorMath")
    push.operation = "MULTIPLY_ADD"
    push.inputs[1].default_value = (22, 22, 22)
    link(warp.outputs["Color"], push.inputs[0])
    link(where, push.inputs[2])
    at = push.outputs[0]

    size, steep = value("size"), value("steep")
    beyond = do("SUBTRACT", size, 1.0)
    skins, reliefs = [], []
    for three, tall in ((cliffs, 0.05), (grounds, stony)):
        skins.append(mix(mix(picture(three[0][0], "_diff_", three[0][1], at), picture(three[1][0], "_diff_", three[1][1], at), size),
                         picture(three[2][0], "_diff_", three[2][1], at), beyond))
        # the relief, in metres: a cliff's is about a twentieth of its width, open ground's far less
        reliefs.append(mix(mix(times(picture(three[0][0], "_disp_", three[0][1], at), (three[0][1] * tall,) * 3), times(picture(three[1][0], "_disp_", three[1][1], at), (three[1][1] * tall,) * 3), size),
                           times(picture(three[2][0], "_disp_", three[2][1], at), (three[2][1] * tall,) * 3), beyond))
    plain = nodes.new("ShaderNodeRGBToBW")  # open ground: the scan's light and dark only, its colours are of another land
    link(skins[1], plain.inputs[0])
    skin = mix(mix((1, 1, 1, 1), plain.outputs[0], calm), mix((1, 1, 1, 1), skins[0], rich), steep)

    # thin layers: lines of harder and softer sand, following each bed's own slant
    lay = value("lay")
    thin = nodes.new("ShaderNodeCombineXYZ")
    link(do("MULTIPLY", lay, 1.0), thin.inputs[2])
    slow = times(where, (0.012, 0.012, 0.0))
    add = nodes.new("ShaderNodeVectorMath")
    link(thin.outputs[0], add.inputs[0])
    link(slow, add.inputs[1])
    fine_lines, wide_lines = cloud(times(add.outputs[0], (1, 1, 0.85)), 5, 0.72), cloud(times(add.outputs[0], (1, 1, 0.11)), 3, 0.6)
    lines = do("ADD", do("MULTIPLY", fine_lines, 0.6), do("MULTIPLY", wide_lines, 0.4))
    banded = do("ADD", 1.0, do("MULTIPLY", do("SUBTRACT", lines, 0.5), do("MULTIPLY", do("ADD", steep, 0.25), 1.9 * layers)))
    colour = mix(mix(skin, value("tint", "Vector"), 1.0, "MULTIPLY"), banded, 1.0, "MULTIPLY")

    # varnish: thin and thick curtains, each beginning at some ledge, only on faces, and only on some of them
    curtain = cloud(times(where, (1 / drip[0], 1 / drip[0], 1 / drip[1])), 4, 0.62)
    broad = cloud(times(where, (0.12 / drip[0], 0.12 / drip[0], 0.5 / drip[1])), 3, 0.55)
    patch = cloud(times(where, (0.010, 0.010, 0.014)), 3, 0.55)
    dark = do("MULTIPLY", ramp(do("ADD", do("MULTIPLY", curtain, 0.38), do("MULTIPLY", broad, 0.62)), 0.45, 0.55), do("MULTIPLY", ramp(patch, 0.36, 0.54), ramp(steep, 0.35, 0.95)))
    colour = mix(colour, mix(colour, (*varnish, 1), 1.0, "MULTIPLY"), do("MULTIPLY", dark, stain))
    # where a slab has come away the stone is fresh and pale
    fresh = do("MULTIPLY", ramp(cloud(times(where, (0.022, 0.022, 0.03)), 2, 0.5), 0.60, 0.68), do("SUBTRACT", steep, dark))
    colour = mix(colour, mix(colour, (1.28, 1.36, 1.42, 1), 1.0, "MULTIPLY"), do("MULTIPLY", fresh, 0.7))
    link(colour, body.inputs["Base Color"])

    relief = nodes.new("ShaderNodeBump")
    relief.inputs["Strength"].default_value, relief.inputs["Distance"].default_value = 1.0, bump
    height = do("ADD", mix(reliefs[1], reliefs[0], steep), do("MULTIPLY", lines, do("MULTIPLY", steep, 1.4 * layers)))
    link(height, relief.inputs["Height"])
    link(relief.outputs[0], body.inputs["Normal"])
    body.inputs["Roughness"].default_value = 0.92
    body.inputs["Specular IOR Level"].default_value = 0.12
    return mat


def layered(objects, slant=(22, 8), much=1.0):
    """The thin slanting layers of the canyon's own sandstone, laid through a scanned rock."""
    import bpy

    for m in {m for o in objects for m in o.data.materials if m}:
        tree = m.node_tree
        body = next((n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not body or "layered" in m:
            continue
        m["layered"] = 1
        new, link = tree.nodes.new, tree.links.new
        where, turn, wave = new("ShaderNodeNewGeometry"), new("ShaderNodeMapping"), new("ShaderNodeTexNoise")
        turn.vector_type = "TEXTURE"
        turn.inputs["Rotation"].default_value = [math.radians(v) for v in (*slant, 0)]
        turn.inputs["Scale"].default_value = (9.0, 9.0, 0.22)
        wave.inputs["Scale"].default_value, wave.inputs["Detail"].default_value, wave.inputs["Roughness"].default_value = 1, 5, 0.7
        link(where.outputs["Position"], turn.inputs[0])
        link(turn.outputs[0], wave.inputs["Vector"])
        shade, dye, bump = new("ShaderNodeMapRange"), new("ShaderNodeVectorMath"), new("ShaderNodeBump")
        shade.inputs[1].default_value, shade.inputs[2].default_value = 0.3, 0.7
        shade.inputs[3].default_value, shade.inputs[4].default_value = 1 - 0.38 * much, 1 + 0.28 * much
        link(wave.outputs[0], shade.inputs[0])
        dye.operation = "SCALE"
        link(body.inputs["Base Color"].links[0].from_socket, dye.inputs[0])
        link(shade.outputs[0], dye.inputs["Scale"])
        link(dye.outputs[0], body.inputs["Base Color"])
        if body.inputs["Normal"].links:
            link(body.inputs["Normal"].links[0].from_socket, bump.inputs["Normal"])
        bump.inputs["Distance"].default_value = 0.22 * much
        link(wave.outputs[0], bump.inputs["Height"])
        link(bump.outputs[0], body.inputs["Normal"])
    return objects


def upright(objects):
    """A scan's layers stood on end, for rock that rain has fluted from top to foot. Its front stays the front."""
    for o in objects:
        v = np.empty(len(o.data.vertices) * 3, "f4")
        o.data.vertices.foreach_get("co", v)
        v = v.reshape(-1, 3)
        o.data.vertices.foreach_set("co", np.stack([-v[:, 2], v[:, 1], v[:, 0]], -1).ravel())
        if o.data.has_custom_normals:
            o.data.attributes.remove(o.data.attributes["custom_normal"])
        o.data.update()
    return objects


def fewer(objects, most):
    """Scans to be laid by the hundred, far from the eye: no more than `most` faces in each, or memory runs out."""
    import bpy

    for o in objects:
        if (many := len(o.data.polygons)) <= most:
            continue
        less = o.modifiers.new("fewer", "DECIMATE")
        less.ratio = most / many
        bpy.context.scene.collection.objects.link(o)  # only what stands in the scene is worked out
        o.data = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear()
        bpy.context.scene.collection.objects.unlink(o)
    return objects


def stained(objects, drip=(0.5, 7.0), much=0.7, tone=(0.34, 0.30, 0.29), damp=None):
    """Dark curtains run down a scanned rock, and, below `damp` metres, the wet foot of it."""
    import bpy

    for m in {m for o in objects for m in o.data.materials if m}:
        tree = m.node_tree
        body = next((n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not body or not body.inputs["Base Color"].links or "stained" in m:
            continue
        m["stained"] = 1
        new, link = tree.nodes.new, tree.links.new
        where, long, dark = new("ShaderNodeNewGeometry"), new("ShaderNodeVectorMath"), new("ShaderNodeTexNoise")
        long.operation = "MULTIPLY"
        long.inputs[1].default_value = (1 / drip[0], 1 / drip[0], 1 / drip[1])
        dark.inputs["Scale"].default_value, dark.inputs["Detail"].default_value, dark.inputs["Roughness"].default_value = 1, 5, 0.62
        link(where.outputs["Position"], long.inputs[0])
        link(long.outputs[0], dark.inputs["Vector"])
        area, some = new("ShaderNodeTexNoise"), new("ShaderNodeMapRange")
        area.inputs["Scale"].default_value, area.inputs["Detail"].default_value = 0.9 / drip[1], 3
        link(where.outputs["Position"], area.inputs["Vector"])
        some.inputs[1].default_value, some.inputs[2].default_value = 0.40, 0.60
        link(area.outputs[0], some.inputs[0])
        how, both, mix, dyed = new("ShaderNodeMapRange"), new("ShaderNodeMath"), new("ShaderNodeMix"), new("ShaderNodeVectorMath")
        how.interpolation_type = "SMOOTHSTEP"
        how.inputs[1].default_value, how.inputs[2].default_value, how.inputs[4].default_value = 0.46, 0.60, much
        link(dark.outputs[0], how.inputs[0])
        both.operation = "MULTIPLY"
        link(how.outputs[0], both.inputs[0])
        link(some.outputs[0], both.inputs[1])
        amount = both.outputs[0]
        if damp is not None:
            split, low, most = new("ShaderNodeSeparateXYZ"), new("ShaderNodeMapRange"), new("ShaderNodeMath")
            link(where.outputs["Position"], split.inputs[0])
            link(split.outputs["Z"], low.inputs[0])
            low.inputs[1].default_value, low.inputs[2].default_value = damp, damp * 2.5
            low.inputs[3].default_value, low.inputs[4].default_value = 0.75, 0
            most.operation = "MAXIMUM"
            link(amount, most.inputs[0])
            link(low.outputs[0], most.inputs[1])
            amount = most.outputs[0]
        source = body.inputs["Base Color"].links[0].from_socket
        dyed.operation = "MULTIPLY"
        dyed.inputs[1].default_value = tone
        link(source, dyed.inputs[0])
        mix.data_type = "RGBA"
        link(amount, mix.inputs[0])
        link(source, mix.inputs[6])
        link(dyed.outputs[0], mix.inputs[7])
        link(mix.outputs[2], body.inputs["Base Color"])
    return objects


def shadow(ground, shown, wide, end, behind=6000, lower=6, cell=25.0):
    """The land that the picture does not show, plain: it casts its shadows all the same. None of it stands where
    `shown` (the land above) does, or its rough edges would throw shadows of their own there."""
    p = np.empty(len(shown.data.vertices) * 3, "f4")
    shown.data.vertices.foreach_get("co", p)
    p = p.reshape(-1, 3)
    p = p[np.hypot(p[:, 0], p[:, 1]) < end]
    n = int(2 * (end + behind + wide) / cell)
    grid = np.zeros((n, n), bool)
    grid[(p[:, 1] / cell + n / 2).astype(int) % n, (p[:, 0] / cell + n / 2).astype(int) % n] = True
    grid = maximum_filter(grid, 3)
    x, y = np.meshgrid(np.linspace(-1, 1, 900), np.concatenate([np.linspace(-behind, 0, 250), np.geomspace(30, end, 900)]))
    x = x * (wide + np.maximum(y, 0))
    z = ground(x, y) - np.maximum(lower, 0.006 * np.hypot(x, y))
    free = ~grid[(y / cell + n / 2).astype(int) % n, (x / cell + n / 2).astype(int) % n]
    free &= np.hypot(x, y) > 40
    # a face is kept if any corner is: take one more row of corners away
    o = canyon.shell("shadow", np.stack([x, y, z], -1).astype("f4"), ~maximum_filter(~free, 3))
    o.visible_camera = o.visible_diffuse = o.visible_glossy = False


def only(crop):
    """Renders a part of the picture only, to try things: "left,right,bottom,top", each 0 to 1. NOISE=0.03 in the
    environment stops sooner where the picture is calm already, with fewer bounces of light."""
    import bpy

    if "NOISE" in os.environ:

        def sooner(scene, *_):
            c = scene.cycles
            c.adaptive_threshold, c.max_bounces, c.diffuse_bounces = float(os.environ["NOISE"]), 4, 2

        bpy.app.handlers.render_init.append(sooner)

    if crop:
        r = bpy.context.scene.render
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, crop.split(","))
        r.use_border = r.use_crop_to_border = True


def vary(objects, tone=(1, 1, 1), spread=0.5, dry=(0.75, 0.62, 0.42), share=0.4):
    """Plants of one model, no two the same: lighter, darker, and some of them dry."""
    import bpy

    for m in {m for o in objects for m in o.data.materials if m}:
        tree = m.node_tree
        body = next((n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not body or not body.inputs["Base Color"].links or "varied" in m:
            continue
        m["varied"] = 1
        new, link = tree.nodes.new, tree.links.new
        source, one = body.inputs["Base Color"].links[0].from_socket, new("ShaderNodeObjectInfo")
        span, some = new("ShaderNodeMapRange"), new("ShaderNodeMapRange")
        scramble = new("ShaderNodeMath")
        scramble.operation = "FRACT"
        by = new("ShaderNodeMath")
        by.operation = "MULTIPLY"
        by.inputs[1].default_value = 17.3
        link(one.outputs["Random"], by.inputs[0])
        link(by.outputs[0], scramble.inputs[0])
        link(one.outputs["Random"], span.inputs[0])
        span.inputs[3].default_value, span.inputs[4].default_value = 1 - spread, 1 + spread * 0.6
        link(scramble.outputs[0], some.inputs[0])
        some.inputs[1].default_value, some.inputs[2].default_value = 1 - share, 1 - share * 0.5
        gray, mix, mult = new("ShaderNodeRGBToBW"), new("ShaderNodeMix"), new("ShaderNodeVectorMath")
        link(source, gray.inputs[0])
        straw = new("ShaderNodeVectorMath")
        straw.operation = "SCALE"
        straw.inputs[0].default_value = tuple(v * 1.6 for v in dry)
        link(gray.outputs[0], straw.inputs["Scale"])
        mix.data_type = "RGBA"
        link(some.outputs[0], mix.inputs[0])
        link(source, mix.inputs[6])
        link(straw.outputs[0], mix.inputs[7])
        mult.operation = "MULTIPLY"
        mult.inputs[1].default_value = tone
        link(mix.outputs[2], mult.inputs[0])
        last = new("ShaderNodeVectorMath")
        last.operation = "SCALE"
        link(mult.outputs[0], last.inputs[0])
        link(span.outputs[0], last.inputs["Scale"])
        link(last.outputs[0], body.inputs["Base Color"])
    return objects
