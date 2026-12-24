"""Water close to the eye, for the canyon places: a scanned pebble bed shaped into a channel, clear water over it as
glass, and stones strewn along its edges. x is right, y ahead, z up; the water's face is at `level`."""
import math

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

import scene_kit as kit


def wash(material, tint, grey=0.0, bright=1.0, level=0.0, clear=(1.35, 0.26, 0.46), body=(0.030, 0.235, 0.170)):
    """Brings a scan's colour toward its neighbours', and drowns what lies below the water: wet and dark up to a hand
    above it, then taking the water's own `body` colour with depth. `clear`: how fast red, green and blue are lost."""
    tree = material.node_tree
    bsdf = next((n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not bsdf or not bsdf.inputs["Base Color"].links or "washed" in material:
        return
    material["washed"] = 1
    new, link = tree.nodes.new, tree.links.new

    def vector(how, a, b):
        node = new("ShaderNodeVectorMath")
        node.operation = how
        for socket, v in zip(node.inputs, (a, b)):
            link(v, socket) if isinstance(v, bpy.types.NodeSocket) else setattr(socket, "default_value", v)
        return node.outputs[0]

    def number(how, a, b=0.0):
        node = new("ShaderNodeMath")
        node.operation = how
        for socket, v in zip(node.inputs, (a, b)):
            link(v, socket) if isinstance(v, bpy.types.NodeSocket) else setattr(socket, "default_value", v)
        return node.outputs[0]

    hue = new("ShaderNodeHueSaturation")
    hue.inputs["Saturation"].default_value, hue.inputs["Value"].default_value = 1 - grey, bright
    link(bsdf.inputs["Base Color"].links[0].from_socket, hue.inputs["Color"])
    where, split = new("ShaderNodeNewGeometry"), new("ShaderNodeSeparateXYZ")
    link(where.outputs["Position"], split.inputs[0])
    high = number("SUBTRACT", split.outputs["Z"], level)
    wet = new("ShaderNodeMapRange")
    for key, v in (("From Min", 0.03), ("From Max", 0.22), ("To Min", 0.52), ("To Max", 1.0)):
        wet.inputs[key].default_value = v
    link(high, wet.inputs["Value"])
    damp = vector("MULTIPLY", hue.outputs[0], tint)
    both = new("ShaderNodeCombineXYZ")
    through = new("ShaderNodeCombineXYZ")
    down = number("MAXIMUM", number("MULTIPLY", high, -1.0), 0.0)
    for i, k in enumerate(clear):
        link(wet.outputs[0], both.inputs[i])
        link(number("EXPONENT", number("MULTIPLY", down, -k)), through.inputs[i])
    seen = vector("MULTIPLY", vector("MULTIPLY", damp, both.outputs[0]), through.outputs[0])
    own = vector("MULTIPLY", vector("SUBTRACT", (1, 1, 1), through.outputs[0]), body)
    link(vector("ADD", seen, own), bsdf.inputs["Base Color"])


def scan(asset, names, *how, **more):
    objects = kit.grab(asset, names)
    for o in objects:
        for m in o.data.materials:
            wash(m, *how, **more)
    return objects


class Stream:
    """middle(y) and half(y): where the water runs and half its width; deep(y): how deep it is in the middle."""

    def __init__(self, middle, half, deep, level, wide, ends, tone, lean=0.0, seed=8):
        self.middle, self.half, self.deep, self.level = middle, half, deep, level
        self.wide, self.ends, self.tone, self.lean = wide, ends, tone, lean
        lumps = gaussian_filter(np.random.default_rng(seed).normal(size=(512, 512)), 7, mode="wrap")
        self.lumps = lumps / lumps.std()

    def rough(self, x, y, scale):
        return map_coordinates(self.lumps, [np.asarray(y) / scale * 30 % 512, np.asarray(x) / scale * 30 % 512], order=1, mode="wrap")

    def bed(self, u, y):
        """How high the bed and its banks lie, `u` metres right of the water's middle."""
        q = np.abs(u - self.lean * np.sin(y / 14 + 2.2)) / (self.half(y) * (1 + 0.1 * self.rough(0 * y, y, 9)))
        low = -self.deep(y) * np.clip(1 - q**2.2, 0, 1) + 0.55 * np.clip(q - 1, 0, 3) ** 0.8 * np.minimum(1, self.half(y) / 4.5)
        return self.level + low + 0.13 * self.rough(u, y, 5) + 0.05 * self.rough(u + 50, y, 1.3)

    def lines(self, close, count, more):
        a, b = self.ends
        return np.concatenate([np.linspace(a, close, count), np.geomspace(close + 0.03, b, more)])

    def floor(self, asset, span, close=30, grid=(900, 500, 700), relief=0.16):
        """The bed itself: the scanned floor, its own relief raised, near the eye fine enough to show every stone."""
        with bpy.data.libraries.load(f"{kit.ASSETS}/{asset}/{asset}.blend") as (there, here):
            here.materials = [there.materials[0]]
        mat = here.materials[0]
        img = next(n.image for n in mat.node_tree.nodes if n.type == "TEX_IMAGE" and "disp" in n.image.name.lower())
        w, h = img.size
        d = np.array(img.pixels[:], "f4").reshape(h, w, -1)[..., 0]
        Y, U = np.meshgrid(self.lines(close, grid[0], grid[1]), np.linspace(-self.wide, self.wide, grid[2]), indexing="ij")
        X = self.middle(Y) + U
        up = map_coordinates(d, [Y / span * h % h, X / span * w % w], order=1, mode="wrap")
        i = np.arange(Y.size).reshape(Y.shape)
        faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        o = kit.mesh("bed", np.stack([X, Y, self.bed(U, Y) + (up - 0.5) * relief], -1).reshape(-1, 3), faces)
        corner = np.empty(len(o.data.loops), "i4")
        o.data.loops.foreach_get("vertex_index", corner)
        flat = np.stack([X.ravel()[corner] / span, Y.ravel()[corner] / span], -1).astype("f4").ravel()
        o.data.uv_layers.new(name="UVMap").data.foreach_set("uv", flat)
        o.data.shade_smooth()
        for n in mat.node_tree.nodes:
            if n.type == "OUTPUT_MATERIAL":
                for l in list(n.inputs["Displacement"].links):
                    mat.node_tree.links.remove(l)
            if n.type == "MAPPING":
                n.inputs["Scale"].default_value = (1, 1, 1)
        wash(mat, *self.tone[0], level=self.level, **self.tone[1])
        o.data.materials.append(mat)
        return o

    def water(self, rng, wide, close=26, grid=(1000, 600, 800), strong=1.0, spread=0.75, seconds=11.0):
        """The water's face: small waves carried toward the eye, as glass. surface(part) gives its height at any part
        of a loop of `seconds`, for a film of it."""
        Y, U = np.meshgrid(self.lines(close, grid[0], grid[1]), np.linspace(-wide, wide, grid[2]), indexing="ij")
        # smooth slicks beside rough tongues of current, drawn out along the flow
        calm = np.clip(0.62 * np.exp(0.85 * self.rough(U * 1.2, Y * 0.22, 5) + 0.45 * self.rough(U * 0.7, Y * 0.5, 14)), 0.10, 2.3)
        bent = self.rough(U, Y, 7)
        waves = []
        for _ in range(60):
            length = 0.16 * (3.6 / 0.16) ** rng.random()
            a, first = rng.normal(0, spread), rng.uniform(0, 6.28)
            fade = np.exp(-((np.maximum(Y, 1) * 0.0035 / length) ** 2))
            high = (0.00304 * strong * length**0.9 * calm * fade).astype("f4")
            phase = (math.tau / length * (math.sin(a) * U + math.cos(a) * Y) + first + 0.8 * bent).astype("f4")
            waves.append((high, phase, math.tau * max(1, round(seconds * (0.45 + 0.35 * math.sqrt(length)) / length))))
        self.surface = lambda part: self.level + sum(h * np.sin(p + t * part) for h, p, t in waves)
        i = np.arange(Y.size).reshape(Y.shape)
        faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        o = kit.mesh("water", np.stack([self.middle(Y) + U, Y, self.surface(0)], -1).reshape(-1, 3), faces)
        o.data.shade_smooth()
        o.pass_index = 1
        mat = bpy.data.materials.new("water")
        mat.use_nodes = True
        t = mat.node_tree
        b = t.nodes["Principled BSDF"]
        for key, v in (("Base Color", (1, 1, 1, 1)), ("Roughness", 0.03), ("IOR", 1.33), ("Transmission Weight", 1)):
            b.inputs[key].default_value = v
        clear, mix, ray, either = (t.nodes.new(k) for k in ("ShaderNodeBsdfTransparent", "ShaderNodeMixShader", "ShaderNodeLightPath", "ShaderNodeMath"))
        either.operation = "MAXIMUM"  # light falls through it freely; the bed's own colour says how deep it lies
        t.links.new(ray.outputs["Is Shadow Ray"], either.inputs[0])
        t.links.new(ray.outputs["Is Diffuse Ray"], either.inputs[1])
        t.links.new(either.outputs[0], mix.inputs[0])
        t.links.new(b.outputs[0], mix.inputs[1])
        t.links.new(clear.outputs[0], mix.inputs[2])
        t.links.new(mix.outputs[0], t.nodes["Material Output"].inputs["Surface"])
        o.data.materials.append(mat)
        return o

    def strew(self, rng, name, objects, count, ends, low, high, sink, edge=0.0, weights=None):
        """Stones along the water, `edge` of them close to its sides."""
        y = ends[0] + (ends[1] - ends[0]) * rng.random(count) ** 1.5
        side = rng.choice([-1, 1], count)
        half = self.half(y)
        u = side * np.where(rng.random(count) < edge, rng.normal(1.25, 0.24, count) * half, rng.uniform(0, 1.9, count) * half)
        size = low * (high / low) ** (rng.random(count) ** 1.8)
        at = np.stack([self.middle(y) + u, y, self.bed(u, y) - sink * size], -1)
        return kit.scatter(name, objects, at, size, weights or [1] * len(objects), 0.25)
