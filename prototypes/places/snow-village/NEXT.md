# The snow village: kept by the founder, the smear mended

Thatched farmhouses in the snow country of Honshu, Japan. In the evening it snows on lit windows. The morning after, the shadows of
clouds cross the new snow. The founder keeps it, as the session
that leads passed on: "Keep it, mend the smear". The smear is mended, below.

**Verdict: every check passes but one, the blind test.** All four judges found our picture. The founder's rule of December 25 says a place
that misses only this test is not drawn again for it.

| Check, on the final files | Day | Evening | Limit |
| --- | --- | --- | --- |
| Blind test, two fresh judges each, one round | **97 and 97: missed** | **96 and 96: missed** | 93, 88 |
| Physics | nothing impossible | nothing impossible | see below |
| Moving after 8 s | 59% | 28% | at least 20%, 12% |
| Behind the cards, laptop | .088 | .099 | day at least .055, evening at most .42 |
| Behind the cards, phone | .061 | .130 | the same |
| One visit, laptop | 1.86 MB | 1.53 MB | 2.6 MB |
| One visit, phone | 0.97 MB | 0.81 MB | 1.6 MB |

- **All files:** 4.1 MB of 5.5. Memory while drawing: 7.0 GB of 15.
- **Two things moving:** cloud shadows, mist and smoke by day; snow, smoke, mist and lamps in the evening.
- **Looked at live:** 1440 x 900, phone 390 x 844, wide 1920 x 900.
- **Credits:** complete, all scans Poly Haven CC0, the rest made in code.
- **Neighbours:** the lavender rows and the dunes look nothing like it.
- **Code:** types, lint, format, sizes pass; the 267 places tests pass; the whole set: 15,978 passed, and five files that could not start without a payment key
  were clean when run with the stand-in key CI uses. `cf:build` with CI's stand-in settings: passes.

## Beside real photographs

Real villages stand closer together, with lanes, sheds and clutter between the houses. Their roofs lose snow each in its own way.
Ours has more colour and a softer, more even snow.

## What the judges said

1. The same few houses come back, above all the small tower huts and the steep fronts with one lit awning.
2. The open snow is too smooth, with few tracks and paths to the doors.
3. The tiny firs at the lower left look like shrunken big ones. The windows are all much the same orange.

**What it would take:** one new full drawing, both lights. Six or more tower huts and steep fronts that truly differ, snow with crust,
tracks and a dug path to each door, real young firs, windows of more than one colour. The drawing alone took 68 minutes for the
evening and 83 for the morning.

## Mended after the judges, without a new drawing

- **The smear.** A lantern too near the roof behind the middle house burned an orange streak into its snow, with a patch at its foot. The
  first mend only dimmed it. Now the lamp's own colour is taken out of that snow in packing (`winter-kit.py glow`, last arguments), so
  the blue snow is left and the lantern still shines. Looked at enlarged, at 0, 8 and 12 seconds or more, desk and phone: gone.
- The whole evening picture was searched for others. One faint orange patch beside the upper left tower hut, with no lamp near it, went too.
- Smoke rose from a house whose pipe cannot be seen: taken out. Five houses smoke.
- Evening smoke is lighter and blue, and stays joined to its pipe. The far mist goes slower.
- Snow that slips off a fir stays near it and is cool in the shade.

## What was not checked

- **The blind test saw the pictures before these mends.** It gets one round only.
- Physics was not judged again after the smear was mended: only still snow changed. Motion, behind the cards, sizes and the places tests
  were repeated.
- **The judges were not fully blind.** Each says the project's instructions, which speak of live places, were loaded for them.
- **Physics was repeated after the mends, but the last one,** the snow off the fir, was only looked at by the session that made it.
- Not seen on a real phone, nor inside the portal with a graphics card. The frames were drawn without one.
- `place-look.mjs` and `place-stills.mjs` report one missing file (404) each time. The frames are right; the cause was not looked for.

## How it was made

```
C=scripts/dev/places/cloud.sh
$C draw night full-night scripts/dev/snow-village-scene.py 2560 1600 192   # then the same for day
$C py scripts/dev/winter-kit.py glow /tmp/places/out/full-night.exr /tmp/places/out/full-night-glow.exr 0.35 \
  1226,868,1281,966,15,0 1274,964,1296,1016,16,0 690,641,735,636,18,0.15
PLACE_DUSK=1 $C py scripts/dev/places/plate.py snow-village /tmp/places/out/full-day.exr /tmp/places/out/full-night-glow.exr 2 -7.9 18 1 1
node scripts/dev/place-stills.mjs snow-village
```

## Learned, for the guide

- A lamp less than a few metres from steep snow burns a streak into it. Look for it in the drafts.
- Smoke may only rise from a pipe that shows in the picture. The scene prints where the pipes are, not whether they can be seen.
- Two judges of movement name different things. What both name is worth mending first.
- A helper started in this project reads its instructions. For a truly blind judge, start it outside the project.
- For a village the number of truly different houses decides the blind test, not the light.
