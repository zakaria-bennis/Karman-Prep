# Where the lake's files come from

- **The mountains' shape** (`height.bin`, `land.webp`): U.S. Geological Survey, 3D Elevation Program, 1/3
  arc-second elevation, tile n44w111 (the Teton Range, Wyoming). Public domain. The heights are stretched by a
  sixth, the valley is flooded, and the range is joined to itself so it repeats:
  `scripts/dev/lake-bake.py`.
- **Everything else** (stones, trees, water, sky, northern lights) is made in code, by the same script and by
  `src/lib/places/lake/`.
