# Louisiana's article: its pictures, and how its marsh is drawn

The page is built (`src/lib/marketing/search/states/louisiana.ts`, `/sat-scores/louisiana`) and held from visitors until the
founder's yes. `show/` holds pictures of the real page for him. Facts and sources: `docs/search/states/louisiana.md`.

`drawing/marsh-scene.py` draws the marsh. It goes in `dev/` of branch `claude/georgia-orchard-draw`, with `developing.patch` laid
over that branch's `dev/quiet.py` and `dev/dusk.py`:

- Day: `marsh-scene.py day out.exr 1920 1200 90`, then `quiet.py out.exr day.jpg metres=520 water=2.0`
- Night: `marsh-scene.py night out.exr 1920 1200 60`, then `dusk.py out.exr night.jpg water=0.62`
- Phone: the same at 860 by 1840, with `HALF=17 PITCH=6`

It needs about 2 GB of memory and 3 to 8 minutes a picture on a cloud computer. The older scenes needed 26 GB because every
patch of grass read the scans' pictures again; this one reads each plant once.
