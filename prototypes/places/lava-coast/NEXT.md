# The lava coast: kept by the founder

The founder, December 25, after its steam was mended: "Keep the lava coast".

The shore of Kilauea near Kalapana, Hawaii, on its real shoreline (1 m laser survey). Thin ropes of lava run down black, layered cliffs into the
sea, and white steam rises where they meet it. By day under a blue sky; at dusk the steam and the water catch the lava's light under a violet
and rose sky. The steam is our own simulation (`scripts/dev/lava-coast-steam.py`), no film of anybody's. One full drawing of each light: 43 minutes
(evening) and 29 (day), 12 GB of memory.

**After the founder's word on December 25 ("Mend steam") the steam was made anew, without a new drawing. By day it now passes the blind test, exactly at the limit; in the evening it misses.
Every measured check passes; the physics has weak faults left.** The founder decides whether it is kept.

## What was mended for the founder

- **The plume at the right** rises from where its lava meets the sea, white and thick at the foot, climbs the wall and goes over it with the wind, thinning and tearing.
- **The great plume** is one hot, dense, slightly dirty column. No thin rolled rims: its edges fray, and its billows have grain and shade of their own.
- **No orange on the sea by day.** The evening keeps its look, and its steam is the same new one.

## The checks, on the final files unless it says otherwise

| Check | Day | Evening |
| --- | --- | --- |
| Blind test, second round, two fresh judges a light (limits 93 and 88) | **93 and 93: passed, at the limit** | **93 and 93: missed** |
| Blind test, first round, on the earlier steam and sea | 96 and 96 | 93 and 93 |
| Moving after 8 s (at least 20%, 12%) | 67% | 44% |
| Behind the cards, laptop (day at least .055, evening at most .42) | .064 | .278 |
| Behind the cards, phone | .057 | .171 |
| The glow in the steam: largest change in a quarter of a second | | 5% of its mean: it never flashes |

- Files: 3.70 MB in all (5.5), one visit 2.14 MB on a laptop (2.6), 1.54 on a phone (1.6).
- Looked at over the whole film and its seam in 1440 x 900, both lights, and on phone 390 x 844, wide 1920 x 900 and the skyline enlarged after 200 seconds: no rim, no dots, no jump.
- After the judges and the physics three small things were mended in `scene.ts`: lava that shone faintly through thick steam, a thin red line under the rock, a seam in the sea at the left edge.
  The measured checks were repeated on that; the judges were not asked again.
- The judges had the repository's CLAUDE.md in front of them, which says that we draw our own places. Only one photograph of lava entering the sea was in reach
  (Pexels 417070, at night). The other photographs were lava on land, volcanic coasts and steam.

## What the four judges of the second round name

1. The steam (three of four): soft, rounded, without the finest billows. Finer would mean a simulation with cells of half a metre, some hours of computing, and a film heavier than a phone may load.
2. The lava (all four): thin, evenly bright squiggles that hardly light the rock beside them. That is in the drawing: only a new one mends it, with wider and more uneven streams, a dark crust on them, and
   brighter lava that lights the wall. About 75 minutes of drawing, both lights. **It was not done.**

## Physics: three rounds, a fresh helper each

The third looked at the new steam. No plume goes against the wind any more, and the two great ones stand where lava meets the sea. What is left, all weak:

- The foot of the small plume at the far left stands some 8 to 15 m left of its lava.
- Now and then a small puff tears off low between the plumes and hardly rises. A puff that lay at the wall's foot there was taken out.
- Here and there the steam in front of the wall and the steam behind its rim do not quite meet.
- The film repeats after 14 seconds. For four of them one cloud melts into another, patch by patch.
- The clouds low over the horizon sail nearly as fast as the high ones; that is `sky.ts`, shared by all places.

## True to the place

- The view looks west south west (250 degrees); the evening's sun has set 5 degrees left of the middle, at 245, where it really sets there in December.
- The wall is drawn some metres higher than measured (about 20 to 30 m), as high as at Kamokuna, where lava did run in.
- Wind: a trade wind from the east south east, 4 m/s. Clouds, steam and swell all go away from us and to the right.

## The code

Types, lint (0 errors), format and file sizes pass, and all 283 tests of the places pass on the final files. The site's build and the whole set ran once, before the new steam: 15,998 passed; five files needed the stand-in
keys of `ci.yml`: with them three pass and two skip themselves, for they want a local database.
In the order of days it stands between the river and the arctic bay: 13 days after the black sand, 22 after the lone volcano, 17 before the sea stacks.

## Worth keeping for the guide

- A survey from the air knows no wall: seen from the side a cliff gets four points and hangs like a curtain. Build it as its own surface along the measured shoreline.
- Where a survey ends over the sea, call it sea, and let the finest survey decide for the coarser ones, or phantom land stands in the water.
- Steam or smoke: a small simulation with a thick foot, little swirl added at the scale of its cells (that is what rolls neat rims), its finest grain carried along by the air, stored without colours in a film (how much, how sunlit, how lit), coloured in `scene.ts`. One film serves day and evening.
- Waves that stand still: send pieces of the picture's own sea on their way, all at once and in two hand-overs. Different clocks for different spots twist it like marble.
- `noise(p / n)` in `scene.ts` repeats after n metres and its blobs are a twelfth of that: divide by hundreds, or it is finer than a dot and lies there as a slanted pattern.
- Nothing beside a full drawing of 12 GB: a simulation next to it got the first day drawing stopped after seven minutes.
- `place-look.mjs` now shows a place's film at the second asked for.
