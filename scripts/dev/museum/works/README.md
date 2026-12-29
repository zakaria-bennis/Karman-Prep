# How the museum's sculptures are made

Each one is sculpted in code: a body or a rock is a formula for how far any point is from its surface, turned into
faces, and a film of its bones or parts, 30 pictures a second. Nothing here is drawn by a picture generator.

| Piece                      | Study       | Files                                                                       |
| -------------------------- | ----------- | --------------------------------------------------------------------------- |
| Two readers and their suns | `retrieval` | `book.py`, `pages.py`                                                       |
| One batter                 | `mixed`     | `plate.py` (when, where, the ball), `swing.py` (how both move), `batter.py` |
| The stairway to the moon   | `steps`     | `moon.py`, `clouds.py`                                                      |
| Two gardeners and a tree   | `spacing`   | `water.py`, `tree.py`                                                       |
| Two knights and a dragon   | `review`    | `dragon.py`, `drakes.py`, `knight.py`                                       |
| Three cranes over a marsh  | `tutoring`  | `cranes.py`                                                                 |
| Two lifters and a computer | `ai`        | `spotter.py`, `forms.py`, `machine.py`, `acts.py`, `athlete.py`, `grey.py`  |
| Two ships and a lighthouse | `feedback`  | `shipyard.py`, `crew.py`                                                    |

`sculpt.py`, `leap.py` (bodies and how they move), `scarf.py` (cloth) and `clear.py` (keeps a body out of itself) are shared. `sky.py` makes the clouds one
falls through on the way in.

1. Make the shapes: `MUSEUM_MADE=<folder> uv run --with numpy --with scipy --with pillow --with opencv-python-headless
python scripts/dev/museum/works/book.py [parts]`. Without parts it makes all of the piece; `clouds.py` needs `bank far lone`.
2. Pack them for the site: `node scripts/dev/museum/pack-shapes.mjs <folder>/made [names]`. The pictures in
   `<folder>/tex` go to `public/gallery/works/` by hand (the clouds as lossless webp).
3. How each is lit and played: `src/lib/gallery/works/`.
4. Make the photographs again: `node scripts/dev/museum/page.mjs stills`.
5. Watch it: `node scripts/dev/museum/figure.mjs` draws any moment, or a film, of one figure from any side.
6. Measure where anything passes through anything, in every picture: `figure.mjs told <folder> <study> day hall`, then
   `clip.py <folder> <study>`.
