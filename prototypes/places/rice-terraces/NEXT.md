# Rice terraces: where it stands (26 December 2026)

Kept by the founder, December 25, on this place and the flowering cactus desert: "Keep both". No new drawing is planned.

## Every check and its number

| Check                        | Day                          | Evening                      | Needed                 |
| ---------------------------- | ---------------------------- | ---------------------------- | ---------------------- |
| Blind round, two judges      | 96 and 96 sure it is ours    | 93 and 93 sure it is ours    | not passed (see below) |
| Physics                      | passes                       | see below                    | nothing impossible     |
| Movement after 8 s           | 21%                          | 20%                          | 20% day, 12% evening   |
| Behind the cards, laptop     | darkest .083                 | brightest .395               | from .055, up to .42   |
| Behind the cards, phone      | darkest .067                 | brightest .403               | from .055, up to .42   |
| Files, all together          | 3.4 MB                       |                              | 5.5 MB                 |
| One visit, both lights       | laptop 2.2 MB, phone 1.3 MB  |                              | 2.6 and 1.6 MB         |
| Phone 390 x 844, wide 1920 x 900 | fine                     | fine                         | nothing odd            |
| Beside jungle, lavender rows | nothing alike                | nothing alike                | nothing alike          |

Types, lint, format, file sizes: pass. The whole test run and the build passed on the version before the pools were mended
(with stand-in keys); after it, types, lint, format, sizes and the places' own tests were run again.

- **The blind round** was made before the pools were mended and was not repeated. All four judges found our picture. They name the
  smooth walls first, then bushes that look set on top, then trees that look cut out.
- **Physics, evening.** The first helper found clouds that stood still in the large pool and an upright streak. The drawn clouds are
  now taken out of the packed pictures (`scripts/dev/places/mirror.py`), and only moving ones are laid in. A second helper, with the
  camera held still for 30 seconds, saw all of them travel together and found one faint upright edge that stayed. That is gone too:
  measured in the packed picture, flat across the old edge (130.4 to 131.1 of 255). No third helper has looked since.

## The three flaws

- **Walls:** partly gone. Heights, slumps, bare earth and grass differ by day; close up, and in the evening, they are still smooth.
- **Rice rows:** gone. **Trees that repeat:** gone.

## What remains

- The walls; one bush in the evening that is paler green than those around it (bottom, right of the middle).
- Not looked at: a real phone, and the signed-in portal.

## To pack it again

The drawings are 2560 x 1600, made in three upright strips (`PLACE_CROP`) and joined with `scripts/dev/places/join.py`, because a whole
one does not fit in 15 GB. Then, in this order: `meadows-paddies.py water`, `places/plate.py` (60, -10.5, 25; `PLACE_DUSK=1`,
`PLACE_MASK`), `places/sky.py` twice, `places/mirror.py` once, `place-stills.mjs`. Run nothing heavy beside a drawing.
