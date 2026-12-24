"""A northern forest in the first week of October: every broad tree in one colour of its own, in stands as the kinds grow, with
the pines dark between them. Scanned trees (Poly Haven, CC0); only their leaves take the colour.
"""
import importlib

import bpy
import numpy as np

lakes = importlib.import_module("lakes-kit")
import lakes_survey as survey  # noqa: E402

#: (leaf colour, how common): red maple, sugar maple, birch and beech, oak, what is still green
KINDS = (((0.33, 0.055, 0.034), 2.8), ((0.40, 0.165, 0.050), 2.6), ((0.44, 0.31, 0.080), 3.4), ((0.20, 0.105, 0.052), 1.8), ((0.13, 0.165, 0.048), 5.0))
LEAF = 0.137  # how bright a leaf of the scans is
_LEAVED = {}


def leaved(asset, thing, high):
    """A scanned tree a metre tall whose leaves take the colour given to the point it stands on."""
    if thing not in _LEAVED:
        tree = lakes.kit.grab(asset, [thing])[0]
        for m in tree.data.materials:
            leaf, p = "lea" in m.name or len(tree.data.materials) == 1, lakes.Paint("", m)
            for n in [n for n in p.t.nodes if n.type == "TEX_IMAGE" and n.image and n.image.colorspace_settings.name == "sRGB"]:
                to = [k.to_socket for k in n.outputs[0].links]
                c = p.node("ShaderNodeHueSaturation", None, 0.0 if leaf else 0.4, 1.0 if leaf else 0.35, 1.0, n.outputs[0]).outputs[0]
                if leaf:
                    c = p.mix(1.0, c, p.node("ShaderNodeAttribute", attribute_type="INSTANCER", attribute_name="tint").outputs["Color"], "MULTIPLY")
                for socket in to:
                    p.put(c, socket)
            for n in [n for n in p.t.nodes if leaf and n.type == "BSDF_PRINCIPLED"]:
                n.inputs["Specular IOR Level"].default_value = 0.22  # else every leaf is a spark
        co = np.empty(len(tree.data.vertices) * 3, "f4")
        tree.data.vertices.foreach_get("co", co)
        tree.data.vertices.foreach_set("co", co / high)
        _LEAVED[thing] = tree.data
    return bpy.data.objects.new(thing, _LEAVED[thing])


def broad(name, spots, colours, level=1, sway=0.05, only=None):
    """Broad trees at `spots` (x, y, height of the ground, height of the tree), each in its own of `colours`."""
    x, y, h, tall = spots
    models = [(a, f"{a}_LOD{level}", high, often) for a, _, high, often in survey.BUSH[:3] if only in (None, a)]
    trees = [leaved(a, thing, high) for a, thing, high, _ in models]
    at = lakes.kit.scatter(name, trees, np.stack([x, y, h - 0.3], -1), tall, [m[3] for m in models], sway)
    colour = np.concatenate([colours / LEAF, np.ones((len(x), 1))], 1).astype("f4")
    at.data.attributes.new("tint", "FLOAT_COLOR", "POINT").data.foreach_set("color", colour.ravel())
    return at


def stands(x, y, seed=9):
    """The colour of a broad tree at every place: each kind has ground it likes, and no two trees turn alike."""
    from scipy.ndimage import map_coordinates

    r = np.random.default_rng(seed)
    score = []
    for k, (_, often) in enumerate(KINDS):
        like = lakes.soft((256, 256), (9, 3), seed + k)
        like = map_coordinates(like, [y / 55 % 256, x / 55 % 256], order=1, mode="wrap")
        score.append(np.log(often) + 1.4 * like + r.gumbel(size=len(x)))
    pick = np.argmax(score, 0)
    own = np.array([c for c, _ in KINDS])[pick]
    turned = np.array([c for c, _ in KINDS])[r.integers(0, 3, len(x))]
    own = own + (turned - own) * r.uniform(0, 0.35, (len(x), 1))
    return own * r.uniform(0.65, 1.25, (len(x), 1)) * r.uniform(0.9, 1.1, (len(x), 3))


def planted(land, start, end, half, apart, seed):
    """Places for trees on the dry land between two distances, about `apart` metres from each other: (x, y, height of the ground)."""
    r = np.random.default_rng(seed)
    wide = end * half + 30
    x, y = np.meshgrid(np.arange(-wide, wide, apart), np.arange(start, end, apart))
    x, y = (v.ravel() + r.uniform(-0.42, 0.42, v.size) * apart for v in (x, y))
    keep = np.abs(x) < y * half + 30
    x, y = x[keep], y[keep]
    h = land.at(None, x, y)
    keep = h > 1.0
    return x[keep], y[keep], h[keep]
