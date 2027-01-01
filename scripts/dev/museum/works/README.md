# How the museum's sculptures are made

Each one is sculpted in code: a body or a rock is a formula for how far any point is from its surface, turned into
faces, and a film of its bones or parts, 30 pictures a second. Nothing here is drawn by a picture generator.

| Piece                      | Study       | Files                                                                                               |
| -------------------------- | ----------- | --------------------------------------------------------------------------------------------------- |
| Two readers and their suns | `retrieval` | `book.py`, `pages.py`                                                                               |
| One batter                 | `mixed`     | `plate.py` (when, where, the ball), `swing.py` (how both move), `batter.py`, `person.py`, `wear.py` |
| The stairway to the moon   | `steps`     | `moon.py`, `clouds.py`                                                                              |
| Two gardeners and a tree   | `spacing`   | `water.py`, `tree.py`                                                                               |
| Two knights and a dragon   | `review`    | `dragon.py`, `drakes.py`, `knight.py`                                                               |
| A robin and her chick      | `tutoring`  | `robin.py`                                                                                          |
| Two lifters and a computer | `ai`        | `spotter.py`, `forms.py`, `machine.py`, `acts.py`, `athlete.py`, `strong.py`, `wear.py`, `grey.py`  |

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
   `clip.py <folder> <study>`. And whether bones keep their length and limbs their size: `steady.py <folder> <study> <parts>`.

## A person

1. **Bones.** The poses stay as they are. `person.py` adds the bones a real joint has: half the bend of a knee lies before it and half behind it. No
   elbow or knee folds past 150 degrees (`sculpt.py`, `bend`).
2. **Muscles** (`athlete.py`, `Body`). They are strung from bone to bone, get thicker as they get shorter, and so keep their size.
3. **Cloth** (`wear.py`). A garment is cut a little larger than the body it is cast on, and then hung: threads that hardly stretch, weight, and the
   body of that very picture under it, for every picture of the film.
4. **What the page gets.** Bones carry a point as before. What bones cannot do is added before them (`form.js`, `SOFT`). Muscles move alike every time:
   of them a few shapes are kept, and how much of each there is in a picture (`few`; a phone takes the first ten). Folds are never twice the same, and a
   sum of shapes irons them out: of cloth, whole moments of the film are kept, and the page glides from one to the next (`moments`).
5. **Who wears what.** `dress.py` casts the body and wears a kit of clothes through a film. `batter.py` is the kit of the two ball players, `student.py`
   that of the bronze ones: hoodie or work shirt, jeans or dungarees, the padded jacket under armor, and what is hard of them (shoes, boots, hood). `strong.py` does the same for the two lifters.

The dressing takes some minutes and is kept in `<folder>/tex`: `plate.py film again:shirt again:pants again:skin`, `book.py film again:book-again
again:book-recall`, the same for `water.py`, `moon.py` and `knight.py`, and `strong.py keep` make the moments anew without it.
