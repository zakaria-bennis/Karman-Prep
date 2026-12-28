# Pages made to be found in search

The rule for each one (founder, 2026-12-24): it does something College Board's site doesn't, and it leads into
Karman's own steps. A page of SAT dates was built and deleted that night, because that search belongs to
College Board.

Later that day he set the angle for the country pages: real SAT scores by program first, facts a student can't
easily find in one place, and no line that says the SAT isn't needed. `countries.test.ts` holds the pages to
it. It is a choice of what to talk about, not a claim: the pages never say a score is required where it isn't.

| Page                                             | What a visitor does there                                                                                                            | Where it leads                          |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| `/sat-scores-for-colleges`                       | Types a score, taps a college, sees the points to go                                                                                 | The plan-finder, or the free test       |
| `/sat-scores/<state>`                            | Measures a score against the state's own scholarships and its universities                                                           | The plan-finder, or the free test       |
| `/sat-prep`                                      | Picks a country                                                                                                                      | A country page                          |
| `/sat-prep/<country>`                            | Measures a score against real programs, sees what it's worth in scholarships, and picks the test date that misses the national exams | The plan-finder, or the free test       |
| `/sat-prep/<country>/<language>`                 | The same page in the language students there study in                                                                                | The same                                |
| `/sat-prep/<country>/us-universities`            | Reads how to get into a U.S. university from that country                                                                            | The free test                           |
| `/sat-prep/<country>/<language>/us-universities` | The same guide in that language                                                                                                      | The same                                |
| `/free-practice-test`                            | Answers one hard question                                                                                                            | Sign-up, then the full or 30-minute one |

The score and the goal go to the plan-finder in the browser's own storage, never in the address
(`src/lib/onboarding/from-page.ts`). The plan-finder skips the questions already answered.

## Keeping them true

- Facts and words: `src/lib/marketing/search/`. Research, sources and how sure each one is: the files here.
  `programs.md` has every SAT score by program. The `-local` files have the exam dates, card rules and
  scholarships, and what could not be confirmed.
- A range (the middle half of a class), a minimum, last year's cutoff and an average are four different things.
  `programs.ts` keeps them apart and the page draws each one its own way. Never average a range.
- New each year: IBA's and BITS's cutoffs, the class profiles (from August), Mississippi's and Alabama's
  tables (the out-of-state ones on the college list, and all four in-state lists on Alabama's own page), and every national exam date in `clash`. The exam dates for Tunisia, Morocco, Egypt, Kenya and Bangladesh, and Punjab's Matric date,
  come from news and exam-calendar reports, not the ministries, so check them again first.
- Every page says the day it was checked. Check them again before each season's applications (August and
  December), and when College Board opens the 2027-28 dates.
- A test that has been given leaves the pages by itself. The deadlines are worked out on each country's clock.
- After changing how these pages look, run `node scripts/dev/public-edges-check.mjs --base <address>`. It measures both
  sides of every page, in every language, at 320, 375, 430, 768 and 1024 wide: the site hides what runs over, so the
  usual sideways-scroll check says nothing. In a list of columns write `minmax(0, 1fr)`, never a plain `1fr`.
- A fact found only second-hand stays off the page, or the page says to ask.

## The state pages

Each state gets its own scene, by day and by night, and its own page (founder, 2026-12-25: "make sure that they
are really unique to each state"). The text comes first and the scene stays calm behind it. Every page ends by
opening onto Karman's own valley, where the free practice test is.

- Every graphic answers one question, at a glance, on a phone as on a laptop, and each mark has its name beside it
  (founder, 2026-12-25). In Florida the visitor's score is the water: the universities it reaches are under it.
  In South Carolina it is money: four bars, one a year, with what the next score would add in outline.
  In West Virginia it is one year's bill at WVU: what the state pays of it, what WVU pays, and what is left.
  In Georgia it is the Freshman Index, the one number the state makes from a GPA and a score, and the score each
  university takes with that GPA.
  In Texas it is a row of doors, one for each of seven universities: the visitor gives a class rank and a score, and
  a door stands open where the university's own rule admits them for sure. A shut one says how many points are left.
  In Tennessee it is a calendar of senior year: one line for each of eight awards, drawn for as long as it still
  takes a new score. The visitor's score lights the ones it has reached, and the rest say how many points are left
  and the day they stop counting.
  In Louisiana it is a flight of five steps, one for each TOPS award: the visitor gives a score, a core GPA and when
  the score will come, a flag stands on the step they have reached, and a row of eight semesters loses one when the
  score comes after the March SAT.
  In Kentucky it is a wooden ruler with two edges: SAT points along one, the ACT point the state counts each stretch
  as along the other, and under each notch what KEES adds to a year of college. The visitor's SAT and ACT both stand
  on it, and the higher one is lit.
  In Alabama it is two lines, one for each score a student has there, the best single test day and the
  superscore, with a price tag hung for each of four universities on the line of the score it reads: the award it
  prints for that score and GPA, and the points to its next one.
- A page that waits for the founder's yes is named in `HELD_PAGES` (`src/components/site/routes.ts`) and answers
  `notFound()`: it is on no list, and its address is not found. Held now: `/sat-scores/texas`, `/sat-scores/tennessee`, `/sat-scores/louisiana`, `/sat-scores/kentucky` and `/sat-scores/alabama` (all built December 27, 2026; the founder has not seen any of them). A held page opens only on the developer's own server, `npm run dev:next`, at
  its own address, so that it can be looked at (`heldFromVisitors` in `routes.ts`).
- Facts and words: `src/lib/marketing/search/states/`. Research, with every source: `states/` here.
- The scene: `src/lib/states/<state>/`. The engine that all of them share: `src/lib/states/engine.ts`.
- `public/states/<state>-*.webp` are pictures of the scene itself, shown until it is drawn and where a device
  can't draw it. Take them again when the scene changes: in a browser's console, `__world(0, 0, 0)` holds the
  day's first moment and `__world(0, 0, 1)` the night's.
- Kentucky's table prints 22 beside an SAT of 1080 and 21 beside 1070 and 1090 (11 KAR 15:090, Section 7(4), read
  three times through the reader on December 27, 2026). The page counts 1080 as 21 and says so at that score. Open
  the regulation by hand, and ask KHEAA, before the page is shown.
- New each year: the scholarship scores (Florida posts them every August) and each university's admitted class
  (July to September). When the class of 2027 has graduated, move both classes on by one year.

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
- Nobody who speaks the language has read the French, Arabic or Hindi pages, and nobody in the house does. Each was
  written by one reader and checked line by line against the English by a second. Bangla and Urdu went through the same
  check, and a numbered copy of each is with the founder for the readers in his house. The menu and the footer around
  every page are in English, and so are the plan-finder and the test.
- Libya is left out. It has test centers, but Libyans are under a full U.S. visa suspension.

## Which language (founder, 2026-12-25)

Each country's pages should be in the language its students want to read, with a switch nobody can miss, and
every page opens in English. The switch is `LanguageSwitch` in `components/site/search/pieces.tsx`.

| Country                   | What students study in                                                                                                                                                        | Decision      |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Morocco, Algeria, Tunisia | The founder's choice: French                                                                                                                                                  | French (`fr`) |
| Egypt                     | [Arabic](https://wenr.wes.org/country-profiles/secondary-sections/egypt-secondary-education/); private language schools teach some subjects in others                         | Arabic (`ar`) |
| Bangladesh                | Bangla for most; the English version is [a translation of the Bangla books](<https://en.wikipedia.org/wiki/English_version_schools_(Bangladesh)>). No count of each was found | Bangla (`bn`) |
| Kenya                     | [English, from Grade 4](https://www.unicef.org/esa/sites/unicef.org.esa/files/2018-09/UNICEF-2016-Language-and-Learning-Kenya.pdf)                                            | English only  |
| India                     | Class 12 in 2024: [39.3% Hindi, 38.6% English](https://www.legacyias.com/hindi-english-top-choice-as-medium-of-instruction-for-class-10-12-exams/), second-hand               | Hindi (`hi`)  |
| Pakistan                  | Boards examine in both English and Urdu; no count was found                                                                                                                   | Urdu (`ur`)   |

The founder's word is every country but Kenya. For languages nobody in his house reads (French, Arabic, Hindi)
he left the checking to us. Adding or changing a language:

- `countries/languages.ts` lists them: name, date style, direction. The address, the switch, hreflang and
  llms.txt follow from it. `finished()` there adds French's fixed spaces, and closes off numbers in Urdu and
  Arabic so that "1470–1540" does not turn around.
- Words: `countries/words.<lang>.ts`, `countries/<country>.<lang>.ts`, `guides/shared.<lang>.ts` and
  `guides/<country>.<lang>.ts`. Universities' names, SAT, I-20 and the like stay in Latin letters, as a student meets them on
  a form, and digits are 0 to 9.
- Two tests compare every line with the English: same links, same numbers, same last days. A fact changed in
  English fails until it is changed in the other language too. They cannot read: a fresh reader compares the meaning.
- The letters come from the reader's own phone or computer (`search.css`, "the languages"); nothing is loaded.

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
- Every country but Kenya has its guide and its page in a second language (`*.<lang>.ts`). `guides.test.ts` and
  `countries.test.ts` compare them with the English line by line: parts, links, last days and numbers. Change a fact in
  both. The French guides cover three countries, so a shared fact is in `shared.fr.ts`.
- **By January 15, 2027:** the CSS Profile line says it is expected back that day. Rewrite it once it is back.
- Pakistan's card tax (0.5% for filers, 1% for others) agrees with one 2026 news report. Check it on the FBR's own card.
- Morocco's law on military service (adala.justice.gov.ma) was read only in a search result: the site did not
  answer on 2026-12-25. Open it by hand.

## The share pictures

Each country page and each guide has its own picture for a shared link, in each of its languages: its name beside
three scores from its own lists (the founder's pick of three, December 25, 2026: "B, real scores"). What they say
is `src/lib/marketing/search/share.ts`. After a change there, or to a score a picture shows, `share.test.ts` fails
until they are drawn again: `npx tsx scripts/design/share-pictures.mts` (on a Mac, for its Bangla, Hindi, Urdu and
Arabic letters). Beirut's minimums must always say "early admission": it publishes none for regular admission.
