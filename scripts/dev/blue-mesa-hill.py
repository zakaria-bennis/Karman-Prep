"""The round hill at the lower left of the lilac hills came out smoother than the rest. Rain cuts it once more, finer, and the light and
shade of those runnels are laid on the finished drawing, so that nothing has to be drawn again.

    python scripts/dev/blue-mesa-hill.py <day|night> <in.exr> <out.exr> [<mask.png>: the level ground, where dust can run]
"""
import math
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from canyons_clay import rained  # noqa: E402

light, source, to = sys.argv[1:4]
# where the sun stands: degrees to the left of ahead, and high
LEFT, HIGH, SKY = (72, 25, 0.30) if light == "day" else (62, 7, 0.55)
LEFTMOST, TOP, RIGHTMOST, BOTTOM = 90, 1195, 780, 1560  # the part of the picture it stands in
CELL = 0.09


def main():
    import OpenEXR

    file = OpenEXR.File(source)
    every = {k: c for p in file.parts for k, c in p.channels.items()}
    x, y, z = (every[f"ViewLayer.Position.{a}"].pixels for a in "XYZ")
    cut = np.s_[TOP:BOTTOM, LEFTMOST:RIGHTMOST]
    px, py, pz = x[cut], y[cut], z[cut]
    # the hill's own shape, read back off the drawing: what the camera cannot see is only its far side
    west, south = px.min(), py.min()
    shape = int((py.max() - south) / CELL) + 1, int((px.max() - west) / CELL) + 1
    r, c = ((py - south) / CELL).astype(int), ((px - west) / CELL).astype(int)
    total, many = np.zeros(shape), np.zeros(shape)
    np.add.at(total, (r, c), pz)
    np.add.at(many, (r, c), 1)
    size = 0.35 / CELL
    first = total / np.maximum(many, 1)
    known = (many > 0).astype("f8")
    wide = [(gaussian_filter(first * known, s), gaussian_filter(known, s)) for s in (size, size * 4, size * 16)]
    land = np.full(shape, float(pz.min()))
    for a, b in wide[::-1]:
        k = np.clip(b * 6, 0, 1)
        land = land * (1 - k) + k * a / np.maximum(b, 1e-6)
    land = land.astype("f4")
    after, _ = rained(land - land.min(), CELL, rounds=16, power=0.13, seed=8, keep=0.6)
    after = gaussian_filter(after, 1.3) + land.min()
    rng = np.random.default_rng(5)
    lumps = sum(gaussian_filter(rng.normal(size=shape).astype("f4"), s) * s * k for s, k in ((1.3, 0.040), (3.2, 0.055), (7.0, 0.045)))
    after = after + lumps

    def lit(h):
        gy, gx = np.gradient(h, CELL)
        n = 1 / np.sqrt(1 + gx**2 + gy**2)
        a, up = math.radians(LEFT), math.radians(HIGH)
        sun = (-gx * -math.sin(a) * math.cos(up) - gy * math.cos(a) * math.cos(up) + math.sin(up)) * n
        # the shade sees the sky, more of it on the side toward the camera's left
        sky = 0.62 + 0.38 * (-gx * -0.6 - gy * -0.35 + 0.7) * n
        return np.maximum(sun, 0), np.maximum(sky, 0.1)

    (sun0, sky0), (sun1, sky1) = lit(land), lit(after)
    hollow = np.exp(np.clip((after - gaussian_filter(after, 4)) * 3.2 + (after - gaussian_filter(after, 10)) * 1.1, -0.38, 0.16))
    shaded = sky1 / sky0 * hollow
    bright = (SKY * shaded + sun1) / (SKY + sun0)
    at = [(py - south) / CELL, (px - west) / CELL]
    look = lambda a: map_coordinates(a, at, order=1, mode="nearest")
    picture = every["ViewLayer.Combined"].pixels[cut][..., :3].astype("f4")
    level = picture.mean(-1)
    # is a dot in the sun or in shade? where the drawing says so
    sunny = np.clip((level / np.median(level) - 0.75) / 0.5, 0, 1) * np.clip(look(sun0) * 6, 0, 1)
    factor = look(shaded) * (1 - sunny) + look(bright) * sunny
    # the hill alone: soft at its foot, whole on its slopes
    h, w = px.shape
    row, col = np.mgrid[0:h, 0:w]
    near = np.hypot((col - 315) / 300, (row - 175) / 185)
    much = gaussian_filter(np.clip((1.05 - near) / 0.25, 0, 1), 6)
    gy, gx = np.gradient(gaussian_filter(land, 4), CELL)
    much *= np.clip((np.hypot(gx, gy)[r, c] - 0.18) / 0.25, 0.15, 1)
    factor = np.exp(np.log(np.clip(factor, 0.42, 1.55)) * much)[..., None]
    for name in ("ViewLayer.Combined", "ViewLayer.Noisy Image"):
        whole = every[name].pixels
        whole[cut][..., :3] *= factor.astype("f2")
    file.write(to)
    if len(sys.argv) > 4:
        from PIL import Image

        ny, nz = (every[f"ViewLayer.Denoising Normal.{a}"].pixels.astype("f4") for a in "YZ")  # as the camera sees them: it looks down 11.5 degrees
        up = gaussian_filter(0.98 * ny + 0.2 * nz, 9)
        flat = np.clip((up - 0.66) / 0.16, 0, 1) * (np.hypot(x, y) > 1)
        Image.fromarray((gaussian_filter(flat, 6) * 255).astype("u1")).save(sys.argv[4])
    print("factor", np.percentile(factor, [2, 50, 98]).round(2))


main()
