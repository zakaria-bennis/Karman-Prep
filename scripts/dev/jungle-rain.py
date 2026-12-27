"""Both pictures of the jungle, from one: the wet dusk render (scripts/dev/jungle-scene.py night), opened up to a rainy day,
and let down to a bluer evening.

    python scripts/dev/jungle-rain.py /tmp/jungle-night.exr /tmp/jungle-rain-day.exr /tmp/jungle-rain-night.exr

The day is what a camera makes of that light with a longer shutter. More of the render's own grain comes back here than
camera.read gives: a wet leaf is never smooth. Where a leaf's shadow lies as a ruled line on the leaf before it, the line is
lifted (SHADED): under a white sky nothing throws one.
"""
import sys

import numpy as np
import OpenEXR
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

LUMA = np.array([0.2126, 0.7152, 0.0722], "f4")
#: big leaves with another leaf's shadow on them (their outlines, in dots of a picture 2560 wide), and how much of it is lifted
SHADED = (
    (0.8, ((1000, 894), (1028, 854), (1093, 889), (1146, 879), (1153, 939), (1138, 1014), (1123, 1064), (1078, 1116), (1053, 1114), (998, 1064), (988, 1004), (993, 944))),
    (0.7, ((2092, 800), (2132, 765), (2212, 765), (2204, 810), (2182, 860), (2187, 910), (2142, 990), (2092, 1030), (2042, 990), (2037, 920), (2052, 860))),
    (0.7, ((637, 716), (702, 711), (734, 776), (750, 866), (727, 926), (692, 921), (662, 866), (650, 791), (637, 766))),
)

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

for much, outline in SHADED:
    form = Image.new("L", light.shape[1::-1])
    ImageDraw.Draw(form).polygon(outline, fill=255)
    leaf = gaussian_filter(np.asarray(form, "f4") / 255, 2)
    y, x = np.nonzero(leaf > 0.01)
    box = np.s_[y.min() : y.max() + 1, x.min() : x.max() + 1]
    piece, leaf = light[box], leaf[box]
    tone = np.log(piece + 1e-4)
    wide = gaussian_filter(tone, (2.5, 2.5, 0))
    low, high = np.percentile(wide[leaf > 0.9], (25, 85), axis=0)
    lit = np.clip((wide - low) / (high - low), 0, 1).mean(-1)
    piece *= np.exp((high - low) * (1 - lit * lit * (3 - 2 * lit))[..., None] * leaf[..., None] * much)


def save(path, gain, tint, colour):
    c = light * gain * np.array(tint, "f4")
    gray = (c @ LUMA)[..., None]
    out = picture.copy()
    out[..., :3] = np.maximum(gray + (c - gray) * colour, 0)
    spots = {k: v.pixels for k, v in file.channels().items() if k.startswith("Position")}
    OpenEXR.File({"compression": OpenEXR.ZIP_COMPRESSION, "type": OpenEXR.scanlineimage}, {"Combined": out, **spots}).write(path)


save(day, 5.5, (1.06, 1.0, 1.02), 0.90)
save(dusk, 1.0, (0.80, 0.98, 1.30), 0.85)
