# One yellow, the guarantee's moving picture, and Reduce motion

For the founder's review, 2027-01-01. Pictures are in dark mode, before on the left and after on the right. Red boxes
on the before mark what changed. Nothing here is live.

## 1. One yellow (`yellow/`)

The button's yellow is `#f9b548` in dark mode and `#e88e1a` in light mode, with the dark ink `#24160a` on it. It is one
shared value (`src/app/brand-buttons.css`), and a test (`src/lib/brand/button.test.ts`) fails if a second one appears.

A page with a button to press: blue and green became cream, warm gray or soft glass, so the button stands out. A page
without one (the four legal pages): yellow took their place.

| Page | Blue or green before | What it did | Now |
| --- | --- | --- | --- |
| Every page | blue ring around a link or field reached by keyboard | shows where you are | cream ring (brown in light mode) |
| Home | Ten small drawings in green, blue and teal | decoration | warm brown and cream |
| Home, questions | blue message and blue send button | the visitor's question; send | soft glass; send is yellow |
| The SAT Program | chosen score in blue | shows the choice | soft glass with a cream line |
| The SAT Program | blue calendar tops, marks and drawings | decoration | brown and cream |
| The guarantee | chosen plan and its column in blue, three places | shows the choice | soft glass with a cream line |
| The guarantee | round blue ticks | list marks | cream ticks |
| The guarantee | blue envelope, blue reply, blue paper and room in the drawings | decoration | warm paper, cream, neutral room |
| Private tutoring, Book a call | chosen day in blue | shows the choice | soft glass with a cream line |
| Pricing | blue shield | small symbol | warm gray |
| Schools, Teach, Reserve | blue progress bar, blue edge on a field | how far you are | cream |
| Teach, About | green ticks, blue-tinted panels | list marks, background | cream ticks, neutral panels |
| For tutors | one blue signpost mark | small symbol | warm gray |
| FAQ | blue send button, blue arrows, blue-tinted rows | send; decoration | send is yellow; arrows cream; rows neutral |
| Payment, Paid | price in yellow on one, in blue on the other | the amount | the page's own text color, since yellow is never used for words |
| Terms, Privacy, Refunds, Cookies | blue numbers, dots, links and panels | decoration | yellow numbers and dots; links in text color; neutral panels |
| Sign in, Sign up | none besides Google's and Microsoft's logos | | no visible change, so no picture |
| Free practice test, Research, College SAT scores, Private tutoring start, Reserve welcome | only the shared keyboard ring | | as in the first row |

Words on every changed piece measure at least 4.5 to 1 against what is really behind them, in both modes, on laptop and
phone. The main button measures 9.7 in dark and 6.9 in light.

### Left alone

- **Colors that mean something:** "On track" in green and its rings, the free-day dot in the calendar, the green
  correction "x = 7", errors.
- **Colors that tell things apart:** the week on Private tutoring, the plans, the partner map, the score chart.
- **Phones as they really look:** the blue message bubbles and the blue email links on Contact and Private tutoring.
- **Our own portal shown in a picture** (laptops, phones, the parent panel). It follows the portal decision below.
- **Drawn things in their own color:** money, people's shirts, the classroom board, gift ribbon, confetti, fireworks.
- **Other companies' logos, photographs, the landscape,** and the sky on the page for a missing address.
- The blue-gray "Your score" row on College SAT scores, and a purple symbol on For tutors that is the portal's own mark.

## 2. The moving picture on the guarantee page (`infographic/`)

Why it seemed not to start: it did begin, but the first scene waited a full second and then eased in very slowly. Each
step then stood for 6.5 seconds. Coming back to it, it did not play again. The Cohort, Private and Pro picture is in one
place only, "How to claim it".

Milliseconds from being half in view (or from the press) to the first movement you can see, measured in a browser:

| | Laptop before | Laptop after | Phone before | Phone after |
| --- | --- | --- | --- | --- |
| Scrolled to, Cohort | 1136 | 199 | 1284 | 228 |
| Scrolled to, Private | 1175 | 223 | 1323 | 200 |
| Scrolled to, Pro | 1193 | 182 | 1341 | 179 |
| Fast scroll | 1247 | 221 | 1193 | 170 |
| Page opened right there | 1642 | 364 | 1322 | 288 |
| Coming back to it | did not replay | 74 | did not replay | 181 |
| Cohort pressed | 1245 | 282 | 1278 | 290 |
| Pro pressed | 1331 | 345 | 1318 | 366 |

Each step now lasts 3.4 seconds.

## 3. Reduce motion (`reduce-motion/`)

What was wrong: there were two switches that did not know about each other, one at the foot of the website and one in the
portal's Settings. Some pieces ignored the switch, some were paused where they stood, and a change of the device's own
setting was missed until the page was opened again. Now it is one choice and every piece hears it at once.

The films are slowed down. Before, with the website's button he carried on, and with the portal's switch he jumped to
the middle of a feeling.

### Every animation and its resting position

| What moves | Where | At rest |
| --- | --- | --- |
| Karman, all sixteen feelings, blink, ears | everywhere he is drawn | everyday face, eyes open, ears up |
| The other animals, their waddle and blink | Rewards, chat, endings | everyday face, eyes open, standing straight |
| Karman's film | student's Homework | the still picture, eyes open |
| Karman eating a cookie | cookie notice | eyes open, whole cookie |
| The ten small drawings | Home, About | finished |
| Guarantee stamp, cards, scissors, money | Home | stamped, cards in place, drawing whole |
| The claim picture | The guarantee | the chosen step, finished, and it stays there |
| Class films, hand, graph | website screens | work written, hand up, line drawn |
| Messages one after another | Home, Private tutoring, Contact | all shown; can be scrolled |
| Receipts list | Home | stays on the chosen student |
| Tutors' arc and moon | Home | an even arc; one face, fully up |
| College logos floating | Home | in their rows |
| Beacon fire, birds over the page | Home | still; out of the way |
| Things that slide or fade in | everywhere | in place, fully shown |
| Numbers that count up | scores, coins, pay, program points, results | the final number |
| Light passing over ribbons, badges, buttons, phones | website, pricing | no light |
| Buttons leaning to the pointer, menu marker | website | straight; gone |
| Partner map's flight and tour | Schools | arrived; no tour |
| Snow, letters on the string, lamp glow | Contact | still; hanging straight; lit |
| Photo clips | website | the photo |
| Museum walk | Research | reading view |
| Confetti, fireworks, flying coins | paid, endings, bookings | gone; the coins are in the counter |
| Greeting typed letter by letter, text cursor | Sign in | whole sentence; cursor steady |
| First visit's logo | Home | does not play; the page is there |
| Daily 10 dots and embers, molten light | Homework | dots in line; no embers; steady light |
| Clouds, leaves, flyers over the banner | Homework | still, where they are drawn |
| Icons in the menu and on practice tiles | student portal | as drawn |
| Book and observatory | Library | one finished picture |
| Skill cards turning, shelves, folders | Library, Rewards | flat, one card in front |
| Exam scenes, class sea, photo weather | exams, school, Schedule | one finished picture |
| Mystery box shaking, rays, sparks | Rewards | box still and closed, or open with its prize |
| Streak flame | Homework, Progress | one steady flame |
| Join button breathing | Schedule | normal size |
| Ring around the newest score | Progress | open and faint |
| Sand clock | quiz endings | part run, still |
| Carrying the quiz away to its ending | quiz | the ending is simply there |
| Ink gliding into a clean shape | quiz pencil | the clean shape |
| Panels, sheets, menus | everywhere | fully open or fully closed |
| Waiting marks (spinner, dots, gray shapes) | everywhere | still but visible, with their words |
| Live places behind the portals | portals, quiz | one still view |
| Countdowns and clocks | everywhere | keep counting: they are information |

Checked in a browser: on 16 website pages, in every screenful, the button was pressed at different moments. Nothing was
left moving except the countdown and the text cursor, and everything ran again when it was taken back. The student
portal's pages and the quiz were checked the same way. Tests press it at several moments of each kind, mid-blink too.

### With the landscape

The Karman in the lake at the foot of the website belongs to the landscape. He is repaired on `claude/landscape-real`:
he finishes his blink, and rests with his eyes open. Joined with this branch and built on January 1, by
a hand-moved clock: the switch was pressed in the very picture in which his eyes were shut, with the button, with the
device's setting and from another tab. Each time his eyes were open within 0.3 seconds, the page and the landscape came
to rest together and did not change by one dot after, and both moved again when it was taken back.

## 4. Portals, quiz and calculator: not changed, for a later decision (`portals-later/`)

Real questions are covered in the pictures.

| Where | Blue and green there now | What it does |
| --- | --- | --- |
| Quiz (`quiz.jpg`) | bright blue circle on the chosen answer | shows the choice |
| Calculator (`calculator.jpg`) | blue on the open tool, the line being typed and the chosen answer; teal and orange curves | the first three show a choice; the curves tell things apart |
| Quiz, after an answer | green for right | meaning: keep |
| Homework (`student.jpg`) | purple Challenge, blue practice rows, green done marks | kind of work; meaning |
| Library (`library.jpg`, `skills.jpg`) | blue-gray unstarted cards | level of the card |
| Progress (`progress.jpg`) | green score line once there are scores | meaning: going up |
| Rewards (`rewards.jpg`) | green gift box, blue Platinum card | decoration; level |
| School (`school.jpg`) | blue homework squares | kind of work |
| Tutor and parent (`tutor.jpg`, `parent.jpg`) | small blue in the chat symbol; green when on track | symbol; meaning |
| Admin | the same menu symbols and green done marks; no picture, it shows people's names | symbol; meaning |

The ones that only show a choice, in the quiz and calculator, are where yellow or soft glass could replace blue.

## 5. Joining with the other branches

Tried on January 1 without changing them. Branches not named here join by themselves, or clash with `main` already for
reasons of their own.

One rule settles most: **keep their change, and ask the one switch.** That is `prefersStill()` or `glide()` from
`src/lib/painting/motion.ts`, in place of a question to the device. `motion-asked.test.ts` fails where one is left.

| Branch | File | What to keep |
| --- | --- | --- |
| `claude/landscape-real` | `home/Flock.tsx` | theirs, without its own `still`; import `prefersStill as still` |
| `claude/landscape-real`, `claude/footer-smooth` | `home/WayFire.tsx` | theirs, with `prefersStill()` for `still()`, and without `ks`, `calm`, `still` |
| `claude/wave1-website` | `styles/home.css` | this branch's ring color |
| `claude/wave1-website` | `ShellBehaviour.tsx` | both: this branch's `alive` block, then their `__kpAwake` lines |
| `claude/wave1-website` | `lib/gallery/boot.ts` | this branch's question, their `dataset.walking` |
| `claude/wave1-website` | `ScoreWheel.tsx`, `ReplayConsentBanner.tsx` | theirs, with `glide()` and `prefersStill()` |
| `claude/wave1-student` | `HeroKarman.tsx` | `!here \|\| still \|\| slowLine()`, and import both |
| `claude/wave1-quiz` | `ExamEnding.tsx` | this branch's `onStill` part with their `[target, play]` |
| `claude/wave1-quiz` | `QuizAlert.tsx`, imports only | both |
| `claude/wave1-tutors` | `Schedule.tsx`, `StatusPage.tsx` | theirs, with `glide()` |
| `claude/wave1-tutors` | `ScheduleBits.tsx` | both: their `opened`, this branch's `still` |
| `claude/museum-figures-2` | `Gallery.tsx`, `lib/gallery/boot.ts` and its test | theirs, with `prefersStill()` and `PREFERS_STILL_JS` inside |
| `claude/private-calls` | `SlotPicker.tsx`, imports | theirs, with `glide` |
| `claude/gaps-promises` | `guarantee.css`, `scenes.tsx` | their words, this branch's colors and times |

`claude/wave1-quiz` also has a test that replaces `motion.ts` with `prefersStill` alone: it needs `onStill` too.
`claude/wave1-tutors` adds `SentStatus.tsx`, which asks the device alone: use `glide()`.

`claude/launch-levels`, an old branch, clashes in `ShellBehaviour.tsx`: keep both.

Color and the moving picture alone clash only on that one focus ring and in `claude/gaps-promises`.

Taken alone onto `main`: the color and Reduce motion commits go on as they are. The moving picture's commit, without the
color one, clashes in `deal/guarantee/scenes.tsx`, where both touch the same drawing: take its `--at` times and keep the
old colors.
