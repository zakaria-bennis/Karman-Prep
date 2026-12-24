"""Gives a moonlit render of the Heights family (heights-kit.py) a truer night sky before places/plate.py: the
photographed sky's own glow, darker and smooth, with stars as small round dots, placed where a photograph of a real
night has them (rogland_clear_night, Poly Haven, CC0).

    python scripts/dev/places/assets.py 16k rogland_clear_night        (450 MB, once)
    python scripts/dev/heights-night.py <night.exr> <out.exr> <pitch> <half> [land, how much brighter] [sky] [stars] [bearing in the photograph] [lift]
"""
import math
import os
import sys

import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter, median_filter

ASSETS = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
source, out, pitch, half = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:5])
land_by, sky_by, star_by, azimuth, lift = [*map(float, sys.argv[5:]), *(1.6, 0.5, 1.0, 172.0, 30.0)[len(sys.argv) - 5 :]]

every = {}
for part in OpenEXR.File(source).parts:
    for key, channel in part.channels.items():
        every[f"{part.name() or ''}.{key}"] = channel.pixels
get = lambda word: next(v for k, v in every.items() if word in k and "Noisy" not in k)  # noqa: E731
light = get("Combined")[..., :3].astype("f4")
where = np.stack([get("Position." + a) for a in "XYZ"], -1).astype("f4")
h, w = light.shape[:2]
sky = np.abs(where).sum(-1) < 1e-3

# the sky's own glow, without its stars or the land: spread over the land's edge so that nothing dark leaks in
rows = np.array([np.median(light[y][sky[y]], 0) if sky[y].sum() > 40 else np.full(3, np.nan) for y in range(h)])
known = ~np.isnan(rows[:, 0])
rows = np.stack([np.interp(np.arange(h), np.flatnonzero(known), rows[known, k]) for k in range(3)], -1)
rows = gaussian_filter(rows, (12, 0))
across = np.array([np.median((light[:, x] / rows)[sky[:, x]]) if sky[:, x].sum() > 20 else np.nan for x in range(w)])
known = ~np.isnan(across)
across = gaussian_filter(np.interp(np.arange(w), np.flatnonzero(known), across[known]), 60)
glow = rows[:, None] * across[None, :, None] * sky_by

# the same view of a real night, for where its stars are and how bright
kept = f"{ASSETS}/rogland_clear_night/sky.npy"
if not os.path.exists(kept):  # once: the photograph's upper half, unpacked by clouds-bake.py's own reader
    text = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "clouds-bake.py")).read()
    reader = {"np": np}
    exec(text[text.index("def photographed_night") : text.index("def bake_stars")], reader)
    np.save(kept, reader["photographed_night"](kept.replace("sky.npy", "rogland_clear_night.hdr")).astype("f4"))
photo = np.load(kept, mmap_mode="r")
tan = math.tan(math.radians(half))
X, Y = np.meshgrid((np.arange(w) + 0.5) / w * 2 - 1, (np.arange(h) + 0.5) / h)
d = np.stack([X * tan, np.ones_like(X), (1 - Y * 2) * tan * h / w], -1)
d /= np.linalg.norm(d, axis=-1, keepdims=True)
up = math.radians(pitch + lift)
y, z = d[..., 1] * math.cos(up) - d[..., 2] * math.sin(up), d[..., 1] * math.sin(up) + d[..., 2] * math.cos(up)
u = ((np.arctan2(d[..., 0], y) + math.radians(azimuth)) / math.tau % 1) * 16384 - 0.5
v = (0.5 - np.arcsin(np.clip(z, -1, 1)) / math.pi) * 8192 - 0.5
c = np.stack([map_coordinates(np.asarray(photo[..., k]), [v, u], order=1) for k in range(3)], -1)
c = np.clip(c - np.stack([median_filter(c[..., k], 13) for k in range(3)], -1), 0, None)
peak = c.max(-1)
r, q = np.nonzero((peak == maximum_filter(peak, 7)) & (peak > 0.34) & sky)
high = np.clip(1.15 - 1.25 * r / max(1, np.flatnonzero(sky.any(1)).max()), 0, 1)  # thick air low down hides them
dots = np.zeros_like(c)
dots[r, q] = (0.55 * np.minimum(c[r, q], 4) ** 2.1) * high[:, None]
size = 0.62 * w / 1920
dots = np.stack([gaussian_filter(dots[..., k], size) for k in range(3)], -1) * (2 * math.pi * size**2 + 1)
level = float(np.median(glow[sky]))
edge = gaussian_filter(sky.astype("f4"), 0.7)[..., None]
new = light * land_by * (1 - edge) + (glow + dots * level * 1.5 * star_by) * edge
new = np.where(sky[..., None], glow + dots * level * 1.5 * star_by, np.where(edge > 0.02, new, light * land_by))
channels = {"Combined": np.ascontiguousarray(new, "f4")}
channels |= {"Position." + a: np.ascontiguousarray(where[..., k]) for k, a in enumerate("XYZ")}
OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(out)
print(len(r), "stars")
