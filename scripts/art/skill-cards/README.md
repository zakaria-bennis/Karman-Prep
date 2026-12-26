# The skill cards

One engraved metal card for each skill (the list of pictures: `prototypes/SKILL-CARDS-2026-12-24.md`). Each is
drawn in code as a height map and lit in a shader. No picture here was made by an AI image generator, bought or
downloaded, except the two open-licence fonts the names are engraved with (Hanken Grotesk and STIX Two).

```bash
npm run cards:build
```

builds `public/skill-cards/engine.js` and `worker.js`. The student portal loads them only when cards are first seen in 3D
(`src/app/dashboard/student/_portal/cards/engine.ts`).

```bash
npm run cards:bake
```

then takes each card's picture at each level, in about five minutes: `public/skill-cards/<skill id>-<level>.webp`. These are
the 2D cards. Run both after changing a picture, a metal or a skill's name. A drawing says whose card it is by the
skill's id; the name and domain engraved on it come from `src/lib/skills/ids72.ts`. A skill with no drawing yet shows the
cards' back, `back-<level>.webp`.

| File                    | What it holds                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------- |
| `relief.js`             | How a drawing becomes heights, the card's frame and plate, and the first pictures  |
| `pictures-*.js`         | The rest of the pictures                                                           |
| `edt.js`, `lines.js`    | The rounded edge of whatever is engraved, and the order a figure's lines run in    |
| `worker.js`             | Makes a card's heights off the page's main thread                                  |
| `shader.js`, `draw.js`  | The metals and their light, and one card drawn at any angle                        |
| `change.js`             | A card going up a level, or down one                                               |
| `letters.js`, `name.js` | The skill's name under a card: its letters, and its metal changing with the card's |
| `stage.js`              | What the app calls                                                                 |

The levels are 0 Not started, 1 Bronze, 2 Silver, 3 Gold and 4 Platinum (`src/lib/play/mastery.ts`). Platinum is deep blue in a
white metal frame. `npm run cards:bake -- 4` makes one level's pictures only, and
`npm run cards:bake -- m-circles` one card's.
