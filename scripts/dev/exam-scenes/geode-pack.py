"""Packs what geode.py rendered into the scene's pictures. Run from the repository, with numpy, pillow and OpenEXR:
   python scripts/dev/exam-scenes/geode-pack.py <work folder> <night|day> <wide|small>
For each state: the stone under soft light in color, and in gray, one under the other, the light that comes out of the
stone and which way each facet looks (sideways, up)."""
import sys
from pathlib import Path

import numpy as np
import OpenEXR
from PIL import Image

WORK, LIGHT, CARD = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
OUT = Path("public/exam-scenes/geode")


def layers(name: str) -> dict[str, np.ndarray]:
    parts = OpenEXR.File(str(WORK / f"{name}.exr"), separate_channels=True).parts
    return {k.split(".", 1)[1]: np.asarray(v.pixels, np.float32) for p in parts for k, v in p.channels.items()}


def gray(a: np.ndarray, size: tuple[int, int]) -> np.ndarray:
    return np.asarray(Image.fromarray(np.clip(a, 0, 1).astype(np.float32)).resize(size, Image.Resampling.BOX))


OUT.mkdir(parents=True, exist_ok=True)
total = 0
for s in range(4):
    if not (WORK / f"{LIGHT}-wide-{s}-glow.exr").exists():
        continue
    lit, glow = layers(f"{LIGHT}-wide-{s}-lit"), layers(f"{LIGHT}-wide-{s}-glow")
    if CARD == "small":
        # the phone's card is a part of the wide picture, at the same size
        for layer in (lit, glow):
            for k, v in layer.items():
                tall = v.shape[0]
                left = round(1.62 * tall)
                layer[k] = v[:, left : left + round(3.52 * tall)]
    color = np.stack([lit[f"Combined.{c}"] for c in "RGB"], -1)
    kept = np.sqrt(np.clip(color / (color + 1), 0, 1))
    Image.fromarray((kept * 255 + 0.5).astype(np.uint8)).save(OUT / f"{LIGHT}-{CARD}-{s}.webp", quality=(60 if CARD == "wide" else 71) + (0 if LIGHT == "night" else 5), method=6)
    tall, wide = glow["Combined.G"].shape
    out = sum(glow[f"Combined.{c}"] * w for c, w in zip("RGB", (0.35, 0.3, 0.35)))
    parts = [np.sqrt(out / (out + 0.6)), lit["Normal.X"] * 0.5 + 0.5, lit["Normal.Y"] * 0.5 + 0.5]
    size = (round(wide * 0.8), round(tall * 0.8)) if CARD == "wide" else (wide * 3 // 4, tall * 3 // 4)
    data = np.vstack([gray(p, size) for p in parts])
    Image.fromarray((data * 255 + 0.5).astype(np.uint8)).convert("RGB").save(OUT / f"{LIGHT}-{CARD}-{s}-light.webp", quality=26 + (0 if CARD == "wide" else 16), method=6)
    sizes = [(OUT / f"{LIGHT}-{CARD}-{s}{e}.webp").stat().st_size // 1024 for e in ("", "-light")]
    total += sum(sizes)
    print(LIGHT, CARD, s, *sizes)
print("all", total, "KB")
