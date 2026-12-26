"""Packs the two pictures of the blue crater (places/plate.py), told where its lake lies, and without the hills more than thirty
kilometres off: they stand paler than the haze can tell, so the sky above them comes down to the nearer ones.

    python scripts/dev/blue-crater-plate.py <folder with day.exr and night.exr>
    python scripts/dev/places/sky.py blue-crater kloppenheim_05_puresky day --way right --span 112
    python scripts/dev/places/sky.py blue-crater industrial_sunset_puresky night --fine --held --way right --span 112 --glare 0.5
"""

import os
import runpy
import sys
import tempfile

import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, binary_opening, gaussian_filter, gaussian_filter1d

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "places")
sys.path.insert(0, HERE)
import camera  # noqa: E402

EYE, PITCH, HALF, FARTHEST = 224.37, -8.5, 33, 30000
plain = camera.read


def read(path):
    c, where, land = plain(path)
    away = np.linalg.norm(where, axis=-1)
    faint = away > FARTHEST
    top = np.where(faint.any(0), faint.argmax(0), 0)
    for x in np.flatnonzero(top):  # the light of the sky right above, column by column
        rows = np.flatnonzero(faint[:, x])
        c[rows, x] = c[top[x] - 14 : top[x] - 4, x].mean(0)
    low, high = top[top > 0].min() - 4, np.flatnonzero(faint.any(1)).max() + 1
    calm = gaussian_filter1d(gaussian_filter1d(c[low - 20 : high], 14, axis=1), 2, axis=0)[20:]
    c[low:high] = np.where(faint[low:high, :, None], calm, c[low:high])
    where = np.where(faint[..., None], 0, where)
    # a dot on the far ridge is part land, part sky, and the haze laid on it live would make a pale line: each gets one of the two
    away = np.linalg.norm(where, axis=-1)
    first = np.where((away > 1e-3).any(0), (away > 1e-3).argmax(0), 0)
    for x in np.flatnonzero((first > 8) & (away[first, np.arange(c.shape[1])] > 5000)):
        c[first[x] : first[x] + 3, x] = c[first[x] + 3, x]
    beside = binary_dilation(away > 5000, iterations=3) & (away < 1e-3)
    c = np.where(beside[..., None], np.roll(c, 7, 0), c)
    return c, where, land


camera.read = read
folder = sys.argv[1]
where = read(f"{folder}/day.exr")[1]
# the water is level: the ground beside it rises at once
wet = (np.abs(where).sum(-1) > 1e-3) & (np.abs(where[..., 2]) < 0.10) & (where[..., 1] < 1152)
wet = ~binary_opening(~binary_opening(wet, np.ones((3, 3))), np.ones((5, 5)))
mask = os.path.join(tempfile.mkdtemp(), "mask.png")
Image.fromarray((gaussian_filter(wet.astype("f4"), 0.7) * 255).astype("u1")).save(mask)
os.environ |= {"PLACE_MASK": mask, "PLACE_DUSK": "1"}
os.environ.setdefault("PLACE_QUALITY", "96 97")
sys.argv = ["plate.py", "blue-crater", f"{folder}/day.exr", f"{folder}/night.exr", str(EYE), str(PITCH), str(HALF), "1.0", "1.0"]
runpy.run_path(f"{HERE}/plate.py", run_name="__main__")
