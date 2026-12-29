"""Plants of the northern Yukon, grown in code for scripts/dev/red-tundra-scene.py: low shrubs, willows and thin northern spruces.
Each planted one takes its colour from the number `tone` of the point it stands on. All are one metre tall."""
import math

import bpy
import numpy as np

gen = np.random.default_rng(65)


def _paint(name, glow, low, high):
    """Leaves in the colour of their plant, each a little lighter or darker, and lit through from behind."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, link = m.node_tree.nodes, m.node_tree.links.new
    body = nodes["Principled BSDF"]
    tone, leaf, bright, dye = (nodes.new("ShaderNode" + k) for k in ("Attribute", "NewGeometry", "MapRange", "VectorMath"))
    tone.attribute_type, tone.attribute_name = "INSTANCER", "tone"
    bright.inputs[3].default_value, bright.inputs[4].default_value = low, high
    dye.operation = "SCALE"
    link(leaf.outputs["Random Per Island"], bright.inputs[0])
    link(tone.outputs["Vector"], dye.inputs[0])
    link(bright.outputs[0], dye.inputs["Scale"])
    link(dye.outputs[0], body.inputs["Base Color"])
    body.inputs["Roughness"].default_value, body.inputs["Specular IOR Level"].default_value = 0.6, 0.2
    through, both = nodes.new("ShaderNodeBsdfTranslucent"), nodes.new("ShaderNodeMixShader")
    both.inputs[0].default_value = glow
    link(dye.outputs[0], through.inputs[0])
    link(body.outputs[0], both.inputs[1])
    link(through.outputs[0], both.inputs[2])
    link(both.outputs[0], nodes["Material Output"].inputs[0])
    return m


def _bark(name, colour):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    body = m.node_tree.nodes["Principled BSDF"]
    body.inputs["Base Color"].default_value, body.inputs["Roughness"].default_value = (*colour, 1), 0.9
    return m


def _thing(name, leaves, wood, paints):
    """An object of four-cornered pieces: leaves first, then wood."""
    verts = np.concatenate([leaves.reshape(-1, 3), wood.reshape(-1, 3)])
    n = len(verts) // 4
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts.tolist(), [], np.arange(4 * n).reshape(-1, 4).tolist())
    for p in paints:
        me.materials.append(p)
    me.polygons.foreach_set("material_index", (np.arange(n) >= leaves.size // 12).astype("i4"))
    me.update()
    return bpy.data.objects.new(name, me)


def _cards(at, face, size, long=0.7):
    a = np.cross(face, gen.normal(size=at.shape))
    a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-9
    b = np.cross(face, a)
    b /= np.linalg.norm(b, axis=1, keepdims=True) + 1e-9
    s = size[:, None] / 2
    return np.stack([at - a * s, at - b * s * long, at + a * s, at + b * s * long], 1)


def _sticks(a, b, thick):
    way = b - a
    side = np.cross(way, gen.normal(size=a.shape))
    side *= thick[:, None] / (np.linalg.norm(side, axis=1, keepdims=True) + 1e-9)
    return np.stack([a - side, a + side, b + side * 0.4, b - side * 0.4], 1)


def shrubs(name, each, leaves, leaf, tall=1.0):
    """Shrubs of many stems from one root: each stem carries its own ragged tuft, so that no two have one outline."""
    paints, found = [_paint(name + " leaves", 0.30, 0.55, 1.35), _bark(name + " wood", (0.085, 0.060, 0.045))], []
    for t in range(each):
        stems = int(gen.integers(7, 17))
        turn, out = gen.uniform(0, math.tau, stems), gen.uniform(0.05, 0.62, stems) * gen.uniform(0.7, 1.2)
        high = tall * (1.0 - 0.55 * (out / 0.75) ** 2) * gen.uniform(0.62, 1.05, stems)
        tip = np.stack([out * np.cos(turn), out * np.sin(turn), high], -1)
        many = int(leaves * gen.uniform(0.7, 1.2))
        of = gen.integers(0, stems, many)
        up = gen.uniform(0.25, 1.0, many) ** 0.6
        spread = gen.normal(size=(many, 3)) * np.array((0.13, 0.13, 0.10)) * gen.uniform(0.6, 1.3, stems)[of][:, None]
        at = tip[of] * np.stack([up**1.3, up**1.3, up], -1) + spread
        at[:, 2] = np.maximum(at[:, 2], 0.02)
        face = at * (1, 1, 0.6) + (0, 0, 0.35) + gen.normal(size=at.shape) * 0.45
        found.append(_thing(f"{name} {t:02d}", _cards(at, face, leaf * gen.uniform(0.5, 1.4, many)), _sticks(tip * 0, tip, np.full(stems, 0.012)), paints))
    return found


def spruces(each):
    """Spruces of the far north: narrow, ragged, often leaning, with a club of cones at the top, skirts to the ground or a bare foot;
    every eighth one is dead."""
    paints = [_paint("needles", 0.12, 0.45, 1.5), _bark("spruce wood", (0.110, 0.095, 0.080))]
    found = []
    for t in range(each):
        dead = t % 8 == 7
        wide, foot, club = gen.uniform(0.075, 0.21), gen.uniform(0.0, 0.16), gen.uniform(0, 0.05)
        rows = int(gen.integers(20, 38))
        up = np.sort(foot + (0.97 - foot) * gen.uniform(0, 1, rows) ** 0.95)
        boughs = np.repeat(up, gen.integers(3, 7, rows))
        n = len(boughs)
        turn = gen.uniform(0, math.tau, n)
        heavy = gen.uniform(0, math.tau)  # the side away from the wind has the longer boughs
        belly = np.interp(boughs, [0, 0.12, 0.5, 0.85, 1.0], [0.75, 1.0, 0.72, 0.30, 0.10])
        long = wide * belly * gen.uniform(0.45, 1.30, n) * (1 + 0.28 * np.cos(turn - heavy)) + club * np.exp(-(((boughs - 0.93) / 0.035) ** 2))
        gap = np.sin(boughs * gen.uniform(9, 22) + turn + gen.uniform(0, 6)) > gen.uniform(0.80, 1.0)
        long = np.where(gap, long * 0.35, long)
        droop = gen.uniform(0.15, 0.65)
        lean = gen.normal(0, 0.035, 2)
        root = np.stack([lean[0] * boughs**2, lean[1] * boughs**2, boughs], -1)
        end = root + np.stack([long * np.cos(turn), long * np.sin(turn), -droop * long + 0.012], -1)
        cards = 1 if dead else 7
        s = np.tile(np.linspace(0.18, 1.0, cards), n) if not dead else np.ones(n)
        of = np.repeat(np.arange(n), cards)
        at = root[of] + (end - root)[of] * s[:, None] + gen.normal(size=(n * cards, 3)) * 0.007
        at[:, 2] -= 0.02 * s * gen.uniform(0, 1, len(s))
        size = (0.25 * long[of] + 0.022) * gen.uniform(0.7, 1.4, len(s)) * (0.25 if dead else 1)
        face = np.stack([0.5 * np.cos(turn[of]), 0.5 * np.sin(turn[of]), np.ones(len(of))], -1) + gen.normal(size=at.shape) * 0.45
        z = np.linspace(0, 1, 7)
        trunk = np.stack([lean[0] * z**2, lean[1] * z**2, z], -1)
        thick = 0.011 * (1.05 - z[:-1])
        wood = np.concatenate([_sticks(trunk[:-1], trunk[1:], thick), _sticks(trunk[:-1], trunk[1:], thick), _sticks(root, end, np.full(n, 0.0022))])
        found.append(_thing(f"spruce {t:02d}", _cards(at, face, size, 0.6), wood, paints))
    return found
