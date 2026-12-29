"""The soft meadow behind the exam scene "dandelion": the site's own flower meadow, thrown far out of focus so every
point of light becomes a disc, as in a lens. Needs numpy and pillow. From the repository:
  python scripts/dev/exam-scenes/dandelion.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path("public/exam-scenes/dandelion")
OUT.mkdir(parents=True, exist_ok=True)
for light in ("day", "night"):
    plate = Image.open(f"public/places/flower-meadow/{light}.webp").convert("RGB").resize((960, 600), Image.Resampling.LANCZOS)
    flat = (np.asarray(plate, np.float32) / 255) ** 2.2
    flat = flat + 6.0 * np.clip(flat - 0.35, 0, 1)
    reach, total, count = 12, np.zeros_like(flat), 0
    for y in range(-reach, reach + 1):
        for x in range(-reach, reach + 1):
            if x * x + y * y <= reach * reach:
                total += np.roll(flat, (y, x), (0, 1))
                count += 1
    strip = (total / count)[330:560, 60:868]
    strip = strip / np.percentile(strip, 99.7)
    to = OUT / f"meadow-{light}.webp"
    Image.fromarray((np.clip(strip, 0, 1) ** 0.5 * 255).astype(np.uint8)).save(to, quality=84, method=6)
    print(to, to.stat().st_size // 1024, "KB")
