"""Makes the pictures of the frost scene. Run from the repository, with numpy, pillow and a C compiler:
   python scripts/dev/exam-scenes/frost.py <folder with the two Poly Haven .hdr files, 4k>
The ice is grown by frost-grow.c; what lies behind the glass is seen in two Poly Haven skies, out of focus."""
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from hdri import look, out_of_focus, read
from PIL import Image

HERE, OUT = Path(__file__).parent, Path("public/exam-scenes/frost")
# where each fern starts (0 to 1 across and down), which way it goes, how it bends, when it starts, how strong it is
WIDE = """0.385 1.02 -42 -2.2 0 1
0.63 1.02 -128 2.0 0 1.05
0.725 1.02 -35 -1.2 20 1
0.50 -0.02 22 2.2 170 1.05
0.30 -0.02 48 -2.6 210 .95
0.90 1.02 -150 1.9 170 1
0.86 -0.02 150 -1.6 250 1
0.05 1.02 -30 -2.2 120 1.1
0.985 -0.02 118 1.9 190 1
0.26 1.02 -140 1.6 260 1
0.03 -0.02 25 1.8 200 1
0.70 -0.02 60 2.9 300 .9
0.17 -0.02 40 1.8 330 .9
0.50 1.02 -70 3 330 .8
0.80 1.02 -75 3.0 340 .8"""
SMALL = """0.34 1.03 -52 -2.4 0 1
0.66 1.03 -122 2.0 10 1
0.98 1.03 -150 1.8 60 1
0.62 -0.03 35 2.0 120 1
0.40 -0.03 40 2.4 190 .95
0.06 1.03 -38 -2.0 150 1
0.98 -0.03 140 -1.6 170 1
0.04 -0.03 30 1.8 200 1
0.80 1.03 -60 2.4 220 .8"""


def grow(ferns: str, wide: int, tall: int) -> tuple[np.ndarray, np.ndarray]:
    with tempfile.TemporaryDirectory() as work:
        run, raw = Path(work) / "grow", Path(work) / "out.raw"
        subprocess.run(["cc", "-O2", "-o", run, HERE / "frost-grow.c", "-lm"], check=True)
        subprocess.run([run, str(wide), str(tall), raw], input=ferns, text=True, check=True)
        ice, came = np.fromfile(raw, np.float32).reshape(2, tall * 2, wide * 2)
    # when it came, as the share of all the ice that was there by then: so every day brings as much as the last
    there = came < 1e8
    order = np.sort(came[there])
    share = np.where(there, np.searchsorted(order, came) / len(order), 9.0).astype(np.float32)
    ice = ice.reshape(tall, 2, wide, 2).mean((1, 3))
    share = share.reshape(tall, 2, wide, 2).min((1, 3))
    # round every crystal the glass freezes over a little later, the further away the later
    for _ in range(70):
        for axis in (0, 1):
            for way in (1, -1):
                share = np.minimum(share, np.roll(share, way, axis) + 0.008)
    return ice, np.clip(share, 0, 1.5) / 1.5


def save(name: str, ferns: str, wide: int, tall: int, quality: int) -> None:
    ice, came = grow(ferns, wide, tall)
    late = Image.fromarray((came * 255).astype(np.uint8)).resize((wide, tall // 2), Image.Resampling.BOX)
    both = np.vstack([np.clip(ice, 0, 1) ** 0.8 * 255, np.asarray(late)]).astype(np.uint8)
    Image.fromarray(both).convert("RGB").save(OUT / f"{name}.webp", quality=quality, method=6)
    print(name, both.shape, (OUT / f"{name}.webp").stat().st_size)


def behind(name: str, sky: str, yaw: float, pitch: float, across: float, blur: float, top: float, gain: float) -> None:
    light = look(read(Path(sys.argv[1]) / f"{sky}_4k.hdr"), yaw, pitch, across, 1324, 148)
    light = out_of_focus(np.minimum(light / np.percentile(light, 60) * gain, top), blur)
    # kept so that lights far brighter than the rest are not cut off (the scene undoes it)
    kept = np.sqrt(light / (light + 1))
    Image.fromarray((kept * 255 + 0.5).astype(np.uint8)).save(OUT / f"{name}.webp", quality=82, method=6)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    save("ice", WIDE, 2648, 296, 68)
    save("ice-small", SMALL, 732, 208, 78)
    behind("night", "blaubeuren_church_square", -45, 4, 90, 9, 60, 0.3)
    behind("day", "winter_river", -135, 4, 90, 9, 20, 1)
