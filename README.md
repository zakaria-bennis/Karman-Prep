# The launch walk

A tool, never merged. It walks today's site (`main`) and the next one (the commit named in `NEW`) side by side on GitHub:

- **old**: main's code on main's database
- **new**: the next version on its own database
- **bridge**: main's code on the next version's database, as it runs between the merge and the publish

Every person, question and payment key is made up (`npm run seed:dev`); no live service is reached.
It starts on every push to this branch. To walk another commit: write it in `NEW`, commit, push.
Results: the `walk-result` artifact. `summary.md` names every fault, `pairs/` holds the screens that changed, old left and new right.
