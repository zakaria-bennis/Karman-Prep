# Making one live place: the guide for every nested session

One session makes ONE place, from land to "waiting for the founder's yes", then writes its result down and stops. The founder,
December 24: "this one needs to be done in nested sessions as well for context degradation reasons."
Read first: `prototypes/PLACES-PHOTO-PASS-2026-12-23.md` (light, camera, blind test, credits) and
`prototypes/PLACES-NEXT-2026-12-24.md` (diversity, Physics). This page holds only what they do not say.

## Where

On a cloud machine of its own (4 processors, 16 GB). The founder, December 25: "get this fully working on cloud". Nothing depends on
his Mac. The network allows Poly Haven for the scans; the measured land comes from Amazon's open data.

- The machine is thrown away: commit and push to your own branch after every step worth keeping. A render file (120 MB) never goes into the
  repository; the packed pictures do.
- Never without the founder's own yes, given in chat to the session that leads: merging, deploying, spending money, pictures made by an
  AI. No secrets printed or committed.

## Tools

- `scripts/dev/places/cloud.sh`: `setup`, `assets`, `draw`, `py`, `film`; its first lines say how. Draft 960 600 24 to 40; last picture 2560 1600 192.
  One render at a time. Start a long one in the background and look at its log.
- `plate.py` packs, `sky.py` cuts the moving clouds, `place-stills.mjs` takes stills, `place-look.mjs` frames from the live page
  (`PLACE_TRIPOD=1` holds the camera still), `place-motion.mjs` measures motion, `place-blind.mjs` mixes a still with real photographs.
- Real photographs to compare with are for looking only and never enter the repository.

## Learned the hard way
- Evening light: a photographed sky with `m.photographed(...)`, the lamp where that photograph is bright. A sky by formula fails.
- An evening with moving clouds never calls `starless` of `meadows.ts`: it scrapes the clouds off the sky.
- Sharp evening clouds: `sky.py <place> <sky> night --fine --span 112 --glare 5`. `sky.test.ts` wants a strip over 110 degrees, at most 4096 wide.
- Only plants sway; earth lies still. Look at the mask as a black and white picture first.
- The shimmer of a gust belongs to plants too: multiply it by the same mask, or bare soil brightens with the wind (the tulips, December 25). Measure
  a patch of soil over eight frames with `PLACE_TRIPOD=1`.
- Real photographs to compare with: find their numbers by a web search for "pexels photo ...", then
  `https://images.pexels.com/photos/<n>/pexels-photo-<n>.jpeg?w=1600`.
- Low sun on water seen flat gives one white block: take the water out of the lamp's light linking (see `olive-grove-scene.py`).
- Differences that judges name first: plants all alike, lines of one width, trees repeated, nothing lit from the bright side.
- Look from high enough that no plant is taller than a twentieth of the picture: that took the olive plain's day from 97 and 96 to 91 and 93.
- Thirteen tree shapes are too few for a whole plain. A far sea has its own colour, never the sky's.
- A full picture takes about 30 minutes and 6 GB here. No other heavy work beside it, or the machine runs out of memory.
- What the founder sent places back for on December 25, although their numbers were fine: plants that are copies of one another, a band or a
  row as straight as a ruler, a dark patch with corners, flowers open at dusk, cloud and land lit from different sides, ripples that tremble
  where they stand, a branch that freezes in front of a rail. Look for these in the drafts, not after the full picture.
- An evening may be dark, never dull: colour in the sky, or lamps where people live. A brown field under an empty sky was the poppies' weak half.
- Clouds that sail must sail in the water too (`live()` of black-sand, palm-oasis); fade that in below the mirrored skyline, or its edge lies on
  the water as a line. A mirrored lamp is never brighter than the lamp.
- Try the heaviest scene once at full width with 2 samples and watch its memory. If it does not fit, draw upright strips (`PLACE_CROP`, 64 dots
  of overlap) and join them with `join.py`. A background job is stopped after two hours: one job for each light, or for each strip.
- A judge that can read the repository is not blind. Give it only the picture files, and say so if it saw more.

What ten more places taught on December 25 and 26:
- The red tundra passed the blind test in both lights: measured land and river from a satellite, seen from 280 m, cloud shadows sailing, fine plants, one clear
  subject. Aim for that. Missed most: smooth wax-like rock, islands and shores with one even clean edge, trees of one kind and size, steam in smooth wisps.
- A shore needs a wet dark margin, shallows, broken stones and driftwood. A satellite sees ten metres: put finer ragged edges on it.
- Rock close by comes from a scan or a one-metre survey, never from calculated folds. A survey from the air knows no wall: build a cliff as its own surface.
- Clouds below the camera look pasted on. Leave them out and let soft shadows and the high sky move.
- Water that moves in a bent river follows its own channel; look at which colour of the map holds which direction. No streaks across the current, no level smears.
- Wheel tracks, paths and other lines laid on plants look drawn on when they are near. Keep them far off or leave them out.
- An evening keeps the colour that makes the place: turquoise stays turquoise, green stays green in the shade; no black cut-outs. No sky with a straight-edged bank
  of cloud or a burnt spot.
- Kept distances go in 256 steps: waves or haze laid on them come out in blocks or fray the skyline. Fit a smooth curve first (`reach` in `wheat-waves/scene.ts`).
- Pale straw or snow in evening shade turns blue: warm it in `live`. A lamp near snow burns streaks. Smoke comes from a visible pipe only.
- A simulation (steam, smoke) needs a thick foot, fine billows and torn, fading tops; no rolled rims, no puff that hangs loose.
- Look at the wind at 2560 x 1600 too: curls in ears of grass show there first. Count one visit with both lights: the page loads both.
- Buildings must truly differ: copies of one house are seen at once.

## Every check, none on trust, each with its number
The founder, December 24, asked whether places may join: "If they pass the really strict tests that we have, then yes ... Need to pass the same
quality control that we were having for the last session in my other account." So: every check on the FINAL files. When a picture, a sky strip or
`scene.ts` changes, repeat every check that looks at it. A photograph set never holds the same place, nor a view cut from a panorama.
1. Beside 3 or 4 real photographs at full size: what differs most, mended.
2. Blind test: our still with five real photographs, at least two of the same subject; two fresh helpers, each its own set, day and
   evening. Aim at 93 or less by day, 88 or less in the evening, both helpers. Write down failed scores too.
3. Physics: eight frames over eight seconds from the live page, day and evening, a fresh helper, "what here could not happen?".
4. Motion after 8 s: at least 20% by day, 12% in the evening, two things really moving. Look at it yourself at 1440 x 900.
5. Behind the cards (`place-stills.mjs` limits), phone 390 x 844, wide 1920 x 900, at most 5.5 MB in all, one visit 2.6 MB on a laptop, 1.6 on a phone.
6. `CREDITS.md` complete, all licences free. Neighbors in the order of days look nothing alike.
7. Types, lint, format, sizes, the places tests while working; the whole set and `cf:build` once at the end.
**A place that misses only the blind test is not redrawn for it.** The founder, December 25: "that was for all the ones that are just missing on that one
last check. That just might be a really hard check, so we might just overrule it for some of these ones that we're getting too stuck on because we're
wasting too much compute." So: one round of the blind test, the true scores written down, no new full drawing because of them. All other checks still
decide. Two full tries that miss one of those: say so plainly and propose to drop it.

## Tell the board

Keep `status.json` in `prototypes/places/<place>/` on your branch, in plain short words; the session that leads puts it on the founder's page:
`{"name": "Olive plain", "where": "Puglia, Italy", "step": 3, "note": "Drawing the sunrise at full size", "day": [93, 93], "evening": [], "since": "2026-12-24T22:05:00-06:00"}`.
`step`: 1 land and drafts, 2 full-size pictures, 3 made to move, 4 checks, 5 waiting for his yes, 0 dropped. `day` and `evening`: blind scores of
the present pictures. Beside it `day.jpg` and `night.jpg`, 960 x 600, the newest pictures, drafts too. Take `status.json` out when the place joins.

## At the end

Scene script, `public/places/<place>/`, `src/lib/places/<place>/scene.ts` and the board's score committed and pushed on your own branch. Add the
place to the lists (`today.ts`, `places.ts`, `credits.ts`) on that branch too, so the tests cover it. Your last message: every check with its
number, your verdict, what was not checked, and what you learned that belongs in this page.
