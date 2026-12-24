"""The two tops' painted skins: a pinwheel of pale oak and dyed oak with fine inlaid lines. Turning fast they melt into
one soft color; as a top slows, the pinwheel comes back.

    PLACE_ASSETS=... uv run --with numpy --with pillow --with opencv-python-headless python scripts/dev/gallery/tops_skin.py
"""
import os

import cv2
import numpy as np
import tops
from PIL import Image

TO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../public/gallery")
W, H = 1024, 512
WIDE = 0.76                          # how much of each turn is dyed: enough to keep its color when it blurs
DYE = {"left": (0.235, 0.018, 0.016), "right": (0.006, 0.125, 0.185)}


def grain():
    folder = os.path.join(os.environ["PLACE_ASSETS"], "oak_veneer_04", "textures")
    f = next(f for f in sorted(os.listdir(folder)) if "_diff_" in f)
    a = cv2.imread(os.path.join(folder, f))[..., ::-1].astype(np.float32) / 255
    a = np.where(a < 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    a = cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA)
    # it has to meet itself behind the top
    k = np.clip(np.arange(W) / 90, 0, 1)[None, :, None]
    return a * k + np.roll(a, W // 2, 1) * (1 - k)


def soft(x, edge):
    return np.clip(x / edge + 0.5, 0, 1)


def skin(side):
    run, wood = tops.skin_run(), grain()
    at = lambda r, h: run[int(np.argmin([abs(a - r) + abs(b - h) for a, b, _ in tops.SKIN]))]
    rim, neck, under = at(0.2, 0.1255), at(0.0262, 0.25), at(0.034, 0.034)
    v = (np.arange(H) + 0.5)[:, None] / H * np.ones((1, W))
    a = (np.arange(W) + 0.5)[None, :] / W * np.ones((H, 1))
    up = np.clip((v - rim) / (neck - rim), 0, 1)
    # eight blades that lean as they climb
    wave = ((a * 8 + 0.62 * up**0.8) % 1.0)
    px = 8 / W * 1.6
    blade = soft(WIDE / 2 - np.abs(wave - WIDE / 2), px)
    seam = soft(0.011 + px * 0.4 - np.minimum(np.abs(wave), np.minimum(np.abs(wave - WIDE), np.abs(wave - 1))), px)
    on = soft(v - rim - 0.022, 0.004) * soft(neck - 0.075 - v, 0.004)
    dyed = blade * on
    line = seam * on
    ring = lambda c, wide: soft(wide - np.abs(v - c), 0.0035)
    line = np.maximum.reduce([line, ring(rim + 0.022, 0.0035), ring(neck - 0.075, 0.0035), ring(rim - 0.03, 0.003)])
    # the rim, the underside and a ring on the stem are dyed whole
    belly = soft(rim - 0.03 - v, 0.004) * soft(v - under - 0.05, 0.004)
    stem = ring(at(0.0142, 0.335) + 0.012, 0.02)
    dyed = np.maximum.reduce([dyed, belly, stem])[..., None]
    grey = wood.mean(-1, keepdims=True)
    tone = np.clip(1 + (grey / grey.mean() - 1) * 2.6, 0.35, 1.5)
    pale = np.array([0.56, 0.36, 0.185]) * tone
    dye = np.array(DYE[side]) * tone**1.2
    gold = np.array([0.62, 0.42, 0.17])
    c = pale * (1 - dyed) + dye * dyed
    c = c * (1 - line[..., None]) + gold * line[..., None]
    img = np.clip(np.round(np.sqrt(np.clip(c, 0, 1)) * 255), 0, 255).astype(np.uint8)
    Image.fromarray(img).save(os.path.join(TO, f"spacing-skin-{side}.webp"), quality=84, method=6)
    if out := os.environ.get("GALLERY_OUT"):
        Image.fromarray(img).save(os.path.join(out, f"spacing-skin-{side}.png"))


if __name__ == "__main__":
    for side in DYE:
        skin(side)
