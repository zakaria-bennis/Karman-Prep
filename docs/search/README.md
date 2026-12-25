# Pages made to be found in search

The rule for each one (founder, 2026-12-24): it does something College Board's site doesn't, and it leads into
Karman's own steps. A page of SAT dates was built and deleted that night, because that search belongs to
College Board.

Later that day he set the angle for the country pages: real SAT scores by program first, facts a student can't
easily find in one place, and no line that says the SAT isn't needed. `countries.test.ts` holds the pages to
it. It is a choice of what to talk about, not a claim: the pages never say a score is required where it isn't.

| Page                                     | What a visitor does there                                                                                                            | Where it leads                          |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| `/sat-scores-for-colleges`               | Types a score, taps a college, sees the points to go                                                                                 | The plan-finder, or the free test       |
| `/sat-prep`                              | Picks a country                                                                                                                      | A country page                          |
| `/sat-prep/<country>`                    | Measures a score against real programs, sees what it's worth in scholarships, and picks the test date that misses the national exams | The plan-finder, or the free test       |
| `/sat-prep/<country>/fr`                 | The same page in French (Morocco, Algeria, Tunisia)                                                                                  | The same                                |
| `/sat-prep/<country>/us-universities`    | Reads how to get into a U.S. university from that country                                                                            | The free test                           |
| `/sat-prep/<country>/fr/us-universities` | The same guide in French (Morocco, Algeria, Tunisia)                                                                                 | The same                                |
| `/free-practice-test`                    | Answers one hard question                                                                                                            | Sign-up, then the full or 30-minute one |

The score and the goal go to the plan-finder in the browser's own storage, never in the address
(`src/lib/onboarding/from-page.ts`). The plan-finder skips the questions already answered.

## Keeping them true

- Facts and words: `src/lib/marketing/search/`. Research, sources and how sure each one is: the files here.
  `programs.md` has every SAT score by program. The `-local` files have the exam dates, card rules and
  scholarships, and what could not be confirmed.
- A range (the middle half of a class), a minimum, last year's cutoff and an average are four different things.
  `programs.ts` keeps them apart and the page draws each one its own way. Never average a range.
- New each year: IBA's and BITS's cutoffs, the class profiles (from August), Mississippi's and Alabama's
  tables, and every national exam date in `clash`. The exam dates for Tunisia, Morocco, Egypt, Kenya and Bangladesh, and Punjab's Matric date,
  come from news and exam-calendar reports, not the ministries, so check them again first.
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
- The French pages and guides were not read by a native speaker yet. The menu and the footer around them are in English,
  and so are the plan-finder and the test.
- Libya is left out. It has test centers, but Libyans are under a full U.S. visa suspension.
- Arabic, Hindi, Urdu and Bangla pages are not made.

## Which language (founder, 2026-12-25)

Each country's pages should be in the language its students want to read, with a switch nobody can miss, and
every page opens in English. The switch is `LanguageSwitch` in `components/site/search/pieces.tsx`.

| Country                   | What students study in                                                                                                                                                        | Decision                              |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Morocco, Algeria, Tunisia | The founder's choice: French                                                                                                                                                  | French, built                         |
| Egypt                     | [Arabic](https://wenr.wes.org/country-profiles/secondary-sections/egypt-secondary-education/); private language schools teach some subjects in others                         | Arabic, not made: ask the founder     |
| Bangladesh                | Bangla for most; the English version is [a translation of the Bangla books](<https://en.wikipedia.org/wiki/English_version_schools_(Bangladesh)>). No count of each was found | Bangla, not made: ask the founder     |
| Kenya                     | [English, from Grade 4](https://www.unicef.org/esa/sites/unicef.org.esa/files/2018-09/UNICEF-2016-Language-and-Learning-Kenya.pdf)                                            | English                               |
| India                     | Class 12 in 2024: [39.3% Hindi, 38.6% English](https://www.legacyias.com/hindi-english-top-choice-as-medium-of-instruction-for-class-10-12-exams/), second-hand               | English: the SAT itself is in English |
| Pakistan                  | Boards examine in both English and Urdu; no count was found                                                                                                                   | English, the least certain            |

## What the second readers changed (2026-12-24)

Two fresh readers opened the sources for about 340 claims. The scores and the award tables held. What they
corrected is on the pages, and wins over the research files where the two differ:

- **Mississippi** pays the higher of its award for grades and its SAT award. For grades of 3.75 and up, grades
  alone pay $12,000 or more, so the page shows the 3.5 to 3.74 row, where the score does raise the money.
- **Alabama's** December 4 was a priority deadline, not the end.
- **Beirut's** scores by program are for early, merit admission only.
- **FAST** takes the SAT only from students who live abroad (its 2026 prospectus).
- **IBA's** Round 2 forms close before March scores come out.
- **Habib** gives 1400 in one place and 700 in each section in another.
- **KFUPM** takes one test date, and its 2027 window closes before the March SAT.

## The admissions guides (2026-12-24)

The founder asked for something closer to a blog post for each country: help with the whole application, who
gets in, and international acceptance rates, by country where a university prints one, tied back to the SAT.
`/sat-prep/<country>/us-universities` is that, for all eight. He approved Pakistan's voice and depth first.

- **Words:** `src/lib/marketing/search/guides/`. What is true everywhere (fees, deadlines, need-blind lists, the
  visa) is in `shared.ts`; what is true in one country stays in its file. **Research:** `docs/search/guides/`.
- No U.S. university that reads the SAT prints applicants and admits by country. The University of California
  does, and it does not read the SAT, so the guides say so beside the numbers.
- UK numbers are UCAS main-scheme applicants only. The all-route totals look like a 54% to 64% chance and are not.
- Each guide was checked by a fresh reader at the sources, about 160 claims for Pakistan and 335 for the other seven, and corrected.
- **A line that expires says so:** `until` on a paragraph, a list item or a whole part. The part for this
  year's applicants leaves by itself after May 3, 2027.
- **Open by hand before publishing:** each U.S. embassy's visa page (Pakistan, India, Bangladesh, Egypt,
  Morocco, Algeria, Tunisia, Kenya). They refuse automated visits, so nobody has compared the visa parts.
- **Read again in January 2027:** Morocco's Office des Changes page (its rules are for 2026). **In April 2027:**
  India's TCS rate and the RBI rules. **Before each update:** the four-year stay rule (struck down on November 16,
  2026; the government could still appeal) and the Ebola entry order in Kenya's guide.
- The calendars are written for students starting in fall 2028. Rewrite them in August 2027.
- Morocco, Algeria and Tunisia have a French version of each guide (`*.fr.ts`). `guides.test.ts` compares the two
  line by line: parts, links, last days and numbers. Change a fact in both.
- Morocco's law on military service (adala.justice.gov.ma) was read only in a search result: the site did not
  answer on 2026-12-25. Open it by hand.
