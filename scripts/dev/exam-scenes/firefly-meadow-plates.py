"""Makes the firefly meadow's pictures out of its two renders (firefly-meadow.py).

    python scripts/dev/exam-scenes/firefly-meadow-plates.py <day.exr> <night.exr>

Writes public/exam-scenes/firefly-meadow/: day.webp and night.webp (light as its square root, clear where the sky is)
and form.webp, a little smaller: red and green how a stem or petal faces (sideways, up), blue how far it is. Each has a
smaller one for a small card. Needs numpy, scipy, pillow, OpenEXR.
"""
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, median_filter

TO = "public/exam-scenes/firefly-meadow"
TOP, FOOT = 60, 420  # the rows of 460 that a card can show; field.ts has them as slopes
SHARP = 1.7  # meters, as in the render
NEAR, FAR = 0.8, 60.0  # meters; field.ts has the same two


def read(file):
    """The picture, where each point is, and how it faces: Blender writes each as a part of its own."""
    found = {k: v.pixels.astype("f4") for part in OpenEXR.File(file).parts for k, v in part.channels.items()}
    three = lambda name: np.stack([found[f"ViewLayer.{name}.{k}"] for k in "XYZ"], -1)  # noqa: E731
    return {"Combined": found["ViewLayer.Combined"], "Position": three("Position"), "Normal": three("Normal")}


def spread(c, solid):
    """Color goes on past the edges, so nothing of the empty sky shows along them."""
    near = distance_transform_edt(~solid, return_distances=False, return_indices=True)
    return np.where(solid[..., None], c, c[near[0], near[1]])


def save(a, name, wide, quality):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype("u1"))
    im.resize((wide, round(wide * im.height / im.width)), Image.LANCZOS).save(f"{TO}/{name}.webp", quality=quality, alpha_quality=75, method=6)


for light, file, gain, quality in (("day", sys.argv[1], 0.62, 80), ("night", sys.argv[2], 0.95, 84)):
    layers = read(file)
    k = len(layers["Combined"]) / 460  # a trial render may be smaller
    rows = slice(round(TOP * k), round(FOOT * k))
    whole = layers["Combined"][rows]
    a = whole[..., 3]
    # far out of focus the grass's upper edge is made of single dots: there it is evened out, but not on what is sharp
    deep = np.where(a > 0.02, layers["Position"][rows][..., 1], 99)
    crisp = gaussian_filter((np.abs(deep - SHARP) < 0.45).astype("f4"), 0.6)
    even = np.maximum(gaussian_filter(np.where(crisp > 0.3, median_filter(a, 9), a), 3.2 * k), a * np.clip(crisp * 1.5, 0, 1))
    c = spread(whole[..., :3] / np.maximum(a, 1e-3)[..., None], a > 0.35)
    c = c * gain
    c = np.sqrt(np.clip(c / (1 + 0.18 * c), 0, 1))
    picture = np.dstack([c, even])
    save(picture, light, 2048, quality)
    save(picture, f"{light}-small", 1024, quality + 4)

where, face = layers["Position"][rows], layers["Normal"][rows]
solid = (a > 0.6) & (where[..., 1] > 0.3)
far = np.log(np.clip(spread(where[..., 1:2], solid)[..., 0], NEAR, FAR) / NEAR) / np.log(FAR / NEAR)
far = median_filter(far, 5)
face = np.stack([gaussian_filter(spread(face, solid)[..., k], 0.8) for k in (0, 2)], -1)
form = np.dstack([face * 0.5 + 0.5, far])
save(form, "form", 1536, 88)
save(form, "form-small", 768, 86)
