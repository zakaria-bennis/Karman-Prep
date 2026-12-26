# Wheat hills: finished, waiting for the founder's yes or no

The Palouse with Steptoe Butte, Washington. The land is a real laser survey. Which fields are green and which are ripe comes from a satellite
picture of July 12, 2024. The wheat is grown in code. Drawn once at full size, by day and in the evening.

It passes every check but the blind test, which it misses narrowly. By the guide a place that misses only that is not redrawn for it.

| Check | Day | Evening |
| --- | --- | --- |
| 1. Beside three real photographs | mended: white clouds, blue low sky, deeper shade in the grain | mended: brighter sky, straw no longer blue like snow, violet butte |
| 2. Blind test, two fresh judges each, one round | **95 and 95** (limit 93): missed | **93 and 88** (limit 88): one missed, one just met |
| 3. Physics, eight frames over 8 s, a fresh judge | nothing impossible | nothing impossible |
| 4. Moving after 8 s (at least 20%, 12%) | 66% (sky 48, land 74) | 57% (sky 41, land 64) |
| 5. Behind the cards, laptop (day at least .055, evening at most .42) | .111 | .413 |
| 5. Behind the cards, phone | .094 | .391 |
| 5. Phone 390 x 844, wide 1920 x 900 | looked at on the final files, good | the same |
| 5. Size | 4.24 MB in all; one visit, both lights, 2.57 MB on a laptop (limit 2.6), 1.45 on a phone (limit 1.6) | |
| 6. Credits; neighbors | complete, all free; the river and the arctic bay look nothing alike | |
| 7. Types, lint, format, sizes, all tests, the build | pass | |

An earlier physics judge found two small flaws: ears smeared at the left edge, and a dark gap between ears in the evening. Both were mended, and
a second fresh judge looked at the final files. The blind test was held on the final files too. The judges could see the project's name and rules,
as every helper here does, but were given only six numbered pictures.

In the whole test set 15,978 tests passed. Five files and the build could not start at first, because this machine has no Stripe key; with the
placeholder values of our own CI (`ci.yml`) the build passed and so did three of the files. The other two (mail readers, session reminders)
skip themselves without a local database. They have nothing to do with this place.

Not checked: the place inside the signed-in portal, on a real phone, or for how smoothly it runs on a real graphics card.

## What gave it away

- **All four judges: the wheel tracks.** They look drawn on: they start and stop at once and wobble, and do not sink into the crop. They are part of
  the drawing, so only a new full drawing mends them (about two and a half hours for both lights on this machine): tracks that fade in and
  out at a hill's shoulder, run smoother, and have crop walls that throw a shadow.
- **Both day judges: the clouds are soft**, without fine structure. Another sky photograph, or this one sharper, needs new pictures too.
- Both evening judges: the hills are smooth, with blotchy green patches (the satellite sees ten metres at a time).

## Learned, for the guide

- Kept distances go in 256 steps. Waves laid on them come out in blocks: fit a smooth curve to the field first (`reach` in `scene.ts`).
- Wind that reads each ear's own distance bends ears into an S. Read a blurred distance near the eye (`cover`).
- Haze laid on the skyline's half-sky dots frays the edge. Hold the distance used for haze to that of the farthest hill that matters.
- Pale straw in evening shade turns blue like snow. Warm it in `live`.
- Count one visit with both lights: the page loads both.
