"""Cuts an exam scene's own small plates from one of the site's places (public/places), for the exam card.

The sky is taken out (alpha 0), so a scene draws its own sky behind the land. Needs numpy and pillow. Each scene
that stands on a place has a short script beside this one that calls cut().
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


def soften(flat: np.ndarray, radius: int) -> np.ndarray:
    """A blur that keeps fractions (pillow's own takes whole numbers only)."""
    reach = np.arange(-3 * radius, 3 * radius + 1)
    curve = np.exp(-0.5 * (reach / radius) ** 2)
    curve /= curve.sum()
    for axis in (0, 1):
        flat = np.apply_along_axis(np.convolve, axis, flat, curve, mode="same")
    return flat


def cut(place: str, scene: str, top: float, foot: float, sky_from: int = 238, wide_to: int = 2560) -> None:
    """The strip between `top` and `foot` (0 to 1 from the picture's top), by day and by night, in two sizes.
    A point further than `sky_from` (0 to 255, the place's depth picture) is sky."""
    here, to = Path("public/places") / place, Path("public/exam-scenes") / scene
    to.mkdir(parents=True, exist_ok=True)
    depth = Image.open(here / "depth.webp").convert("RGB").getchannel(0)
    for light in ("night", "day"):
        plate = Image.open(here / f"{light}.webp").convert("RGB")
        wide, tall = plate.size
        sky = depth.resize(plate.size, Image.Resampling.BICUBIC).point(lambda v: 255 if v > sky_from else 0)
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
        out = out.crop((0, round(top * tall), wide, round(foot * tall)))
        for name, width, quality in ((light, wide_to, 70), (f"{light}-small", 1280, 72)):
            size = (width, round(out.height * width / wide))
            out.resize(size, Image.Resampling.LANCZOS).save(to / f"{name}.webp", quality=quality, alpha_quality=80, method=6)
        print(scene, light, out.size)
