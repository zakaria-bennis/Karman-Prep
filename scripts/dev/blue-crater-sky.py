"""The evening sky of the blue crater: a photographed sunset (Dikhololo Sunset, Poly Haven, CC0) with the trees of its horizon taken out and
the glare round its sun held as a camera holds it: lighter toward the middle, never a flat orange patch.

    python scripts/dev/places/assets.py 16k dikhololo_sunset
    python scripts/dev/blue-crater-sky.py            writes $PLACE_ASSETS/ijen_dusk/ijen_dusk.hdr
"""

import os

import cv2
import numpy as np

ASSETS = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
SUN = 0.600  # where in the photograph it stands, 0 its left edge, 1 its right

a = cv2.imread(f"{ASSETS}/dikhololo_sunset/dikhololo_sunset.hdr", cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR).astype("f4")
h, w = a.shape[:2]
per = w / 360
a = np.roll(a, w // 2 - int(SUN * w), 1)  # the sun in the middle, so that nothing is cut
row = lambda up: int(h / 2 - up * per)  # noqa: E731
# tall trees stand right of everything the view shows at first: there the sky beside them goes on as its own mirror image
edge = int(w / 2 + 56 * per)
reach = min(int(56 * per), w - edge)
soft = np.clip(np.arange(reach) / (3 * per), 0, 1)[None, :, None]
a[row(40) : row(0), edge : edge + reach] = (a[:, edge - reach : edge][:, ::-1] * soft + a[:, edge : edge + reach] * (1 - soft))[row(40) : row(0)]
# below the tree tops the sky goes on as it is right above them
first, last = row(4.4), row(3.9)
foot = cv2.GaussianBlur(a[first:last].mean(0, keepdims=True), (0, 0), 4 * per, sigmaY=1, borderType=cv2.BORDER_REPLICATE)
down = np.clip((np.arange(h) - first) / (last - first), 0, 1)[:, None, None] ** 1.5
a = np.where(np.arange(h)[:, None, None] < first, a, a * (1 - down) + foot * down)
# light: a soft shoulder, and what is brightest loses its red last of all to a pale gold
most = np.maximum(a.max(-1, keepdims=True), 1e-6)
top = np.percentile(most[row(20) : row(5), int(w * 0.3) : int(w * 0.7)], 90) * 1.5
held = top * (1 - np.exp(-most / top))
pale = np.clip((most / top - 0.6) / 3.0, 0, 1) ** 0.7
gold = np.float32([0.36, 0.72, 1.0])  # blue, green, red
a = (a / most * (1 - pale) + gold * pale) * held
# the bright spot where the sun was stays over the volcano while the clouds sail, so the place lays it on itself (scene.ts, ember) and
# the photograph gives it up: round that point no ring is lighter than the one nine degrees out
x, y = np.meshgrid((np.arange(w) - w / 2) / per, (h / 2 - np.arange(h)) / per - 4.6)
ring = np.hypot(x * 0.8, y)
gray = a @ np.float32([0.1, 0.6, 0.3])
steps = np.arange(0, 10.5, 0.5)
means = np.array([np.median(gray[(ring >= r) & (ring < r + 0.5) & (y > -0.6)]) for r in steps])
means = np.convolve(np.pad(means, 2, mode="edge"), np.ones(5) / 5, "valid")
much = np.interp(ring, steps + 0.25, np.minimum(means[-3] / means, 1))
a = a * np.where(ring < 10, much, 1)[..., None]
gray = a @ np.float32([0.1, 0.6, 0.3])
a = a * np.where(ring < 5, np.minimum(1.35 * means[-3] / np.maximum(gray, 1e-4), 1), 1)[..., None]  # nor is any dot of the sun left
a = np.roll(a, int(SUN * w) - w // 2, 1)
os.makedirs(f"{ASSETS}/ijen_dusk", exist_ok=True)
cv2.imwrite(f"{ASSETS}/ijen_dusk/ijen_dusk.hdr", np.float32(a))
print(w, "wide, brightest", float(a.max()), "middle", float(np.median(a[: h // 2])))
