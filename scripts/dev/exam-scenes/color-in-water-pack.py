"""Packs the falling ink's pictures (color-in-water-flow.py) into the sheets the scene plays: how much ink stands at
every point, sixteen moments to a sheet, and a small sheet of how it moves, so that the scene can glide from one
moment to the next. Needs numpy, scipy and pillow:
python3 scripts/dev/exam-scenes/color-in-water-pack.py <scratch folder> <drop|cloud>"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

TO = Path("public/exam-scenes/color-in-water")
SIDE = 4
# the part of the tank a picture shows, in tank widths
WINDOW = 1.0
MOST = 34.0
FAST = 0.9


def main(folder: Path, kind: str, cell: int) -> None:
    # each from the moment its first ring stands
    first = {"drop": 7, "cloud": 6}[kind]
    files = sorted(folder.glob(f"{kind}[0-9][0-9].npy"))[first : first + SIDE * SIDE]
    stack = [np.load(f) for f in files]
    fine = stack[0].shape[2]
    # the window sinks evenly with the ink
    deep = []
    for ink, _, _ in stack:
        line = ink.sum(1)
        deep.append((line * np.arange(len(line))).sum() / line.sum() / fine)
    at = np.arange(len(deep))
    slope, start = np.polyfit(at, deep, 1)
    tops = start + slope * at - 0.52 * WINDOW
    n = 48
    sheet, ways = np.zeros((SIDE * cell, SIDE * cell)), np.zeros((SIDE * n, SIDE * n, 3)) + 0.5
    for i, ((ink, across, down), top) in enumerate(zip(stack, tops)):
        # specks are few where the ink is thin: smooth it there, and leave sharp what is dense
        soft, softer = gaussian_filter(ink, 0.7), gaussian_filter(ink, 1.6)
        k = np.clip(softer / 5, 0, 1)
        ink_ = softer + (soft - softer) * k
        y, x = np.mgrid[0:cell, 0:cell]
        spot = ((top + (y + 0.5) / cell * WINDOW) * fine - 0.5, (0.5 + ((x + 0.5) / cell - 0.5) * WINDOW) * fine - 0.5)
        part = map_coordinates(ink_, spot, order=1, mode="constant")
        r, c = divmod(i, SIDE)
        sheet[r * cell : (r + 1) * cell, c * cell : (c + 1) * cell] = np.sqrt(np.clip(part / MOST, 0, 1))
        broad = gaussian_filter(ink, 6) + 1e-3
        y, x = np.mgrid[0:n, 0:n]
        spot = ((top + (y + 0.5) / n * WINDOW) * fine - 0.5, (0.5 + ((x + 0.5) / n - 0.5) * WINDOW) * fine - 0.5)
        for j, way in enumerate((across, down)):
            v = map_coordinates(gaussian_filter(way, 6) / broad, spot, order=1, mode="nearest")
            ways[r * n : (r + 1) * n, c * n : (c + 1) * n, j] = np.clip(0.5 + 0.5 * v / FAST, 0, 1)
    TO.mkdir(parents=True, exist_ok=True)
    whole = Image.fromarray((sheet * 255 + 0.5).astype(np.uint8))
    whole.save(TO / f"{kind}.webp", quality=62, method=6)
    whole.resize((SIDE * cell * 5 // 8,) * 2, Image.Resampling.LANCZOS).save(TO / f"{kind}-small.webp", quality=58, method=6)
    Image.fromarray((ways * 255 + 0.5).astype(np.uint8)).save(TO / f"{kind}-way.webp", quality=88, method=6)
    print(json.dumps({"kind": kind, "sinks": round(float(slope), 4), "first": files[0].name}))


if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 400)
