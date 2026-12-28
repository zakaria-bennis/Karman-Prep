# Louisiana: sources

Read on December 25 and 27, 2026. No page is built: the first one, a scene with a slider, was held and then deleted when the
founder chose articles. The article is written, and he sees it before it is built.

## The idea

Louisiana's TOPS is an award for eight semesters, set by one test score and a GPA. A score that comes in May or June of
senior year pays one semester less. So its page answers "What does my score pay over four years, and does it matter
when I earn it?".

## TOPS, class of 2027

From [the state's guide for 2026-27](https://resources.finalsite.net/images/v1787748579/stpsborg/vksvkzkxhwhuii8iklrw/TOPSGuide26-27.pdf)
(LOSFA, revised August 2026; read on a school district's site) and [LOSFA's score page](https://losfa.laregents.edu/going-to-college/act-sat-clt-information/):

| Award       | SAT  | TOPS Core GPA | Pays each year                                        |
| ----------- | ---- | ------------- | ----------------------------------------------------- |
| Opportunity | 1030 | 2.50          | the university's 2016-17 tuition                      |
| Performance | 1130 | 3.25          | the same, plus $400                                   |
| Honors      | 1260 | 3.50          | the same, plus $800                                   |
| Excellence  | 1390 | 3.50          | tuition and fees, up to $12,000 (public universities) |

- **1390 or 1400?** The guide (August 2026) and the score page say 1390. The state's
  [questions and answers](http://losfa.laregents.edu/wp-content/uploads/2026/07/ACT-and-SAT-questions.pdf) (April 23, 2026)
  says 1400. The page uses the newest, 1390.
- 1030 stands for an ACT of 20. The ACT for Opportunity follows the state's average of the year before, never under 20.
- Best total from **one** test. No superscore (guide, pages 5 and 14).
- By the ACT's April date: April 10, 2027 for the class of 2027. A first qualifying score, or a higher award, from the
  May 1 or June 5, 2027 SAT takes one semester off. Nothing after July.
- **A higher award from a May, June or July score has to be taken** (questions and answers, Q-16). The state's own
  example at LSU: Performance kept, $31,451.92 over 8 semesters; Honors from a June score, $28,920.43 over 7.
- SAT code 9019. FAFSA or the TOPS Online Application; FAFSA priority February 1, 2027; last day in full, July 1, 2028.
- Keep it: 24 credit hours a year. Performance, Honors and Excellence ask for a 3.0; under it the award becomes
  Opportunity, without the extra. Opportunity: 2.30, then 2.50 from 48 hours.
- 19 units of the TOPS core. Louisiana residents only.
- Not said on any page read: whether a school-day SAT counts.

What a semester pays:

| University           | Opportunity | Performance | Honors    | Excellence | From                                                                                                           |
| -------------------- | ----------- | ----------- | --------- | ---------- | -------------------------------------------------------------------------------------------------------------- |
| LSU                  | $3,731.49   | $3,931.49   | $4,131.49 | $6,000     | [LSU](https://www.lsu.edu/financialaid/scholarships/tops.php), no year printed                                 |
| UL Lafayette         | $2,703      | $2,903      | $3,103    | $5,573     | [2026-27 worksheet](https://louisiana.edu/documents/2026-2027-estimated-semester-costs-worksheet-4-payments)   |
| Louisiana Tech, year | $5,553      | $5,953      | $6,353    | $10,734    | [2026-27](https://www.latech.edu/student-life/financial-aid/remaining-eligible/tops-eligibility.php), quarters |

## The universities' own money

- UL Lafayette, [2027-28](https://louisiana.edu/scholarship/prospective-students/freshman-scholarships), 3.0 GPA, by
  February 1, over 8 semesters: 1130 to 1290, $10,000. 1300 to 1410, $24,000 with housing. 1420 and up, $40,000 with
  housing (the page prints $49,600, which has up to $1,200 a semester from an optional job in it). 1450 and a 3.5: an interview, ten a year, $109,184 with TOPS Excellence in it.
- LSU New Orleans, [scholarships](http://www.lsuneworleans.edu/financial-aid/types/scholarships-and-awards), no year printed,
  by July 15, over four years: 1030 and a 2.75, $4,000. 1200 and a 2.75, $12,000. 1230 and a 3.0, $16,000. 1360 and a
  3.0, $20,000. 1420, a 3.5 and an interview, $75,000. It was the University of New Orleans until 2026.
- Louisiana Tech, [freshmen](https://www.latech.edu/admissions/scholarships/freshman-scholarships.php), no year printed,
  January 15, each year for four with a 3.0 GPA (a 3.75 adds $500): 1130, $2,000. 1200, $3,000. 1260, $4,000. 1330,
  $5,000. 1390, $6,000. 1420, $8,000. 1450, $9,000.
- None says plainly that it is paid on top of TOPS. LSU does: its merit awards are "plus" TOPS, and it prints no scores.

## LSU

- [Fall 2027](https://www.lsu.edu/admissions/apply/freshman.php): under a 3.5 weighted GPA, a score is asked for. Admitted
  students who sent one: middle half 1170 to 1350 (no year printed). LSU takes best sections from different days.
- [Ogden Honors College](https://www.lsu.edu/honors/student-info/ohc-admissions.php) suggests a 3.5 and a 1360 with 670 in
  Reading and Writing.

Tulane prints no range: its admitted students who send a score have "over a 1450"
([page](https://admission.tulane.edu/apply/getting-into-tulane)). Left out: it asks no one for a score.

## For the article: what a late score pays

The founder decided on December 27, 2026 that a state page reads like a blog post: true, useful writing, a calm background
with no function, and the universities' logos where they fit. No controls and no calculator. He approved Georgia's article
that day.

Read again on December 27, 2026: [LOSFA's score page](https://losfa.laregents.edu/going-to-college/act-sat-clt-information/)
still says 1030, 1130, 1260 and 1390 (and 920 for TOPS Tech). It names the March SAT as the last one that pays in full,
and says the highest score **must** be used, even one from May or June.

So a late score can pay less than the award a student already has. At LSU, over four years, for a 3.5 GPA (from
`termsOf` in `louisiana-tops.ts`):

| Award by March | Pays    | Performance in June | Honors in June | Excellence in June |
| -------------- | ------- | ------------------- | -------------- | ------------------ |
| None yet       | $0      | $27,520             | $28,920        | $42,000            |
| Opportunity    | $29,852 | $27,520             | $28,920        | $42,000            |
| Performance    | $31,452 |                     | $28,920        | $42,000            |
| Honors         | $33,052 |                     |                | $42,000            |
| Excellence     | $48,000 |                     |                |                    |

At UL Lafayette and Louisiana Tech too, Excellence is the late jump that pays clearly more. Opportunity to Honors in
June is close to even at UL Lafayette ($96 more), and $1,035 less at Louisiana Tech.

What the article says with it: March 6 is the day to be ready for. After it, a first award is still worth earning, and
with an award already, 1390 is the score to aim for. Never "skip the SAT".

Settled on December 27, 2026:

- The class of 2028 follows the same rule: a score by the ACT's April date of senior year pays in full (questions and
  answers, Q-4). So the article says "the March test of senior year" and names no day.
- The March 6, 2027 SAT: register by February 19, or late by February 23
  ([College Board](https://satsuite.collegeboard.org/dates/march-6-2027-sat-test-date)). Another of its pages prints March 23.
- 1390 or 1400: the article gives 1390, says that an older page has 1400, and tells students to aim for 1400.
- The higher scores in Q-3 (ACT 23, 26, 30) are for graduates of high schools outside Louisiana. Not for this page.
- LSU rounds its yearly totals down: $7,462, $7,862, $8,262, $12,000. The article uses LSU's own.
- LSU counts best sections for admission. TOPS never does.
- Read once more on December 28, 2026: the state's score page still says 1030, 1130, 1260 and 1390.

## The picture behind it

A salt marsh on the coast early in the morning: a channel through cordgrass, the sky in the water, oaks on the old shore
ridge. Drawn from Poly Haven scans (CC0) with `prototypes/state-articles/louisiana/drawing/`. Nothing in it moves.
