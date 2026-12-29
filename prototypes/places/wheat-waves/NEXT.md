# Wheat hills: kept by the founder

The founder, December 25, on the red tundra, the misty jetty and the wheat field: "Keep three, mend delta".

The nearest wheel tracks, which the founder agreed to have taken out first, are out, in both lights, with the dark dot and
the scraps of track round the green patches on the same hill. The tracks on the hills behind the green valley stay.

The Palouse with Steptoe Butte, Washington. The land is a real laser survey. Which fields are green and which are ripe comes from a satellite
picture of July 12, 2024. The wheat is grown in code.

**How it was mended:** no new full drawing. The tracks were a see-through mask on the wheat, so four strips (14% of the picture, 26 minutes for
both lights) were drawn again with the same wheat and no tracks, and laid into the drawing. Depth and mask were made anew from it. Looked at
enlarged, that showed one more flaw: the wind combed the ears at the crest of the near wheat into small S-curves. `scene.ts` no longer does.

| Check | Day | Evening |
| --- | --- | --- |
| 1. Beside three real photographs | mended: white clouds, blue low sky, deeper shade in the grain | mended: brighter sky, straw no longer blue like snow, violet butte |
| 2. Blind test, two fresh judges each, one round | **95 and 95** (limit 93): missed, before the mend | **93 and 88** (limit 88): one missed, one just met, before the mend |
| 3. Physics, eight frames over 8 s, a fresh judge | nothing impossible, before the mend | nothing impossible, before the mend |
| 4. Moving after 8 s (at least 20%, 12%) | 67% (sky 49, land 75) | 58% (sky 41, land 65) |
| 5. Behind the cards, laptop (day at least .055, evening at most .42) | .111 | .414 |
| 5. Behind the cards, phone | .094 | .391 |
| 5. Phone 390 x 844, wide 1920 x 900 | phone looked at after the mend, good; wide before it | the same |
| 5. Size | 4.14 MB in all; one visit, both lights, 2.47 MB on a laptop (limit 2.6), 1.41 on a phone (limit 1.6) | |
| 6. Credits; neighbors | complete, all free; the river and the arctic bay look nothing alike | |
| 7. Types, lint, format, sizes, all tests, the build | pass; after the mend all but the whole test set and the build, with the places tests | |

An earlier physics judge found two small flaws: ears smeared at the left edge, and a dark gap between ears in the evening. Both were mended, and
a second fresh judge found nothing. No judge has seen the pictures since the mend: the frames were only looked at here. The judges could see the project's name and rules,
as every helper here does, but were given only six numbered pictures.

In the whole test set 15,978 tests passed. Five files and the build could not start at first, because this machine has no Stripe key; with the
placeholder values of our own CI (`ci.yml`) the build passed and so did three of the files. The other two (mail readers, session reminders)
skip themselves without a local database. They have nothing to do with this place.

Not checked: the place inside the signed-in portal, on a real phone, or for how smoothly it runs on a real graphics card.

## What gave it away

- **All four judges: the wheel tracks.** They looked drawn on. The nearest, which showed it most, are gone; the ones on the hills behind stay.
- **Both day judges: the clouds are soft**, without fine structure. Another sky photograph, or this one sharper, needs new pictures too.
- Both evening judges: the hills are smooth, with blotchy green patches (the satellite sees ten metres at a time).

## Learned, for the guide

- Something laid on plants as a mask can be taken out cheaply: draw only its strips again with the same random numbers, and they fit without a seam.
- Look at the wind at 2560 x 1600, not only at 1440 x 900: curls in the ears show there first.
- Kept distances go in 256 steps. Waves laid on them come out in blocks: fit a smooth curve to the field first (`reach` in `scene.ts`).
- Wind that reads each ear's own distance bends ears into an S. Read a blurred distance near the eye (`cover`).
- Haze laid on the skyline's half-sky dots frays the edge. Hold the distance used for haze to that of the farthest hill that matters.
- Pale straw in evening shade turns blue like snow. Warm it in `live`.
- Count one visit with both lights: the page loads both.
