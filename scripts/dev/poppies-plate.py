"""Packs the poppy hills (places/plate.py): lays the two photographed skies behind the land, as sharp as they were taken.

    python scripts/dev/places/assets.py 16k wasteland_clouds_puresky qwantani_dusk_2_puresky      (into another $PLACE_ASSETS)
    PLACE_SKIES=<that folder> python scripts/dev/poppies-plate.py <day.exr> <night.exr> [day brightness] [night brightness]
"""
import os
import subprocess
import sys
import tempfile

import cv2
import numpy as np
import OpenEXR

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "places"))
import camera  # noqa: E402
from sky import look, sample  # noqa: E402

VIEW = {"eye": 3.6, "pitch": 1.5, "half": 25.0}  # as in poppies-scene.py
# the photograph, which way it is turned and lifted (its sun stands on the lamp's side), how bright its middle is, its tint
SKIES = {
    "day": ("wasteland_clouds_puresky", -120.0, 2.0, 0.40, (0.86, 0.98, 1.16)),
    "night": ("qwantani_dusk_2_puresky", -29.94, 1.88, 0.115, (0.95, 0.88, 1.12)),
}


def whole(path, light, to, bright):
    c, where, land = camera.read(path)
    h, w = c.shape[:2]
    name, turn, lift, level, tint = SKIES[light]
    photo = cv2.imread(f"{os.environ['PLACE_SKIES']}/{name}/{name}.hdr", cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[..., ::-1].astype("f4")
    right, up = look({**VIEW, "width": w, "height": h}, w, h)
    sky = sample(photo, right + turn, up + lift) * np.array(tint, "f4")
    sky *= level / bright / np.median((sky @ camera.LUMA)[land < 0.01])
    c = c + (1 - land[..., None]) * sky
    channels = {"Combined": np.ascontiguousarray(c, "f4")} | {"Position." + a: np.ascontiguousarray(where[..., k]) for k, a in enumerate("XYZ")}
    OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(to)


if __name__ == "__main__":
    bright = [*map(float, sys.argv[3:]), 1.3, 0.85][:2] if len(sys.argv) != 4 else [float(sys.argv[3]), 0.85]
    folder = tempfile.mkdtemp()
    for path, light, much in zip(sys.argv[1:3], SKIES, bright):
        whole(path, light, f"{folder}/{light}.exr", much)
    if os.environ.get("PEEK"):  # only to look at a draft
        for light, much in zip(SKIES, bright):
            subprocess.run([sys.executable, f"{HERE}/places/peek.py", f"{folder}/{light}.exr", f"{os.environ['PEEK']}-{light}.jpg", str(much), "1" if light == "day" else "0"], check=True)
        sys.exit()
    subprocess.run([sys.executable, f"{HERE}/places/plate.py", "poppies", f"{folder}/day.exr", f"{folder}/night.exr", *map(str, VIEW.values()), *map(str, bright)], check=True, env={**os.environ, "PLACE_DUSK": "1"})
