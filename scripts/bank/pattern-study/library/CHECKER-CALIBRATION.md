# Automatic checker: calibration

Made by `calibrate.mjs`: the checker run on a 10% sample of real questions (982) and on the old generated sample (2552).
An item real questions pass under 90% of the time is a **hint**, not a gate.

| Set       | RW median score | RW all items pass | Math median score | Math all items pass |
| --------- | --------------- | ----------------- | ----------------- | ------------------- |
| real      | 0.96            | 34%               | 0.941             | 40%                 |
| generated | 0.917           | 14%               | 0.938             | 20%                 |

| Item                                                                                      | Real pass   | Generated pass | Use as      |
| ----------------------------------------------------------------------------------------- | ----------- | -------------- | ----------- |
| four answer choices                                                                       | 100% of 875 | 100% of 2076   | gate        |
| at most one blank                                                                         | 100% of 982 | 100% of 2552   | gate        |
| no raw double hyphen for a dash                                                           | 100% of 982 | 100% of 2552   | gate        |
| ask sentence matches a recurring real ask (soft)                                          | 55% of 422  | 37% of 2320    | hint        |
| stem words                                                                                | 92% of 422  | 89% of 2320    | strong hint |
| prose words in stem                                                                       | 94% of 422  | 89% of 2320    | strong hint |
| numbers in stem and choices                                                               | 93% of 422  | 90% of 2320    | strong hint |
| most digits in one number                                                                 | 97% of 422  | 98% of 2320    | gate        |
| distinct variables                                                                        | 97% of 422  | 97% of 2320    | strong hint |
| mean words per choice                                                                     | 91% of 875  | 90% of 2076    | strong hint |
| longest/shortest choice ratio                                                             | 96% of 872  | 88% of 2076    | strong hint |
| no blank (this skill never has one)                                                       | 100% of 640 | 100% of 2402   | gate        |
| no underline                                                                              | 100% of 895 | 100% of 2510   | gate        |
| a single text                                                                             | 100% of 963 | 100% of 2538   | gate        |
| not a notes question                                                                      | 100% of 895 | 100% of 2531   | gate        |
| answer kind is one real questions of this skill use                                       | 97% of 422  | 94% of 2320    | strong hint |
| stem matches a real template of this skill                                                | 82% of 560  | 83% of 232     | hint        |
| lists use the serial comma (a, b, and c)                                                  | 100% of 560 | 99% of 232     | gate        |
| passage words                                                                             | 89% of 560  | 77% of 232     | hint        |
| passage sentences                                                                         | 95% of 560  | 96% of 232     | strong hint |
| median sentence length                                                                    | 88% of 560  | 89% of 232     | hint        |
| longest sentence                                                                          | 94% of 560  | 99% of 232     | strong hint |
| share of long (3+ syllable) words                                                         | 85% of 560  | 47% of 232     | hint        |
| Flesch-Kincaid grade                                                                      | 83% of 560  | 66% of 232     | hint        |
| distinct-word ratio                                                                       | 85% of 560  | 71% of 232     | hint        |
| passage semicolons per 100 words                                                          | 96% of 525  | 94% of 207     | strong hint |
| passage colons per 100 words                                                              | 96% of 525  | 92% of 207     | strong hint |
| passage dashs per 100 words                                                               | 94% of 525  | 100% of 207    | strong hint |
| passage parens per 100 words                                                              | 94% of 525  | 100% of 207    | strong hint |
| passage quotes per 100 words                                                              | 96% of 525  | 98% of 207     | strong hint |
| choices are mostly full_sentence                                                          | 93% of 167  | 94% of 54      | strong hint |
| no figure (this skill has none)                                                           | 100% of 684 | 100% of 1098   | gate        |
| figure type is one real questions of this skill use                                       | 97% of 75   | 88% of 464     | gate        |
| table rows                                                                                | 97% of 34   | –              | gate        |
| table columns                                                                             | 94% of 34   | –              | strong hint |
| size of the answer                                                                        | 88% of 251  | 90% of 1460    | hint        |
| choices are mostly word_or_short_phrase                                                   | 94% of 239  | 99% of 88      | strong hint |
| has the blank this skill always has                                                       | 100% of 266 | 99% of 116     | gate        |
| choices are mostly lowercase_fragment                                                     | 96% of 25   | 100% of 14     | strong hint |
| blank sits at the end of the text                                                         | 80% of 76   | 68% of 34      | hint        |
| student-produced response is used in this skill                                           | 100% of 107 | 95% of 476     | gate        |
| fraction answer has a denominator real questions use (≤ 20 unless the skill shows larger) | 100% of 29  | 90% of 169     | gate        |
| choices are mostly fragment                                                               | 70% of 10   | 100% of 7      | hint        |
| two texts (Text 1, Text 2)                                                                | 100% of 9   | 100% of 7      | gate        |
| has a figure                                                                              | 100% of 34  | 85% of 94      | gate        |
| choices are mostly quotation                                                              | 100% of 8   | 100% of 7      | gate        |
