"""The water of a coast as something Blender can draw: a mesh as fine as the picture, with the foam laid on it as a
picture of its own, and the wet foot of the rock. Used by the coast scenes; the waves and foam are in coasts_sea.py.
"""
import hashlib
import math
import os

import bpy
import coasts_sea as sea
import numpy as np
from coasts_land import roll


class Water:
    """The sea at one moment, and at any other."""

    def __init__(self, clouds, eye, half, moments, waves, close, keep, coarse=False, down=38, foam=None, fine=(0.007, 0.022), look=None):
        """`clouds`: the points of every rock that stands in it. `close`: where the foam is drawn finest (left, right,
        near, far). `down`: how far below level the picture reaches, in degrees. `look`: see water_material."""
        self.waves, self.size = waves, 6.0
        high = sea.solid(clouds)
        given = repr((sorted((foam or {}).items()), sea.WEST, sea.SOUTH, sea.CELL)).encode()
        mark = hashlib.sha1(given + high.tobytes() + waves.tobytes() + open(sea.__file__, "rb").read()).hexdigest()[:12]
        self.kept = f"{keep}/foam-{mark}"
        os.makedirs(self.kept, exist_ok=True)
        name = lambda t: f"{self.kept}/{t:.4f}.npz"
        lack = [t for t in moments if not os.path.exists(name(t))]
        if not os.path.exists(f"{self.kept}/away.npy"):  # stopped halfway the last time
            lack = moments
        if lack:
            put_away = lambda t, much, one, two, age: np.savez(name(t), much=much, one=one, two=two, age=age)
            np.save(f"{self.kept}/away.npy", sea.foam(high, self.waves, lack, **(foam or {}), keep_at=put_away))
        self.file = name
        self.web = sea.bubbles()
        self.fine = [f * 1.7 for f in fine] if coarse else fine
        rows, cols = (1150, 1050) if coarse else (1700, 1500)
        first = rows * 2 // 3
        r = math.radians
        ahead = eye / np.tan(np.concatenate([np.linspace(r(down), r(down / 9), first), np.geomspace(r(down / 9), r(0.012), rows - first + 1)[1:]]))
        side = np.linspace(-1.25, 1.25, cols) * math.tan(r(half))
        Y, X = np.repeat(ahead[:, None], cols, 1), ahead[:, None] * side[None]
        self.x, self.y = X.ravel(), Y.ravel()
        # a wave needs a few points along it: the shorter ones become roughness instead
        gap = np.maximum(np.abs(np.gradient(ahead))[:, None] * 2.4, ahead[:, None] * 0.003) * np.ones_like(X)
        self.short = gap.ravel()
        near = sea.read(np.load(f"{self.kept}/away.npy"), self.x, self.y, 60.0)
        self.calm = 0.45 + 0.55 * np.clip(near / 5, 0, 1)
        # breezes: the wind's waves are never equally rough everywhere
        gust = roll(self.x, self.y / 4, 1500) * 0.26 + roll(self.x + 90, self.y / 3, 420) * 0.17 + roll(self.x, self.y / 2, 110) * 0.10
        self.gust = np.clip(1 + gust, 0.35, 1.6) * (0.6 + 0.4 * np.clip(near / 12, 0, 1))
        i = np.arange(X.size).reshape(X.shape)
        faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        m = self.mesh = bpy.data.meshes.new("sea")
        m.vertices.add(X.size)
        m.loops.add(faces.size)
        m.loops.foreach_set("vertex_index", faces.ravel())
        m.polygons.add(len(faces))
        m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4))
        m.update(calc_edges=True)
        m.shade_smooth()
        m.attributes.new("milk", "FLOAT", "POINT")
        m.attributes.new("crest", "FLOAT", "POINT")
        self.glows, self.near = bool((look or {}).get("glow")), near
        self.patch = np.clip(roll(self.x, self.y, 60) * 0.8 + 0.1, 0, 1) if self.glows else None
        m.attributes.new("lively", "FLOAT", "POINT")  # some water has more living light in it than other water
        m.attributes["lively"].data.foreach_set("value", np.clip(0.55 + 0.45 * roll(self.x, self.y, 23) + 0.25 * roll(self.x, self.y, 6), 0.08, 1.7).astype("f4"))
        # how far out from the rock: shallow and green, then deep and blue
        m.attributes.new("open", "FLOAT", "POINT").data.foreach_set("value", np.clip((near - 4) / 60, 0, 1).astype("f4"))
        rough = sea.unseen(self.short, waves) * np.sqrt(np.clip(self.gust, 0.4, 1.5))
        m.attributes.new("rough", "FLOAT", "POINT").data.foreach_set("value", rough.astype("f4"))
        still = np.stack([(self.x - sea.WEST) / (sea.EAST - sea.WEST), (self.y - sea.SOUTH) / (sea.NORTH - sea.SOUTH)], -1)
        m.uv_layers.new(name="still").data.foreach_set("uv", still[faces.ravel()].astype("f4").ravel())
        self.pictures = [self.picture(*close, self.fine[0]), self.picture(sea.WEST, sea.EAST, sea.SOUTH, sea.NORTH, self.fine[1])]
        m.materials.append(water_material(*(p[0] for p in self.pictures), close, look or {}))
        self.object = bpy.data.objects.new("sea", m)
        self.object.pass_index = 1
        bpy.context.scene.collection.objects.link(self.object)
        self.at(moments[0])

    def picture(self, x0, x1, y0, y1, fine):
        nx, ny = int((x1 - x0) / fine), int((y1 - y0) / fine)
        px, py = np.meshgrid(x0 + (np.arange(nx) + 0.5) * fine, y0 + (np.arange(ny) + 0.5) * fine)
        return bpy.data.images.new("foam", nx, ny, float_buffer=True, is_data=True), px.ravel(), py.ravel(), (ny, nx)

    def at(self, when):
        """Moves the water to this moment."""
        f = np.load(self.file(when))
        state = (f["much"].astype("f4"), f["one"].astype("f4"), f["two"].astype("f4"), float(f["age"]))
        points = sea.surface(self.x, self.y, self.short, self.calm, self.gust, self.waves, when, 0.75)
        milk = sea.read(state[0], self.x, self.y)
        points[:, 2] += np.clip(milk, 0, 1) * 0.04
        self.mesh.vertices.foreach_set("co", points.ravel())
        if self.glows:  # the tops of the few small swells that are stirred enough to light up
            top = sea.surface(self.x, self.y, np.full(len(self.x), 3.0), self.calm, self.gust, self.waves, when, 0.75)[:, 2]
            crest = np.clip((top / top.std() - 1.1) / 1.1, 0, 1) ** 1.5 * self.patch * np.exp(-self.near / 16)
            self.mesh.attributes["crest"].data.foreach_set("value", crest.astype("f4"))
        self.mesh.attributes["milk"].data.foreach_set("value", milk.astype("f4"))
        self.mesh.update()
        for image, px, py, shape in self.pictures:
            white = sea.cover(state, self.web, px, py, self.size)[0].reshape(shape)
            white[[0, -1]] = 0
            white[:, [0, -1]] = 0
            image.pixels.foreach_set(np.dstack([white] * 3 + [np.ones_like(white)]).astype("f4").ravel())
            image.update()
            image.update_tag()  # or the renderer goes on using the last moment's foam


LOOK = {"shallow": (0.014, 0.078, 0.086), "deep": (0.007, 0.036, 0.070), "body": 0.16, "soak": (0.10, 0.80, 0.86), "thick": 0.30, "airy": (0.10, 0.36, 0.36), "edge": (0.0, 0.9)}


def water_material(close, everywhere, place_, look):
    """`look`: the water's own colour near the rock and far out, how much of it shows, what it takes from light that
    goes through it and how fast, and its colour where it is full of air; `edge`: from
    how much foam to how much it goes from clear to white."""
    look = {**LOOK, **look}
    mat = bpy.data.materials.new("water")
    mat.use_nodes = True
    N, L = mat.node_tree.nodes, mat.node_tree.links.new
    N.clear()
    end, glass = N.new("ShaderNodeOutputMaterial"), N.new("ShaderNodeBsdfPrincipled")
    glass.inputs["Base Color"].default_value = (1, 1, 1, 1)
    glass.inputs["Transmission Weight"].default_value = 1
    glass.inputs["IOR"].default_value = 1.333
    rough = N.new("ShaderNodeAttribute")
    rough.attribute_name = "rough"
    L(rough.outputs["Fac"], glass.inputs["Roughness"])
    clear, path, mix = N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeLightPath"), N.new("ShaderNodeMixShader")
    deep, some = N.new("ShaderNodeBsdfDiffuse"), N.new("ShaderNodeMixShader")
    deep.inputs[0].default_value = (0.010, 0.085, 0.10, 1)
    some.inputs[0].default_value = 0.22
    L(glass.outputs[0], some.inputs[1])
    L(deep.outputs[0], some.inputs[2])
    L(path.outputs["Is Shadow Ray"], mix.inputs[0])
    # foam: bright, matt, thin at its edges; the water under it is full of air and pale
    thick, foamy, place = N.new("ShaderNodeMapRange"), N.new("ShaderNodeMixShader"), N.new("ShaderNodeUVMap")
    place.uv_map = "still"
    shot, wide = N.new("ShaderNodeMapping"), N.new("ShaderNodeTexImage")
    shot.vector_type = "TEXTURE"
    W_, H_ = sea.EAST - sea.WEST, sea.NORTH - sea.SOUTH
    shot.inputs["Location"].default_value = ((place_[0] - sea.WEST) / W_, (place_[2] - sea.SOUTH) / H_, 0)
    shot.inputs["Scale"].default_value = ((place_[1] - place_[0]) / W_, (place_[3] - place_[2]) / H_, 1)
    tight = N.new("ShaderNodeTexImage")
    wide.image, tight.image = everywhere, close
    wide.extension = tight.extension = "CLIP"
    froth_ = N.new("ShaderNodeMix")
    L(place.outputs[0], wide.inputs[0])
    L(place.outputs[0], shot.inputs[0])
    L(shot.outputs[0], tight.inputs[0])
    L(tight.outputs["Alpha"], froth_.inputs[0])
    L(wide.outputs[0], froth_.inputs[2])
    L(tight.outputs[0], froth_.inputs[3])
    milky = N.new("ShaderNodeAttribute")
    milky.attribute_name = "milk"
    thick.interpolation_type = "SMOOTHSTEP"
    thick.inputs["From Min"].default_value, thick.inputs["From Max"].default_value = look["edge"]
    white_ = N.new("ShaderNodeBsdfDiffuse")
    # even thick foam is not one white: greyer where it is thin, and dented by its bubbles
    body, dent = N.new("ShaderNodeMix"), N.new("ShaderNodeBump")
    body.data_type = "RGBA"
    body.inputs[6].default_value, body.inputs[7].default_value = (0.42, 0.50, 0.51, 1), (0.86, 0.88, 0.88, 1)
    dent.inputs["Distance"].default_value = 0.03
    L(froth_.outputs[0], body.inputs[0])
    L(body.outputs[2], white_.inputs[0])
    L(froth_.outputs[0], dent.inputs["Height"])
    L(dent.outputs[0], white_.inputs["Normal"])
    airy, pale = N.new("ShaderNodeMapRange"), N.new("ShaderNodeMix")
    airy.inputs["From Max"].default_value, airy.inputs["To Min"].default_value, airy.inputs["To Max"].default_value = 0.6, look["body"], look["body"] + 0.34
    pale.data_type = "RGBA"
    pale.inputs[6].default_value, pale.inputs[7].default_value = (*look["shallow"], 1), (*look["airy"], 1)
    L(froth_.outputs[0], thick.inputs["Value"])
    L(milky.outputs["Fac"], airy.inputs["Value"])
    L(milky.outputs["Fac"], pale.inputs[0])
    out_, tint = N.new("ShaderNodeAttribute"), N.new("ShaderNodeMix")
    out_.attribute_name = "open"
    tint.data_type = "RGBA"
    tint.inputs[6].default_value, tint.inputs[7].default_value = (*look["shallow"], 1), (*look["deep"], 1)
    L(out_.outputs["Fac"], tint.inputs[0])
    L(tint.outputs[2], pale.inputs[6])
    L(pale.outputs[2], deep.inputs[0])
    L(airy.outputs[0], some.inputs[0])
    L(thick.outputs[0], foamy.inputs[0])
    L(some.outputs[0], foamy.inputs[1])
    L(white_.outputs[0], foamy.inputs[2])
    lit = foamy.outputs[0]
    if look.get("glow"):  # living light, only where the water is stirred: strongest where the foam is freshest
        light, both = N.new("ShaderNodeEmission"), N.new("ShaderNodeAddShader")
        crest, fresh, more, power = (N.new("ShaderNode" + k) for k in ("Attribute", "Math", "Math", "Math"))
        crest.attribute_name = "crest"
        fresh.operation, more.operation, power.operation = "POWER", "MULTIPLY_ADD", "MULTIPLY"
        fresh.inputs[1].default_value, more.inputs[1].default_value = 1.7, look.get("crests", 0.12)
        L(froth_.outputs[0], fresh.inputs[0])
        L(crest.outputs["Fac"], more.inputs[0])
        L(fresh.outputs[0], more.inputs[2])
        haze, lively, all_ = N.new("ShaderNodeMath"), N.new("ShaderNodeAttribute"), N.new("ShaderNodeMath")
        haze.operation, all_.operation = "MULTIPLY_ADD", "MULTIPLY"
        haze.inputs[1].default_value = 0.05  # and faintly all through the water that was stirred
        lively.attribute_name = "lively"
        L(milky.outputs["Fac"], haze.inputs[0])
        L(more.outputs[0], haze.inputs[2])
        L(haze.outputs[0], all_.inputs[0])
        L(lively.outputs["Fac"], all_.inputs[1])
        # what the picture shows is held back so it never burns out; the sand beside it gets the light it would really throw
        thrown, ray = N.new("ShaderNodeMapRange"), N.new("ShaderNodeLightPath")
        thrown.inputs["To Min"].default_value, thrown.inputs["To Max"].default_value = 1.0, look.get("throws", 7.0)
        L(ray.outputs["Is Diffuse Ray"], thrown.inputs["Value"])
        share = N.new("ShaderNodeMath")
        share.operation = "MULTIPLY"
        L(all_.outputs[0], share.inputs[0])
        L(thrown.outputs[0], share.inputs[1])
        L(share.outputs[0], power.inputs[0])
        power.inputs[1].default_value = look["glow"]
        light.inputs[0].default_value = (0.02, 0.34, 1.0, 1)
        L(power.outputs[0], light.inputs[1])
        L(lit, both.inputs[0])
        L(light.outputs[0], both.inputs[1])
        lit = both.outputs[0]
    L(lit, mix.inputs[1])
    L(clear.outputs[0], mix.inputs[2])
    L(mix.outputs[0], end.inputs[0])
    soak = N.new("ShaderNodeVolumeAbsorption")
    soak.inputs[0].default_value = (*look["soak"], 1)
    soak.inputs[1].default_value = look["thick"]
    L(soak.outputs[0], end.inputs[1])
    return mat



def wet(material, high=0.9, dark_=(0.38, 0.36, 0.34)):
    """Rock near the water is dark and shines."""
    nodes, link = material.node_tree.nodes, material.node_tree.links.new
    skin = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    spot, split, rag, height, dark, sheen = (nodes.new("ShaderNode" + k) for k in ("NewGeometry", "SeparateXYZ", "TexNoise", "MapRange", "Mix", "Mix"))
    rag.inputs["Scale"].default_value = 0.7
    add = nodes.new("ShaderNodeMath")
    add.operation = "MULTIPLY_ADD"
    add.inputs[1].default_value = -1.6
    link(spot.outputs["Position"], split.inputs[0])
    link(spot.outputs["Position"], rag.inputs["Vector"])
    link(rag.outputs[0], add.inputs[0])
    link(split.outputs["Z"], add.inputs[2])
    height.inputs["From Min"].default_value, height.inputs["From Max"].default_value = 0.0, high
    link(add.outputs[0], height.inputs["Value"])
    dark.data_type = "RGBA"
    dark.blend_type = "MULTIPLY"
    base = skin.inputs["Base Color"].links[0].from_socket
    how = nodes.new("ShaderNodeMath")
    how.operation = "SUBTRACT"
    how.inputs[0].default_value = 1
    link(height.outputs[0], how.inputs[1])
    link(how.outputs[0], dark.inputs[0])
    link(base, dark.inputs[6])
    dark.inputs[7].default_value = (*dark_, 1)
    link(dark.outputs[2], skin.inputs["Base Color"])
    link(how.outputs[0], sheen.inputs[0])
    if skin.inputs["Roughness"].links:
        link(skin.inputs["Roughness"].links[0].from_socket, sheen.inputs[2])
    else:
        sheen.inputs[2].default_value = 0.8
    sheen.inputs[3].default_value = 0.42
    link(sheen.outputs[0], skin.inputs["Roughness"])


def shoot(water, moments, frames, out, width, height, samples, eye, pitch, half, band):
    """One still, or (with `frames`) the moving water: only the part of the picture below `band`, frame after frame
    into the folder `out`. A frame that is already there is left alone, so it can be stopped and started again."""
    import time

    import scene_kit as kit

    scene = bpy.context.scene
    scene.render.use_persistent_data = True
    scene.view_layers[0].use_pass_object_index = True
    if not frames:
        if os.environ.get("CROP"):  # left,right,bottom,top (0 to 1): only that part, at the full picture's own fineness
            r = scene.render
            r.use_border = r.use_crop_to_border = True
            r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, os.environ["CROP"].split(","))
        kit.render(out, width, height, samples, eye, pitch, half)
        return
    # the film shows only through the mask of the water: what neither stands in it nor is mirrored by it can go
    for o in scene.objects:
        if o.name.split(".")[0] in ("grass", "near ground", "dune grass", "bushes", "sparks"):
            o.hide_render = True
    os.makedirs(out, exist_ok=True)
    r = scene.render
    r.use_border = r.use_crop_to_border = True
    r.border_min_y, r.border_max_y = 0, 1 - band
    ready = False
    for n in frames:
        path = f"{out}/{n:04d}.exr"
        if os.path.exists(path):
            continue
        began = time.time()
        water.at(moments[n % len(moments)])
        if ready:
            r.filepath = path
            bpy.ops.render.render(write_still=True)
        else:
            kit.render(path, width, height, samples, eye, pitch, half)
            ready = True
        print("frame", n, round(time.time() - began, 1), "s", flush=True)
