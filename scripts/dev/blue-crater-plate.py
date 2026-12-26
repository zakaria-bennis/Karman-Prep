"""Packs the two pictures of the blue crater (places/plate.py), told where its lake lies, and without the hills more than thirty
kilometres off: they stand paler than the haze can tell, so the sky above them comes down to the nearer ones. The evening was drawn under
another sky: here it gets its own (blue-crater-sky.py), and the warm light of that sky on every face of the rock that looks toward it.

    python scripts/dev/blue-crater-plate.py <folder with day.exr and night.exr>
    python scripts/dev/places/sky.py blue-crater kloppenheim_05_puresky day --way right --span 112
    python scripts/dev/places/sky.py blue-crater ijen_dusk night --fine --way right --span 112 --glare 0.5
"""

import os
import runpy
import sys
import tempfile

import cv2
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


TURN, LOWER, SHINE = 0.600 + 26 / 360, 6.3, 0.152  # the photograph's part straight ahead; how far it is lowered, in degrees; its strength


def dusk(path):
    """The evening: its land under the new sky."""
    c, where, land = read(path)
    if "night" not in os.path.basename(path):
        return c, where, land
    h, w = c.shape[:2]
    assets = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
    photo = cv2.imread(f"{assets}/ijen_dusk/ijen_dusk.hdr", cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[..., ::-1]
    t, p = np.tan(np.radians(HALF)), np.radians(PITCH)
    x, z = np.meshgrid(((np.arange(w) + 0.5) / w * 2 - 1) * t, (1 - (np.arange(h) + 0.5) / h * 2) * t * h / w)
    y, z = np.cos(p) - np.sin(p) * z, np.sin(p) + np.cos(p) * z
    right, up = np.degrees(np.arctan2(x, y)), np.degrees(np.arctan2(z, np.hypot(x, y)))
    u, v = np.mod(right / 360 + TURN, 1) * photo.shape[1] - 0.5, (0.5 - (up + LOWER) / 180) * photo.shape[0] - 0.5
    sky = cv2.remap(photo, u.astype("f4"), v.astype("f4"), cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP) * SHINE
    bare = np.abs(where).sum(-1) < 1e-3
    # how each face of the crater lies, from the places of its points; the glow stands low over Raung, a quarter of the sky wide
    near = ~bare & (where[..., 1] < 1500)
    share = gaussian_filter(near.astype("f4"), 9) + 1e-3
    place = np.stack([gaussian_filter(np.where(near, where[..., k], 0), 9) / share for k in range(3)], -1)
    n = np.cross(np.gradient(place, axis=1), np.gradient(place, axis=0))
    n = n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
    n = np.where(n[..., 2:] < 0, -n, n)
    a, e = np.radians(-26), np.radians(14)
    toward = n @ np.array([np.sin(a) * np.cos(e), np.cos(a) * np.cos(e), np.sin(e)])
    warm = (np.clip((toward - 0.04) / 0.52, 0, 1) * near)[..., None]
    dry = (near & (np.abs(where[..., 2]) > 0.1))[..., None]
    lit = c * (np.array([1.02, 1.06, 1.16]) * (1 - 0.35 * warm) + np.array([1.75, 1.12, 0.74]) * warm)
    # an afterglow is weaker than the sky it comes from, and fades over a wide stretch
    gray = (lit @ np.array([0.2126, 0.7152, 0.0722]))[..., None]
    lit = gray + (lit - gray) * (1 - 0.38 * np.clip((gray - 0.05) / 0.12, 0, 1))
    held = np.where(dry, gray, 0)[..., 0]
    around = (gaussian_filter(held, 45) / np.maximum(gaussian_filter(dry[..., 0].astype("f4"), 45), 1e-3))[..., None]  # by what lies round it: a dot by itself would lose its relief
    lit = lit * 0.12 * (1 - np.exp(-around / 0.12)) / np.maximum(around, 1e-5)
    c = np.where(dry, lit, c)
    return np.where(bare[..., None], sky, c).astype("f4"), where, land


camera.read = dusk
folder = sys.argv[1]
where = read(f"{folder}/day.exr")[1]
# the water is level: the ground beside it rises at once
wet = (np.abs(where).sum(-1) > 1e-3) & (np.abs(where[..., 2]) < 0.10) & (where[..., 1] < 1152)
wet = ~binary_opening(~binary_opening(wet, np.ones((3, 3))), np.ones((5, 5)))
mask = os.path.join(tempfile.mkdtemp(), "mask.png")
Image.fromarray((gaussian_filter(wet.astype("f4"), 0.7) * 255).astype("u1")).save(mask)
os.environ |= {"PLACE_MASK": mask, "PLACE_DUSK": "1"}
os.environ.setdefault("PLACE_QUALITY", "96 97")
sys.argv = ["plate.py", "blue-crater", f"{folder}/day.exr", f"{folder}/night.exr", str(EYE), str(PITCH), str(HALF), "1.0", "1.15"]
runpy.run_path(f"{HERE}/plate.py", run_name="__main__")
