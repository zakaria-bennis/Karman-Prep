# The skill cards

One engraved metal card for each of the 72 skills (the list of pictures: `prototypes/SKILL-CARDS-2026-12-24.md`). Each is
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
the 2D cards. Run both after changing a picture, a metal or a skill's name.

| File                   | What it holds                                                                     |
| ---------------------- | --------------------------------------------------------------------------------- |
| `relief.js`            | How a drawing becomes heights, the card's frame and plate, and the first pictures |
| `pictures-*.js`        | The rest of the 72 pictures                                                       |
| `flow.js`              | The way new metal runs over a card                                                |
| `worker.js`            | Makes a card's heights off the page's main thread                                 |
| `shader.js`, `draw.js` | The metals and their light, and one card drawn at any angle                       |
| `pour.js`              | The change of metal                                                               |
| `stage.js`             | What the app calls                                                                |

A fourth metal, deep blue platinum, is drawn but not used: what earns it is the founder's to decide. It needs a fifth level in
`src/lib/play/mastery.ts` and in the database, and `4` added to `LEVELS` in `bake.mjs`.
