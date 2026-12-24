"""Both pictures of the jungle, from one: the wet dusk render (scripts/dev/jungle-scene.py night), opened up to a rainy day,
and let down to a bluer evening.

    python scripts/dev/jungle-rain.py /tmp/jungle-night.exr /tmp/jungle-rain-day.exr /tmp/jungle-rain-night.exr

The day is what a camera makes of that light with a longer shutter. More of the render's own grain comes back here than
camera.read gives: a wet leaf is never smooth. Where a leaf's shadow lies as a ruled line on the leaf before it, the line is
softened (SOFT): in the open such a shadow has a wide edge.
"""
import sys

import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter

LUMA = np.array([0.2126, 0.7152, 0.0722], "f4")
#: left, right, top, bottom of the leaves (parts of the picture), how far the edge is spread (dots), and how much of it goes
SOFT = ((0.372, 0.452, 0.53, 0.73, 14, 0.8), (0.812, 0.905, 0.47, 0.72, 14, 0.3))

taken, day, dusk = sys.argv[1:4]
file = OpenEXR.File(taken)
picture = file.channels()["Combined"].pixels
light = picture[..., :3].astype("f4")
raw = None
for part in OpenEXR.File(taken + ".clear.exr").parts:
    for key, channel in part.channels.items():
        if "Noisy" in key:
            raw = channel.pixels[..., :3].astype("f4") @ LUMA
        elif "Combined" in key:
            clean = channel.pixels[..., :3].astype("f4") @ LUMA
grain = np.clip((raw + 1e-4) / (clean + 1e-4) - 1, -0.4, 0.4)
light *= (1 + 0.22 * grain)[..., None]
del raw, clean, grain

h, w = light.shape[:2]
for left, right, top, bottom, wide, much in SOFT:
    a, b, c, d = int(left * w), int(right * w), int(top * h), int(bottom * h)
    piece = light[c:d, a:b]
    tone = np.log(piece @ LUMA + 1e-4)
    # the wide differences, taken twice: once with their edge, once without. Veins and grain stay as they are
    edge, none = gaussian_filter(tone, 1.6), gaussian_filter(tone, wide)
    y, x = np.mgrid[0 : d - c, 0 : b - a]
    inside = np.clip(np.minimum(np.minimum(x, b - a - x) / 40, np.minimum(y, d - c - y) / 40), 0, 1)
    piece *= np.exp(np.clip(none - edge, -0.5, 0.5) * much * inside)[..., None]


def save(path, gain, tint, colour):
    c = light * gain * np.array(tint, "f4")
    gray = (c @ LUMA)[..., None]
    out = picture.copy()
    out[..., :3] = np.maximum(gray + (c - gray) * colour, 0)
    spots = {k: v.pixels for k, v in file.channels().items() if k.startswith("Position")}
    OpenEXR.File({"compression": OpenEXR.ZIP_COMPRESSION, "type": OpenEXR.scanlineimage}, {"Combined": out, **spots}).write(path)


save(day, 5.5, (1.06, 1.0, 1.02), 0.90)
save(dusk, 1.0, (0.80, 0.98, 1.30), 0.85)
