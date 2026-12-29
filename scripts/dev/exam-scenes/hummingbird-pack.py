"""Packs the hummingbird's renders into the pictures the site loads, one set for a laptop and one for a phone.
  python3 scripts/dev/exam-scenes/hummingbird-pack.py <folder with the renders>
bird-<light>: the body. bird-shape: four gray tiles, which way each point faces (right, up), its green, its throat.
wings-<light>: twelve moments of the far wing over twelve of the near one. flower-<light>, garden-<light>."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

FROM, TO = Path(sys.argv[1]), Path("public/exam-scenes/hummingbird")


def opened(name):
    """Colors in 0 to 1 with the edge's color carried out under the clear part, so no dark line forms round it."""
    import bpy

    image = bpy.data.images.load(str(FROM / f"{name}.png"))
    image.colorspace_settings.name = "Non-Color"
    image.alpha_mode = "CHANNEL_PACKED"
    wide, tall = image.size
    px = np.empty(wide * tall * 4, dtype=np.float32)
    image.pixels.foreach_get(px)
    return px.reshape(tall, wide, 4)[::-1].copy()


def shrunk(px, wide, tall):
    """Smaller, weighing every point by how solid it is; what is clear takes the color of what is near."""
    parts = [Image.fromarray(px[..., 3])] + [Image.fromarray(px[..., c] * px[..., 3]) for c in range(3)]
    small = [np.asarray(p.resize((wide, tall), Image.Resampling.LANCZOS)) for p in parts]
    alpha = np.clip(small[0], 0, 1)
    color, weight = np.stack(small[1:], -1).clip(0), alpha.copy()
    out, seen = np.zeros_like(color), np.zeros_like(alpha)
    for level in range(7):
        n = 2 ** level
        w, h = max(1, wide // n), max(1, tall // n)
        size = lambda v: np.asarray(Image.fromarray(v.astype(np.float32)).resize((w, h), Image.Resampling.BOX).resize((wide, tall), Image.Resampling.BILINEAR))
        soft = size(weight)
        fill = np.stack([size(color[..., c]) for c in range(3)], -1) / np.maximum(soft, 1e-5)[..., None]
        k = np.clip(soft * (30 if level else 60), 0, 1) * (1 - seen)
        out += fill * k[..., None]
        seen += k
    return np.dstack([out.clip(0, 1), alpha])


def soft(px, radius):
    """A little out of focus, as something just nearer than what the lens is set to."""
    from peacock import out_of_focus

    light = px[..., :3] ** 2.2 * px[..., 3:]
    light, solid = np.maximum(out_of_focus(light, radius), 0), np.clip(out_of_focus(px[..., 3:].repeat(3, 2), radius)[..., :1], 0, 1)
    # the blur runs round the picture's borders; nothing may show there
    solid[-4:] = 0
    return np.dstack([np.where(solid > 0.02, light / np.maximum(solid, 0.02), px[..., :3] ** 2.2) ** (1 / 2.2), solid])


def save(px, name, quality, clear=70):
    to = TO / f"{name}.webp"
    Image.fromarray((np.clip(px, 0, 1) * 255 + 0.5).astype(np.uint8)).save(to, quality=quality, alpha_quality=clear, method=6, exact=True)
    print(to.name, px.shape[1], px.shape[0], round(to.stat().st_size / 1000, 1))


SETS = (("", 1000, 720, 340, 620, 84), ("-small", 600, 520, 208, 380, 82))
shape = [opened("bird-data0"), opened("bird-data1")]
for light in ("night", "day"):
    bird, flower, garden = opened(f"bird-{light}"), opened(f"flower-{light}"), opened(f"garden-{light}")
    wings = [[opened(f"wing-{light}-{side}-{i:02d}") for i in range(12)] for side in ("far", "near")]
    for tail, wide, facts, tile, bloom, quality in SETS:
        save(shrunk(bird, wide, round(wide * 4.5 / 9.3)), f"bird-{light}{tail}", quality)
        high = round(tile * 7.5 / 8)
        rows = [np.hstack([shrunk(w, tile, high) for w in half]) for side in wings for half in (side[:6], side[6:])]
        save(np.vstack(rows), f"wings-{light}{tail}", quality - 34, 40)
        save(soft(shrunk(flower, bloom, round(bloom * 0.62)), bloom / 330), f"flower-{light}{tail}", quality - 10, 60)
    far = shrunk(garden, 640, 170)[..., :3]
    if light == "night":
        # the blue hour, opened up as a camera would, with the flowers still faintly warm
        far = np.clip(far ** 2.2 * 9.0 * np.array([1.25, 0.95, 0.85]), 0, 1) ** (1 / 2.2)
    save(far, f"garden-{light}", 74)
for tail, _, facts, *_, quality in SETS:
    high = round(facts * 4.5 / 9.3)
    a, b = (shrunk(px, facts, high) for px in shape)
    solid = b[..., 3]
    save(np.vstack([np.hstack([a[..., 0], a[..., 1]]), np.hstack([b[..., 0] * b[..., 2] * solid, b[..., 1] * b[..., 2] * solid])]), f"bird-shape{tail}", quality)
