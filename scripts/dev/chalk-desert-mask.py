"""Where the running sand of the chalk desert may not go: white is what stands up from the floor, and the calm behind it.

    python scripts/dev/chalk-desert-mask.py <day.exr> <mask.png>      then plate.py with PLACE_MASK=<mask.png>
"""
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402

where = camera.read(sys.argv[1], 0)[1]
far, z = np.hypot(where[..., 0], where[..., 1]).astype("f4"), where[..., 2].astype("f4")
sky = far < 1
z[sky] = 60
floor = cv2.erode(z, np.ones((25, 301), "u1"))  # the lowest there is on either side of a point
floor = cv2.GaussianBlur(floor, (0, 0), 40, sigmaY=8)
away = np.clip((far - 60) / 60, 0, 1)  # far off only what is taller counts
up = np.clip((z - floor - 0.14 - 0.30 * away) / (0.16 + 0.24 * away), 0, 1)
up[sky] = 1
up = cv2.dilate(up, np.ones((13, 9), "u1"))  # and the foot of it
# the wind goes to the right: behind each thing it lies calm, less and less
calm = up.copy()
for step in (6, 12, 24, 48):
    moved = np.zeros_like(calm)
    moved[:, step:] = calm[:, :-step]
    calm = np.maximum(calm, moved * 0.86)
calm = np.maximum(up, cv2.GaussianBlur(calm, (0, 0), 7, sigmaY=2.5) * 0.9)
cv2.imwrite(sys.argv[2], (calm * 255).astype("u1"))
print("kept free of sand:", round(float((calm > 0.5)[~sky].mean()) * 100), "% of the land")
