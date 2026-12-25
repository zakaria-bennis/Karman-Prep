"""Makes one straight photograph of rock or earth into a surface to lay over our own shapes: its own light and shade are
evened out, its edges run into each other so it can repeat, and its grain becomes a relief.

    python scripts/dev/deserts-photo.py <photo.jpg> <name> [width in points]

writes <name>_diff.png and <name>_disp.png into $PLACE_ASSETS/<name>/textures. The photograph itself never goes into
the repository; CREDITS.md of the place names it."""
import importlib
import os
import sys

import cv2
import numpy as np

desert = importlib.import_module("deserts-kit")


def seamless(a, share=0.16):
    """Runs each edge into the opposite one, along a soft and crooked seam."""
    for _ in range(2):
        n = int(len(a) * share)
        r = np.random.default_rng(3)
        crook = cv2.GaussianBlur(r.normal(size=(n, a.shape[1])).astype("f4"), (0, 0), 12)
        fade = np.clip((np.linspace(0, 1, n)[:, None] - 0.5 + 0.12 * crook / crook.std()) * 4 + 0.5, 0, 1)[..., None]
        a = np.concatenate([a[:n] * fade + a[-n:] * (1 - fade), a[n:-n]])
        a = a.swapaxes(0, 1)
    return a


def main(file, name, wide=3072):
    a = cv2.imread(file).astype("f4") / 255
    a = cv2.resize(a, (wide, round(wide * a.shape[0] / a.shape[1])), interpolation=cv2.INTER_AREA) ** 2.2
    gray = np.maximum(a @ np.array((0.07, 0.72, 0.21), "f4"), 1e-3)
    around = cv2.GaussianBlur(np.log(gray), (0, 0), wide / 14)
    a *= np.exp(-0.75 * (around - around.mean()))[..., None]
    gray = np.log(np.maximum(a @ np.array((0.07, 0.72, 0.21), "f4"), 1e-3))
    # what is dark lies deep: true of grain, pits and cracks in flat light, not of coloured bands, so those are left out
    height = gray - cv2.GaussianBlur(gray, (0, 0), wide / 90)
    both = seamless(np.concatenate([a, height[..., None]], -1))
    folder = f"{desert.ASSETS}/{name}/textures"
    os.makedirs(folder, exist_ok=True)
    cv2.imwrite(f"{folder}/{name}_diff.png", (np.clip(both[..., :3], 0, 1) ** (1 / 2.2) * 255).astype("u1"))
    height = both[..., 3]
    low, high = np.percentile(height, (0.5, 99.5))
    cv2.imwrite(f"{folder}/{name}_disp.png", (np.clip((height - low) / (high - low), 0, 1) * 65535).astype("u2"))
    print(name, both.shape, "mean colour", (both[..., 2::-1].mean((0, 1))).round(3))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], *map(int, sys.argv[3:]))
