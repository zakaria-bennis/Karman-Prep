"""The garden behind the peacock by day: the site's own flower meadow, far out of focus, as a long lens shows it.
Run from the repository: python3 scripts/dev/exam-scenes/peacock.py. Needs numpy and pillow."""
from pathlib import Path

import numpy as np
from PIL import Image


def out_of_focus(rgb: np.ndarray, radius: float) -> np.ndarray:
    """Every point becomes a disc, as in a lens; bright ones shine through. Works on light, not on screen colors."""
    tall, wide = rgb.shape[:2]
    y, x = np.mgrid[0:tall, 0:wide]
    far = np.hypot(np.minimum(y, tall - y), np.minimum(x, wide - x))
    disc = np.clip(radius + 0.5 - far, 0, 1) * (0.8 + 0.2 * np.clip(far / radius, 0, 1) ** 4)
    lens = np.fft.rfft2(disc / disc.sum())
    return np.stack([np.fft.irfft2(np.fft.rfft2(rgb[..., c]) * lens, s=(tall, wide)) for c in range(3)], axis=-1)


if __name__ == "__main__":
    plate = Image.open("public/places/flower-meadow/day.webp").convert("RGB")
    wide, tall = plate.size
    part = plate.crop((int(0.1 * wide), int(0.66 * tall), int(0.75 * wide), int(0.98 * tall)))
    part = part.resize((960, 960 * part.height // part.width), Image.Resampling.LANCZOS)
    light = (np.asarray(part, dtype=np.float64) / 255) ** 2.2
    light += 5.0 * np.clip(light - 0.20, 0, 1)
    soft = np.clip(out_of_focus(light, 20), 0, 1) ** (1 / 2.2)
    # the far side wraps round in the blur, so the borders are cut off
    out = Image.fromarray((soft[40:-40, 40:-40] * 255).astype(np.uint8))
    to = Path("public/exam-scenes/peacock")
    to.mkdir(parents=True, exist_ok=True)
    out.resize((720, 720 * out.height // out.width), Image.Resampling.LANCZOS).save(to / "garden.webp", quality=72, method=6)
    print(out.size, (to / "garden.webp").stat().st_size)
