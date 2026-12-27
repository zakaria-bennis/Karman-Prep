"""The order of the days with the greatest contrast from one to the next, in subject and in colour.

    python3 -I scripts/dev/places-order.py           says which neighbours are closest, and a better order
    python3 -I scripts/dev/places-order.py --write    puts that order into src/lib/places/today.ts

Two places are compared as the eye does it: what colour lies where, by day and a little by night. What each one shows comes
from LOOKS in today.test.ts. The first place stays the first, places still waiting for their new picture come late, and the
best ones and those without mountains early. Only until launch: from then on a new place goes to the end (today.ts).
"""

import json
import random
import re
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
TODAY = ROOT / "src/lib/places/today.ts"
text = TODAY.read_text()
head, rest = text.split("PLACE_NAMES = [", 1)
block, tail = rest.split("]", 1)
names = re.findall(r'"([a-z-]+)"', block)
looks_text = (ROOT / "src/lib/places/today.test.ts").read_text().split("= {")[1].split("};")[0]
looks = {
    a or b: set(re.findall(r'"([^"]+)"', c))
    for a, b, c in re.findall(r'(?:"([a-z-]+)"|([a-z]+)): \[([^\]]*)\]', looks_text)
}
board = json.loads((ROOT / "prototypes/places-board.json").read_text())
N = len(names)


def colours(name, light):
    picture = cv2.imread(str(ROOT / f"public/places/{name}/still-{light}.webp")).astype(np.float32) / 255
    small = cv2.resize(picture, (96, 60), interpolation=cv2.INTER_AREA)
    return cv2.resize(cv2.cvtColor(small, cv2.COLOR_BGR2LAB), (8, 5), interpolation=cv2.INTER_AREA)


day, night = ({n: colours(n, light) for n in names} for light in ("day", "night"))
apart, alike, nights = np.zeros((N, N)), np.zeros((N, N)), np.zeros((N, N))
for i, a in enumerate(names):
    for j, b in enumerate(names):
        gaps = [np.linalg.norm(x[a] - x[b], axis=2).mean() for x in (day, night)]
        apart[i, j] = gaps[0] + 0.35 * gaps[1]
        # by night it is the tint that counts: a navy night, an ember, a rose one
        nights[i, j] = np.linalg.norm(night[a][..., 1:].mean((0, 1)) - night[b][..., 1:].mean((0, 1)))
        alike[i, j] = len(looks[a] & looks[b])
late = [50.0 if n not in board["rebuilt"] else max(0, sum(board["rebuilt"][n]) / 2 - 70) for n in names]


# "I notice that there are a lot of mountains" (founder, 2026-12-24): the others first
late = [x + 5 * ("mountains" in looks[n]) for x, n in zip(late, names)]


def cost(order):
    total = 0.0
    for i in range(N):
        a, b, c = order[i], order[(i + 1) % N], order[(i + 2) % N]
        total += 1000 * alike[a, b] + max(0, 34 - apart[a, b]) ** 2
        total += 0.25 * max(0, 26 - apart[a, c]) ** 2 + 6 * (alike[a, c] > 0)
        total += 1.5 * max(0, 13 - nights[a, b]) ** 2 + 0.6 * max(0, 11 - nights[a, c]) ** 2
        total += 3 * late[a] * max(0, 1 - i / 28)
    return total


def closest(order):
    pairs = [(round(apart[order[i], order[(i + 1) % N]], 1), names[order[i]], names[order[(i + 1) % N]]) for i in range(N)]
    return sorted(pairs)[:4]


# the first days are chosen by hand, from December 31 on; all that comes after them is sorted
OPENING = ["winter-valley", "rock-islands", "red-arches", "pink-lake", "blue-iceberg", "sunflower-field",
           "jade-islands", "desert-bloom", "ocean-swell", "jungle", "lavender-rows",
           "dunes", "palm-beach", "red-buttes", "lake", "autumn-wood", "golden-steppe", "great-canyon", "glacier-lagoon",
           "baobabs"]
K = len(OPENING)
now = [names.index(n) for n in OPENING] + [i for i, n in enumerate(names) if n not in OPENING]
best, least = now[:], cost(now)
print(f"now {least:.0f}, closest {closest(now)}")
STEPS = 17000
for seed in (5, 6, 7):
    random.seed(seed)
    here, value = now[:], cost(now)
    for step in range(STEPS):
        heat = 60 * (1 - step / STEPS) + 0.5
        trial = here[:]
        i, j = random.randrange(K, N), random.randrange(K, N)
        if random.random() < 0.5:
            trial[i], trial[j] = trial[j], trial[i]
        else:
            trial.insert(j, trial.pop(i))
        c = cost(trial)
        if c < value or random.random() < np.exp((value - c) / heat):
            here, value = trial, c
            if c < least:
                best, least = trial[:], c
print(f"best {least:.0f}, closest {closest(best)}")
print(" ".join(names[i] for i in best))
if "--write" in sys.argv:
    lines = "".join(f'  "{names[i]}",\n' for i in best)
    TODAY.write_text(f"{head}PLACE_NAMES = [\n{lines}]{tail}")
    print("written to today.ts")
