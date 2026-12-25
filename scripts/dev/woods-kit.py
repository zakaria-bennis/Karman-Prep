"""What the five woods share (scripts/dev/<name>-scene.py for redwoods, autumn-wood, snow-pines, fern-gully and
moss-wood): scanned ground and bark laid over real relief, plants by the thousand on the ground, and air that light
falls through. It builds on scripts/dev/places/scene_kit.py: metres, x right, y ahead, z up, camera at (0, 0, eye).

Every surface is a Poly Haven scan: its colour, and its own measured relief, worked into the mesh.
"""
import math
import os
import sys

import bpy
import bmesh  # only there once bpy is
import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter, median_filter, minimum_filter
from scipy.sparse import bmat, coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402
import scene_kit as kit  # noqa: E402

rng = kit.rng


def scan(name, key):
    """The file of a scanned surface: diff (colour), disp (relief), rough."""
    folder = f"{kit.ASSETS}/{name}/textures"
    also = {"diff": ("_diff_", "_diffuse_", "_col_"), "disp": ("_disp_", "_height_")}.get(key, (f"_{key}_",))
    return f"{folder}/{next(f for f in sorted(os.listdir(folder)) if any(k in f for k in also))}"


_relief = {}


def relief(name, x, y, across, soft=0):
    """The scan's own height at x, y (metres), -0.5 to 0.5. `across` is how many metres the scan covers; `soft`
    leaves out what is finer than so many dots of it (the mesh cannot hold it: the material's own bumps do)."""
    if (name, soft) not in _relief:
        img = bpy.data.images.load(scan(name, "disp"))
        img.colorspace_settings.name = "Non-Color"
        w, h = img.size
        a = np.array(img.pixels[:], "f4").reshape(h, w, 4)[..., 0]
        low, high = np.percentile(a, [1, 99])
        a = np.clip((a - low) / (high - low), -0.1, 1.1) - 0.5
        _relief[name, soft] = gaussian_filter(a, soft, mode="wrap") if soft else a
    a = _relief[name, soft]
    return map_coordinates(a, [np.asarray(y) / across % 1 * a.shape[0], np.asarray(x) / across % 1 * a.shape[1]], order=1, mode="wrap")


def surface(name, across, value=1.0, saturation=1.0, tint=(1, 1, 1), bump=0.01, uv=False, snow=None, own=0.0):
    """A scanned surface as a material. `snow` (a scan's name) lies wherever it is flat enough. `own`: how much
    lighter or darker each thing that wears it may be, so that no two trunks are one tone."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    new, link, skin = t.nodes.new, t.links.new, t.nodes["Principled BSDF"]
    where, place = new("ShaderNodeTexCoord"), new("ShaderNodeMapping")
    place.inputs["Scale"].default_value = [1 / across] * 3
    link(where.outputs["UV" if uv else "Object"], place.inputs[0])

    def photo(which, key, plain=True):
        n = new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(scan(which, key), check_existing=True)
        if plain:
            n.image.colorspace_settings.name = "Non-Color"
        link(place.outputs[0], n.inputs[0])
        return n.outputs[0]

    grade, dye, bumps = new("ShaderNodeHueSaturation"), new("ShaderNodeMix"), new("ShaderNodeBump")
    grade.inputs["Value"].default_value, grade.inputs["Saturation"].default_value = value, saturation
    if own:
        each, tone = new("ShaderNodeObjectInfo"), new("ShaderNodeMapRange")
        tone.inputs[3].default_value, tone.inputs[4].default_value = value * (1 - own), value * (1 + own)
        link(each.outputs["Random"], tone.inputs[0])
        link(tone.outputs[0], grade.inputs["Value"])
    link(photo(name, "diff", False), grade.inputs["Color"])
    dye.data_type, dye.blend_type = "RGBA", "MULTIPLY"
    dye.inputs[0].default_value = 1
    a, b = [i for i in dye.inputs if i.type == "RGBA"][:2]
    b.default_value = (*tint, 1)
    link(grade.outputs[0], a)
    link(next(o for o in dye.outputs if o.type == "RGBA"), skin.inputs["Base Color"])
    link(photo(name, "disp"), bumps.inputs["Height"])
    bumps.inputs["Distance"].default_value = bump
    link(bumps.outputs[0], skin.inputs["Normal"])
    skin.inputs["Roughness"].default_value = 0.9
    skin.inputs["Specular IOR Level"].default_value = 0.15
    if snow:
        whiten(m, 0.55)
    return m


def whiten(material, above, soft=0.25, patch=0.35, white=(0.86, 0.89, 0.93), moss=None, toward=(0, 0, 1), cracks=None, foot=0.0):
    """Snow on whatever faces the sky: `above` is how flat (1 is level) a face must be to hold it. Or moss: `moss` is
    then a scan of it, whose own colour and relief it wears, tinted by `white`. `toward`: the way a face must look; the
    sky, or where the wind threw the snow from. `cracks`: a bark's scan, in whose furrows it lodges first; `foot`: metres
    up from the ground that it clings to all round, raggedly."""
    t = material.node_tree
    new, link = t.nodes.new, t.links.new
    out = next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL")
    before = out.inputs["Surface"].links[0].from_socket
    shape, up, ragged, add, much = new("ShaderNodeNewGeometry"), new("ShaderNodeVectorMath"), new("ShaderNodeTexNoise"), new("ShaderNodeMath"), new("ShaderNodeMapRange")
    ragged.inputs["Scale"].default_value = 3.1
    ragged.inputs["Detail"].default_value = 5
    link(shape.outputs["Position"], ragged.inputs["Vector"])
    up.operation, up.inputs[1].default_value = "DOT_PRODUCT", toward
    link(shape.outputs["Normal"], up.inputs[0])
    add.operation = "MULTIPLY_ADD"
    link(ragged.outputs[0], add.inputs[0])
    add.inputs[1].default_value = patch * 2
    link(up.outputs["Value"], add.inputs[2])
    much.inputs[1].default_value, much.inputs[2].default_value = above + patch - soft / 2, above + patch + soft / 2
    total = add.outputs[0]

    def more(socket, times, plus):
        nonlocal total
        n, sum_ = new("ShaderNodeMath"), new("ShaderNodeMath")
        n.operation, n.inputs[1].default_value, n.inputs[2].default_value = "MULTIPLY_ADD", times, plus
        link(socket, n.inputs[0])
        link(n.outputs[0], sum_.inputs[0])
        link(total, sum_.inputs[1])
        total = sum_.outputs[0]

    if cracks:
        furrow = new("ShaderNodeTexImage")
        furrow.image = bpy.data.images.load(scan(cracks, "disp"), check_existing=True)
        furrow.image.colorspace_settings.name = "Non-Color"
        source = next(n for n in t.nodes if n.type == "MAPPING")
        link(source.outputs[0], furrow.inputs[0])
        more(furrow.outputs[0], -1.6, 0.8)
    if foot:
        low, own = new("ShaderNodeSeparateXYZ"), new("ShaderNodeTexCoord")
        link(own.outputs["Object"], low.inputs[0])
        near = new("ShaderNodeMapRange")
        near.inputs[1].default_value, near.inputs[2].default_value, near.inputs[3].default_value, near.inputs[4].default_value = 0.0, foot, 1.5, 0.0
        link(low.outputs[2], near.inputs[0])
        more(near.outputs[0], 1.0, 0.0)
    link(total, much.inputs[0])
    cold, mix = new("ShaderNodeBsdfPrincipled"), new("ShaderNodeMixShader")
    cold.inputs["Base Color"].default_value = (*white, 1)
    cold.inputs["Roughness"].default_value = 0.6
    cold.inputs["Subsurface Weight"].default_value = 0
    # between the needles there is nothing to lie on: what is cut away stays cut away, or every spray is a white blade
    for n in t.nodes:
        if n.type == "BSDF_PRINCIPLED" and n is not cold and n.inputs["Alpha"].links:
            link(n.inputs["Alpha"].links[0].from_socket, cold.inputs["Alpha"])
        elif n.type == "MIX_SHADER" and n.inputs[0].links and n.inputs[1].links and n.inputs[1].links[0].from_node.type == "BSDF_TRANSPARENT":
            link(n.inputs[0].links[0].from_socket, cold.inputs["Alpha"])
    if moss:
        place, photo, rough = new("ShaderNodeMapping"), new("ShaderNodeTexImage"), new("ShaderNodeTexImage")
        dye, bumps = new("ShaderNodeMix"), new("ShaderNodeBump")
        place.inputs["Scale"].default_value = [1 / 1.3] * 3
        # each thing in its own space, as box projection takes its sides: in the world's, a turned rock is smeared
        link(new("ShaderNodeTexCoord").outputs["Object"], place.inputs[0])
        photo.image = bpy.data.images.load(scan(moss, "diff"), check_existing=True)
        rough.image = bpy.data.images.load(scan(moss, "disp"), check_existing=True)
        rough.image.colorspace_settings.name = "Non-Color"
        for n in (photo, rough):
            n.projection, n.projection_blend = "BOX", 0.4
            link(place.outputs[0], n.inputs[0])
        dye.data_type, dye.blend_type = "RGBA", "MULTIPLY"
        dye.inputs[0].default_value = 1
        a, b = [i for i in dye.inputs if i.type == "RGBA"][:2]
        b.default_value = (*white, 1)
        link(photo.outputs[0], a)
        link(next(o for o in dye.outputs if o.type == "RGBA"), cold.inputs["Base Color"])
        link(rough.outputs[0], bumps.inputs["Height"])
        bumps.inputs["Distance"].default_value = 0.05
        link(bumps.outputs[0], cold.inputs["Normal"])
        cold.inputs["Roughness"].default_value, cold.inputs["Specular IOR Level"].default_value = 1, 0.1
    link(much.outputs[0], mix.inputs[0])
    link(before, mix.inputs[1])
    link(cold.outputs[0], mix.inputs[2])
    link(mix.outputs[0], out.inputs["Surface"])


def ground(height, material, name, across, deep, far=140, near=0.8, spread=0.9, fine=(900, 900)):
    """The ground as one mesh, finest at the camera's feet, with the scan's own relief `deep` metres deep."""
    rows, cols = fine
    y = np.concatenate([np.linspace(-14, near, 40, endpoint=False), np.geomspace(near, far, rows)])
    u = np.linspace(-1, 1, cols)
    ahead, side = np.meshgrid(y, u, indexing="ij")
    x = side * (np.maximum(ahead, 0) * spread + 6)
    z = height(x, ahead) + relief(name, x, ahead, across) * deep
    i = np.arange(x.size).reshape(x.shape)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    o = quads(f"ground {name}", np.stack([x, ahead, z], -1).reshape(-1, 3), faces)
    o.data.materials.append(material)
    return o


def quads(name, verts, faces, uv=None):
    """A mesh of four-sided faces, made quickly, and smooth."""
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(verts))
    m.vertices.foreach_set("co", np.asarray(verts, "f4").ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    if uv is not None:
        m.uv_layers.new(name="UVMap").data.foreach_set("uv", np.asarray(uv, "f4").reshape(-1, 2)[faces.ravel()].ravel())
    m.update(calc_edges=True)
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    return o


def trunk(name, radius, high, bark, across, deep, foot=1.0, around=480, along=900, seed=0, hide=False, soft=5, path=None, taper=None, stretch=2.1, rise=0.75, gnarl=0.0):
    """A standing trunk in scanned bark, true to size: it flares to its roots, tapers, leans and is never quite
    round. `across` is how wide the bark scan is; `deep` its relief, in metres; `foot` how much the base spreads. `path(h)` gives its middle and `taper(h)` its share of
    `radius` at every height, for a whole tree (woods-trees.py). `stretch`: how much taller than it is the scan is drawn
    (a redwood's furrows are long; no other's are); `rise`: how high its foot reaches, in radii;
    `gnarl`: how much it bulges, twists and swells into burls, its furrows with it."""
    r = np.random.default_rng(seed + 11)
    a = np.linspace(0, math.tau, around + 1)
    h = np.concatenate([np.linspace(-0.6, 0, 20, endpoint=False), np.geomspace(0.02, high, along)])
    H, A = np.meshgrid(h, a, indexing="ij")
    lobes = sum(r.uniform(0.3, 1) / k * np.cos(k * A + r.uniform(0, 7) + 0.03 * k * H) for k in (2, 3, 5, 7, 11, 16))
    base = foot * np.exp(-np.maximum(H, 0) / (radius * rise))
    thin = taper(H) if taper else 1 - 0.55 * np.maximum(H, 0) / max(high, 60)
    wide = radius * thin * (1 + 0.055 * lobes + base * (0.45 + 0.22 * lobes))
    turns = max(1, round(math.tau * radius / across))  # the scan meets itself round the back
    # the furrows run on past the scan's own height and wander sideways, so that it never repeats in rings
    u, v = A / math.tau * turns * across + 0.16 * H + 0.05 * np.sin(H * 0.7 + seed), H / stretch + 0.09 * np.sin(A * 3 + seed) + seed * 0.37
    if gnarl:
        t = r.uniform(0, 7, 12)
        slow = np.sin(H * 0.31 + t[0] + 1.3 * np.sin(A + t[1])) * np.sin(2 * A + t[2] + 0.5 * np.sin(H * 0.22)) + 0.6 * np.sin(H * 0.9 + t[3] + np.sin(2 * A + t[4])) * np.sin(3 * A + t[5] - 0.25 * H)
        ribs = np.abs(np.sin(A * 4.5 + t[6] + 0.45 * np.sin(H * 0.5 + t[7]) + 0.10 * H)) ** 0.7 * np.exp(-np.maximum(H, 0) / (radius * 4))
        burls = sum(r.uniform(0.10, 0.26) * np.exp(-(((H - b) / (0.5 * s)) ** 2) - ((np.angle(np.exp(1j * (A - c))) * radius / (0.45 * s)) ** 2)) for b, c, s in zip(r.uniform(0.3, 9, 9), r.uniform(0, 6.3, 9), r.uniform(0.4, 1.3, 9)))
        wide = wide * (1 + gnarl * (0.075 * slow + 0.16 * (ribs - 0.5) * (H < radius * 14) + burls / radius * 0.8))
        u = u + gnarl * (0.09 * np.sin(H * 0.55 + t[8] + 0.8 * np.sin(A * 2 + t[9])) + 0.018 * np.sin(H * 2.1 + t[10] + 2 * np.sin(A * 3)) + 0.012 * H * np.sin(A + t[11]))
        v = v + gnarl * 0.03 * np.sin(A * 5 + 0.7 * H)
    wide = wide + relief(bark.name.split(".")[0], u, v, across, soft) * deep * np.minimum(thin * 1.5, 1)
    lean = r.normal(0, 0.012, 2)
    off = path(H) if path else (lean[0] * H, lean[1] * H)
    x, y = np.cos(A) * wide + off[0], np.sin(A) * wide + off[1]
    i = np.arange(H.size).reshape(H.shape)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    o = quads(name, np.stack([x, y, H], -1).reshape(-1, 3), faces, np.stack([u, v], -1).reshape(-1, 2))
    o.data.materials.append(bark)
    if hide:
        bpy.context.scene.collection.objects.unlink(o)
    return o


def put(o, x, y, z, turn=0.0, size=1.0, tilt=(0, 0)):
    """One object where it is wanted."""
    if o.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler, o.scale = (x, y, z), (*tilt, turn), [size] * 3
    return o


def again(o):
    """Another of the same: its mesh is shared, so it costs nothing."""
    return bpy.data.objects.new(o.name, o.data)


def every(asset, ending=""):
    """All the models in a download whose names end so."""
    with bpy.data.libraries.load(f"{kit.ASSETS}/{asset}/{asset}.blend") as (there, _):
        names = [n for n in there.objects if n.endswith(ending) and "geo" not in n]
    return kit.grab(asset, names)


def crowns(objects, above=6.0):
    """Trees without the foot of their trunk, for boughs that hang in from overhead."""
    for o in objects:
        b = bmesh.new()
        b.from_mesh(o.data)
        bmesh.ops.delete(b, geom=[f for f in b.faces if f.calc_center_median().z < above], context="FACES")
        b.to_mesh(o.data)
        b.free()
    return objects


def thinned(objects, wood, most=140, reach=9.0):
    """Trees whose scan piles many sprigs of leaves on one spot (dark balls against the sky): no half metre keeps more
    than about `most` faces, and no sprig stays further than `reach` from the trunk and limbs (material `wood`)."""
    for o in objects:
        m = o.data
        n, ends = len(m.polygons), len(m.loops)
        kind, first, corner = np.empty(n, "i4"), np.empty(n, "i4"), np.empty(ends, "i4")
        middle = np.empty(n * 3, "f4")
        m.polygons.foreach_get("material_index", kind)
        m.polygons.foreach_get("loop_start", first)
        m.polygons.foreach_get("center", middle)
        m.loops.foreach_get("vertex_index", corner)
        middle = middle.reshape(-1, 3)
        # a sprig is what hangs together
        of = np.repeat(np.arange(n), np.diff(np.append(first, ends)))
        links = coo_matrix((np.ones(ends, "i1"), (of, corner)), shape=(n, len(m.vertices))).tocsr()
        _, sprig = connected_components(bmat([[None, links], [links.T, None]]), directed=False)
        sprig = np.unique(sprig[:n], return_inverse=True)[1]
        faces = np.bincount(sprig)
        at = np.stack([np.bincount(sprig, middle[:, k]) / faces for k in range(3)], -1)
        limbs = middle[kind == next(i for i, x in enumerate(m.materials) if x and wood in x.name)]
        cell = np.unique(np.floor(at / 0.5).astype(int), axis=0, return_inverse=True)[1].ravel()
        full = np.bincount(cell, faces)[cell]
        stays = (rng.uniform(size=len(faces)) < most / np.maximum(full, most)) & (cKDTree(limbs).query(at)[0] < reach)
        stays |= np.bincount(sprig, kind == next(i for i, x in enumerate(m.materials) if x and wood in x.name)) > 0
        b = bmesh.new()
        b.from_mesh(m)
        b.faces.ensure_lookup_table()
        bmesh.ops.delete(b, geom=[b.faces[i] for i in np.flatnonzero(~stays[sprig])], context="FACES")
        b.to_mesh(m)
        b.free()
        print("thinned", o.name, n, "to", len(m.polygons), "faces,", int(stays.sum()), "of", len(stays), "sprigs", flush=True)
    return objects


def boughs(objects):
    """Trees without their trunks: leaves and branches only, to hang in from above."""
    for o in objects:
        bare = [i for i, m in enumerate(o.data.materials) if m and "leaves" not in m.name and "branch" not in m.name]
        b = bmesh.new()
        b.from_mesh(o.data)
        bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index in bare], context="FACES")
        b.to_mesh(o.data)
        b.free()
    return objects


def strew(name, objects, height, count, box, size, weights=None, keep=None, sink=0.02, lean=0.1):
    """`count` of these over the ground inside box (x0, x1, y0, y1), more of them near the camera; `keep(x, y)` is
    the chance that one stays."""
    x0, x1, y0, y1 = box
    y = y0 * (y1 / y0) ** rng.uniform(0, 1, count) if y0 > 0 else rng.uniform(y0, y1, count)
    x = rng.uniform(x0, x1, count)
    if y0 > 0:
        x = x * np.clip(y / y1 * 1.3 + 0.12, 0, 1)
    if keep is not None:
        stays = rng.uniform(size=count) < keep(x, y)
        x, y = x[stays], y[stays]
    s = np.clip(rng.lognormal(math.log((size[0] + size[1]) / 2), 0.22, len(x)), *size)
    return kit.scatter(name, objects, np.stack([x, y, height(x, y) - sink], -1), s, weights or [1] * len(objects), lean)


def grade(word, *how, **more):
    """Regrades every scanned plant whose material's name has `word` in it: see regrade."""
    for m in list(bpy.data.materials):
        if m.use_nodes and word in m.name:
            regrade(m, *how, **more)


def turned(objects, word, *how, **more):
    """The same plants in another colour (leaves in autumn): copies that share the shape and wear their own paint."""
    made = []
    for o in objects:
        new = bpy.data.objects.new(o.name + " turned", o.data)
        for slot in new.material_slots:
            if slot.material and word in slot.material.name:
                paint = slot.material.copy()
                regrade(paint, *how, **more)
                slot.link = "OBJECT"
                slot.material = paint
        made.append(new)
    return made


def regrade(m, value=1.0, saturation=1.0, tint=(1, 1, 1), own=0.25, hue=0.5, whole=False):
    """Another brightness, saturation, hue (0.5 leaves it; less turns green toward gold and red) and tint for a
    scanned plant; every one of them gets a shade of its own. `whole`: all its photos, where a trunk wears one below and another above."""
    t = m.node_tree
    photos = [n for n in t.nodes if n.type == "TEX_IMAGE" and n.image and "diff" in n.image.name]
    for photo in photos if whole else photos[:1]:
        ends = [link.to_socket for link in photo.outputs[0].links]
        each, change, dye, ramp = (t.nodes.new("ShaderNode" + n) for n in ("ObjectInfo", "HueSaturation", "Mix", "MapRange"))
        ramp.inputs[3].default_value, ramp.inputs[4].default_value = value * (1 - own), value * (1 + own)
        t.links.new(each.outputs["Random"], ramp.inputs[0])
        t.links.new(ramp.outputs[0], change.inputs["Value"])
        change.inputs["Saturation"].default_value, change.inputs["Hue"].default_value = saturation, hue
        dye.data_type, dye.blend_type = "RGBA", "MULTIPLY"
        dye.inputs[0].default_value = 1
        a, b = [i for i in dye.inputs if i.type == "RGBA"][:2]
        b.default_value = (*tint, 1)
        t.links.new(photo.outputs[0], change.inputs["Color"])
        t.links.new(change.outputs[0], a)
        for end in ends:
            t.links.new(next(o for o in dye.outputs if o.type == "RGBA"), end)


def lamp(left, high, power, colour, wide=0.6):
    """The sun or the moon, `left` degrees left of straight ahead."""
    light = bpy.data.lights.new("sun", "SUN")
    light.energy, light.angle, light.color = power, math.radians(wide), colour
    o = bpy.data.objects.new("sun", light)
    o.rotation_euler = (math.radians(90 - high), 0, math.radians(left) + math.pi)
    bpy.context.scene.collection.objects.link(o)


def moonlit(left, high, power=16):
    """A night with the moon `left` degrees left of straight ahead: its own light is white (camera.py warms it), and what
    it does not reach has only the blue of the air, as in a photograph."""
    world = bpy.data.worlds.new("night")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.055, 0.17, 0.36, 1)
    lamp(left, high, power, (1, 1, 1), 0.5)


def evening(above, low, glow=None, disc=None, strength=1.0):
    """The light of an hour that has no sun: the sky's colour straight `above` and `low` round the horizon, a `glow` in one
    place (degrees left, degrees high, how wide in degrees, colour), and a `disc` for a moon just up (left, high, half its
    width in degrees, colour, and the power and colour of the light it throws). Give PLACE_DUSK=1 to plate.py: it keeps these colours."""
    world = bpy.data.worlds.new("evening")
    bpy.context.scene.world = world
    world.use_nodes = True
    t = world.node_tree
    new, link = t.nodes.new, t.links.new
    back = t.nodes["Background"]
    back.inputs[1].default_value = strength
    way, parts = new("ShaderNodeTexCoord"), new("ShaderNodeSeparateXYZ")
    link(way.outputs["Generated"], parts.inputs[0])
    rise = new("ShaderNodeMapRange")
    rise.interpolation_type = "SMOOTHERSTEP"
    rise.inputs[1].default_value, rise.inputs[2].default_value = -0.12, 0.75
    link(parts.outputs[2], rise.inputs[0])

    def mixed(how, much, a, b):
        n = new("ShaderNodeMix")
        n.data_type, n.blend_type, n.clamp_factor = "RGBA", how, True
        first, second = [i for i in n.inputs if i.type == "RGBA"][:2]
        for v, to in ((much, n.inputs[0]), (a, first), (b, second)):
            if hasattr(v, "links"):
                link(v, to)
            else:
                to.default_value = (*v, 1) if isinstance(v, tuple) else v
        return next(o for o in n.outputs if o.type == "RGBA")

    def off(left, high):
        """How far from there every way is, in radians."""
        a, b = math.radians(left), math.radians(high)
        dot, angle = new("ShaderNodeVectorMath"), new("ShaderNodeMath")
        dot.operation, angle.operation = "DOT_PRODUCT", "ARCCOSINE"
        dot.inputs[1].default_value = (-math.sin(a) * math.cos(b), math.cos(a) * math.cos(b), math.sin(b))
        link(way.outputs["Generated"], dot.inputs[0])
        link(dot.outputs["Value"], angle.inputs[0])
        return angle.outputs[0]

    colour = mixed("MIX", rise.outputs[0], tuple(low), tuple(above))
    if glow:
        left, high, wide, tone = glow
        near = new("ShaderNodeMapRange")
        near.interpolation_type = "SMOOTHERSTEP"
        near.inputs[1].default_value, near.inputs[2].default_value = 0, math.radians(wide)
        near.inputs[3].default_value, near.inputs[4].default_value = 1, 0
        link(off(left, high), near.inputs[0])
        colour = mixed("ADD", near.outputs[0], colour, tuple(tone))
    if disc:
        left, high, half, tone, power, thrown = disc
        inside = new("ShaderNodeMapRange")
        inside.inputs[1].default_value, inside.inputs[2].default_value = math.radians(half * 0.97), math.radians(half * 1.03)
        inside.inputs[3].default_value, inside.inputs[4].default_value = 1, 0
        link(off(left, high), inside.inputs[0])
        colour = mixed("MIX", inside.outputs[0], colour, tuple(tone))
        lamp(left, high, power, thrown, half * 2)
    link(colour, back.inputs[0])


def fog(thickness, box, colour=(1, 1, 1), forward=0.55):
    """Even mist in a box (x0, x1, y0, y1, z0, z1), that light and shadow fall through."""
    x0, x1, y0, y1, z0, z1 = box
    v = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]  # facing out, or it is not air
    o = kit.mesh("fog", v, f)
    m = bpy.data.materials.new("fog")
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    air, out = t.nodes.new("ShaderNodeVolumePrincipled"), t.nodes.new("ShaderNodeOutputMaterial")
    air.inputs["Density"].default_value = thickness
    air.inputs["Color"].default_value = (*colour, 1)
    air.inputs["Anisotropy"].default_value = forward
    t.links.new(air.outputs[0], out.inputs["Volume"])
    o.data.materials.append(m)
    return o


def milk(clear, box, colour):
    """Fog that is only seen, not lit: what stands `clear` metres off in it is two thirds gone, into `colour`. It costs next to
    nothing, keeps every edge, and lies level on top, as fog does. Boxes may lie in one another: thick in the valley, thin above."""
    o = fog(1.0, box)
    o.name = "milk"
    m = o.data.materials[0].copy()
    o.data.materials[0] = m
    t = m.node_tree
    air, ray, much, own = t.nodes["Principled Volume"], t.nodes.new("ShaderNodeLightPath"), t.nodes.new("ShaderNodeMath"), t.nodes.new("ShaderNodeMath")
    for n, by in ((much, 1 / clear), (own, 1 / clear)):
        n.operation, n.inputs[1].default_value = "MULTIPLY", by
        t.links.new(ray.outputs["Is Camera Ray"], n.inputs[0])
    air.inputs["Color"].default_value = (0, 0, 0, 1)
    air.inputs["Absorption Color"].default_value = (0, 0, 0, 1)
    air.inputs["Emission Color"].default_value = (*colour, 1)
    t.links.new(much.outputs[0], air.inputs["Density"])
    t.links.new(own.outputs[0], air.inputs["Emission Strength"])
    return o


def layers(path):
    every_one = {}
    for part in OpenEXR.File(path).parts:
        for key, channel in part.channels.items():
            every_one[f"{part.name() or ''}.{key}"] = channel.pixels
    return every_one


def reach(every_one, eye):
    """How far every dot of a render is, in metres."""
    where = np.stack([every_one[next(k for k in every_one if k.endswith("Position." + a))] for a in "XYZ"], -1).astype("f4")
    return np.where(np.abs(where).sum(-1) < 1e-3, 1e4, np.linalg.norm(where - [0, 0, eye], axis=-1))


def laid(glow, small_far, far, pure):
    """The small picture of the air at full size: every dot takes it from the neighbours that are as far off as itself,
    and only from those (`pure`) that no edge runs through, so that no light leaks over the edge of a trunk."""
    h, w = far.shape
    a, b = (np.arange(h) + 0.5) * glow.shape[0] / h - 0.5, (np.arange(w) + 0.5) * glow.shape[1] / w - 0.5
    total, much, here = 0.0, 1e-9, np.log(far)
    near = np.log(small_far)
    for i in range(-3, 5):
        for j in range(-3, 5):
            p, q = np.floor(a).astype(int) + i, np.floor(b).astype(int) + j
            close = np.exp(-(((a - p) ** 2)[:, None] + ((b - q) ** 2)[None]) / 3.0)
            at = np.ix_(p.clip(0, glow.shape[0] - 1), q.clip(0, glow.shape[1] - 1))
            weight = close * (np.exp(-((near[at] - here) ** 2) / 0.02) + 1e-5) * (pure[at] + 1e-3)
            total, much = total + glow[at] * weight[..., None], much + weight
    return (total / np.asarray(much)[..., None]).astype("f4")


MEAN = 250.0  # metres: how far the edges pass (below) measures


def mean_far(path):
    """Every dot's distance, averaged over all it covers, from a render made with the light "edges"."""
    found = layers(path)
    return next(v for k, v in found.items() if "Mist" in k).astype("f4") * MEAN


def compose(out, eye, thickness, end, edges=None):
    """Lays the air (<out>.air.exr) over the clear picture (<out>.clear.exr): the light it adds, and what it hides.
    A dot on the edge of a trunk is part trunk and part what lies behind, and each has its own share of air: with
    `edges` (the same view rendered with the light "edges") the two are taken apart, or every edge would be stepped."""
    clear, air = layers(out + ".clear.exr"), layers(out + ".air.exr")
    colour = next(k for k in clear if "Combined" in k)
    spot = [next(k for k in clear if k.endswith("Position." + a)) for a in "XYZ"]
    far = reach(clear, eye)
    picture = clear[colour].astype("f4").copy()
    picture[..., :3] = camera.read(out + ".clear.exr")[0]  # with its grain given back
    hides = lambda z: np.exp(-thickness * np.minimum(z, end))[..., None]  # noqa: E731
    misty = air[next(k for k in air if "Combined" in k and "Noisy" not in k)][..., :3].astype("f4")
    h, w = misty.shape[:2]
    size = far.shape[0] // h
    blocks = lambda a: a[: h * size, : w * size].reshape(h, size, w, size, *a.shape[2:])  # noqa: E731
    rest = blocks(picture[..., :3] * hides(far)).mean((1, 3))
    deep = blocks(np.log(far))
    pure = (deep.max((1, 3)) - deep.min((1, 3)) < 0.08).astype("f4")
    # air is smooth: where the sun strikes a leaf the two pictures never agree dot for dot, and that is not air
    glow = np.stack([median_filter((misty - rest)[..., k], 5) for k in range(3)], -1).clip(0)
    small = np.exp(deep.mean((1, 3)))
    c = picture[..., :3]
    if edges is None:
        c = c * hides(far) + laid(glow, small, far, pure)
    else:
        mean, top = mean_far(edges), np.minimum(far, MEAN)
        front, back = np.minimum(minimum_filter(top, 3), mean), np.maximum(maximum_filter(top, 3), mean)
        part = np.clip((back - mean) / np.maximum(back - front, 1e-3), 0, 1)
        part = np.where(np.log(back / front) < 0.06, 1, part)[..., None]
        # what lies behind an edge has the colour of its neighbours that lie as far back and are whole
        whole = (np.abs(np.log(np.maximum(mean, 0.1) / top)) < 0.05).astype("f4")
        total, much = 0.0, 1e-6
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                near = np.roll(top, (dy, dx), (0, 1))
                weight = np.exp(-(np.log(near / back) ** 2) / 0.02 - (dx * dx + dy * dy) / 6) * np.roll(whole, (dy, dx), (0, 1)) + 1e-7
                total, much = total + np.roll(c, (dy, dx), (0, 1)) * weight[..., None], much + weight
        behind = np.minimum(total / np.asarray(much)[..., None], c / np.maximum(1 - part, 1e-3)) * (1 - part)
        real = lambda z: np.where(z > MEAN * 0.98, 1e4, z)  # noqa: E731
        c = (c - behind).clip(0) * hides(front) + behind * hides(real(back))
        c = c + part * laid(glow, small, np.where(part[..., 0] == 1, far, front), pure) + (1 - part) * laid(glow, small, real(back), pure)
    picture[..., :3] = c
    OpenEXR.File({"compression": OpenEXR.ZIP_COMPRESSION, "type": OpenEXR.scanlineimage}, {
        "Combined": picture.astype("f2"), **{f"Position.{a}": clear[k].astype("f4") for a, k in zip("XYZ", spot)}}).write(out)


def corner():
    """PLACE_PART="left,right,bottom,top", from 0 to 1: renders only that part, to look at, or for woods-patch.py."""
    part = os.environ.get("PLACE_PART")
    for image in bpy.data.images:  # only colour needs a scan's full size, and memory is short
        if max(image.size) > 2048 and "diff" not in image.name and image.source == "FILE" and "hdr" not in image.name:
            image.scale(2048, 2048)
    if part:
        r = bpy.context.scene.render
        r.use_border, r.use_crop_to_border = True, False
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, part.split(","))
    return part


def steady(threshold=0.02):
    """Leaves are never still to the renderer: it may stop earlier on a dot, or a wood takes a night to draw."""
    bpy.app.handlers.render_init.append(lambda *_: setattr(bpy.context.scene.cycles, "adaptive_threshold", threshold))


def lens(half, focus, stop=2.0):
    """A real lens, focused `focus` metres off at f/`stop`: what is nearer or much further is a little soft, as in every
    photograph. Say it before kit.render; the light "where" renders without it, and quickly, for woods-where.py."""

    def fit(scene, *_):
        c = scene.camera.data
        c.dof.use_dof, c.dof.focus_distance, c.dof.aperture_fstop, c.dof.aperture_blades = True, focus, stop, 7
        c.sensor_width = 36
        c.lens = 18 / math.tan(math.radians(half))

    def bare(scene, *_):
        k = scene.cycles
        k.samples, k.max_bounces, k.use_denoising, k.use_adaptive_sampling = 1, 0, False, False

    bpy.app.handlers.render_init.append(bare if sys.argv[1:2] == ["where"] else fit)


def render(out, width, height, samples, eye, pitch, half, mist=None, bounces=5, clear=False):
    """The picture, and over it the air. `mist` is what fog() needs: the air is drawn by itself, at half the size (air has
    no sharp edges to lose), and laid over the clear picture with compose(). `clear` as in scene_kit.render."""
    scene = bpy.context.scene
    airy = {"on": False}
    edges = sys.argv[1:2] == ["edges"]
    if edges:  # no light, only how far each dot is on average: what compose() needs to keep every edge clean
        scene.view_layers[0].use_pass_mist = True
        scene.world.mist_settings.start, scene.world.mist_settings.depth, scene.world.mist_settings.falloff = 0, MEAN, "LINEAR"

    def settings(*_):
        c = scene.cycles
        c.adaptive_threshold, c.filter_width, c.transparent_max_bounces = 0.02, 1.15, 24
        c.max_bounces, c.diffuse_bounces = bounces, 3
        c.volume_bounces = 1 if airy["on"] else 0
        if edges:
            c.max_bounces, c.use_adaptive_sampling = 0, False
        c.sample_clamp_indirect, c.sample_clamp_direct = 1.5, 12  # or leaves in the sun leave white specks

    bpy.app.handlers.render_init.append(settings)
    part = corner()
    kit.render(out, width, height, samples, eye, pitch, half, clear)
    if not mist or edges or sys.argv[1:2] == ["where"]:
        return
    os.replace(out, out + ".clear.exr")
    bpy.data.objects.remove(scene.camera)
    fog(*mist)
    airy["on"] = True
    kit.render(out + ".air.exr", width // 2, height // 2, samples, eye, pitch, half)
    if not part:
        compose(out, eye, mist[0], mist[1][3])


# python scripts/dev/woods-kit.py <picture.exr> <eye> <thickness> <end> <edges.exr>: lays the air again, with clean edges
if __name__ == "__main__":
    compose(sys.argv[1], *map(float, sys.argv[2:5]), *sys.argv[5:6])
