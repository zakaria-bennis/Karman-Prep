# The vineyards on the Mosel: waiting for the founder's yes

The great bend of the Mosel at Trittenheim in the last days of October, from about 350 meters above the river, looking north. River, hills, woods and
open fields stand where they truly stand (Copernicus heights, a Sentinel-2 picture of October 10, 2018). The tracks run along the river and
the plots run down to it, as they do there; each plot has its own color, age and spacing. By day mist lies in the far bend while clouds and
their shadows sail over the valley; in the evening the sky is wine-rose and the river takes it up, with a few lit windows in the village.

One full drawing of each light: 23 minutes for the day, 26 for the evening, 5.2 GB of memory. **It misses only the blind test.**

## The checks, on the final files unless it says otherwise

| Check | Day | Evening |
| --- | --- | --- |
| Blind test, one round, two judges a light (limits 93 and 88) | **96 and 96: missed** | **95 and 93: missed** |
| Moving after 8 s (at least 20%, 12%) | 33% (sky 35, land 32) | 22% (sky 22, land 22) |
| Behind the cards, laptop (day at least .055, evening at most .42) | .060 | .309 |
| Behind the cards, phone | .104 | .305 |
| Physics, one fresh helper, eight frames in eight seconds and one after a minute | nothing impossible | nothing impossible |

- Files: 3.90 MB in all (5.5). One visit, both lights, 2.27 MB on a laptop (2.6), 1.46 on a phone (1.6).
- Phone 390 x 844 and wide 1920 x 900: looked at in both lights, both fine. On a phone the village is cut by the left edge.
- Beside real photographs of the Mosel at Bremm, the Kaiserstuhl and the Prosecco hills: mended a violet sky, neon colors, a dull day.
- Physics was looked at just before the far slope was evened out and the shade opened a little; not again after it.
- The judges had the repository's CLAUDE.md in front of them, which says that we draw our own places.

## What the four judges name, all four the same

1. The village: houses of one size and kind, scattered at odd angles in a tight clump, no clear main street, no road that leads to it.
2. Plots like flat patches of color, and pale tracks of one width in even, parallel curves.
3. Trees rounded, alike, speckled, the same near and far. In the evening the land is lit evenly, with hardly a shadow.

They call the sky, the mist and the river the most convincing parts.

**What it would take:** a new full drawing (50 minutes) with a village built along two real streets, houses wall to wall, a road along the river, barns
and sheds outside; tracks of three widths, some grown over, some cut into the slope; larger differences in height inside each plot; twice
the leaves on the trees up to 1.5 km. Half a day of work. It was not done.

## Physics: weak points the helper named

- Low clouds pass a little faster than high ones, and the sky turns as one. That is the shared sky (`sky.ts`), the same in every place.
- Yellow and orange trees on the bank mirror themselves as plain dark green.
- The far slope looked brushed (mended after it: `vineyards-mend.py`).

## What is not quite true

- The village is smaller than Trittenheim; its houses and church are ours. The bridge, the road along the river and the cars are left out.
- The evening's sky is a South African one, turned round so that its sunset lies on the true side, and dyed rose and lilac.
- The finer survey of Rhineland-Palatinate (one meter) could not be reached from this machine. The land is a thirty-meter one.

## The code

Types, lint, format and file sizes pass, and so does the site's build (`cf:build`, with the stand-in keys of `ci.yml`). The whole test set ran once on
the final files: 16,027 passed; five files about mail and payments could not start without the stand-in payment key. They ran again
with the keys of `ci.yml`: all that can run passed, none failed (two of the five need a database and skip themselves). All tests of the places pass.

In the order of days it stands between the sharp peak and the sea stacks: 6 days after the river bend, 25 after the red tundra, 38 after the
tea hills and 35 after the jungle river. Lavender rows comes 21 days after it.
