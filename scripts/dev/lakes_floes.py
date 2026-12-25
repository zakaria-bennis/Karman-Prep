"""Ice cut from real photographs and stood up in our own lagoon. Each piece is outlined by hand below, cut along its true edge,
freed of its photograph's colour cast, and laid over a solid shape of our own: full in the middle, thin at the rim, floating
at z = 0. The photographs (Pexels licence) are named in public/places/glacier-lagoon/CREDITS.md and never kept in the repository.
"""
import os

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

ASSETS = os.environ.get("PLACE_ASSETS", "/tmp/place-assets")
# piece: photograph, a loose outline in hundredths of its width and height, and how much of its colour is kept
PIECES = {
    "arch": (17737294, "20,84 24,77 31,76 32,64 43,64 57,65.5 62,69 77,67.5 82,70 88,79 84,86 60,87 28,86"),
    "slab": (17737294, "58,51 61,50.5 66,54 75,57 82,52 88,51.5 97.5,54 99.7,66 99,69.5 78,69.7 64,69.7 58,66.5"),
    "fin": (2229887, "12.5,79 16,74 22,68.5 28,68.5 35,73.5 53.5,74 53.8,80.6 44,82.5 13,82"),
    "castle": (2229887, "33.5,60 37,54 41,47 55,45 56,38.5 60,38.5 61,44 67,42 73.5,44 76,49 83,54 85.5,59 74,62.3 50,62 34,61.6"),
    "raft": (2229887, "8.8,55 11,50.5 22,50 30,52 35,49.8 40.5,50 40.5,55 37,57.2 9,56.6"),
    "ridge": (4156977, "10.5,57 14,49 22,44.5 30,47 41.5,49 42,41 50,37 54,34.8 60,40 68,43 78,42.5 80,48 82,55 81,60.8 48,61 12,58.7"),
    "wreck": (17737292, "32.5,89 37,82 42,79 41,66 47,64 54,70 60,65 66,58.5 77,58 81,68 88,73 93,79 92,85 86,86.5 86,89.5 52,91 33,90.2"),
    "wash": (17737292, "14.5,96.5 25,93 28,89 35,89 36,93 39.5,95.5 38,97.3 20,97.5"),
    "comb": (17737292, "47,95.5 58,90 70,87 79,87.5 86.5,91 80,95 70,98.3 52,97.8"),
    "glass": (464363, "5,79 9,70 14,57 27,56 40,55.5 47,60.5 45.5,51 48,50.5 56,58.5 60.5,60 60.5,50.5 73,47.5 85,41.8 88,44.5 90.5,70 91.7,79.5 60,80.4 6,80.3", 0.32),
    "wedge": (7727848, "54.3,78 57,76.5 64,74.5 66,71 72,71 74,76 71,79 63,79.5 55,79"),
    "loaf": (7727848, "69.3,53 70.5,48.5 76,47.8 84.3,49.5 84.5,54 79,55.7 71,55.7"),
    "jewel": (13314281, "2,81 4,66 10,62 11,48 17,38.5 20,43 24,32.5 31,37 38,32.5 44,38 51,40 52,50 59,49 67,54 70,61 79,65 83,72 86,82.3 40,83 3,83", 0.5),
    "cake": (29885472, "25.5,50 28,38 31,30 38,29 46,27 50,34 64,38 75,47 77.5,57 70,64 55,66.5 40,64 27,58"),
    "tent": (29213491, "25,70.6 33,67.8 38,61.5 43,57.6 49,59.4 56,63.6 62.5,68.2 55,69.9 30,71.3", 0.5),
    "salt": (29213491, "57,81.8 63,79.7 69,78.3 76,80 82.5,83.2 76,85.3 60,85.5", 0.4),
    "sugar": (29213491, "20,86 22,79 28,75.5 40,75.2 57,76.2 56,81.8 50,86.4 30,87.4", 0.4),
    "fish": (26082868, "22.5,45 26,39 32,40 37,43.5 47,41 53,43 70,45 80.5,53 76,56 55,57 49,61 44,62.5 36,58 30,51"),
    "twin": (2575005, "22,47 25,41 30,42 40,46 53,49 60,43 68,44.5 72,42.5 79,47 82.5,50 81,59 75,61.2 45,61 24,61", 0.45),
    "knob": (7727848, "31.4,51 34.2,46.5 39.1,46.5 41.2,51 42.6,55.9 38.4,57 37,54.8 32.8,53.7"),
    "chip": (26082868, "14.5,80 16.5,78 20,78 21.5,80 19,82 16,82"),
    "flake": (26082868, "28.5,94 30,91.5 34,91.5 36,94 33,95.8 30,95.5"),
    "crust": (26082868, "39,84 42,81.5 45.5,82.5 44,85 40,85.7"),
}  # fmt: skip


def cut(name, wide=1700):
    """The piece as an sRGB picture with its own edge, cast removed: the brightest ice is all but white, as it is."""
    import cv2

    file = f"{ASSETS}/floe_{name}.png"
    if os.path.exists(file):
        return file
    photo, outline, keep = (*PIECES[name], 0.52)[:3]
    whole = cv2.imread(f"{ASSETS}/ice/{photo}.jpg")
    at = np.array([[float(v) for v in p.split(",")] for p in outline.split()]) / 100 * [whole.shape[1], whole.shape[0]]
    pad = 0.05 * np.ptp(at[:, 0])
    low, high = np.maximum(at.min(0) - pad, 0).astype(int), np.minimum(at.max(0) + pad, [whole.shape[1], whole.shape[0]]).astype(int)
    part, at = whole[low[1] : high[1], low[0] : high[0]], at - low
    k = min(1, wide / part.shape[1])
    part, at = cv2.resize(part, None, fx=k, fy=k, interpolation=cv2.INTER_AREA), at * k
    loose = np.zeros(part.shape[:2], "u1")
    cv2.fillPoly(loose, [at.astype("i4")], 1)
    deep = distance_transform_edt(loose)
    seen = np.where(loose == 1, cv2.GC_PR_FGD, cv2.GC_BGD).astype("u1")
    seen[deep > 0.055 * part.shape[1]] = cv2.GC_FGD
    cv2.grabCut(part, seen, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    solid = np.isin(seen, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype("u1")
    n, areas, stats, _ = cv2.connectedComponentsWithStats(solid)
    solid = (areas == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype("u1") if n > 1 else solid
    solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, np.ones((3, 3), "u1"))
    rows = np.where(solid.any(1))[0]
    columns = np.where(solid.any(0))[0]
    box = slice(rows[0], rows[-1] + 1), slice(columns[0], columns[-1] + 1)
    solid, c = solid[box], (part[box][..., ::-1] / 255.0) ** 2.2
    light = c @ [0.2126, 0.7152, 0.0722]
    top = c[(solid == 1) & (light > np.quantile(light[solid == 1], 0.93))].mean(0)
    c = c / top * [0.80, 0.83, 0.835]
    gray = (c @ [0.2126, 0.7152, 0.0722])[..., None]
    c = np.clip(gray + (c - gray) * keep, 0.004, 1)
    # the colour of the ice goes on past its edge, so that no water or sky clings to it
    inside = distance_transform_edt(solid) > 2.5
    near = distance_transform_edt(~inside, return_indices=True)[1]
    c = c[near[0], near[1]]
    alpha = np.clip(gaussian_filter(solid.astype("f4"), 0.8) * 2 - 0.75, 0, 1)
    rgba = np.concatenate([c[..., ::-1] ** (1 / 2.2), alpha[..., None]], -1)
    cv2.imwrite(file, (rgba * 255 + 0.5).astype("u1"))
    return file


def floe(Paint, name, through, lean=0.25, sink=0.05):
    """The piece one metre long, its middle at the origin, its photograph towards -y. Our own sun and moon light it: evenly for
    the most part, since the photograph holds the light of its own small shapes already; `lean`: how much our shape adds. `through`: the light
    that comes through the ice from behind, as it does when the sun stands beyond it."""
    import bpy
    from PIL import Image

    file = cut(name)
    alpha = np.asarray(Image.open(file))[..., 3] / 255.0
    gray = np.asarray(Image.open(file).convert("L")) / 255.0
    high, wide = alpha.shape
    k = max(1, wide // 420)
    solid = np.pad(alpha > 0.02, 1)
    # full in the middle, thin at the rim; the foot of it is as deep as the middle, for it goes on under the water
    under = np.concatenate([solid, np.repeat(solid[-3:-2], high // 2, 0)])
    rim = np.clip(distance_transform_edt(under)[1 : high + 1, 1:-1] / (0.30 * high), 0, 1)
    full = np.sqrt(np.clip(1 - (1 - rim) ** 2, 0, 1)) * min(0.55 * high / wide, 0.22)
    full = gaussian_filter(full, 2) + 0.05 * high / wide * (gaussian_filter(gray, 0.012 * wide) - gaussian_filter(gray, 0.06 * wide))
    v, u = np.meshgrid(np.arange(0, high, k), np.arange(0, wide, k), indexing="ij")
    out = map_coordinates(full, [v, u], order=1)
    p = np.stack([u / wide - 0.5, -out, (high - v) / wide - sink * high / wide], -1).reshape(-1, 3)
    kept = distance_transform_edt(~solid)[1:-1, 1:-1][v, u] < 2 * k
    n = np.arange(v.size).reshape(v.shape)
    faces = np.stack([n[1:, :-1], n[1:, 1:], n[:-1, 1:], n[:-1, :-1]], -1)[kept[1:, :-1] | kept[1:, 1:] | kept[:-1, 1:] | kept[:-1, :-1]]
    m = bpy.data.meshes.new(name)
    m.from_pydata(p.tolist(), [], faces.tolist())
    uv = np.stack([(u + 0.5) / wide, 1 - (v + 0.5) / high], -1).reshape(-1, 2)
    m.uv_layers.new().data.foreach_set("uv", uv[faces.ravel()].astype("f4").ravel())
    m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    o = bpy.data.objects.new(name, m)
    q = Paint(name)
    tree = q.m.node_tree
    photo = q.node("ShaderNodeTexImage")
    photo.image, photo.extension = bpy.data.images.load(file), "EXTEND"
    facing = q.node("ShaderNodeMix", data_type="VECTOR")
    facing.inputs[0].default_value = lean
    tree.links.new(q.node("ShaderNodeNewGeometry").outputs["Normal"], facing.inputs[5])
    even = q.node("ShaderNodeVectorTransform")
    even.vector_type, even.convert_from, even.convert_to = "NORMAL", "OBJECT", "WORLD"
    even.inputs[0].default_value = (0.0, -0.62, 0.78)
    tree.links.new(even.outputs[0], facing.inputs[4])
    matt, clear, both = q.node("ShaderNodeBsdfDiffuse"), q.node("ShaderNodeBsdfTransparent"), q.node("ShaderNodeMixShader")
    tree.links.new(photo.outputs[0], matt.inputs[0])
    tree.links.new(facing.outputs[1], matt.inputs["Normal"])
    glow, ice = q.node("ShaderNodeEmission"), q.node("ShaderNodeAddShader")
    glow.inputs[1].default_value = through
    tree.links.new(photo.outputs[0], glow.inputs[0])
    tree.links.new(matt.outputs[0], ice.inputs[0])
    tree.links.new(glow.outputs[0], ice.inputs[1])
    for a, b in ((photo.outputs[1], 0), (clear.outputs[0], 1), (ice.outputs[0], 2)):
        tree.links.new(a, both.inputs[b])
    tree.links.new(both.outputs[0], next(x for x in tree.nodes if x.type == "OUTPUT_MATERIAL").inputs[0])
    m.materials.append(q.m)
    return o


def afloat(o, x, y, long, flip=False, turn=0.0):
    """A copy of a piece, `long` metres, its face to the camera at the origin."""
    import bpy

    c = bpy.data.objects.new(o.name, o.data)
    c.location, c.scale = (x, y, 0), (-long if flip else long, long, long)
    c.rotation_euler = (0, 0, -np.arctan2(x, y) + turn)
    bpy.context.scene.collection.objects.link(c)
    return c


if __name__ == "__main__":
    for name in PIECES:
        cut(name)
