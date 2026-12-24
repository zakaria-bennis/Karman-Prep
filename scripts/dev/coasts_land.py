"""Land for every coast (coast, white-beach, ...): cliffs built of scanned ones along a line, grassy land behind them,
a bed under the water, plants. Used by the coast scenes, with coasts_water.py for the sea.

World: metres, x right, y ahead of the camera, z up, the water at 0.
"""
import math
import os

import bpy
import numpy as np
import scene_kit as kit
from scipy.ndimage import gaussian_filter, map_coordinates

rng = np.random.default_rng(21)
SCANS, SIDES = {}, {}
LONG = {"coastal_cliff_01": 92, "coastal_cliff_02": 41, "coastal_cliff_04": 87}


def sides(o):
    """A scanned cliff is an open shell with thin edges. This closes it: its back edge
    goes on as a grassy slope falling away inland."""
    m = o.data
    n = len(m.loops)
    ends = np.empty(len(m.edges) * 2, "i4")
    m.edges.foreach_get("vertices", ends)
    used = np.empty(n, "i4")
    m.loops.foreach_get("edge_index", used)
    ends = ends.reshape(-1, 2)[np.bincount(used, minlength=len(m.edges)) == 1]
    p = np.empty(len(m.vertices) * 3, "f4")
    m.vertices.foreach_get("co", p)
    p = p.reshape(-1, 3)
    ends = ends[(p[ends][:, :, 2].min(1) > 0.6) & (p[ends][:, :, 1].min(1) > 0.3)]
    own, ends = np.unique(ends, return_inverse=True)
    ends = ends.reshape(-1, 2)
    p, count = p[own].astype(float), len(own)
    share = np.bincount(ends.ravel(), minlength=count)[:, None] + 1.0

    def smoother(q, times):
        for _ in range(times):  # each point goes to the middle of its neighbours along the edge
            add = q.copy()
            np.add.at(add, ends[:, 0], q[ends[:, 1]])
            np.add.at(add, ends[:, 1], q[ends[:, 0]])
            q = add / share
        return q

    verts, faces, line, levels = [p], [], p, np.linspace(0, 1, 22) ** 1.2
    for k, t in enumerate(levels[1:], 1):
        line = smoother(line, 12)
        d = line.copy()
        fall = (line[:, 2] + 1.0) * t
        back = np.clip((line[:, 1] + 1.0) / 2.5, 0, 1)
        d[:, 1] += back * fall * 1.25
        d[:, 0] += np.sign(line[:, 0]) * (1 - back) * fall * 0.15
        d[:, 2] -= fall
        rough = min(1, t * 8) * 0.8
        d[:, 0] += rough * (roll(d[:, 1], d[:, 2], 9) * 0.5 + roll(d[:, 1], d[:, 2], 31))
        d[:, 1] += rough * 0.6 * roll(d[:, 0], d[:, 2], 23)
        verts.append(d)
        i, j = ends[:, 0] + (k - 1) * count, ends[:, 1] + (k - 1) * count
        faces.append(np.stack([i, j, j + count, i + count], -1))
    skirt = kit.mesh(o.name + " sides", np.concatenate(verts), np.concatenate(faces))
    bpy.context.scene.collection.objects.unlink(skirt)
    skirt.data.shade_smooth()
    skirt.data.materials.append(turf("sides"))
    return skirt


def put(asset, x, y, turn, size=1.0, z=0.0, flip=False, lean=0.0, tall=1.0):
    """A scan, its foot at the water. `turn`: 0 faces the camera, negative turns it to face left."""
    if asset not in SCANS:
        SCANS[asset] = kit.grab(asset, [f"{asset}_LOD0"])[0]
        SIDES[asset] = sides(SCANS[asset]) if asset == "coastal_cliff_02" else None
    if SIDES[asset]:
        place(SIDES[asset].copy(), x, y, turn, size, z, flip, lean, tall)["not_rock"] = True
    return place(SCANS[asset].copy(), x, y, turn, size, z, flip, lean, tall)


def place(o, x, y, turn, size, z, flip, lean, tall):
    o.location = (x, y, z)
    o.rotation_mode = "XYZ"
    o.rotation_euler = (lean, 0, math.radians(turn))
    o.scale = (-size if flip else size, size, size * tall)
    bpy.context.scene.collection.objects.link(o)
    return o


def cliffs(line, order, size, sink=0.6, wander=4.0, talls=(1.0,)):
    """Scanned cliffs end to end along a line of points (n x 2, the sea on the left of its direction), and a second row
    set back behind the joints. Returns the line they really stand on."""
    line = np.asarray(line, float)
    arc = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(line, axis=0).T))])
    where = lambda q: np.array([np.interp(q, arc, line[:, k]) for k in (0, 1)])
    at, n, ends = 0.0, 0, [where(0)]
    while at < arc[-1]:
        asset = order(at) if callable(order) else order[n % len(order)]
        grow = size * rng.uniform(0.86, 1.18)
        wide = LONG[asset] * grow * 0.84
        a, b = where(at), where(min(at + wide, arc[-1]))
        way = (b - a) / max(np.hypot(*(b - a)), 1e-6)
        inland = np.array([way[1], -way[0]])
        turn = math.degrees(math.atan2(way[1], way[0])) + 180
        put(asset, *((a + b) / 2), turn + rng.normal(0, wander), grow, -sink * grow * rng.uniform(0.5, 1.2), tall=talls[n % len(talls)])  # its high end away from the camera
        behind = b + inland * 3.2 * grow
        put("coastal_cliff_02", *behind, turn + rng.normal(0, wander), grow * 1.12, -sink * grow)
        at, n = at + np.hypot(*(b - a)) + 1e-3, n + 1
        ends.append(b)
    return np.array(ends)


def joined(clouds, hill, east, north, south=30.0, cell=1.6, above=14.0, slope=0.8, hide=0.35):
    """The land behind cliffs on the right: it runs just under every scan's own top, closes every gap between them,
    and goes on inland as `hill(x, y, distance from the edge)`. Returns x, y, z for a sheet."""
    from scipy.ndimage import distance_transform_edt, gaussian_filter1d, grey_dilation

    west = min(float(p[:, 0].min()) for p in clouds if len(p)) - 5
    shape = (int((north - south) / cell), int((east - west) / cell))
    top = np.full(shape, -99.0, "f4")
    for p in clouds:
        p = p[p[:, 2] > above]
        r, c = ((p[:, 1] - south) / cell).astype(int), ((p[:, 0] - west) / cell).astype(int)
        ok = (r >= 0) & (c >= 0) & (r < shape[0]) & (c < shape[1])
        np.maximum.at(top, (r[ok], c[ok]), p[ok, 2])
    there = top > above
    edge = np.where(there.any(1), there.argmax(1), np.nan)
    rows = np.arange(shape[0])
    edge = np.interp(rows, rows[~np.isnan(edge)], edge[~np.isnan(edge)])
    edge = np.maximum(gaussian_filter1d(edge, 1.5), edge) + 8 / cell
    inland = np.arange(shape[1])[None] >= edge[:, None]
    n = int(40 / cell)
    j, i = np.mgrid[-n : n + 1, -n : n + 1]
    lifted = grey_dilation(top, structure=-np.hypot(i, j) * cell * slope)
    x, y = np.meshgrid(west + (np.arange(shape[1]) + 0.5) * cell, south + (rows + 0.5) * cell)
    away = distance_transform_edt(inland) * cell
    z = np.maximum(np.where(there, top, lifted) - hide, hill(x, y, away))
    # near the edge it may never stand above the rock in front of it
    z = np.where(away < 12, np.minimum(z, np.where(there, top - hide, 99)), z)
    return x, y, np.where(inland, z, np.nan)  # nothing in front of the edge


def points(low=-0.6):
    """Every scan's own points above `low`, for finding where the water meets rock."""
    out = []
    for o in bpy.context.scene.objects:
        if o.type != "MESH" or o.get("not_rock"):
            continue
        p = np.empty(len(o.data.vertices) * 3, "f4")
        o.data.vertices.foreach_get("co", p)
        p = p.reshape(-1, 3) * np.array(o.scale) @ np.array(o.rotation_euler.to_matrix()).T + np.array(o.location)
        out.append(p[p[:, 2] > low].astype("f4"))
    return out


def sheet(name, x, y, z, **fields):
    """A surface from a grid of points, with numbers on every point for its material."""
    m = bpy.data.meshes.new(name)
    i = np.arange(x.size).reshape(x.shape)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    faces = faces[~np.isnan(np.ravel(z)[faces]).any(1)]
    m.vertices.add(x.size)
    m.vertices.foreach_set("co", np.stack([x, y, np.nan_to_num(z)], -1).astype("f4").ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
    for key, values in fields.items():
        m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.asarray(values).astype("f4").ravel())
    m.update(calc_edges=True)
    m.shade_smooth()
    o = bpy.data.objects.new(name, m)
    o["not_rock"] = True
    bpy.context.scene.collection.objects.link(o)
    return o


class Paint:
    """A material, one node at a time."""

    def __init__(self, name, material=None, dots=0):
        """`dots`: how many across its scans need be, for things far away; 0 leaves them as they are."""
        self.dots = dots
        self.m = material or bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree

    def node(self, kind, *into, **settings):
        n = self.t.nodes.new("ShaderNode" + kind)
        for k, v in settings.items():
            setattr(n, k, v)
        for k, v in enumerate(into):
            self.put(v, n.inputs[k])
        return n

    def put(self, v, socket):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, socket)
        elif v is not None:
            socket.default_value = v

    def sum(self, op, *v):
        return self.node("Math", *v, operation=op).outputs[0]

    def mix(self, f, a, b, how="MIX"):
        n = self.node("Mix", data_type="RGBA", blend_type=how)
        for v, key in ((f, 0), (a, 6), (b, 7)):
            self.put(v if not isinstance(v, tuple) or len(v) == 4 else (*v, 1), n.inputs[key])
        return n.outputs[2]

    def ramp(self, v, low, high, a=0.0, b=1.0):
        n = self.node("MapRange", v, low, high, a, b, interpolation_type="SMOOTHSTEP")
        return n.outputs[0]

    def number(self, key):
        return self.node("Attribute", attribute_name=key).outputs["Fac"]

    def height(self):
        return self.node("SeparateXYZ", self.node("NewGeometry").outputs["Position"]).outputs[2]

    def tone(self, colour, saturation=1.0, value=1.0, hue=0.5):
        n = self.node("HueSaturation")
        for key, v in (("Hue", hue), ("Saturation", saturation), ("Value", value), ("Color", colour)):
            self.put(v, n.inputs[key])
        return n.outputs[0]

    def scan(self, asset, what, metres, turn=0.0, box=False):
        """A scanned picture laid over the world, `metres` wide: seen from above, or from every side with `box`."""
        folder = f"{kit.ASSETS}/{asset}/textures"
        img = bpy.data.images.load(f"{folder}/{next(f for f in sorted(os.listdir(folder)) if f'_{what}' in f)}", check_existing=True)
        if what != "diff":
            img.colorspace_settings.name = "Non-Color"
        if self.dots and img.size[0] > self.dots:
            img.scale(self.dots, self.dots)
        place = self.node("Mapping", self.node("NewGeometry").outputs["Position"])
        place.inputs["Rotation"].default_value = (0, 0, turn)
        place.inputs["Scale"].default_value = (1 / metres,) * 3
        n = self.node("TexImage", place.outputs[0], image=img)
        if box:
            n.projection, n.projection_blend = "BOX", 0.3
        return n.outputs[0]

    @property
    def body(self):
        return next(n for n in self.t.nodes if n.type == "BSDF_PRINCIPLED")

    def bump(self, height, metres, strength=0.8):
        n = self.node("Bump")
        n.inputs["Distance"].default_value, n.inputs["Strength"].default_value = metres, strength
        self.put(height, n.inputs["Height"])
        self.put(n.outputs[0], self.body.inputs["Normal"])

    def finish(self, colour, rough=0.9):
        self.put(colour, self.body.inputs["Base Color"])
        self.put(rough, self.body.inputs["Roughness"])
        return self.m


def grass_edge(edge, top, west, east, apart=0.075, size=(0.9, 1.7), deep=7.0):
    """The clifftop the camera stands on: scanned grass, thick, up to a line `edge(x)` ahead; `top(x, y)` its height."""
    x, y = np.meshgrid(np.linspace(west, east, 160), np.linspace(0, 1, 90))
    y = edge(x) - (1 - y) * deep
    z = top(x, y) - 2.5 * np.clip((y - edge(x) + 0.5) / 0.5, 0, 1) ** 2
    o = sheet("near ground", x, y, z)
    p = Paint("near ground")
    o.data.materials.append(p.finish(p.tone(p.scan("aerial_grass_rock", "diff", 6, 0.3), 1.0, 0.45)))
    n = int((east - west) * deep / apart**2)
    q = np.stack([rng.uniform(west, east, n), rng.uniform(0, 1, n)], -1)
    q[:, 1] = edge(q[:, 0]) - 0.05 - q[:, 1] * (deep - 0.1)
    q = q[q[:, 1] > 1.6]
    blades = kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("large_a", "large_b", "large_c", "mid_a", "mid_b", "mid_c", "tall_a", "tall_b", "tall_c")])
    blades += kit.grab("grass_medium_02", [f"grass_medium_02_{k}" for k in "bcde"])
    clump = np.clip(1 + 0.25 * roll(q[:, 0], q[:, 1], 9), 0.5, 1.6)
    at = kit.scatter("grass", blades, np.stack([q[:, 0], q[:, 1], top(q[:, 0], q[:, 1]) - 0.03], -1), rng.uniform(*size, len(q)) * clump, [3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1], 0.18)
    at["not_rock"] = True


def cracked(material, wide=26.0, strong=0.75):
    """Finer cracks and beds over a scan drawn larger than life, from a second scan laid across it: without them a
    tall cliff reads as a boulder."""
    p = Paint("", material)
    skin = p.body.inputs
    a, b = (p.scan("marble_cliff_05", "disp", wide * k, 0.3 + k, box=True) for k in (1.0, 0.31))
    colour = skin["Base Color"].links[0].from_socket
    depth = p.sum("ADD", p.sum("MULTIPLY", a, 0.6), p.sum("MULTIPLY", b, 0.4))
    colour = p.mix(strong, colour, p.mix(p.ramp(depth, 0.30, 0.62), (0.34, 0.32, 0.30), (1.10, 1.09, 1.07)), "MULTIPLY")
    p.put(colour, skin["Base Color"])
    n = p.node("Bump")
    n.inputs["Distance"].default_value, n.inputs["Strength"].default_value = wide * 0.035, strong
    p.put(depth, n.inputs["Height"])
    if skin["Normal"].links:
        p.put(skin["Normal"].links[0].from_socket, n.inputs["Normal"])
    p.put(n.outputs[0], skin["Normal"])


def rolling(size=512, sizes=(40, 17, 7, 3), fall=0.5, seed=4):
    """Soft uneven ground, repeating, about -2 to 2."""
    r, total = np.random.default_rng(seed), 0
    for k, s in enumerate(sizes):
        n = gaussian_filter(r.normal(size=(size, size)), s, mode="wrap")
        total = total + n / n.std() * fall**k
    return total / total.std()


ROLL = rolling()


def roll(x, y, metres):
    n = len(ROLL)
    return map_coordinates(ROLL, [np.asarray(y) / metres * n % n, np.asarray(x) / metres * n % n], order=1, mode="wrap")


def turf(name, dry=0.35, green=(0.50, 0.63, 0.40)):
    """Grass seen from a distance: a scan from the air at two sizes, tufts, and bare rock where it is steep."""
    p = Paint(name)
    near, wide = p.scan("aerial_grass_rock", "diff", 15, 0.3), p.scan("aerial_grass_rock", "diff", 47, 1.2)
    grass = p.mix(0.45, near, wide)
    patch = p.scan("aerial_grass_rock", "disp", 130, 0.8)
    grass = p.mix(p.ramp(patch, 0.35, 0.65, 0.0, dry * 1.6), grass, p.tone(grass, 0.75, 1.25, 0.47))
    bumps = p.sum("ADD", p.scan("aerial_grass_rock", "disp", 15, 0.3), p.sum("MULTIPLY", p.scan("aerial_grass_rock", "disp", 47, 1.2), 2.0))
    grass = p.mix(1.0, grass, green, "MULTIPLY")
    # where it is steep the grass lets go and the rock shows
    level = p.node("SeparateXYZ", p.node("NewGeometry").outputs["True Normal"]).outputs[2]
    level = p.sum("ADD", level, p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("aerial_grass_rock", "disp", 47, 1.2), 0.5), 0.5))
    stone = p.tone(p.scan("coast_land_rocks_01", "diff", 20, 0.5, box=True), 0.4, 0.8)
    grass = p.mix(p.ramp(level, 0.40, 0.58), stone, grass)
    p.bump(bumps, 0.9, 0.9)
    return p.finish(grass, 0.95)


def bed(away, height_of, west, east, south, north, name="coast_sand_rocks_02", metres=15, step=0.8):
    """What lies under the water, going down from the rock. `height_of(distance)` gives its depth below 0."""
    x, y = np.meshgrid(np.arange(west, east, step), np.arange(south, north, step))
    d = away(x.ravel(), y.ravel()).reshape(x.shape)
    z = height_of(d) + roll(x, y, 60) * 0.35 * np.clip(d / 8, 0, 1)
    o = sheet("bed", x, y, z)
    p = Paint("bed")
    stone = p.mix(0.4, p.scan(name, "diff", metres), p.scan(name, "diff", metres * 2.7, 1.1))
    o.data.materials.append(p.finish(stone))
    low = float(z.min()) - 0.05
    floor = kit.mesh("floor", [(-9000, -90, low), (9000, -90, low), (9000, 60000, low - 6), (-9000, 60000, low - 6)], [(0, 1, 2, 3)])
    floor["not_rock"] = True
    floor.data.materials.append(o.data.materials[0])
    return o


def sky(asset, left, high, power, sun_colour, strength, clip=30.0, colour=(1, 1, 1), more=1.0, filtered=1.0):
    """As kit.sky, for the large skies: it never holds a picture twice (an 8k sky read the plain way takes 4 GB). The
    photograph loses its own sun (`clip`; the lamp is the sun) and its colours move a little (`colour`, `more`). `filtered`: the gray filter
    a photographer slides over a bright sky, so that it and its mirror in the water get this share of their light."""
    scene = bpy.context.scene
    img = bpy.data.images.load(f"{kit.ASSETS}/{asset}/{asset}.hdr")
    w, h = img.size
    pix = np.empty(w * h * 4, "f4")
    img.pixels.foreach_get(pix)
    pix = pix.reshape(h, w, 4)
    column = int(pix[..., :3].sum(-1).argmax()) % w
    np.minimum(pix, clip, out=pix)
    for rows in np.array_split(np.arange(h), 16):
        part = pix[rows[0] : rows[-1] + 1, :, :3]
        grey = part.mean(-1, keepdims=True)
        part[...] = np.maximum(grey + (part - grey) * more, 0) * np.array(colour, "f4")
    img.pixels.foreach_set(pix.ravel())
    del pix
    bearing, turn = (column + 0.5) / w * math.tau - math.pi, math.radians(left)
    world = bpy.data.worlds.new("sky")
    scene.world = world
    world.use_nodes = True
    nodes, link = world.node_tree.nodes, world.node_tree.links.new
    photo, place_, where = (nodes.new("ShaderNode" + k) for k in ("TexEnvironment", "Mapping", "TexCoord"))
    photo.image = img
    link(where.outputs["Generated"], place_.inputs[0])
    link(place_.outputs[0], photo.inputs[0])
    link(photo.outputs[0], nodes["Background"].inputs[0])
    ray, seen, how = (nodes.new("ShaderNode" + k) for k in ("LightPath", "Math", "MapRange"))
    seen.operation = "MAXIMUM"
    link(ray.outputs["Is Camera Ray"], seen.inputs[0])
    link(ray.outputs["Is Glossy Ray"], seen.inputs[1])
    link(seen.outputs[0], how.inputs["Value"])
    how.inputs["To Min"].default_value, how.inputs["To Max"].default_value = strength, strength * filtered
    link(how.outputs[0], nodes["Background"].inputs[1])
    place_.inputs["Rotation"].default_value = (0, 0, -bearing - (math.pi / 2 + turn))
    world.cycles_visibility.transmission = False  # no sky seen through a wave from behind
    scene.cycles.sample_clamp_indirect = 4
    lamp = bpy.data.lights.new("sun", "SUN")
    lamp.energy, lamp.angle, lamp.color = power, 0.012, sun_colour
    o = bpy.data.objects.new("sun", lamp)
    o.rotation_euler = (math.radians(90 - high), 0, turn + math.pi)
    scene.collection.objects.link(o)


def graze(left, high, power, colour):
    """A second light on the land alone: the glow of the whole bright side of the sky, which the water does not mirror."""
    lamp = bpy.data.lights.new("graze", "SUN")
    lamp.energy, lamp.angle, lamp.color = power, 0.25, colour
    o = bpy.data.objects.new("graze", lamp)
    o.rotation_euler = (math.radians(90 - high), 0, math.radians(left) + math.pi)
    o.visible_glossy = o.visible_transmission = False
    bpy.context.scene.collection.objects.link(o)


def sun(left, high, power=None):
    o = bpy.data.objects["sun"]
    o.rotation_euler = (math.radians(90 - high), 0, math.radians(left) + math.pi)
    if power is not None:
        o.data.energy = power


def stars(latitude, facing, hour, moonlit=0.045, left=100, high=30, power=1.0):
    """Lights the place, and what its water mirrors, with the very night plate.py lays behind the land: give it the
    same PLACE_STARS (its `moon` is minus `left`). The lamp is the moon, `left` degrees left of straight ahead."""
    import camera
    import cv2

    size, wide = 1536, 6144
    lon, lat = np.meshgrid((np.arange(wide) + 0.5) / wide * math.tau - math.pi, (np.arange(wide // 4) + 0.5) / wide * math.tau)
    x, y, z = np.sin(lon) * np.cos(lat), np.cos(lon) * np.cos(lat), np.sin(lat)
    above = np.zeros((*x.shape, 3), "f4")
    for turn, pitch in ((0, 0), (90, 0), (180, 0), (270, 0), (0, 90)):  # five sides of a box, then one round picture
        c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        right, ahead, up = x * c - y * s, x * s + y * c, z
        if pitch:
            right, ahead, up = x, z, -y
        mine = (ahead > 0) & (np.abs(right) <= ahead * 1.001) & (np.abs(up) <= ahead * 1.001)
        view = camera.night_sky(size, size, pitch, 45, latitude, facing + turn, hour, moonlit, -left - turn)
        at = [((v / np.maximum(ahead, 1e-3) + 1) / 2 * size - 0.5).astype("f4") for v in (right, -up)]
        above[mine] = cv2.remap(view, *at, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[mine]
    pix = np.ones((wide // 2, wide, 4), "f4")
    pix[wide // 4 :, :, :3] = above
    pix[: wide // 4, :, :3] = above[0].mean(0) * 0.25  # no light from below but what the land gives back
    img = bpy.data.images.new("night", wide, wide // 2, float_buffer=True, is_data=True)
    img.pixels.foreach_set(pix.ravel())
    img.update()
    scene = bpy.context.scene
    world = bpy.data.worlds.new("sky")
    scene.world = world
    world.use_nodes = True
    nodes, link = world.node_tree.nodes, world.node_tree.links.new
    photo, place_, where = (nodes.new("ShaderNode" + k) for k in ("TexEnvironment", "Mapping", "TexCoord"))
    photo.image = img
    link(where.outputs["Generated"], place_.inputs[0])
    link(place_.outputs[0], photo.inputs[0])
    link(photo.outputs[0], nodes["Background"].inputs[0])
    place_.inputs["Rotation"].default_value = (0, 0, -math.pi / 2)
    lamp = bpy.data.lights.new("sun", "SUN")
    lamp.energy, lamp.angle, lamp.color = power, 0.009, (1, 1, 1)
    o = bpy.data.objects.new("sun", lamp)
    o.rotation_euler = (math.radians(90 - high), 0, math.radians(left) + math.pi)
    scene.collection.objects.link(o)


def photograph(out, width, height, samples, eye, pitch, half, night=False):
    """The finished picture; by night without its sky, which plate.py lays in from the photograph. CROP="left,right,
    bottom,top" (0 to 1) draws only that part, at the full picture's own fineness."""
    if os.environ.get("CROP"):
        r = bpy.context.scene.render
        r.use_border = r.use_crop_to_border = True
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, os.environ["CROP"].split(","))
    import gc

    # every scan taken out of its file brings its pictures again: one of each is enough, and small things need small ones
    first = {}
    for img in list(bpy.data.images):
        if img.source == "FILE" and img.filepath:
            key = (os.path.realpath(bpy.path.abspath(img.filepath)), img.colorspace_settings.name, tuple(img.size))
            if key in first:
                img.user_remap(first[key])
                bpy.data.images.remove(img)
            else:
                first[key] = img
                if any(k in key[0] for k in ("boulder", "bark_debris")) and img.size[0] > 512:
                    img.scale(512, 512)
    gc.collect()
    bpy.context.scene.cycles.debug_use_compact_bvh = True
    bpy.context.scene.cycles.denoising_quality = "BALANCED"  # at this size the best one needs 2 GB more
    kit.render(out, width, height, samples, eye, pitch, half, clear=night)


def dyed(things, *tint):
    """Copies of things in a colour of their own (heights-kit's recolour: how much colour, how bright, and a tint)."""
    import importlib

    some = [t.copy() for t in things]
    for t in some:
        t.data = t.data.copy()
        for k, m in enumerate(t.data.materials):
            t.data.materials[k] = m.copy()
    importlib.import_module("heights-kit").recolour(some, *tint)
    return some


def wood():
    """What a closed wood is made of: tall trees with fine leaves (20 m at size 1) in two greens, how often each stands in
    it, and what grows under them and at its edge (3 to 5 m), with how often, and a dead one."""
    tall = kit.grab("jacaranda_tree", ["jacaranda_tree_LOD1"])
    tall = dyed(tall, 0.62, 0.62, (0.92, 1.0, 0.80)) + dyed(tall, 0.55, 0.85, (1.06, 1.0, 0.72))
    small = [kit.grab(f"island_tree_0{k}", [f"island_tree_0{k}_LOD1"])[0] for k in (1, 2, 3)]
    broad = kit.grab("tree_small_02", ["tree_small_02_LOD1"])
    low = small + broad + dyed(small[:2], 0.75, 0.62, (0.92, 1.0, 0.95))
    return tall, [3, 2], low, [3, 2, 2, 3, 3, 2], dyed(small[:1], 0.25, 0.9, (1.0, 0.93, 0.85))
