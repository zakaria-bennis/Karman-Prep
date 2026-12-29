"""Where wheat stands in the picture of the wheat hills, 0 to 1, for plate.py: the wind moves nothing else.

    python scripts/dev/wheat-waves-mask.py <day.exr> <mask.png>       (then plate.py with PLACE_MASK=<mask.png>)

The scene (wheat-waves-scene.py) leaves the fields and the tracks it made beside its other pictures; a tree stands higher than any wheat.
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, minimum_filter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402

kept = np.load(f"{os.path.realpath(os.environ.get('PLACE_ASSETS', '/tmp/place-assets'))}/truth/wheat-crop.npz")
where = camera.read(sys.argv[1])[1]
x, y, z = np.moveaxis(where, -1, 0)
left, near, step = kept["at"]
at = [(y - near) / step - 0.5, (x - left) / step - 0.5]
crop = map_coordinates(kept["crop"].astype("f4"), at, order=1, mode="constant")
high = z - map_coordinates(kept["z"].astype("f4"), at, order=1, mode="constant")
grain = crop * (np.abs(where).sum(-1) > 1e-3) * (high < 1.9 + y / 700)
bare = np.load(f"{os.path.realpath(os.environ.get('PLACE_ASSETS', '/tmp/place-assets'))}/truth/wheat-tracks.npz")
left, near, step = bare["at"]
wheel = map_coordinates(bare["wheel"].astype("f4"), [(y - near) / step - 0.5, (x - left) / step - 0.5], order=1, mode="constant")
grain *= 1 - np.clip(gaussian_filter(wheel, 2.0) * 2.4, 0, 1)  # the wheels' tracks are bare soil: it lies still
grain = gaussian_filter(minimum_filter(grain, 3), 1.5)  # soft at the edge, and inside it, so that nothing beside the wheat is pulled along
Image.fromarray((np.clip(grain, 0, 1) * 255 + 0.5).astype("u1")).save(sys.argv[2])
print("wheat", round(float((grain > 0.5).mean()), 3), "of the picture")
