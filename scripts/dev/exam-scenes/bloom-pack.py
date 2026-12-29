"""Packs what bloom.py worked out into the pictures the scene "bloom" loads, and cuts the soft pond behind it from
the site's own reed pond. From the repository: python scripts/dev/exam-scenes/bloom-pack.py <work folder> <night|day>
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

STATES, POWER = 8, {"day": 2.4, "night": 1.6}
OUT = Path("public/exam-scenes/bloom")
work, light = Path(sys.argv[1]), sys.argv[2]


def soft(a: np.ndarray) -> np.ndarray:
    """Takes the last grain out of the path tracer's light."""
    for axis in (0, 1):
        a = 0.5 * a + 0.25 * (np.roll(a, 1, axis) + np.roll(a, -1, axis))
    return a


def grown(a: np.ndarray, steps: int = 12) -> np.ndarray:
    """Lets every cell's light run on over its rim, so no black is ever mixed in."""
    here = (a.max(-1) > 0).astype(np.float32)
    for _ in range(steps):
        total, mass = a * here[..., None], here.copy()
        for axis in (0, 1):
            for way in (1, -1):
                total = total + np.roll(a * here[..., None], way, axis)
                mass = mass + np.roll(here, way, axis)
        fill = (here == 0) & (mass > 0)
        a[fill] = total[fill] / mass[fill][:, None]
        here[fill] = 1
    return a


rows = []
for i in range(STATES):
    halves = [np.load(work / f"{light}-{side}-{i}.npy").astype(np.float32) for side in ("front", "back")]
    rows.append(np.concatenate([soft(grown(x)) for x in halves], axis=1))
whole = np.concatenate(rows, axis=0)[::-1]
print("brightest", np.percentile(whole, [50, 90, 99, 99.9]))
picture = Image.fromarray((np.clip(whole / POWER[light], 0, 1) ** 0.5 * 255 + 0.5).astype(np.uint8))
OUT.mkdir(parents=True, exist_ok=True)
picture.save(OUT / f"light-{light}.webp", quality=84, method=6)
picture.resize((picture.width * 5 // 8, picture.height * 5 // 8), Image.Resampling.LANCZOS).save(
    OUT / f"light-{light}-small.webp", quality=80, method=6
)

# the pond, thrown far out of focus: every point of light becomes a disc, as in a lens
plate = Image.open(f"public/places/reed-pond/{light}.webp").convert("RGB").resize((960, 600), Image.Resampling.LANCZOS)
flat = (np.asarray(plate, np.float32) / 255) ** 2.2
flat = flat + 3.0 * np.clip(flat - 0.55, 0, 1)
# by day the trees on the far bank with the sky between them, by night the lilies on the water
reach = 13
total, count = np.zeros_like(flat), 0
for y in range(-reach, reach + 1):
    for x in range(-reach, reach + 1):
        if x * x + y * y <= reach * reach:
            total += np.roll(flat, (y, x), (0, 1))
            count += 1
top = {"day": 126, "night": 318}[light]
strip = (total / count)[top : top + 164, 200:777]
strip = strip / np.percentile(strip, 99.7)
Image.fromarray((np.clip(strip, 0, 1) ** 0.5 * 255).astype(np.uint8)).save(OUT / f"water-{light}.webp", quality=80, method=6)
for f in sorted(OUT.glob("*.webp")):
    print(f.name, f.stat().st_size // 1024, "KB")
