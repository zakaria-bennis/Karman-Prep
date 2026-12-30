# The college list: what is on it, what is not, and how the search finds a college

The one page made to be found in search. The pages by country, the admissions guides and the state pages were removed
on December 29, 2026 (founder); their old addresses open the home page (`next.config.mjs`).

A visitor types a score, taps a college and sees the points to go. The score and the goal go to the plan-finder in the
browser's own storage, never in the address (`src/lib/onboarding/from-page.ts`). After changing how the page looks, run
`node scripts/dev/public-edges-check.mjs --base <address>`: it measures both sides of the page at five widths.

Checked December 25, 2026. Page: `/sat-scores-for-colleges`. Numbers: `src/lib/marketing/college-sat.ts`. Names:
`src/lib/marketing/search/college-names.ts`.

## What is on it

168 colleges from the U.S. Department of Education's College Scorecard that have an average SAT score there and either

- 12,000 undergraduates or more, or
- 4,000 or more, and admit 35% of applicants or fewer.

The page used to leave out "4,000 or more". Asked again on this day, the Scorecard gave the same average for all 168.
It also has an average for 58 smaller colleges that admit 35% or fewer, such as Williams, Amherst and Pomona. They are
not on the list; the largest is Bucknell, with 3,876.

## Points to go

An average stays as the source gives it (1553). The gap is counted to the goal, the first score the SAT can give at or
above it (1560), so points only move in tens (the founder's rule) and match the goal in the study plan.

## Colleges people look for that are not on it

- **The University of California**, every campus: it doesn't consider SAT scores for admission or scholarships.
  [Its application guide](https://admission.universityofcalifornia.edu/how-to-apply/applying-as-a-first-year/filling-out-the-application.html)
  and [UCLA's own page](https://admission.ucla.edu/apply/first-year/first-year-requirements) say so. A score can still
  be used for minimum eligibility, or for placing a student in courses after enrolling. The rule is
  [under review](https://www.universityofcalifornia.edu/news/press-releases-and-statements/undergraduate-admissions-policies):
  nothing changes for fall 2027, and a recommendation is due by June 2027. **Read that page again in June 2027.**
- **No average in College Scorecard**: Caltech, Cal State, Cal Poly, Arizona State, the University of Washington, Temple
  and others. The page says only that, because each one's own SAT rule was not checked.
- **Fewer than 4,000 students**: Williams, Amherst, Pomona and others.

The page gives the reason when someone searches for one of these.

## The search

Each word typed has to start a word of the college's name, or of a short name students use ("MIT", "UT Austin"). Short
names are never shown. One that several colleges share ("USC", "OSU", "MSU") finds all of them.
