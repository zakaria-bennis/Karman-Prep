# The museum's figures: what was wrong, and what still is

Measured on December 31 as the site was, and on January 1 after the work: every picture of every film, for things that
pass through each other (`figure.mjs told`, `clip.py`). It counts any contact deeper than 6 mm, also where two parts of
one body meet. A dot of a laptop's screen is about 4 mm in the hall.

| Film                                 | Pictures with a touch, before | after        | Deepest, before | after  | Touches in an average picture, after |
| ------------------------------------ | ----------------------------- | ------------ | --------------- | ------ | ------------------------------------ |
| Two readers (`retrieval`)            | 696 of 696                    | 679 of 696   | 44 mm           | 42 mm  | 5.5                                  |
| The batter (`mixed`)                 | 1215 of 1215                  | 1215 of 1215 | 293 mm          | 293 mm | 5.1                                  |
| The stairway to the moon (`steps`)   | 727 of 727                    | 395 of 727   | 29 mm           | 31 mm  | 0.9                                  |
| Two gardeners and a tree (`spacing`) | 852 of 1050                   | 211 of 1050  | 40 mm           | 32 mm  | 0.2                                  |
| Two knights and a dragon (`review`)  | 1044 of 1044                  | 1044 of 1044 | 46 mm           | 47 mm  | 11.6                                 |
| Two lifters and a computer (`ai`)    | 575 of 1008                   | 807 of 1008  | 36 mm           | 35 mm  | 1.5                                  |

After the work a person is a body and, apart from it, clothes. What belongs inside clothes is not counted: a neck in a
collar, a hand in a sleeve, a leg in a boot. The robins (`tutoring`) are not measured.

## What the numbers still find

- **Readers.** Forearms touch the pages and the cover from behind, where nobody sees it. When the left one pulls his
  book to his chest, a fingertip comes through the cover for about two pictures.
- **Batter.** The bat goes 29 cm into the wall for a tenth of a second after some swings, inside the open painting.
- **Stairway.** A foot and a trouser hem sink up to 3 cm into a step for moments.
- **Gardeners.** The hand of the right one still sinks up to 3 cm into his thigh, in 28 pictures instead of most.
- **Knights.** The padded jacket shows at elbow, armpit and the back of the knee, as it does on real armor, and that
  counts. As the one who reads lifts his book against the dragon, the edge of his armpit looks torn. His marker touches
  his breastplate in about 100 pictures.
- **Dragons.** They still press into themselves where neck and tail bend most (35 mm, it was 41).
- **Lifters.** Bare thigh beside the hem of the shorts counts as a touch.
- **Forearms.** When a wrist turns past half a circle, the middle of the forearm narrows for one single picture (1/30 of a
  second), up to about 22 times in a film. It was so before. The cure is in `person.py`, and then everyone is dressed anew.
  Apart from that no bone changes its length, and no joint comes apart by more than 1 mm.
