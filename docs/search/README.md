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
| `/sat-prep/united-kingdom` (held)                | Picks their own exams, sees the test day that misses them and every test center by date; or reads what UK universities print         | The plan-finder, with that test day     |
| `/sat-prep/<country>/<language>`                 | The same page in the language students there study in                                                                                | The same                                |
| `/sat-prep/<country>/us-universities`            | Reads how to get into a U.S. university from that country (not for Italy, Vietnam, the United Kingdom, Turkey, China or South Korea) | The free test                           |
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
  `notFound()`: it is on no list, and its address is not found. A country is held by naming every address it has
  there; its routes then answer `notFound()` by themselves, except under `next dev`, where a held country opens
  so that it can be looked at. A held state page opens only on the developer's own server too, `npm run dev:next`,
  at its own address (`heldFromVisitors` in `routes.ts`). **Held now:**
  - Georgia, `/sat-scores/georgia`, whose scene and page are being made again (founder, 2026-12-27);
  - five states built by Claude Duet on 2026-12-27, which the founder has not seen: `/sat-scores/texas`, `/sat-scores/tennessee`, `/sat-scores/louisiana`, `/sat-scores/kentucky`
    and `/sat-scores/alabama`;
  - six countries built the same day, not seen either: Italy, Vietnam, the United Kingdom, Turkey, China and
    South Korea: `/sat-prep/italy`, `/sat-prep/italy/it`,
    `/sat-prep/vietnam`, `/sat-prep/vietnam/vi`, `/sat-prep/united-kingdom`, `/sat-prep/turkey`,
    `/sat-prep/turkey/tr`, `/sat-prep/china`, `/sat-prep/china/zh`, `/sat-prep/south-korea`,
    `/sat-prep/south-korea/ko`.

  To open a state to visitors, take its address out of `HELD_PAGES`. To open a country, take its addresses out,
  then name it where the site counts countries by hand ("eight countries in Africa and South Asia" in `HUB` in
  `countries/words.ts`, and the list of countries in `llms.ts`).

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
- Nobody who speaks Italian or Vietnamese has read these pages. Each was written by one reader, who then went over
  it a second time line by line against the English, and a fresh second reader compared them on December 27, 2026
  (15 wording changes in Italian, 11 in Vietnamese, no number or date). Both readers were machines.
- Nobody who speaks Turkish has read Turkey's page. It was written by one reader, who went over it a second time
  line by line against the English (12 wording changes, no number or date). A fresh second reader then compared
  it on December 27, 2026 (12 more wording changes, no number or date). Both readers were machines.
- Italy, Vietnam, the United Kingdom, Turkey, China and South Korea have no admissions guide. Their research holds
  no money rules, embassy pages or visa facts read at the source, and a thin guide was not written. For China the
  visa pages could not be read at all.
- The United Kingdom's page is in the site's own American spelling, like Kenya's, with every British name kept
  (A levels, GCSEs, Highers, Year 12, the Sutton Trust US Programme). Nobody in Britain has read it. Its scores are
  for applicants with a U.S. diploma and count only beside AP exams; it prints nothing of Oxford's, whose page was
  too long to read. Which day to sit is our reading of the exam bodies' dates, not a rule of theirs, and the dates
  of each subject's papers, of IB and AP exams, and of schools' own mocks are not on it.
- Turkey's page gives minimums only, and only for the international route. Koç's list of minimums still showed its
  2024 tables and METU's was last updated in January 2024: both carry "2024 list" beside every number. Boğaziçi's
  list has no year. No university there prints a cutoff, an average or a scholarship score for the SAT. Who may
  use the route is the Council of Higher Education's rule as Sabancı prints it for 2027-2028; the Council's own
  text and the other four universities' directives were not read.
- The names "Boğaziçi" and "Sabancı" on Turkey's English page take their ğ and ı from the reader's own face: the
  part of our two faces the site carries has neither.
- Nobody who speaks Chinese has read China's page. It was written by one reader, who then went over it a second time
  line by line against the English. A fresh second reader then compared it on December 27, 2026 (about 12 wording changes, no number or date); both readers were machines. The names of HKU's programs in
  Chinese are our own wording, not checked against HKU's Chinese pages.
- China's page is written for the mainland, in simplified characters. Students in Hong Kong and Macau read
  traditional ones: that would be another page and another decision. Nothing on it is about Taiwan.
- China's lists of centers are a picture of three days (October 3, December 26 and December 27, 2026), printed
  beside each list. Seats change daily: read the lists again before the page opens, and after each test.
- Nobody who speaks Korean has read South Korea's page. One reader wrote it and went over every line a second time
  against the English; a fresh second reader then compared it on December 27, 2026 (15 wording changes, no number or date). Both readings were a machine's.
- South Korea's page has no score at home at all: no Korean university's page that was read prints one. It is rules
  and deadlines (who each SAT route is for, the code, the deadline), and its first screen says so. Every deadline on
  it is from a guide for 2027 entry, and most have passed: the guides for 2028 are due about May to August 2027.
  "The last SAT before it" for Yonsei is arithmetic from last year's date, and the page says so.
- Italy's and Vietnam's pages give minimums only: no university there prints the scores of the students it admitted,
  on any page we found. Politecnico di Torino's 1400 and Cattolica's 1120 are twice a minimum set by section, and say
  so. Vietnam's page lists no scholarship of its own: none was found on an official page.
- Nobody who speaks the language has read the French, Arabic or Hindi pages, and nobody in the house does. Each was
  written by one reader and checked line by line against the English by a second. Bangla and Urdu went through the same
  check, and a numbered copy of each is with the founder for the readers in his house. The menu and the footer around
  every page are in English, and so are the plan-finder and the test.
- Libya is left out. It has test centers, but Libyans are under a full U.S. visa suspension.

## Which language (founder, 2026-12-25)

Each country's pages should be in the language its students want to read, with a switch nobody can miss, and
every page opens in English. The switch is `LanguageSwitch` in `components/site/search/pieces.tsx`.

| Country                   | What students study in                                                                                                                                                                                                    | Decision          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Morocco, Algeria, Tunisia | The founder's choice: French                                                                                                                                                                                              | French (`fr`)     |
| Egypt                     | [Arabic](https://wenr.wes.org/country-profiles/secondary-sections/egypt-secondary-education/); private language schools teach some subjects in others                                                                     | Arabic (`ar`)     |
| Bangladesh                | Bangla for most; the English version is [a translation of the Bangla books](<https://en.wikipedia.org/wiki/English_version_schools_(Bangladesh)>). No count of each was found                                             | Bangla (`bn`)     |
| Kenya                     | [English, from Grade 4](https://www.unicef.org/esa/sites/unicef.org.esa/files/2018-09/UNICEF-2016-Language-and-Learning-Kenya.pdf)                                                                                        | English only      |
| United Kingdom (held)     | English. Welsh-medium and Gaelic-medium schools exist, and the SAT is in English either way. Not the founder's word yet                                                                                                   | English only      |
| India                     | Class 12 in 2024: [39.3% Hindi, 38.6% English](https://www.legacyias.com/hindi-english-top-choice-as-medium-of-instruction-for-class-10-12-exams/), second-hand                                                           | Hindi (`hi`)      |
| Pakistan                  | Boards examine in both English and Urdu; no count was found                                                                                                                                                               | Urdu (`ur`)       |
| Italy (held)              | Italian: [only one subject is taught in a foreign language](https://eurydice.eacea.ec.europa.eu/eurypedia/italy/teaching-and-learning-general-upper-secondary-education), from the fifth year. Not the founder's word yet | Italian (`it`)    |
| South Korea (held)        | Korean. No official page on the language of teaching was read: the CSAT and the national curriculum are in Korean. Not the founder's word yet                                                                             | Korean (`ko`)     |
| Vietnam (held)            | Vietnamese, by the [Education Law, article 11](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/3/72-vbhn-vpqh.pdf). Not the founder's word yet                                                                          | Vietnamese (`vi`) |
| Turkey (held)             | Turkish: by [article 42 of the Constitution](https://csgb.gov.tr/Media/smle4xok/türkiye-cumhuriyeti-anayasası.pdf), no other language is taught to Turkish citizens as their mother tongue. Not the founder's word yet    | Turkish (`tr`)    |
| China (held)              | Chinese, in simplified characters on the mainland. No official source was read for it (`china.md`). Not the founder's word yet                                                                                            | Chinese (`zh`)    |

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
  Vietnamese is written in our alphabet with marks our two faces lack, so the whole of a Vietnamese page is in the
  reader's own face. So is a Turkish one, for ğ, ş, ı and İ. Italian needs nothing.
- Italian, Vietnamese and Turkish write 9.500 and 17,50, a clock to 24 (Turkish "saat 07.59"), and Vietnamese a
  month by its number. The test that compares numbers reads them as the English ones (`countries.test.ts`,
  `asEnglish`).
- In Turkish a minimum is "asgari puan". "Taban puan" is the score of the last student placed, a cutoff, and
  stands only where the English says cutoff. The international route is "yurt dışından öğrenci kabulü".
- Chinese (`zh`) is the mainland's simplified writing, set in the reader's own face with our digits and Latin
  letters. Its punctuation is full width, a space stands between a character and a number or a Latin word
  ("3 月 6 日", "SAT 考试"), and a month is a number. A deadline there ends after noon, so its clock runs to 24.
- Korean is set in the reader's own face too, beside ours for SAT and the digits, and breaks a line only between
  words (`search-goes.css`, `word-break: keep-all`). It writes a month by its number, and a College Board deadline
  ends there in the early afternoon: "2월 20일 오후 1:59" (`afternoon` in `languages.ts`).
- A language with a page and no guide is left out of `GuideLang` (`languages.ts`): the day a guide is written in
  it, take it out of there and the compiler names each table of guide words to fill in.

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

## Italy and Vietnam: the second reading (2026-12-27)

One reader opened the official source of every fact on the two pages again. What changed is at the end of each
research file (`italy.md`, `italy-local.md`, `vietnam.md`, `vietnam-local.md`, "Second reading"), and wins over the
notes above it:

- **Luiss's** scholarship by SAT ranking has an amount: 50% off the second and third instalments of a year's tuition.
- **The Maturità's** date could not be read at the ministry, which refuses automated visits. The page says "expected".
- **Score release dates** are not on College Board's dates page, so neither page prints one.
- **HUST's** 2027 plan still mentions talent programs. "The talent route is gone" and "96%" are a prep company's words.
- **Bocconi's** full waivers, **UEH**, **UEL**, **VinUniversity** and **Fulbright University Vietnam** are left off.
- New each year: every number on both pages. Bologna's calls for 2027/28, FTU's and VNU-IS's rules for 2027, and
  NEU's and HUST's conversion tables were not out. Read them, and the May list of Italian centers, before opening.

## The United Kingdom (2026-12-27)

The founder asked for it "the same way, but there needs to be some variation", with real value for the student and a
clear way into the funnel. So it is not Italy's page with other names:

- **Two readers, named in the first lines.** The pupil at a British school who is aiming at the United States, and
  the student with a U.S. diploma who is applying to a UK university. The second is the only one UK universities
  print an SAT score for, and every number says so and names the AP exams it counts beside. The page says plainly
  that a UK university makes an A level, Higher or IB student its offer on those grades.
- **A part no other country has** (`plan` in the country's file, `ExamPlan.tsx`, `search-plan.css`): the visitor
  picks the exams they sit, and a picture of March to June shows those weeks as a band with each SAT as a pin on
  it. Under it are the day to sit, the last day to register on London's clock, and a button that hands that day
  to the plan-finder (`keepKnown({ satDate })`), which then skips its own question. A day whose registration has
  closed is never the one to sit.
- **Every test center by date,** in one table: College Board's search shows one date at a time. It shows what the
  search hides: no center in the north of England on May 1, one in Scotland on June 5, none in Manchester,
  Birmingham, Glasgow or Edinburgh on any date.
- New each year: every score (only Cambridge's and UCL's pages name a year), the JCQ and Scottish dates, the three
  lists of centers, and the Sutton Trust's terms. `countries.test.ts` counts the table against the page's sentences.
- The second reading is at the end of `united-kingdom.md` and `united-kingdom-local.md`. It corrected the June list
  of centers and settled which AP load LSE pairs with the SAT (none: a 3.7 grade average).

## Turkey: whose route it is, and the second reading (2026-12-27)

The founder asked for the next countries to be built "the same way, but there needs to be some variation", with
real value for the student and a clear way into Karman's own steps (December 27, 2026). Turkey's page is not
Italy's with the names changed, because the fact at its center is different: the SAT route into a Turkish
university is the international one, and a Turkish citizen at a high school in Turkey enters by YKS.

- **The page asks first.** `who` on a country page (`countries/types.ts`, drawn by `ByRoute.tsx`) is four lines to
  pick from. The answer says which exam opens a Turkish university for that visitor, and opens the list of scores
  that is theirs: the Turkish universities' minimums, or the U.S. programs. A Turkish citizen schooled in Turkey is
  told plainly that these universities admit by YKS, and is led to the U.S. lists, the two award tables and the
  study plan. `countries.test.ts` holds every minimum to saying whose route it is.
- **From YKS to the SAT.** In place of codes or chapters, the page sets the two exams side by side: wrong answers,
  the calculator, length, how often. YKS's facts are from ÖSYM's 2026 guide and questions page.
- **The second reading** opened every source again. What changed is at the end of `turkey.md` and
  `turkey-local.md`, and wins over the notes above it: ÖSYM's own page gives the 2027 YKS dates (June 19 and 20), so
  the page prints them without "expected"; Boğaziçi's minimums were found and added; Koç's application for fall
  2027 points to the list with the 2024 tables; city counts of test centers are given only in round terms.
- **New each year:** every number. Read Koç's and METU's lists again, and METU's and Boğaziçi's dates for
  2027-2028, before opening the page. Sabancı's and Bilkent's windows leave the page by themselves.

## China: the second reading, and why its page opens differently (2026-12-27)

The founder asked for the new countries to be built "the same way, but there needs to be some variation" (December
27). China's page opens with the trip, because that is what is particular there: College Board's center search lists
no test center on the mainland, so a student travels to Hong Kong or Macau. `Trip.tsx` shows one test day at a time:
when registration ends in Beijing, and every center in both places with whether it showed a seat and whether it adds
the $24 center fee. The lists are `countries/china-trip.ts`. It takes the place of the table of days further down,
and leads to the free practice test before the score picker does.

- **Say only what College Board prints.** No center is listed: the page never says the SAT is banned, and gives no
  reason. Hong Kong and Macau are named once as Special Administrative Regions of China, and never as another
  country. Which document a student from the mainland shows is not settled by College Board's two rules: the page
  gives both and says to ask. `countries.test.ts` holds the page to each of these.
- **HKU's numbers stand beside AP exams.** The second reading settled how: "4AP (Grade 5) + SAT 1500 / 6AP (Grade
  5)". Each row's note gives its own line. `programs.ts` says "three APs at grade 5" for HKU Business on every other
  country's page, and HKU prints four: correct it with the founder.
- **Not for a Gaokao candidate.** CUHK says so in words, and the page repeats it wherever a number stands.
- What else the second reading changed is at the end of `china.md` and `china-local.md`.
- New each year: every HKU number (its booklet comes out in September), HKUST's intake range, Duke Kunshan's class,
  the list of centers that add $24 (August), and the Gaokao's date once the ministry prints it (January).

## South Korea: where the score is going (2026-12-27)

The founder's word that day: build the new countries "the same way, but there needs to be some variation", giving
students real value and leading into the main funnel. South Korea's page cannot be a score bar, because no Korean
university prints a score. What is particular there is that the SAT is first a test for universities abroad, and at
home counts on a few routes that each have their own rule on who may apply. So the page opens on a question, "Where is
your SAT score going?" (`ScoreGoes.tsx`, `goes` in the country's file): five destinations, and for each one who it is
for, what the SAT counts as, the code, the deadline, and every coming test day marked as before that deadline or after
it, with the CSAT's own day among them. The score picker for programs abroad, the study plan and the free practice test
follow as on every country page.

- One reader opened each source again on December 27, 2026 (`south-korea.md` and `south-korea-local.md`, "Second
  reading"). Every number held. Left off: Yonsei's guide date, KAIST's scholarship amount, the seat flags, SUNY Korea,
  Ghent, Seoul National University, and "free" for EducationUSA's advising, which its page does not say.
- A mark on a test day says only that the day comes before a deadline: College Board's dates page gives no day for
  the scores. The fall 2027 days are the ones College Board calls anticipated, and the page calls each one expected.
- Never let a score look like the door of a Korean citizen schooled in Korea: the routes at Yonsei, Korea University
  and KAIST are for Koreans schooled abroad or for foreign citizens (`countries.test.ts` holds the page to it).
- Its share pictures show three numbers the page says in a sentence (510, 32, $135), not scores from a list
  (`FACT_CARDS` in `share.ts`). They were drawn on Linux, the Korean one in Pretendard.
- New each year: every guide (Yonsei's about the end of May, Korea University's in August, KAIST's in the fall), the
  CSAT's date, the list of centers that add $24, and the centers for each date.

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
Arabic letters). Italy's and Vietnam's four, the United Kingdom's one and Turkey's two were drawn on Linux, the
Vietnamese and Turkish ones in Inter: drawn again on a Mac they keep their names and come out in the Mac's own face.
China's two were drawn on Linux too, the Chinese one in Noto Sans SC. Beirut's minimums must always say "early admission": it publishes none for regular admission.
