"""The willow strands that hang before the lily bridge, as a layer of their own that sways: front.webp.

    python scripts/dev/lily-bridge-front.py <folder>      after streams-plate.py lily-bridge <folder>

The folder holds day.exr and night.exr, and beside them day-front.exr and night-front.exr (the strands alone on nothing).
It gives the strands the same development as the picture behind them, and rounds the distances on land, which nobody sees and
which makes depth.webp half as heavy.
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402

folder, out = sys.argv[1], "public/places/lily-bridge"
info = json.load(open(f"{out}/plate.json"))
rows, box, cover = [], None, None
for light in ("day", "night"):
    c, _, land = camera.read(f"{folder}/{light}-front.exr", 0)
    raw, _, _ = camera.read(f"{folder}/{light}.exr", 0)
    h, w = land.shape
    packed = np.asarray(Image.open(f"{out}/{light}.webp").convert("RGB"), "f4") / 255
    packed = packed**2 * info["top"][light]
    soft = lambda a: gaussian_filter(np.minimum(a @ camera.LUMA, 0.6), 30 * w / 1920)  # noqa: E731
    gain = soft(packed) / np.maximum(soft(raw), 1e-5)
    if box is None:
        cover = land
        ys, xs = np.where(land > 0.02)
        box = max(xs.min() - 12, 0), max(ys.min() - 12, 0), min(xs.max() + 13, w), min(ys.max() + 13, h)
    x0, y0, x1, y1 = box
    lit = c / np.maximum(land, 0.02)[..., None] * gain[..., None]
    solid = land > 0.35  # the colour runs on past the edge, so no dark rim is packed into it
    at = distance_transform_edt(~solid, return_distances=False, return_indices=True)
    lit = np.where(solid[..., None], lit, lit[tuple(at)])
    far = np.clip(distance_transform_edt(~solid) / 12, 0, 1)[..., None]
    calm = np.stack([gaussian_filter(lit[..., k], 12) for k in range(3)], -1)
    rows.append(np.sqrt(np.clip((lit * (1 - far) + calm * far) / info["top"][light], 0, 1))[y0:y1, x0:x1])
rows.append(np.repeat(cover[y0:y1, x0:x1, None], 3, -1))
sheet = Image.fromarray((np.concatenate(rows) * 255 + 0.5).astype("u1"))
sheet.save(f"{out}/front.webp", quality=84, method=6, use_sharp_yuv=True)
info["front"] = [round(float(v), 5) for v in (x0 / w, y0 / h, x1 / w, y1 / h)]
json.dump(info, open(f"{out}/plate.json", "w"))
d = np.asarray(Image.open(f"{out}/depth.webp").convert("RGB")).copy()
land = (d[..., 0] <= 250) & (np.abs(d[..., 2].astype(int) - 128) > 6)
d[..., 0] = np.where(land, np.minimum(np.round(d[..., 0] / 6.0) * 6, 250), d[..., 0])
Image.fromarray(d).save(f"{out}/depth.webp", lossless=True, method=6)
print("front", sheet.size, {f: os.path.getsize(f"{out}/{f}") // 1000 for f in ("front.webp", "depth.webp", "day.webp", "night.webp")}, "KB")
