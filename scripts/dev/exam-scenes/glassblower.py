"""Makes the pictures of the glassblower scene: two Poly Haven rooms, once as a camera sees them behind the glass, out of
focus, and once whole, for the glass to mirror and to bend. Run from the repository, with numpy and pillow:
   python scripts/dev/exam-scenes/glassblower.py <folder with the two .hdr files, 2k>"""
import sys
from pathlib import Path

import numpy as np
from hdri import look, out_of_focus, read
from PIL import Image

OUT = Path("public/exam-scenes/glassblower")


def save(light: np.ndarray, name: str, quality: int) -> None:
    # kept so that lamps and windows far brighter than the rest are not cut off (the scene undoes it)
    kept = np.sqrt(light / (light + 1))
    Image.fromarray((kept * 255 + 0.5).astype(np.uint8)).save(OUT / f"{name}.webp", quality=quality, method=6)
    print(name, (OUT / f"{name}.webp").stat().st_size)


OUT.mkdir(parents=True, exist_ok=True)
for name, room, yaw, pitch, across, blur, top, gain in (
    ("night", "warm_bar", -96, 4, 84, 26, 24, 0.35),
    ("day", "small_workshop", 176, 3, 96, 11, 12, 0.8),
):
    sky = read(Path(sys.argv[1]) / f"{room}_2k.hdr")
    sky = np.minimum(sky / np.percentile(sky, 60) * gain, top)
    save(out_of_focus(look(sky, yaw, pitch, across, 882, 98), blur * 2 / 3), name, 98)
    # turned so that its middle is what stands behind the glass
    tall, wide = sky.shape[:2]
    turned = np.roll(sky, -round(yaw / 360 * wide), 1).reshape(tall // 4, 4, wide // 4, 4, 3).mean((1, 3))
    save(turned, f"{name}-room", 80)
