"""Mends the lily bridge's packed distances without a new drawing: depth.webp in public/places/lily-bridge.

    python scripts/dev/lily-bridge-mask.py <depth.webp as streams-plate.py packed it> <pads-day.png> <pads-night.png>

By day a random number is drawn for every flower, in the evening none, so each light has its lilies in other spots. The mask
knew only the day's: leaves that lay still by day rippled like water in the evening, and water stood still. The two pads
pictures (1920 x 1200, white where a leaf or flower lies) come from the scene's own lilies, drawn alone. The blue channel now
holds both lights, in fifteenths: day * 16 + evening; scene.ts takes them apart. The bridge was marked as leaves and bent
with the wind: it stands still now, and so do trunks, boughs and bare earth, while the trees in the middle stir too. Distances on land are rounded, which nobody sees and which halves the file.

streams-still.py now draws that number in both lights: after a new drawing this file and `held` in scene.ts can go.
"""
import math
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import binary_closing, binary_dilation, gaussian_filter, maximum_filter

old, day, night = sys.argv[1:4]
d = np.asarray(Image.open(old).convert("RGB")).copy()
h, w = d.shape[:2]
pads = {k: np.asarray(Image.open(f).convert("L")) > 90 for k, f in (("day", day), ("night", night))}
far = 2 * np.exp(d[..., 0] / 255 * math.log(30000))
u, v = np.meshgrid((np.arange(w) + 0.5) / w * 2 - 1, 1 - (np.arange(h) + 0.5) / h * 2)
t, p = math.tan(math.radians(30)), math.radians(-2)
x, y, z = u * t, np.ones_like(u), v * t * h / w
y, z = math.cos(p) * y - math.sin(p) * z, math.sin(p) * y + math.cos(p) * z
k = far / np.sqrt(x * x + y * y + z * z)
x, y, z = x * k, y * k, 1.45 + z * k
bow = 0.42 + 1.15 * (1 - ((x + 4.9) / 10.4 * 2 - 1) ** 2)
bridge = (y > 12.45) & (y < 14.6) & (x > -5.2) & (x < 5.8) & (z < bow + 1.15) & ((z > bow - 0.45) | ((np.abs(np.abs(x - 0.3) - 2.8) < 0.3) & (z > 0.05)))
seen_ = np.asarray(Image.open("public/places/lily-bridge/day.webp").convert("RGB").resize((w, h), Image.LANCZOS), "f4")
green = (seen_[..., 1] - np.maximum(seen_[..., 0], seen_[..., 2])) / (seen_.max(-1) + 12)  # leaves, against wood, bark and earth
rust = (np.minimum(seen_[..., 0], seen_[..., 1]) - seen_[..., 2]) / (seen_.max(-1) + 12) - 0.15  # the far trees have gold leaves
green = np.where(y > 18, np.maximum(green, rust), green)
strand = (green > 0.13) & (z > 0.3)
bridge &= ~strand
still = np.clip(gaussian_filter(binary_dilation(bridge, iterations=2).astype("f4"), 1.5) * 1.6, 0, 1)
mask = d[..., 2] / 255
water = mask > 0.45
pond = water | (binary_dilation(pads["day"], iterations=2) & (mask < 0.02) & ~bridge)
pond |= binary_closing(pond, iterations=3) & (mask < 0.02) & ~bridge  # no slivers where a leaf's edge was
leafy = gaussian_filter(np.clip((green - 0.02) / 0.10, 0, 1), 2.5)
leafy = np.clip((leafy - 0.12) / 0.3, 0, 1)
grass = gaussian_filter(((z < 1.3) & ((u < -0.62) | (u > 0.93))).astype("f4"), 6)  # the banks beside the bridge are dry grass, not green
leafy = np.maximum(leafy, grass)
sky = d[..., 0] > 250
leaves = np.where(water, 0, np.where(z > 0.5, np.where(sky, mask, 0.4), mask))
leaves = np.where((z > 0.5) & ~sky, leaves * leafy, leaves)
near = maximum_filter(np.where(water, 0, leaves), 9)  # the gaps between strands go with them, or thin leaves crumble
leaves = np.where(water | (z < 0.5), leaves, gaussian_filter(np.where(sky, near, leaves), 3))
mound = gaussian_filter(((np.abs(u - 0.55) < 0.10) & (v < -0.05) & (v > -0.24)).astype("f4"), 8)  # bare earth under the right end
leaves = leaves * (1 - still) * (1 - np.clip(mound * 1.5, 0, 1))
seen = {}
for light in pads:
    here = (water if light == "day" else pond & ~binary_dilation(pads["night"], iterations=1))
    seen[light] = np.round(np.where(here, 0.5334, leaves) * 15).astype(int)
r = np.where(water | sky, d[..., 0], np.minimum(np.round(d[..., 0] / 6) * 6, 250))
Image.fromarray(np.stack([r, d[..., 1], seen["day"] * 16 + seen["night"]], -1).astype("u1")).save("public/places/lily-bridge/depth.webp", lossless=True, method=6)
