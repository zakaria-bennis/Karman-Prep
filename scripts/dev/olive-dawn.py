"""The olive plain before sunrise: the land from its own dark render, and over it the day's real clouds let down to that hour,
with the first ember low on the right, where the sun will come up from the sea.

    python scripts/dev/olive-dawn.py /tmp/olive-day.exr /tmp/olive-night.exr /tmp/olive-dawn.exr
"""
import sys

import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter

PITCH, HALF = np.radians(-5.5), np.radians(27.0)
day, night, out = sys.argv[1:4]


def parts(file):
    return {name: c.pixels for part in file.parts for name, c in part.channels.items()}


a, file = parts(OpenEXR.File(day)), OpenEXR.File(night)
b = parts(file)
name = next(k for k in b if "Combined" in k)
where = np.stack([next(v for k, v in b.items() if k.endswith("Position." + x)) for x in "XYZ"], -1)
sky = np.abs(where).sum(-1) < 1e-3
sea = ~sky & (where[..., 2] < where[..., 2][~sky].min() + 1.4) & (where[..., 1] > 7000)
h, w = sky.shape
x, z = np.meshgrid((np.linspace(-1, 1, w)) * np.tan(HALF), np.linspace(1, -1, h) * np.tan(HALF) * h / w)
up = np.degrees(np.arctan2(np.sin(PITCH) + z * np.cos(PITCH), np.hypot(np.cos(PITCH) - z * np.sin(PITCH), x)))
aside = np.degrees(np.arctan(x)) - 30
light = a[name][..., :3].astype("f4") * np.array([0.095, 0.072, 0.100], "f4")
glow = np.exp(-((aside / 24) ** 2)) * np.exp(-np.abs(up) / 5.5)
wide = np.exp(-((aside / 46) ** 2)) * np.exp(-np.abs(up) / 13)
ember = glow[..., None] * np.array([0.34, 0.125, 0.040], "f4") + wide[..., None] * np.array([0.060, 0.034, 0.034], "f4")
# clouds stand before the glow, and take it on their undersides
gray = light.mean(-1, keepdims=True)
thick = np.clip(gray / np.median(gray[sky]), 0.4, 1.6)
# seen this flat the sea is one long sheen, darker toward the shore, with no glint that could be told apart
base = np.median(light[sky & (up < 1.5)], axis=0)
rough = gaussian_filter(np.random.default_rng(4).normal(size=(h, w)), (0.7, 22))
water = (base + ember * 0.75) * (0.80 + 0.03 * np.clip(rough / rough.std(), -2, 2) + 0.10 * np.clip(up + 1.2, 0, 1.2))[..., None].astype("f4")
for key in (k for k in b if "Combined" in k or "Noisy" in k):
    p = b[key]
    own = p[..., :3].astype("f4") * np.array([1.45, 1.55, 1.95], "f4")
    own_ = own @ np.array([0.2126, 0.7152, 0.0722], "f4")
    bright = (where[..., 1] > 5500) & (own_ > 0.055)  # pools of sky at the water's edge: no brighter than the land beside them
    own[bright] *= (0.055 / own_[bright])[:, None]
    p[..., :3] = np.where(sky[..., None], light + ember * thick, np.where(sea[..., None], water, own))
file.write(out)
