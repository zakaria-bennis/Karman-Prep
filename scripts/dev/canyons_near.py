"""Rock at the photographer's feet, made from a real photograph: a near rock is cut out of it, its own light and shade
taken off as far as they can be, and laid from the camera's side over a shape of our own, so that our sun lights it and
it moves as a near thing should. The photograph (free to use; named in CREDITS.md) stays out of the repository:
$PLACE_ASSETS/near/pexels-<number>.jpg.
"""
import math
import os

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter

ROOT = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "near")


def cut_out(photo, outline, wide=1600, band=9):
    """The part of a photograph inside `outline` (points on it when it is `wide` across), its edge found to the pixel.
    Gives the colours (linear) and how solid each point is, for the box around it, and that box."""
    import cv2

    img = cv2.imread(f"{ROOT}/pexels-{photo}.jpg")
    k = img.shape[1] / wide
    line = np.array(outline, float) * k
    low = np.maximum(np.floor(line.min(0) - 20), 0).astype(int)
    high = np.minimum(np.ceil(line.max(0) + 20), (img.shape[1], img.shape[0])).astype(int)
    img = img[low[1] : high[1], low[0] : high[0]]
    solid = np.zeros(img.shape[:2], "u1")
    cv2.fillPoly(solid, [np.round(line - low).astype(np.int32)], 1)
    half = cv2.resize(img, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)
    inside = cv2.resize(solid, (half.shape[1], half.shape[0]), interpolation=cv2.INTER_NEAREST) > 0
    # the photograph's own frame is no edge
    framed = np.pad(inside, 60, mode="edge")
    deep = distance_transform_edt(framed)[60:-60, 60:-60]
    out = distance_transform_edt(~framed)[60:-60, 60:-60]
    b = band * k / 2
    mask = np.where(deep > b, cv2.GC_FGD, np.where(out > b, cv2.GC_BGD, np.where(inside, cv2.GC_PR_FGD, cv2.GC_PR_BGD))).astype("u1")
    cv2.grabCut(half, mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
    found = ((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)).astype("u1")
    n, label, stats, _ = cv2.connectedComponentsWithStats(found)
    found = label == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    soft = cv2.resize(gaussian_filter(found.astype("f4"), 1.0), (img.shape[1], img.shape[0]), interpolation=cv2.INTER_CUBIC)
    alpha = np.clip((soft - 0.45) / 0.35, 0, 1)
    return (img[..., ::-1].astype("f4") / 255) ** 2.2, alpha, (*(low / k), *(high / k))


def rock(name, photo, outline, place, far, camera, tint, flat=0.55, hue=0.6, relief=1.0, cells=5, white=None, soft=1.0):
    """`place`(x, y) says where a point of the photograph (1600 wide) lands in our picture (0 to 1 from the left, from
    the top); `far`(x, y) how many metres off it is; `camera`: eye height, pitch, half its width in degrees, and
    height by width. `tint`: the rock's mean colour here; `soft` below 1 calms a harsh photograph."""
    import bpy
    import scene_kit as kit

    c, alpha, box = cut_out(photo, outline)
    if white is not None:  # what that light's own colour made of something gray
        c = c * (np.mean(white) / np.array(white, "f4"))
    gray = c @ np.array([0.3, 0.55, 0.15], "f4")
    s = c.shape[1] / 14
    around = gaussian_filter(gray * alpha, s) / np.maximum(gaussian_filter(alpha, s), 1e-3)
    skin = c / np.maximum(around, 0.01)[..., None] ** flat
    # its own hues, brought part of the way to that of the rock around
    luma = np.array([0.3, 0.55, 0.15], "f4")
    g = np.maximum(skin @ luma, 1e-4)[..., None]
    skin = g**soft * ((1 - hue) * skin / g + hue * np.array(tint, "f4") / np.dot(tint, luma))
    skin = np.clip(skin * np.dot(tint, luma) / (((skin @ luma) * alpha).sum() / alpha.sum()), 0.004, 0.8)
    rgba = np.dstack([np.where(skin <= 0.0031308, skin * 12.92, 1.055 * skin ** (1 / 2.4) - 0.055), alpha]).astype("f4")
    img = bpy.data.images.new(name, c.shape[1], c.shape[0], alpha=True)
    img.pixels.foreach_set(rgba[::-1].ravel())
    img.pack()

    rows, cols = c.shape[0] // cells, c.shape[1] // cells
    # hollows are darker, in flat light: that much of the shape can be read off the photograph
    small = lambda a, w: gaussian_filter(a, w)[:: cells, :: cells][:rows, :cols]
    level = np.log(np.maximum(gray, 0.004)) * alpha + (1 - alpha) * math.log(max(float((gray * alpha).sum() / alpha.sum()), 0.01))
    unit = c.shape[1] / 1600
    dent = sum(k * (small(level, w * unit) - small(level, 6 * w * unit)) for w, k in ((3, 0.035), (12, 0.12), (45, 0.40)))
    solid = np.pad(alpha > 0.5, 80, mode="edge")
    edge = distance_transform_edt(solid)[80:-80, 80:-80][:: cells, :: cells][:rows, :cols] / unit
    j, i = np.meshgrid((np.arange(rows) + 0.5) / rows, (np.arange(cols) + 0.5) / cols, indexing="ij")
    px, py = box[0] + i * (box[2] - box[0]), box[1] + j * (box[3] - box[1])
    away = far(px, py)
    away = away * (1 + 0.05 * np.exp(-edge / 14)) - relief * dent * away / 12
    u, v = place(px, py)
    eye, pitch, half, high = camera
    t, p = math.tan(math.radians(half)), math.radians(pitch)
    x, up = (2 * u - 1) * t, (1 - 2 * v) * t * high
    way = np.stack([x, math.cos(p) - up * math.sin(p), math.sin(p) + up * math.cos(p)], -1)
    way /= np.linalg.norm(way, axis=-1, keepdims=True)
    at = way * away[..., None] + [0, 0, eye]
    q = np.arange(rows * cols).reshape(rows, cols)
    faces = np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:], q[:-1, 1:]], -1)
    keep = small(alpha, 1.0)[:-1, :-1] > 0.002
    o = kit.mesh(name, at.reshape(-1, 3), faces[keep].reshape(-1, 4))
    uv = o.data.uv_layers.new(name="UVMap")
    corner = np.empty(len(o.data.loops), "i4")
    o.data.loops.foreach_get("vertex_index", corner)
    uv.data.foreach_set("uv", np.stack([i.ravel()[corner], 1 - j.ravel()[corner]], -1).astype("f4").ravel())
    o.data.polygons.foreach_set("use_smooth", np.ones(len(o.data.polygons), bool))
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    body, tex, bump, dark = nodes["Principled BSDF"], nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeBump"), nodes.new("ShaderNodeRGBToBW")
    tex.image = img
    link(tex.outputs[0], body.inputs["Base Color"])
    link(tex.outputs[1], body.inputs["Alpha"])
    link(tex.outputs[0], dark.inputs[0])
    link(dark.outputs[0], bump.inputs["Height"])
    bump.inputs["Distance"].default_value = 0.07
    link(bump.outputs[0], body.inputs["Normal"])
    body.inputs["Roughness"].default_value, body.inputs["Specular IOR Level"].default_value = 0.9, 0.15
    o.data.materials.append(mat)
    return o
