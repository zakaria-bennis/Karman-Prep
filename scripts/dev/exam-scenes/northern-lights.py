"""Cuts the northern lights' own small plates from the frozen lake (public/places/frozen-lake), for the exam card.

The sky is taken out (alpha 0) so the lights, the clouds and the rainbow are drawn behind the mountains.
Needs numpy and pillow. Run from the repository: python3 scripts/dev/exam-scenes/northern-lights.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

FROM = Path("public/places/frozen-lake")
TO = Path("public/exam-scenes/northern-lights")
TOP, FOOT = 0.27, 0.68  # the part of the picture a card can show (north.ts, PLATE)


def soften(flat: np.ndarray, radius: int) -> np.ndarray:
    """A blur that keeps fractions (pillow's own takes whole numbers only)."""
    reach = np.arange(-3 * radius, 3 * radius + 1)
    curve = np.exp(-0.5 * (reach / radius) ** 2)
    curve /= curve.sum()
    for axis in (0, 1):
        flat = np.apply_along_axis(np.convolve, axis, flat, curve, mode="same")
    return flat


def main() -> None:
    depth = Image.open(FROM / "depth.webp").convert("RGB").getchannel(0)
    for light in ("night", "day"):
        plate = Image.open(FROM / f"{light}.webp").convert("RGB")
        wide, tall = plate.size
        sky = depth.resize(plate.size, Image.Resampling.BICUBIC).point(lambda v: 255 if v > 238 else 0)
        land = sky.point(lambda v: 255 - v)
        # behind the edge the land's own color goes on, so no line of the old sky is left round it
        rgb = np.asarray(plate, dtype=np.float32)
        solid = np.asarray(land.filter(ImageFilter.MinFilter(5)), dtype=np.float32) / 255
        color, weight = rgb * solid[..., None], solid.copy()
        for radius in (2, 4, 8):
            near = np.stack([soften(color[..., c], radius) for c in range(3)], axis=-1)
            mass = soften(weight, radius)
            hole = (weight < 0.5) & (mass > 0.004)
            color[hole] = near[hole] / mass[hole][:, None]
            weight[hole] = 1
        color[weight < 0.5] = 0
        out = Image.fromarray(np.clip(color, 0, 255).astype(np.uint8))
        out.putalpha(land.filter(ImageFilter.GaussianBlur(0.8)))
        out = out.crop((0, round(TOP * tall), wide, round(FOOT * tall)))
        for name, width, quality in ((light, 2560, 70), (f"{light}-small", 1280, 72)):
            size = (width, round(out.height * width / wide))
            out.resize(size, Image.Resampling.LANCZOS).save(TO / f"{name}.webp", quality=quality, alpha_quality=80, method=6)


if __name__ == "__main__":
    main()
