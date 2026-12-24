"""Near ice out of a photograph taken from the air: seen from straight above, its light taken out, its ridges as heights.

    python scripts/dev/winter-photo.py glacier.jpg   (Pexels 34612544; it stays out of the repository)

Writes PLACE_ASSETS/photo-ice/height.npy (-0.5 to 0.5), crisp.npy (its finest edges, -1 to 1) and blue.npy (0 to 1: where the old ice shows), both
without a seam."""
import math
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

N = 2048
WIDE = 74.0  # the lens: degrees across
SKYLINE = 0.175  # the height of the level line in the picture, from its top
SUN = math.radians(135)  # where the light comes from, as seen from above: up and to the left
LEFT, RIGHT, NEAR, FAR = 0.0, 1.0, 1.04, 2.04  # the piece of ice, in heights of the camera over it


def from_above(photo):
    h, w = photo.shape[:2]
    f = w / 2 / math.tan(math.radians(WIDE / 2))
    down = math.atan((h / 2 - SKYLINE * h) / f)
    y, x = np.meshgrid(np.linspace(FAR, NEAR, N), np.linspace(LEFT, RIGHT, N), indexing="ij")
    ahead, below = y * math.cos(down) + math.sin(down), math.cos(down) - y * math.sin(down)
    at = [h / 2 + f * below / ahead, w / 2 + f * x / ahead]
    return np.stack([map_coordinates(photo[..., k], at, order=1, mode="nearest") for k in range(3)], -1)


def seamless(a, edge=0.18):
    """Its edges fade into the piece half its width away, so that it can be laid side by side."""
    ramp = np.clip(np.minimum(np.arange(N), np.arange(N)[::-1]) / (edge * N), 0, 1)
    ramp = ramp * ramp * (3 - 2 * ramp)
    for axis in (0, 1):
        r = ramp.reshape((-1, 1) if axis == 0 else (1, -1)).reshape([N if k == axis else 1 for k in range(a.ndim)])
        b = np.roll(a, N // 2, axis)
        a = (a * r + b * (1 - r)) / np.sqrt(r * r + (1 - r) ** 2) if a.ndim == 2 else a * r + b * (1 - r)
    return a


def main(name):
    photo = (np.asarray(Image.open(name).convert("RGB")).astype("f4") / 255) ** 2.2
    ice = from_above(photo)
    grey = ice.mean(-1)
    light = np.log(grey + 0.02)
    light = seamless(light - gaussian_filter(light, 170))
    light = np.clip(light / light.std(), -2.2, 2.2)
    # bright is what leans toward the sun: add the slopes up along its direction, and the ridges stand there again
    fy, fx = np.meshgrid(np.fft.fftfreq(N), np.fft.fftfreq(N), indexing="ij")
    to_sun = fx * math.cos(SUN) - fy * math.sin(SUN)
    size = np.hypot(fx, fy)
    back = 1j * to_sun / (to_sun**2 + (0.22 * size) ** 2 + 1e-6)
    height = np.fft.ifft2(np.fft.fft2(light) * back).real
    height -= gaussian_filter(height, 260, mode="wrap")
    lo, hi = np.percentile(height, [1, 99])
    height = np.clip((height - lo) / (hi - lo), -0.2, 1.2) - 0.5
    # adding up rounds every edge; what is finest is taken from the light itself: thin lips, cracks, crusts
    crisp = np.clip((light - gaussian_filter(light, 7, mode="wrap")) / 1.2, -1, 1)
    # what is left when the light is gone: the old blue ice in the hollows
    tint = np.log(np.maximum(ice[..., 2], 0.01) / np.maximum(ice[..., 0], 0.01))
    lo, hi = np.percentile(tint, [10, 97])
    blue = np.clip(seamless(gaussian_filter((tint - lo) / (hi - lo), 1.5)), 0, 1)
    out = os.path.join(os.environ.get("PLACE_ASSETS", "/tmp/assets"), "photo-ice")
    os.makedirs(out, exist_ok=True)
    np.save(f"{out}/height.npy", height.astype("f4"))
    np.save(f"{out}/crisp.npy", crisp.astype("f4"))
    np.save(f"{out}/blue.npy", blue.astype("f4"))
    return ice, height, blue


if __name__ == "__main__":
    main(sys.argv[1])
