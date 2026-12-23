"""The lake's land (for lake-scene.py): the east face of the Teton range, measured (US Geological Survey, public domain),
with the valley in front of it flooded and three low points of land reaching into the water."""
import importlib

import numpy as np

lakes = importlib.import_module("lakes-kit")


def flooded(z, x, ahead):
    rough = lakes.soft(x.shape, (60, 26, 11, 5), 4)
    sink = np.clip((2600 + 160 * rough - ahead) / 900, 0, 1)
    z = z - sink * sink * 260
    z = np.where(z < 0, np.maximum(z * 0.7, -30), z)
    for at, off, long, wide, tall in ((-560, 860, 430, 62, 13), (2850, 1180, 640, 85, 18), (-3900, 1300, 700, 90, 20)):
        away = x - at
        bump = np.exp(-np.abs(away / long) ** 2.4 - ((ahead - off - 0.16 * away - 22 * rough) / wide) ** 2)
        z = np.maximum(z, -30 + (30 + tall) * np.clip(bump * 1.6, 0, 1) ** 0.6 + rough * 2.2 * (bump > 0.05))
    return z


LAND = lakes.Land(lakes.usgs("n44w111", -111.0, 43.45, -110.5, 44.0), 43.8091, -110.71132, 277.687, 2122.0, 9500, 12500, 300, tall=1.12, shape=flooded)
LAND.snows(950, more=0.17)
LAND.woods(470)
