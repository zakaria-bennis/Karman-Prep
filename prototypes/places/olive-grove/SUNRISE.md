# The olive plain: drawing its sunrise at full size

The day is drawn, packed and checked (scores at the end). The sunrise exists only as a small draft, `night.jpg` beside this
page: **the light is decided, only the full-size drawing is missing.** Change nothing in the land, or day and sunrise no longer
fit on each other: trees, walls and stones come from fixed random numbers, so the same script gives the same land.

## Draw it

Python 3.13 with `bpy 5.3.1`, `numpy 2.5.5`, `scipy 1.18.1`, `OpenEXR 3.5.5`, `pillow 13.0.0`, `opencv-python-headless 5.1`
(the versions the day was drawn with; keep numpy the same, its random numbers place the trees). About 7 GB of memory, 20 of disk.

```bash
export PLACE_ASSETS=/tmp/place-assets
python scripts/dev/places/assets.py 2k bark_willow_02 red_laterite_soil_stones namaqualand_stones_01 namaqualand_boulders_01 grass_medium_02 grass_bermuda_01
python scripts/dev/places/assets.py 16k industrial_sunset_puresky
python scripts/dev/woods-survey.py          # the measured land, survey/ostuni.npz
python scripts/dev/olive-grove-scene.py night /tmp/night.exr 960 600 40       # first: does it look like the draft?
python scripts/dev/olive-grove-scene.py night /tmp/night.exr 2560 1600 192    # then the picture itself
```

**Before the full picture, lay the draft over `public/places/olive-grove/still-day.webp`:** every trunk must stand in the same spot. If one
does not, the machine grew another land: then draw the day again too (`day`, with `kloppenheim_06_puresky` in 16k, 10 GB of memory).

## Pack it, leaving the day as it is

```bash
export PLACE_DUSK=1 PLACE_QUALITY="84 90"
python scripts/dev/places/plate.py olive-grove - /tmp/night.exr 26.0 -5.5 27.0 1.3 0.85     # "-": the day stays
python scripts/dev/places/sky.py olive-grove industrial_sunset_puresky night --fine --span 112 --glare 5
node scripts/dev/place-stills.mjs olive-grove
```

If the land looks too dark, raise the last number of `plate.py` (0.85) toward 1.1 first; that needs no new drawing.

## What the light is

- Sky: Industrial Sunset (Pure Sky), turned with `face=0.475`, so that its own bright spot (0.601 of its width) stands 46 degrees to the
  right, just outside the picture. The lamp stands there too: 7.5 degrees high, strength 15. Every crown has a lit side.
- The sea is left out of the lamp's light, or it becomes one white block. Its bed lies well below it (`land()`), or the measured
  land pokes through and weaves a net.
- Haze thin and low (20 km, 160 m): thicker, it was a flat brown band over the horizon.

## Then every check of the guide for the sunrise, on the final files

1. Beside real photographs, at full size. Look at the sea (does it look flat?) and at the land (too dark?).
2. Two blind judges, each with its own five photographs, two of them olive groves in low sun (Pexels 36713207 and 38928225; also 16677272,
   25283822, 18992303, 8402141). At most 88, both.
3. Physics: eight frames over eight seconds, "what here could not happen?".
4. Motion after 8 seconds: at least 12%, two things moving (clouds, leaves that turn silver).
5. Brightest twentieth behind the cards at most 0.42; phone 390 x 844, wide 1920 x 900; 5.5 MB in all, 2.6 for one visit, 1.6 on a phone.
6. The day's stills once more, since `scene.ts` serves both lights: if it changes, the day's checks are repeated too.
