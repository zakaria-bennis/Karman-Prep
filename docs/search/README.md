# Pages made to be found in search

The rule for each one (founder, 2026-12-24): it does something College Board's site doesn't, and it leads into
Karman's own steps. A page of SAT dates was built and deleted that night, because that search belongs to
College Board.

| Page                       | What a visitor does there                                              | Where it leads                          |
| -------------------------- | ---------------------------------------------------------------------- | --------------------------------------- |
| `/sat-scores-for-colleges` | Types a score, taps a college, sees the points to go                   | The plan-finder, or the free test       |
| `/sat-prep`                | Picks a country                                                        | A country page                          |
| `/sat-prep/<country>`      | Measures a score against each university's own rule, and plans the day | The plan-finder, or the free test       |
| `/sat-prep/<country>/fr`   | The same page in French (Morocco, Algeria, Tunisia)                    | The same                                |
| `/free-practice-test`      | Answers one hard question                                              | Sign-up, then the full or 30-minute one |

The score and the goal go to the plan-finder in the browser's own storage, never in the address
(`src/lib/onboarding/from-page.ts`). The plan-finder skips the questions already answered.

## Keeping them true

- Facts and words: `src/lib/marketing/search/`. Research, sources and how sure each one is: the four files here.
- Every page says the day it was checked. Check them again before each season's applications (August and
  December), and when College Board opens the 2027-28 dates.
- A test that has been given leaves the pages by itself. The deadlines are worked out on each country's clock.
- A fact found only second-hand stays off the page, or the page says to ask.

## Before anything is sold abroad

These pages name no plan and no price. The plan-finder they lead to does. For the founder's lawyer:

1. **Selling abroad.** Which countries' consumer and refund laws apply to a U.S. company selling online there.
2. **Tax.** Whether Karman must register for or collect tax on digital services in each country (India, Kenya,
   Bangladesh, Pakistan, Egypt, Morocco, Algeria, Tunisia).
3. **Minors' data.** What consent a parent must give, and at which age, in each country. India and Kenya have
   data protection laws of their own.
4. **The score guarantee.** Whether it can be offered abroad as written, and under which law a claim is settled.
5. **Payments.** Prices are in U.S. dollars. Which cards work, and whether local rules limit paying abroad.
6. **Names.** Using the universities' names and "SAT" in this way in each country.

## Known limits

- Live classes are in the evening, Central Time. That is the middle of the night or early morning in all eight
  countries, so classes there would need their own times.
- The French pages were not read by a native speaker yet. The menu and the footer around them are in English,
  and so are the plan-finder and the test.
- Libya is left out. It has test centers, but Libyans are under a full U.S. visa suspension.
- Arabic, Hindi, Urdu and Bangla pages are not made.
