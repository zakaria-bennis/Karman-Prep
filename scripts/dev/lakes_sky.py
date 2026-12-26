"""A photographed sky for a lake: laid behind the land once the picture is rendered (lakes-plate.py), and shown to the water while
it is rendered, so that the water mirrors the very sky one sees."""
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402


DIP = 0.0  # degrees by which the horizon lies under the level of the eye: from a mountain over a lowland or the sea, 1 or 2


def smooth(low, high, x):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def laid(shape, half, pitch, spec, night=False):
    """The sky as light, filling a picture of this shape from its top down to the horizon. `spec`: photograph:flip:light:colour
    kept[:share of its height used[:degrees right, degrees up of a low full moon]]. What plate.ts does to light at the very end is undone here first, so that the sky
    comes out as it was photographed."""
    photo, flip, light, keep, used, moon = [*spec.split(":"), "1", ""][:6] if spec.count(":") == 3 else [*spec.split(":"), ""][:6]
    h, w = shape
    foot = int(np.clip(h / 2 + np.tan(np.radians(pitch + DIP)) / np.tan(np.radians(half)) * w / 2, h * 0.2, h)) + 8
    im = Image.open(f"{os.environ['PLACE_ASSETS']}/skies/{photo}.jpg").convert("RGB")
    im = im.crop((0, 0, im.width, int(im.height * float(used))))
    k = max(w / im.width, foot / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    left = (im.width - w) // 2
    c = (np.asarray(im.crop((left, im.height - foot, left + w, im.height)), "f4") / 255) ** 2.2 * 0.97
    b = 1 - 0.8 * c
    c = 0.18 * ((np.sqrt(b * b + 0.16 * c) - b) * 12.5 / 0.18) ** (1 / (1.3 if night else 1.18))
    c = c[:, ::-1] if int(flip) else c
    gray = (c @ camera.LUMA)[..., None]
    c = np.maximum(gray + (c - gray) * float(keep), 0) * float(light)
    c = np.concatenate([c, np.repeat(c[-1:], h - foot, 0)]) if foot < h else c
    return c + moonrise(shape, half, pitch, *map(float, moon.split(","))) if moon else c


def moonrise(shape, half, pitch, right, up):
    """The light of a full moon just risen, at its true size: gold through the thick air, its seas darker, a wide glow in the haze."""
    h, w = shape
    x, y = (np.arange(w) + 0.5) / w * 2 - 1, (h / 2 - np.arange(h) - 0.5) / w * 2
    x, y = np.meshgrid(x * np.tan(np.radians(half)), y * np.tan(np.radians(half)))
    a = np.radians(pitch)
    ahead, high = np.cos(a) - y * np.sin(a), y * np.cos(a) + np.sin(a)
    far = np.sqrt(x * x + ahead * ahead + high * high)
    r, u = np.radians(right), np.radians(up)
    off = np.degrees(np.arccos(np.clip((x * np.sin(r) * np.cos(u) + ahead * np.cos(r) * np.cos(u) + high * np.sin(u)) / far, -1, 1)))
    dot = np.degrees(2 * np.tan(np.radians(half)) / w)
    disc = np.clip((0.262 - off) / dot + 0.5, 0, 1)
    seas = 0.86 + 0.14 * np.sin(np.degrees(np.arctan2(x, ahead) - r) * 13 + 0.6) * np.cos(np.degrees(np.arctan2(high, ahead) - u) * 11 + 0.4)
    glow = 0.10 * np.exp(-off / 1.3) + 0.045 * np.exp(-off / 5.5)
    return ((2.6 * disc * seas + glow * (1 - disc))[..., None] * np.array((1.0, 0.66, 0.30))).astype("f4")


def by_night(shape, half, pitch, stars, glow=None):
    """The true stars (`stars`: see camera.night_sky) and, where a place has them, polar lights over them: `glow` is a `spec` of
    a photograph, of which only the light above its own dark sky is taken, pale and soft, and laid low: they stand far off,
    in the lower half of the sky."""
    sky = camera.night_sky(shape[1], shape[0], pitch, half, *map(float, stars.split(":")))
    if glow:
        from scipy.ndimage import gaussian_filter

        c = laid(shape, half, pitch, glow, night=True)
        c = np.maximum(c - np.percentile(c.reshape(-1, 3), 45, axis=0) * 1.15, 0)
        foot = int(np.clip(shape[0] / 2 + np.tan(np.radians(pitch)) / np.tan(np.radians(half)) * shape[1] / 2, 1, shape[0]))
        rows = foot - (foot - np.arange(shape[0])) / 0.68
        c = np.where((rows >= 0)[:, None, None], c[np.clip(rows, 0, shape[0] - 1).astype(int)], 0) * smooth(0, 0.25 * foot, rows)[:, None, None]
        soft = shape[1] / 2560
        sky = sky + gaussian_filter(c, (7 * soft, 7 * soft, 0))
    return sky


def mirrored(half, pitch, spec, gain, night=False):
    """`spec` may be a finished sky too, 1280 dots wide. Only what shines sees it: the land keeps the light of its own sky. `gain`: the brightness plate.py will give the picture.
    `night`: True under the moon, "dusk" for a dusk, which keeps its colours."""
    import bpy

    sky = (laid((800, 1280), half, pitch, spec, bool(night)) if isinstance(spec, str) else spec) / gain
    if night is True:  # camera.by_moon will take almost half the colour away
        gray = (sky @ camera.LUMA)[..., None]
        sky = np.maximum(gray + (sky - gray) / 0.55, 0)
    lon, lat = np.meshgrid((np.arange(4096) + 0.5) / 4096 * 2 * np.pi - np.pi, (np.arange(2048) + 0.5) / 2048 * np.pi - np.pi / 2)
    x, y, z = np.cos(lon) * np.cos(lat), -np.sin(lon) * np.cos(lat), np.abs(np.sin(lat))  # as Blender lays a round sky
    a, t = np.radians(pitch), np.tan(np.radians(half))
    ahead, up = np.maximum(y * np.cos(a) + z * np.sin(a), 0.05), z * np.cos(a) - y * np.sin(a)

    def fold(v, n):  # beyond the photograph its own mirror image goes on
        v = np.abs(v) % (2 * n - 2)
        return np.where(v > n - 1, 2 * n - 2 - v, v).astype(int)

    level = int(np.clip((0.5 + np.tan(a) / t * 0.8) * 800, 100, 799))  # the photograph ends at the horizon
    row = np.minimum((0.5 - up / ahead / t * 0.8) * 800, level)
    c = sky[fold(row, level + 1), fold((x / ahead / t + 1) / 2 * 1280, 1280)]
    # above the picture the sky only goes on, without a second set of clouds
    c = c + (np.median(sky[:60], (0, 1)) - c) * smooth(0, -140, row)[..., None]
    image = bpy.data.images.new("mirrored sky", 4096, 2048, float_buffer=True)
    image.pixels.foreach_set(np.concatenate([c, np.ones_like(c[..., :1])], -1).astype("f4").ravel())
    # sampled as a lamp, the sky would send the water the light that is meant for the land
    bpy.context.scene.world.cycles.sampling_method = "NONE"
    tree = bpy.context.scene.world.node_tree
    behind = tree.nodes["Background"]
    out = next(n for n in tree.nodes if n.type == "OUTPUT_WORLD")
    photo, seen, both, path = (tree.nodes.new(k) for k in ("ShaderNodeTexEnvironment", "ShaderNodeBackground", "ShaderNodeMixShader", "ShaderNodeLightPath"))
    photo.image = image
    tree.links.new(photo.outputs[0], seen.inputs[0])
    tree.links.new(path.outputs["Is Glossy Ray"], both.inputs[0])
    tree.links.new(behind.outputs[0], both.inputs[1])
    tree.links.new(seen.outputs[0], both.inputs[2])
    tree.links.new(both.outputs[0], out.inputs[0])
