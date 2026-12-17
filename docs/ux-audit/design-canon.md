# Design canon: what the sources actually say

Yardstick for the Karman Prep UX audit (SAT prep web app; teens; iPhone Safari first, then tablet and desktop).
Compiled 2026-12-02 from pages fetched that day. Each section lists the links actually read, what they say (paraphrased,
at most one short quote), and an evidence grade:

- **controlled study**: experiment with manipulated conditions
- **large usability study**: many participants or sites, mostly observational or benchmark
- **expert guideline**: practitioner guidance, sometimes grounded in testing
- **standard**: normative, testable spec (W3C)
- **opinion**: argument or book advice without data shown

Anything marked **NOT READ (from memory)** could not be fetched and is not verified.

---

## 1. Nielsen Norman Group

### 1a. The 10 usability heuristics

- Read: https://www.nngroup.com/articles/ten-usability-heuristics/
- The ten: (1) visibility of system status, with timely feedback; (2) match the real world, use the users' language; (3) user
  control and freedom, a clearly marked exit, undo, cancel; (4) consistency and standards, follow platform conventions;
  (5) error prevention, remove error-prone conditions or confirm; (6) recognition rather than recall, keep options
  visible; (7) flexibility and efficiency, shortcuts for experts; (8) aesthetic and minimalist design, no irrelevant or
  rarely needed information; (9) error messages in plain language that name the problem and suggest a fix;
  (10) help and documentation, ideally not needed, otherwise searchable and task-focused.
- Origin: built with Rolf Molich in 1990, refined in 1994 from a factor analysis of 249 usability problems; unchanged since
  1994; page last reviewed January 2024.
- Evidence: **expert guideline** (empirically derived categories, not a tested rule set). They are a checklist for
  finding problems, not thresholds.

### 1b. Mobile usability: touch, thumbs, small screens

- Read: https://www.nngroup.com/articles/touch-target-size/ , https://www.nngroup.com/articles/mobile-input-checklist/
- Touch targets at least **1 cm x 1 cm** (physical), from Parhi, Karlson and Bederson 2006 (one-handed thumb study). MIT
  Touch Lab: fingertips 1.6 to 2 cm wide, thumb contact about 2.5 cm. About **2 mm** gap between targets is a common
  minimum, but spacing cannot rescue a target that is too small. Bigger targets for primary actions, people on the move,
  children. Fitts's law explains why small targets are slow and cause slips.
- Mobile input checklist (14 items): is the field needed; label **above** the field; mark required vs optional; no
  placeholder-as-label; field wide enough to show most values; field stays visible with keyboard open in both
  orientations; sensible defaults; use device features; compute values from other data; allow paste; right keyboard type;
  autocomplete but do not autocorrect names or emails; tolerate typos and abbreviations; accept any format and autoformat.
- Evidence: **expert guideline** built on cited **controlled studies** (Parhi 2006).

### 1c. Forms: labels, inline validation, errors

- Read: https://www.nngroup.com/articles/errors-forms-design-guidelines/ , https://www.nngroup.com/articles/form-design-placeholders/
- Errors: validate inline when possible, after the user leaves the field (not while typing, not on focus); put the
  message next to the field; use red plus an icon (colour is not enough); confirm success only for complex fields
  (username availability, password strength); a summary at the top only as a supplement; no tooltips for errors; extra
  help after repeated errors (three or more).
- Placeholders as labels hurt: they vanish on typing (memory load), make checking and fixing harder, look like
  filled-in values so fields are skipped, are often low contrast, and some screen readers skip them. Use visible labels
  outside the field; floating labels only when space is tight.
- Evidence: **expert guideline** from NN/g usability testing and eyetracking (counts not given on these pages).

### 1d. Navigation: hidden vs visible, tab bars

- Read: https://www.nngroup.com/articles/hamburger-menus/ , https://www.nngroup.com/articles/mobile-navigation-patterns/
- Study: 179 participants, 6 live sites, phone and desktop, hidden vs visible vs combo navigation.
  - Hidden nav used in 27% of desktop cases vs 48 to 50% for visible or combo; on mobile 57% vs 86% for combo.
  - Hidden nav cut content discoverability by more than 20%; rated about 21% harder than visible; desktop tasks at
    least 39% slower; mobile tasks about 15% slower than combo.
  - Advice: on desktop, do not hide navigation. On mobile, if there are 4 or fewer top-level items, show them.
- Tab bars: suit up to about 5 options (more than 5 will not fit at a good touch size); label icons ("recommended best
  practice in most cases"); bottom on iOS. Hamburger is the least discoverable pattern; pair it with in-page links.
- Evidence: **large usability study** (179 people, remote, quantitative).

### 1e. How people read on screens

- Read: https://www.nngroup.com/articles/how-users-read-on-the-web/ (1997), https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/
- 1997: 79% of test users always scanned, 16% read word by word. Rewriting the same site: concise text 58% better,
  scannable layout 47%, objective (non-promotional) language 27%, all three combined **124%** better usability.
- F-pattern (eyetracking, heatmaps from about 45 to 47 people per study, seen on phones too): happens with walls of
  unformatted text, when users want to be efficient, and when they are not committed. It is a failure mode, not a design
  goal. Fixes: key point in the first two paragraphs, headings that start with the information-carrying words, bullets,
  bold key terms, descriptive link text. Other patterns: layer-cake (headings only), spotted, marking (common on mobile),
  commitment (rare).
- Line length: NN/g page not found. See Baymard (section 8) for characters per line.
- Evidence: **controlled study** (1997 five-version comparison, small n, old) and **large usability study** (eyetracking).

### 1f. Teenagers (13 to 17)

- Read: https://www.nngroup.com/articles/usability-of-websites-for-teenagers/ (2019), https://www.nngroup.com/reports/teenagers-on-the-web/
- Method: 100 teens across three rounds (38, 46, 16) over about 13 to 15 years; US, UK, Australia; 210 sites and 30
  apps; usability tests, field studies, interviews. Report: 124 to 130 guidelines.
- Findings: teens perform **worse than adults** (no numbers on the free page) because of weaker reading skills, less
  sophisticated search strategies and much lower patience. They give up fast and blame the site. Confident, not expert.
- Guidelines: short sentences, small chunks, bullets, white space, aim for a 6th-grade reading level for broad
  audiences; avoid small text; load fast (older phones, slow connections); interactivity only with a purpose (quizzes,
  games and feedback work); do not talk down ("Teens", not "Kids"); let teens control sharing, nothing public by default;
  design for touch: avoid small buttons, dropdowns, drag-and-drop and hover-dependent effects.
- Evidence: **large usability study** (qualitative, triangulated).

### 1g. Young adults (18 to 25)

- Read: https://www.nngroup.com/articles/young-adults-ux/
- 91 participants, 7 countries, 372 sites, plus diaries and a 457-person survey. Confident, click first, rarely blame
  themselves, benchmark ease of use against Google, skeptical of claims (want evidence), prefer scannable content, use
  interactivity only when it serves the task, dislike condescension and trying too hard to be cool. Use many tabs and
  switch tasks often (lose context when switching).
- Evidence: **large usability study**.

### 1h. Jakob's law

- Read: https://jakobnielsenphd.substack.com/p/jakobs-law (Nielsen's own write-up; the nngroup.com article URL returned 404)
- Stated in 2000: users spend most of their time on other sites, so they expect yours to work the same way. Evidence
  offered: centered logos raised failure to reach the home page in one click from 4% to 24%; scrolljacking caused
  disorientation, worse on mobile. A new pattern must be much better than the convention to pay for the learning cost.
- Honesty note: beyond those two NN/g findings, "proven many times" is asserted, not shown, and an "about 80%" cost figure
  has no source. Evidence: **expert guideline / opinion** backed by two NN/g studies.

### 1i. Clickability, short-term memory, errors (supporting NN/g pages)

- Read: https://www.nngroup.com/articles/clickable-elements/ , https://www.nngroup.com/articles/short-term-memory-and-web-usability/ ,
  https://www.nngroup.com/articles/slips/ , https://www.nngroup.com/articles/user-mistakes/ , https://www.nngroup.com/articles/fitts-law/
- Clickable things must look clickable; do not style static text like links or headings like buttons; label icons unless
  instantly recognizable; flat design weakens cues (an early test: 3-D buttons got 416% more clicks, smaller today).
- NN/g explicitly calls "menus must have 7 items" a misconception: menus use recognition, not recall.
- Evidence: **expert guideline**.

---

## 2. Krug, "Don't Make Me Think, Revisited" (2014): SUMMARY, not the full book

- Read: publisher sample PDF https://ptgmedia.pearsoncmg.com/images/9780321965516/samplepages/0321965515.pdf (table of contents
  and all of chapter 4); summary https://ixdf.org/literature/article/don-t-make-me-think-key-learning-points-for-ux-design-for-the-web
- From the table of contents (verified): Ch1 Krug's First Law, "Don't make me think!"; Ch2 users scan, satisfice and muddle
  through; Ch3 Billboard Design 101, design for scanning not reading (conventions, visual hierarchy, clearly defined areas,
  obvious clickability, low visual noise); Ch4 mindless choices; Ch5 omit needless words; Ch6 navigation (street signs,
  breadcrumbs, the trunk test); Ch7 home page; Ch9 usability testing on 10 cents a day.
- Chapter 4 (read in full): **Krug's Second Law**: many clicks are fine if each is a mindless, unambiguous choice. His rule
  of thumb: three mindless clicks equal one click that needs thought. When a hard choice cannot be avoided, give guidance
  that is **brief, timely and unavoidable** (tip next to the field at the moment it is needed). Show only the questions
  relevant to the user's first pick.
- From the summary: pages should be self-evident at a glance; the back button and a home link are the escape hatches;
  do not reshuffle a structure people have learned.
- NOT READ (from memory): the Third Law, "get rid of half the words on each page, then get rid of half of what's left";
  the trunk test's exact questions (site ID, page name, sections, local nav, "you are here", search).
- Evidence: **opinion** from an experienced practitioner, consistent with NN/g data.

---

## 3. Norman, "The Design of Everyday Things" (1988; revised 2013)

- Read: https://en.wikipedia.org/wiki/The_Design_of_Everyday_Things , https://jnd.org/signifiers-not-affordances/ (2008),
  https://jnd.org/affordances-and-design/ , NN/g slips and mistakes articles (above). The 2013 chapter 1 PDF returned 404.
  Book text NOT READ.
- **Affordance**: what actions are possible between a person and a thing (from Gibson). On screens designers only control
  _perceived_ affordances.
- **Signifier** (added 2013): any perceivable cue that tells people what action is possible and how. Norman's advice is to
  stop talking about affordances and provide signifiers.
- **Mapping**: the relation between controls and their effects; natural mappings use spatial analogy.
- **Constraints**: physical, logical, cultural (conventions). Conventions are learned, not affordances; breaking them
  usually fails even when the new way is better.
- **Feedback**: full, continuous, immediate information about the result of an action.
- **Conceptual model / system image**: the user's picture of how it works should match the designer's, conveyed through
  the product itself.
- **Seven stages of action**; gulf of execution (how do I do it?) and gulf of evaluation (what happened?).
- **Slips vs mistakes**: a slip is the right goal with the wrong action, typically on autopilot (capture slips,
  description-similarity slips, mode errors); prevent with constraints, good defaults, forgiving formats, undo, spacing
  similar controls apart. A mistake is the wrong goal from a wrong mental model (rule-based, knowledge-based,
  memory-lapse); prevent with conventions, clear signifiers, previews, research. The slip subtypes and mistake subtypes
  come from course summaries in search results, not the book: **partly from memory**.
- Evidence: **expert guideline** (rooted in cognitive psychology, not one study).

---

## 4. Apple Human Interface Guidelines

- Read (via Apple's JSON for the HIG pages): https://developer.apple.com/design/human-interface-guidelines/accessibility ,
  /typography , /layout , /motion , /buttons
- **Control size** (accessibility page table): iOS and iPadOS **default 44x44 pt, minimum 28x28 pt**; macOS 28/20; visionOS
  60/28. Buttons page: a button "needs a hit region of at least 44x44 pt". Padding: about **12 pt** around bezeled
  elements, about **24 pt** around elements without a bezel.
- **Text**: iOS and iPadOS default **17 pt**, minimum **11 pt** (macOS 13/10, watchOS 16/12, visionOS 17/12). Support text
  enlargement to at least **200%**. Avoid Ultralight, Thin and Light weights at small sizes. Avoid tight leading for three
  or more lines.
- **Contrast** (WCAG AA values): up to 17 pt **4.5:1**; 18 pt or larger, or bold, **3:1**. Check both light and dark modes.
  Do not convey information by colour alone.
- **Reduce Motion**: when on, reduce automatic and repeating animation including zoom, scale and peripheral motion; tighten
  springs, replace slides with fades, avoid animating blur and depth. Motion pages: add motion only with purpose, keep
  feedback animation brief and precise, avoid motion on frequent interactions, let people cancel or skip animations, never
  make motion the only carrier of information.
- **Layout**: most important content top and leading; respect safe areas (Dynamic Island, home indicator, toolbars);
  prefer full-width buttons for primary actions on iPhone; do not give a destructive action the primary style.
- Evidence: **expert guideline** (platform standard, not tested thresholds).

---

## 5. Material Design 3 and Android

- Read (firecrawl): https://m3.material.io/foundations/designing/structure , https://m3.material.io/styles/motion/easing-and-duration/tokens-specs ,
  https://m3.material.io/styles/typography/type-scale-tokens , https://m3.material.io/foundations/layout/understanding-layout/spacing ,
  https://m3.material.io/foundations/layout/applying-layout/window-size-classes ; and https://developer.android.com/guide/topics/ui/accessibility/apps
- **Touch target 48x48 dp** (about 9 mm physical; recommended 7 to 10 mm), even when the icon is 24 dp. Pointer targets at
  least 44x44 dp. Notes iOS uses 44.
- **Contrast** (Android): text under 18 sp (or bold under 14 sp) needs **4.5:1**; other text **3:1**.
- **Motion durations** (tokens): short 50/100/150/200 ms; medium 250 to 400 ms; long 450 to 600 ms; extra-long 700 ms and
  above only for ambient transitions without user input. Examples: selection controls 200 ms; FAB to sheet 400 ms; card to
  full screen 500 ms. Emphasized easing cubic-bezier(0.2, 0, 0, 1). The newest "Expressive" update moves components to
  spring physics; the duration tokens are no longer maintained but still used.
- **Type**: Major Second (1.125) scale with **14** as the key body size; 15 styles; most products need about 5.
  NOT READ (from memory): Body Large 16 sp / Body Medium 14 sp / Body Small 12 sp exact table.
- **Layout breakpoints**: compact under 600 dp, medium 600 to 839, expanded 840 to 1199, large 1200 to 1599, extra-large
  1600+. One pane for compact and medium, two panes for expanded and large.
- **Structure**: one H1, no skipped heading levels, labelled landmarks.
- Spacing page: qualitative (group by proximity, consistent rhythm); no numbers on the page read.
- Evidence: **expert guideline**.

---

## 6. WCAG 2.2 (W3C Recommendation)

- Read: https://www.w3.org/TR/WCAG22/ (normative text)
- **1.4.3 Contrast (Minimum), AA**: text at least **4.5:1**; large text **3:1**. Large = at least **18 pt or 14 pt bold**
  (about 24 px / 18.66 px bold). Logos, decoration and inactive controls exempt.
- **1.4.4 Resize Text, AA**: up to **200%** without loss of content or function.
- **1.4.10 Reflow, AA**: no two-direction scrolling at **320 CSS px** wide (or 256 CSS px tall for horizontal content);
  maps, diagrams, games, data tables exempt.
- **1.4.11 Non-text Contrast, AA**: UI component boundaries, states and meaningful graphics at least **3:1** against
  adjacent colours.
- **1.4.12 Text Spacing, AA**: no loss when the user sets line height 1.5x, paragraph spacing 2x, letter spacing 0.12x,
  word spacing 0.16x the font size.
- **1.4.13 Content on Hover or Focus, AA**: dismissible, hoverable, persistent.
- **2.1.1 Keyboard, A**: all functions work by keyboard without timing.
- **2.2.1 Timing Adjustable, A**: user can turn off, adjust, or extend (warned with at least **20 seconds** to extend with a
  simple action, at least **10 times**), unless real-time, essential, or over 20 hours. (A timed SAT section counts as
  essential timing, but practice timers should be adjustable.)
- **2.2.2 Pause, Stop, Hide, A**: anything moving, blinking or scrolling that starts automatically and lasts more than
  **5 seconds** alongside other content needs a pause, stop or hide.
- **2.3.3 Animation from Interactions, AAA**: motion triggered by interaction can be disabled unless essential.
- **2.4.3 Focus Order, A**; **2.4.7 Focus Visible, AA**: keyboard focus indicator visible.
- **2.4.11 Focus Not Obscured (Minimum), AA**: a focused element is not _entirely_ hidden by author content (sticky
  headers, cookie bars, bottom sheets).
- **2.5.7 Dragging Movements, AA**: any drag has a single-pointer alternative.
- **2.5.8 Target Size (Minimum), AA**: at least **24x24 CSS px**, or spaced so a 24 px circle centred on each small target
  does not touch another; exceptions for equivalent control, inline text links, browser-native controls, essential.
  **2.5.5 (AAA)**: 44x44 CSS px.
- **3.3.1 Error Identification, A**: the field in error is identified and the error described in text.
- **3.3.3 Error Suggestion, AA**: give the fix when known, unless it compromises security.
- **3.3.7 Redundant Entry, A**: do not make people re-type what they already gave in the same process (auto-fill or let
  them select), except when essential, for security, or no longer valid.
- **3.3.8 Accessible Authentication (Minimum), AA**: no cognitive test (remembering or transcribing a password, puzzles)
  unless there is an alternative, a helper (password managers and paste must work), object recognition, or personal
  content.
- Evidence: **standard**. Note: WCAG AA's 24 px target is a floor; Apple 44 pt and Material 48 dp are what feel right for
  thumbs.

---

## 7. Laws with research behind them

### Fitts's law (1954)

- Read: https://en.wikipedia.org/wiki/Fitts%27s_law , https://www.nngroup.com/articles/fitts-law/ . Original paper NOT READ
  (paywalled; Europe PMC has no abstract).
- Fitts 1954: reciprocal stylus tapping between metal plates; movement time grows with log2(2D/W). MacKenzie's 1992
  Shannon form log2(D/W + 1) is the HCI standard (ISO 9241). Card, English and Burr 1978 used it to show the mouse beat other
  devices.
- UI use: bigger and closer targets are faster; put the submit button near the last field; menus open near their trigger.
  Screen-edge "infinite targets" help mice, **not touch** (Avrahami: edge targets on touch were slower).
- Limits: weaker when distance and size vary widely; one-dimensional in origin; must be read with error rates.
- Evidence: **controlled study**, heavily replicated. Among the strongest laws here.

### Hick-Hyman law (1952, 1953)

- Read: https://en.wikipedia.org/wiki/Hick%27s_law , https://lawsofux.com/hicks-law/ . Originals NOT READ.
- Hick: 10 lamps, finger keys, reaction time grows with log2 of the number of equally likely choices. Hyman: time grows
  linearly with information (bits) transmitted.
- Limits: it is about choice reaction time to simple, equally likely stimuli. A randomly ordered menu needs linear
  scanning, so the log law does not apply; familiar, well-ordered items can be found faster; practice and
  stimulus-response compatibility change the slope. Citing it to justify "fewer menu items" overextends it.
- Evidence: **controlled study** for its narrow task; weak as a UI design rule.

### Miller 1956, "seven plus or minus two"

- Read: http://psychclassics.yorku.ca/Miller/ (full text)
- What he found: (a) absolute judgment of one dimension (pitch, loudness) tops out near 2.5 bits, about 6 or 7 categories;
  (b) immediate memory span is about 7 _chunks_ (9 binary digits, 5 words), and chunking raises the information held.
  He calls the match of the two sevens a likely coincidence. Nothing about menus or interfaces.
- Honesty note: "menus should have 7 items" is a misuse. Menus are seen, not remembered (NN/g agrees).
- Evidence: **controlled study** review (1956).

### Cowan 2001, "about 4 chunks"

- Read: https://www.cambridge.org/core/journals/behavioral-and-brain-sciences/article/magical-number-4-in-shortterm-memory-a-reconsideration-of-mental-storage-capacity/44023F1147D4A1D44BDC0AD226838496 (abstract)
- Reviews evidence that true short-term capacity is 3 to 5 chunks, about 4, when rehearsal and recoding are blocked.
  Behavioral and Brain Sciences 24(1), 87 to 114.
- UI meaning: do not make people hold more than about 4 new things in mind between screens (codes, rules, earlier answers).
  Show, do not ask to remember.
- Evidence: **controlled study** synthesis (review of many experiments); widely accepted.

### Jakob's law: see 1h. **expert guideline**.

### Aesthetic-usability effect

- Read: Kurosu and Kashimura, CHI '95 short paper https://chi1995.chistatic.hosting.acm.org/proceedings/shortppr/mk_bdy.htm ;
  Tractinsky, Katz and Ikar 2000 abstract https://academic.oup.com/iwc/article-abstract/13/2/127/898608
- Kurosu 1995: 252 students rated 26 static ATM layouts (made by 26 people) for beauty and "how easy to use they looked".
  Beauty and apparent usability correlated **r = 0.59**; most measured usability factors barely correlated. Nobody used
  the ATMs.
- Tractinsky 2000 (Israel, simulated ATM, ratings before and after use): the aesthetic-usability correlation held after
  use; the system's aesthetics affected post-use usability ratings, its actual usability did not.
- Honesty note: shows that people _rate_ pretty things as easier, not that pretty things _are_ easier or produce more task
  success. Correlational in 1995; small, one-domain studies.
- Evidence: **controlled study** (small, perception ratings only).

### Peak-end rule

- Read: Kahneman, Fredrickson, Schreiber, Redelmeier 1993, Psychological Science 4(6) 401 to 405 (full text,
  https://ius.uzh.ch/dam/jcr:5ae9adc9-61ec-4174-b37c-4b752f36c23b/Kahnemann%20et%20al.%20-%20When%20More%20Pain%20is%20Preferred%20to%20Less%20(1993).pdf)
- 32 male students; 60 s of 14 C water vs the same 60 s plus 30 s at a slightly warmer temperature. **22 of 32 (69%)**
  chose to repeat the longer, more painful trial. Earlier work: peak and end ratings explained 94% of variance in overall
  ratings; duration added 3%.
- UI meaning: how a session ends (end screen, last question, result) weighs heavily in memory; length is discounted.
- Honesty note: small, all-male sample, physical pain, not software. The pattern replicated in colonoscopy and film
  studies but effect size outside the lab varies.
- Evidence: **controlled study**.

### Goal-gradient effect

- Read: Kivetz, Urminsky and Zheng 2006, Journal of Marketing Research 43, 39 to 58 (abstract and first page,
  https://business.columbia.edu/sites/default/files-efs/pubfiles/1200/goalgradient.pdf)
- Café reward card: purchases speed up as people near the free coffee. Song raters rate more and persist as they near the
  reward. **Illusion of progress**: a 12-stamp card with 2 free stamps was finished faster than a plain 10-stamp card
  (median 10 vs 15 days, from a search snippet, not the page read). Faster acceleration predicted retention.
- UI meaning: visible progress toward a finish speeds effort; pre-filled progress works; progress must be honest
  (Karman's honesty rule applies).
- Evidence: **controlled study** (field experiments).

### Doorway effect (Radvansky)

- Read: Pettijohn and Radvansky 2016 and 2018 abstracts (Europe PMC); McFadyen et al. 2021, BMC Psychology full text
  https://pmc.ncbi.nlm.nih.gov/articles/PMC7938580 . Radvansky, Krawietz and Tamplin 2011 (QJEP 64(8)) NOT READ, search snippet only.
- 2011 claim: memory for an object is worse after walking through a doorway than after the same distance in one room
  (event boundary). 2016: not explained by travel time or a brief disruption.
- 2021 replication: four experiments (about 126 people); **no reliable doorway effect** in three; only under heavy
  working-memory load, and then as more false alarms rather than forgetting.
- UI meaning (analogy only): a page change or modal can act as an event boundary, so carry context across steps. This is
  an inference; no study tested screens.
- Evidence: **controlled study**, **contested** and weak for UI use.

---

## 8. Baymard Institute (public pages)

- Read: https://baymard.com/lists/cart-abandonment-rate , https://baymard.com/blog/inline-form-validation ,
  https://baymard.com/blog/mobile-form-usability-label-position , https://baymard.com/blog/checkout-flow-average-form-fields ,
  https://baymard.com/blog/line-length-readability . (https://baymard.com/blog/delays-account-creation was paywalled.)
- Cart abandonment average **70.22%** (mean of 50 studies, 2006 to 2025). Excluding the 42% "just browsing", reasons:
  extra costs 40%, slow delivery 20%, did not trust site with card 19%, **forced account 18%**, checkout too long or
  complicated 17%, errors or crashes 17%, returns 13%, could not see total up front 12%, card declined 10%, too few
  payment methods 9%.
- Field count: average checkout **11.3 form fields** (2024; 12.7 in 2019); most need about **8**. The abandonment page
  counts differently: 23.48 form _elements_ average vs 12 to 14 ideal. Delay account creation to the confirmation step;
  84% of sites do not.
- Inline validation: 31% of sites have none. Validate on blur; validate fixed-length fields when the length is reached; do
  not validate an empty field on focus; **remove the error on the keystroke that fixes it**; show positive checks.
- Mobile labels (18 mobile sites, 1,000+ fields): labels **above** fields in portrait, so fields can be full width and
  users see their whole entry.
- Line length: **50 to 75 characters**, never over **80** (about 70ch max-width); users tired at 100+.
- Evidence: **large usability study** (benchmark plus moderated testing; methods partly behind paywall).

---

## 9. Luke Wroblewski

- Read: https://www.lukew.com/ff/entry.asp?1502 (2005 form layout), https://alistapart.com/article/inline-validation-in-web-forms/ (2009),
  https://www.uxmatters.com/mt/archives/2006/07/label-placement-in-forms.php (Penzo eyetracking, built on Luke's article),
  https://www.lukew.com/ff/entry.asp?1085 (touch targets), https://www.lukew.com/ff/entry.asp?933 (Mobile First),
  https://www.lukew.com/ff/entry.asp?1927 (thumbs and bottom placement). "Web Form Design" book NOT READ.
- Labels: top-aligned labels are fastest for familiar data (one direction of eye movement). Penzo's eyetracking: label to
  field saccade about **50 ms** for labels above vs about 500 ms for left-aligned labels beside fields; bold labels did not
  help. Small, unstated sample.
- Inline validation (Etre study, 22 people, 6 form versions): best inline version vs submit-time validation: success
  +22%, errors -22%, satisfaction +31%, completion time -42%, eye fixations -47%. Validating **after** the field
  ("on blur") beat "while typing" and "on focus" (on focus was worst). Authors call the numbers indicative.
- Touch: compiles platform minimums; common thread about **7 to 10 mm** (1 cm most common); larger for frequent,
  error-prone or edge controls.
- Thumbs: from Hoober's 1,333 observations, about 75% use the thumb and 49% hold one-handed; put frequent actions low on
  the screen; edge swipes may complement, not replace, a visible control.
- Mobile First (2009): design mobile first because mobile forces focus on the key tasks and data.
- Evidence: **controlled study** (small) for validation and eyetracking; **expert guideline** otherwise.

---

## 10. Google: speed and Core Web Vitals

- Read: https://blog.google/products/admanager/the-need-for-mobile-speed/ (Sept 2016); Think with Google PDF
  https://thinkwithgoogle.com/_qs/documents/57/mobile-page-speed-new-industry-benchmarks.pdf (Feb 2017);
  https://web.dev/articles/vitals ; https://web.dev/articles/defining-core-web-vitals-thresholds
- 2016 wording: "53% of visits are likely to be abandoned" when pages take over 3 s (Google Analytics benchmark, n = 3.7K
  sites, March 2016). Later reprints dropped "likely". Average mobile site then took 19 s on 3G.
- 2017 (Google/SOASTA): as load time goes 1 s to 3 s, bounce probability **+32%**; to 5 s +90%; to 6 s +106%; to 10 s
  +123%. A neural net (90% accuracy) put 1 s to 7 s at +113%. Elements on a page 400 to 6,000: conversion probability -95%.
- Core Web Vitals at the **75th percentile** of real visits, mobile and desktop separately:
  - **LCP** good at most 2.5 s, poor over 4 s
  - **INP** good at most 200 ms, poor over 500 ms
  - **CLS** good at most 0.1, poor over 0.25
- Threshold reasoning: LCP from wait-tolerance research (about 1 to 3 s) cut to what top sites can reach; INP from about
  100 ms perception research relaxed to 200 ms for achievability; CLS from Google's own tests (0.15+ disruptive).
- Evidence: speed stats are **large usability study** (observational, correlational, from an ad business); thresholds are
  **standard** (de facto, Google search ranking).

---

## 11. Response-time limits and the Doherty threshold

- Read: https://www.nngroup.com/articles/response-times-3-important-limits/ ; https://lawsofux.com/doherty-threshold/ ;
  https://daverupert.com/2015/06/doherty-threshold/ . Miller 1968 and Card et al. 1991 NOT READ directly. The IBM 1982
  report (Doherty and Thadani) pages now 404 on ibm.com: NOT READ.
- Nielsen: **0.1 s** feels instant; **1 s** keeps flow of thought; **10 s** is the limit of attention. Over about 10 s show
  percent-done and offer a way to cancel; 2 to 10 s, a light busy indicator.
- Doherty threshold: claims that productivity rises sharply when the system answers within **400 ms** (vs the old 2 s
  standard), from a 1982 IBM report on mainframe programmers' transactions per hour.
- Honesty note: the 400 ms figure is old vendor data on mainframe programmers; method, sample and effect sizes are not
  available in anything read. Treat it as a reasonable target, not a law. The 0.1/1/10 s limits are expert synthesis of
  1960s to 1990s work; web.dev's INP 200 ms is a better-grounded modern target.
- Evidence: **expert guideline** (Nielsen); **opinion / old vendor data** (Doherty).

---

## Source tally

Read in full or in substance: about 60 pages (NN/g 18, Apple HIG 5, Material and Android 6, WCAG 2.2, Baymard 5,
LukeW and related 6, Google 4, papers and abstracts 10, summaries 6).

Not read, marked in text: Krug's full book (Third Law and trunk test details from memory); Norman's book text (slip and
mistake subtypes partly from summaries); Fitts 1954 and Hick 1952 originals; Radvansky 2011 original; Miller 1968 and
Card 1991; Doherty and Thadani 1982; Wroblewski's "Web Form Design" book; M3 body size table; Baymard account-creation
article (paywalled); NN/g line-length article (not found).

---

## Checklist: testable items (40)

Format: item | pass test | source

1. Tap targets on phone | every interactive element's hit area is at least 44x44 CSS px (script: getBoundingClientRect plus padding at 390 px width) | Apple HIG 44 pt; M3 48 dp; NN/g 1 cm
2. WCAG target floor | no target under 24x24 CSS px unless a 24 px circle around it touches no other target, or it is an inline text link | WCAG 2.5.8
3. Target spacing | adjacent tap targets under 44 px have at least 8 px (about 2 mm) between hit areas | NN/g touch targets; Apple 12 pt padding
4. Body text size | body copy at least 16 CSS px on phone (iOS default 17 pt); no text under 11 px anywhere (12 px for captions preferred) | Apple HIG; NN/g teens (no small text)
5. Inputs do not zoom | every input, select and textarea font-size at least 16 px so iOS Safari does not zoom on focus | Apple text guidance plus Safari behaviour (inference)
6. Text contrast | normal text at least 4.5:1, text 24 px+ or 18.66 px bold+ at least 3:1, measured on real pixels behind text | WCAG 1.4.3; Apple; Android
7. Non-text contrast | input borders, focus rings, icons that carry meaning, chart lines at least 3:1 against neighbours | WCAG 1.4.11
8. Colour not alone | every error, correct/incorrect state and chart series has an icon, shape or text as well as colour | Apple HIG; NN/g form errors
9. Reflow | at 320 CSS px wide, no horizontal page scroll and nothing cut off (exempt: graphs and tables that need 2D) | WCAG 1.4.10
10. Text spacing | injecting line-height 1.5, paragraph 2em, letter 0.12em, word 0.16em causes no clipping or overlap | WCAG 1.4.12
11. Zoom to 200% | at 200% browser zoom all content and actions still usable | WCAG 1.4.4; Apple 200%
12. Line length | reading text (explanations, passages, articles) max about 75 characters per line, never over 80 (max-width about 70ch) | Baymard; WCAG 1.4.8 (AAA)
13. Keyboard | every action reachable and operable with Tab, Enter, Space, Esc and arrows; no traps | WCAG 2.1.1
14. Focus visible | every focused element shows a visible indicator with at least 3:1 contrast | WCAG 2.4.7, 1.4.11
15. Focus not hidden | tabbing never lands on an element fully hidden under a sticky header, bottom bar or sheet | WCAG 2.4.11
16. Reduced motion | with prefers-reduced-motion on, no slides, zooms, parallax or camera moves; fades only; looping ambient motion stops | Apple Reduce Motion; WCAG 2.3.3
17. Auto motion control | any motion starting by itself and lasting over 5 s alongside content has pause or stop, or stops by 5 s | WCAG 2.2.2
18. Animation length | UI transitions 150 to 400 ms; nothing over 600 ms tied to a tap; frequent actions (answer select) at most 200 ms | M3 duration tokens; Apple brevity
19. Skippable animation | no animation blocks input; celebratory or end-screen sequences can be skipped with one tap | Apple motion ("let people cancel motion")
20. Instant feedback | every tap shows a visible response within 100 ms (pressed state, spinner, change) | Nielsen 0.1 s; INP research
21. Loading feedback | waits over 1 s show progress; over 10 s show percent-done and a cancel | Nielsen response limits
22. Core Web Vitals | field or lab on mid-range phone: LCP at most 2.5 s, INP at most 200 ms, CLS at most 0.1 (75th percentile) | web.dev
23. First load on phone | key page usable within 3 s on throttled 4G; teen-heavy pages treat 3 s as a hard ceiling | Google 2016/2017; NN/g teens (load fast)
24. Visible labels | every field has a visible label above it; no placeholder-only labels | NN/g placeholders; Baymard mobile labels; LukeW/Penzo
25. Required vs optional | every form marks which fields are optional or required | NN/g mobile input checklist
26. Right keyboard | email, number, tel, url fields use matching type/inputmode; no autocorrect or autocapitalize on names and emails | NN/g mobile input checklist
27. Validation timing | errors appear on blur or at full length, never on focus of an empty field; they clear on the keystroke that fixes them | Baymard; Etre/LukeW; NN/g
28. Error messages | each error sits next to its field, says what is wrong and how to fix it in plain words, with icon plus colour | WCAG 3.3.1, 3.3.3; Nielsen #9; NN/g
29. No re-typing | nothing entered earlier in a flow is asked again (prefilled or selectable) | WCAG 3.3.7
30. Sign-in | password managers can fill, paste works in all auth fields, and at least one method needs no memorized secret (passkey, magic link, SSO) | WCAG 3.3.8
31. Field count | sign-up and checkout ask for no field that is not needed now; count fields per flow and justify each (Baymard ideal about 8 for checkout) | Baymard; NN/g "is the field needed"
32. Account timing | browsing and trying a sample does not require an account; account creation is not a surprise wall mid-task | Baymard 18% abandon on forced account
33. Total cost visible | price, tax and any recurring charge visible before the payment step | Baymard (12% could not see total; 40% extra costs)
34. Phone navigation | 4 or 5 or fewer top-level sections shown as a visible labelled tab bar or links, not only behind a hamburger; desktop navigation never hidden | NN/g hamburger study; mobile nav patterns
35. Labelled icons | every navigation icon has a visible text label unless universally known (close, search, back) | NN/g tab bars; clickable elements
36. Thumb reach | the primary action on phone screens sits in the lower half or is full-width at the bottom; destructive actions are not styled primary | LukeW thumbs; Apple buttons
37. Clickable looks clickable | 5-second test: a tester can point to every tappable element and nothing static looks tappable | NN/g clickable elements; Norman signifiers; Krug
38. Escape and undo | every screen has a visible way back or out; destructive or exam-ending actions confirm or allow undo | Nielsen #3, #5; NN/g slips
39. Scannable copy | key point in the first two lines; headings start with the meaningful words; paragraphs at most about 3 sentences; reading level at or below grade 8 (6 for broad pages) measured with a readability script | NN/g how users read, F-pattern, teens
40. Memory load | no screen requires remembering more than about 4 new items from a previous screen (codes, rules, scores) | Cowan 2001; Nielsen #6
41. Strong endings | every session (quiz, exam, daily set) ends on a deliberate end screen with a clear result and next step, not a dead stop | Kahneman 1993 peak-end
42. Honest progress | multi-step flows and practice sets show real progress (step x of y or a bar) that never moves backward unexplained | Kivetz 2006 goal gradient; Nielsen #1
43. Timers | any non-essential time limit can be turned off or extended (warned 20 s ahead); real SAT-timed sections labelled as such | WCAG 2.2.1
44. Drag alternatives | anything done by dragging can also be done with taps | WCAG 2.5.7; NN/g teens (avoid drag-and-drop)
45. No hover-only | no information or action available only on hover | NN/g teens; WCAG 1.4.13
