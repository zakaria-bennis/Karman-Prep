# Portal rebuild: where it stands (2026-11-14)

> **2026-12-09:** the public site's live landscape (`SiteFlight`, `/dev/world`) is replaced by the filmed
> descent (`src/components/footage/`, PR 469). Behind the portals, the quizzes and the exams the film was
> tried the same day and taken out again at the founder's word: they keep the live landscape
> (`src/lib/flight/`, `PortalFlight`) described below.

Read this before any work on the student or parent portal. The founder's answers, in his words and in
order, are in the memory note `project_student_portal_spec.md`; this page is the short version plus the
state of the work.

## The decision

The existing student portal was made in one night and the founder calls it "a stupidly early alpha". Its
look, background and layout are to be ignored. The portal is rebuilt from scratch, **one thing at a time,
each approved before the next**: the background, then the sidebar, then each screen's layout. No sets of
options: one blank canvas, built up slowly. The student portal comes first, then the parent portal (he
wants to be asked about every parent feature before it is designed).

He rejected, on 2026-11-14: three welcome-after-payment mockups (`/dev/welcome`) and three Library layouts
(`/dev/portal`). Both lacked the coherence of Canvas, Khan Academy and Duolingo, and the painted backdrop
was "absolutely ass". Do not revive either. Their code is deleted from the portal branch, and their draft
PR 297 is closed unmerged.

## Step 1, the background: in progress

Branch `claude/portal-world`, draft PR 302. Blank page: `/dev/world` (dev only).

The portal's background is the live, lit landscape of the home page (`src/lib/flight/`), flown as an
**endless world** (founder, 2026-11-14, evening: "auto-generated ... endless and forever", like flying over
a Minecraft world in creative mode, at least twenty lands that blend into each other).

How it is built:

- `src/lib/flight/world.ts` holds the lands. **Each land is one row of numbers** (height, valley width,
  water, trees, colours, villages, reef, ice, mist). There are 21. The route is cut into stretches of one
  land each, in a fixed shuffle where every land comes round before any repeats; the end of each stretch
  slides into the next. A new land is a new row.
- `src/lib/flight/world-glsl.ts` is the shader code only the world uses. It reads the lands from a small
  table of the route just ahead. `shader.ts` compiles with or without it (`#define WORLD`), so the home
  page's shader is unchanged in what it draws.
- **Day and night (founder's rule):** light mode opens at dawn and is full day 20 minutes later; dark mode
  opens late in the sunset and is full night 20 minutes later. He said "dusk" for light mode; dawn was
  assumed. The tab remembers when its sky started and how far it has flown.
- **Speed:** slow drift (`DRIFT`), a new land about every two minutes.
- Weather is a setting (`sky`), not yet fed by the visitor's real weather.

`/dev/world` is now a demo (founder, 2026-11-15: "a full demo preview"): a bar at the bottom names the
land under the camera and has Next land, Fast tour (12 times faster), Stay here, the sky (Live, Dawn,
Day, Sunset, Night) and the weather. The address still takes `?land=reef`, `?z=40`, `?sky=0.5`,
`?night=1`, `?wx=cloudy|rain|mist|snow`, `?speed=12`, and `?bar=0` hides the bar. In the console,
`__world({land, from, settled, speed})` changes these without a reload and `__where()` says how far the
camera has flown. A 90 second film of it (day, sunset, night) is at `prototypes/portals/world-demo.mp4`
(not committed; made frame by frame with `__world` and `__flight`, then ffmpeg).

What he said on seeing the first lands: he likes the overall landscape; it looks **plastic**, the art
style is not coherent, details do not make sense up close; shading and reflections should be more real
but still Ghibli. A first pass answered that (light in soft painted steps, violet shade, colour that
wanders, softer light on leaves, water that mirrors the real shore, wind patches). No verdict yet.

**The mood he wants (founder, 2026-11-15):** "a more calming mystical painted background that the user
travels through with the appropriate lighting and flora and fauna". Not bright storybook. A first mood
pass is in: thicker soft air with a little lilac, mist always lying low, a lower softer sun by day,
calmer greens, lifted darks, flowers that glow faintly at night. First fauna is in: herds (sheep, deer,
dark horses) grazing and drifting in meadow lands, swans with wakes near shores, shoals of fish under
shallow water (some gold in clear water), rings where fish rise. Not yet looked at by night or in motion.

He then asked for "both and more mystical" (keep going, and push the mystical side). Added: shafts of
light fanning from the sun, glowing dust over the whole picture, a sky that keeps a little dusk (peach
and lilac low, violet-blue overhead), a few pale "spirit lights" that rise and sway from dusk through the
night, rare silver-leaved spirit trees that shine at night, a sea that glows blue where it breaks on the
shore at night, and flowers grown as fields in rows with green lanes (flower fields, lavender). Looked at
in stills by day, dawn, sunset and night; not in motion and not on a phone. No verdict yet.

Known faults and gaps:

- **Trees** are now real shapes near the camera (pines, round crowns, bamboo), in groves with clearings,
  lit as soft masses with a warm top, and the camera flies lower with trees and houses about 1.6 times
  bigger (he said from a bird's-eye view the trees "look like grass"). Round crowns close to the camera
  still look a little like eggs. No verdict yet on this version.
- He asked to base the look on existing painted landscapes instead of from scratch. Research so far:
  Ghibli backgrounds are poster colour (opaque, laid in few confident tones, skies on wet paper for soft
  cloud edges); real-time "Ghibli" foliage is lit as one soft ball per crown with a gradient, a shaded
  foot and a lit top. Studio Ghibli's free official stills are for personal, non-commercial use: fine to
  study for palette, never to ship. He has not yet named the paintings to match.
- **Speed, measured 2026-11-15 on this Mac (M2 Pro, Chrome with its graphics card):** the world is on
  screen about 1 second after the page opens on desktop and under half a second at phone size; the shader
  itself is ready in about half a second, and the engine was drawing above its starting sharpness, so
  frames are quick here. Earlier notes of a 20 to 100 second wait were wrong: Claude's preview pane was
  hidden, and a hidden tab does not draw. **Check pictures with a real browser at full size**, not the
  small preview pane: full size showed roofs and animals drawn in steps, now fixed by closing in on the
  true surface after the ray's last stride. Not measured: a real phone, an old laptop.
- Flat lands (hills, flower fields, savanna, lavender) are plainer than the mountain and sea lands.
  Flowers are blotches, not fields. Rice terraces and canyon walls are rough.
- Not built: animals, fish, more bird kinds, the observatory and other wonders, chimney smoke, real
  weather (a source must be chosen; the privacy policy needs a line his lawyer sees).
- When the shader's distance wraps (every 128 units, over an hour of flying) the view will jump; it needs
  a fade.

## What comes next, in order

1. His verdict on the endless world, then iterate the background until he approves it. Then its life:
   animals crossing the land, birds, fish (he asked for all three).
2. The menu: **second version built 2026-11-15, awaiting his verdict.** Page `/dev/shell` (dev only;
   `?plan=practice|cohort|private`, `?night=1`, `?demo=0`, `?open=1`). He rejected the first version
   (solid cream panels and a big sheet): "I like a more frosted glass design ... not overusing white on
   an app that highlights beauty in nature", no "squared-off boxes", the app should "live in the
   background". His rules from that verdict, which now apply to every portal screen:
   - **Frosted glass, never white panels**, tuned for light and dark. This overrides the older "no
     blurred boxes" line for the portals. Screens will be glass pieces sized to their content.
   - **Custom Karman stickers for every icon**, never a stock icon set (`stickers.tsx`: filled little
     pictures in the fox's colours with a pale die-cut edge).
   - **Spring physics, lifelike, Apple's way** (the `apple-design` skill; Designing Fluid Interfaces).
     He named GSAP and three.js. The menu uses Motion (`framer-motion`, already installed) because its
     springs keep velocity and can be grabbed mid-flight; GSAP and three.js are not installed. He has
     been told and has not answered.
   - **The highlight must never crowd or clip a word.** The lens sits behind the sticker only.
   - **Desktop: a slim rail (72px) that opens to 232px on hover or focus**, and it may hold more than
     five items (what the phone keeps under More: Chat, Rewards, Settings).
   **Third pass, same day, from his notes on the glass version (he likes the frosted effect):**
   - Stickers were "a little too colorful": now cream, sand and plum ink with one soft tint each.
   - Subjects he chose: Library is books standing on a shelf, and one book moves on hover; Class is a
     classroom drawing (a chalkboard), not a computer; Rewards is a trophy; Practice is not a pencil
     (now a target with an arrow, unconfirmed); he disliked the More pebbles (now a satchel,
     unconfirmed); Progress stays a mountain for now ("mountain, an arrow, a graph going up ... later").
   - The rail runs the full height with a margin. He said "on the right side"; it was kept on the left
     and he was asked which he meant.
   - Each row animates on hover when the rail is open (a faint glass follows the pointer; a part of each
     sticker stirs).
   - No light and dark switch at the top right. The profile at the bottom of the rail opens a small
     menu: Settings, Light or Dark, Sign out. Settings is not a row in the rail. The site's floating
     theme button was deleted everywhere on 2026-12-20 (founder).
   - On the phone the lens holds the whole item, picture and word, and is always wider than the word.
   **Fourth pass, same day.** He confirmed the rail stays on the left. Three more rules:
   - The filled sticker pictures did "not look professional enough". The icons are now one custom
     line family (24 grid, 1.6 line, a faint wash of the text colour, one clay accent), still drawn in
     `stickers.tsx`, no library. Awaiting his verdict.
   - **The highlight is glass on glass, never white**: "slightly more frosted glass than the glass
     that sits behind it, almost like the glasses are stacked" (`--lens`, 24% white by day, 11% at night).
   - **Even margins everywhere, measured**: "even margins between the header and the footer, and even
     on the sides ... everything looks equal as you slide around". One inset (`--pad`: 12 in the rail,
     8 in the phone bar) on all four sides; the lens fills its item exactly; brand, rows and profile
     share one height. Measure it in a browser before showing him anything (the check used here read
     each box's distance from its glass on every side).
   On a phone the lens can be dragged along the bar and is thrown to the item its speed carries it to.
   The rail shows only with a mouse and 960px; touch screens keep the bottom bar. Intent and PFD skill
   files are under `~/Library/Application Support/Claude/local-agent-mode-sessions/.../rpm/` (search for
   `skills/intent` and `skills/pfd`). Raised with him, not yet answered: the streak multiplier that
   resets and mystery boxes are patterns Intent flags for under-18s.
3. Each screen's layout, one at a time. **He approved the menu on 2026-11-15** ("Approved, do
   Library").
   - **Library: first version built 2026-11-15, awaiting his verdict.** `Library.tsx` and
     `library.module.css` beside the menu, shown on `/dev/shell` when Library is chosen. Real domains
     and skills from `src/data/curriculum/approved-skill-taxonomy.json`; the levels are stand-ins, no
     student data is read. A top piece of glass holds the section switch (Reading and Writing, Math),
     "9 of 20 skills Proficient" and the key to the squares. Each domain is its own piece of glass:
     its name, one square per skill, then the skills as rows with their level. A phone reads one
     column with the first domain open; a desktop gets two balanced columns, all open. Pressing a
     skill opens "Start skill set" and "Lesson", which lead nowhere until the skill page exists.
     Squares: outline, two washes of the text colour, clay for Proficient. This reads his "four square
     dots" as one square per skill in four states; he has been asked to confirm.
     The open rail lies over the page as thicker glass, and so does the phone bar.
     **Second pass, same day.** He likes the design but not the squares, wants "a nicer color that's
     not blue" (Khan Academy owns blue) and "figures, animations ... not just a wall of text". Now:
     one warm scale everywhere (honey Learning, amber Understanding, green Proficient; `--l1` to `--l3`
     in `library.module.css`); the section is a bar cut by level, whose key carries the counts; each
     domain has a ring with the number Proficient inside; each skill has a three-step meter in place
     of its level word (the word shows when the skill is pressed). Bar, rings and meters draw in as
     the screen arrives. The squares are gone from this screen. **He approved the Library** ("yes"),
     asking for more contrast in the ring: the level colours are now deeper (`#e9b200`, `#d4521f`,
     `#14804a` by day) and each ring sits on a pale disc with clean gaps between its arcs.
   - **Library, third pass (2026-11-15).** He had NOT approved moving on ("I don't even say it's
     ready yet"): do not start the next screen until he says the current one is done. The skill page
     below is parked. What he asked for, and what was built:
     - **Research first, every screen:** Mobbin for education portals, REA for how they are built,
       then Intent, impeccable, Perception-First Design and frontend-design to turn it into the
       screen. Found: Brilliant asks "What do you want to learn first?" with two big subject cards;
       Quizlet and Vocabulary use small progress rings; Duolingo's front page is Lottie files and SVG
       (11 Lottie, 27 SVG seen by REA); Brilliant's is looping WebM clips. None draws live 3D, which
       is where Karman differs. REA only saw their public front pages, not their signed-in portals.
     - **GSAP and three.js are now installed and used** (he asked three times; `gsap`, `three`,
       `@types/three`). Motion (`framer-motion`) still moves the menu.
     - **A hero on first opening the Library** (`LibraryHero.tsx`, `hero.module.css`,
       `SubjectModel.tsx`): two glass doors, Reading and Writing, and Math, each with a live three.js
       object (a book whose pages turn; a faceted solid with two orbiting rings), brought in and
       pressed with GSAP. Pressing a door goes to that section's Library; a "Library" button goes
       back. The section switch is gone: the two sections are separate, as he asked. **Phone and
       desktop are two compositions**: stacked wide doors with words left and object right; tall
       side-by-side doors with the object above and the domains named below.
     - **Fluid, not segmented:** every ring and band is one gradient whose colours run into each other
       (`flow()` in `Library.tsx`), swept in by GSAP.
     Awaiting his verdict.
   - **Library, fourth pass (2026-11-15): three hero demos, gold constellations, 72 skills.** He
     rejected the "rainbow" bands and the first 3D objects ("random BS-looking icons"). Ideas were
     written down first and he chose: heroes 2, 4 and 5, and progress as "one color filling up"
     combined with "the constellation ideas", with "motion, vibrations, animations, and sound, and,
     more importantly, beauty". **Write ideas down and let him pick before building anything big.**
     - Three hero demos were built (book and orrery, split sky, paper and crystal); he chose the
       split sky, described below, and the other two were deleted.
     - **Progress is one colour, gold**, as night sky: each domain has a strip of sky with one star
       per skill joined in order, lines between two Proficient stars light up, rows and stars point
       at each other on hover, and each row has a drop that fills with gold (full shows a star).
     - **Vibration** (`buzz.ts`): a short buzz on choosing. Android only; iPhone browsers ignore it.
       The site makes no sound (founder, 2026-12-07: every sound and the music were removed).
     - **72 skills, a proposal** (`skills72.ts`): 34 Reading and Writing, 38 Math, each with a line on
       what it tests. The approved 39-skill list that the question bank is tagged with
       (`src/data/curriculum/approved-skill-taxonomy.json`) is NOT changed and no question is
       retagged; adopting the 72 is a separate job that needs his go-ahead and a retagging plan.
     Checked: every hero opens, hovers, chooses and reaches a skill on desktop and phone with no
     errors. Not checked: vibration, a real phone's speed, the split-sky drag.
   - **Library hero: APPROVED by the founder on 2026-11-15 ("It's ready").** Do not redesign it. Next is the
     page inside a section (domains, constellations, skills), which he has not yet approved.
   - **Library hero, chosen direction (2026-11-15): the split sky.** Of the three demos he picked the
     sky split on a slant ("a great direction to be moving in"), with the book from the other demo on
     the Reading and Writing half and constellations on the Math half. The other two heroes are
     deleted. His rules for it:
     - **An even half each**, with a slight angle on both phone and desktop. The seam passes through
       the centre; a hover only leans it a tenth of the way.
     - **Reading and Writing: the book, realistic and alive** (`heroes/book.ts`): real print set on
       the pages (a chapter heading, a drop capital, paragraphs, a small figure, page numbers), page
       edges, grained leather, gilt corners, a pencil, a silk ribbon that sways, leaves that curl and
       turn, letters lifting off the page, paper birds, a lantern on a chain. Hovering the half (the
       book or its sign) tilts the book up, riffles the pages, speeds the letters and birds and swings
       the lantern.
     - **Math: a real night sky** (`heroes/splitSky.ts`): a Milky Way with dust lanes, stars in three
       depths that twinkle and wheel slowly, a breathing nebula, shooting stars. **Constellations are
       only straight vectors from star to star, never curves**, each with a glowing core, a halo and
       light running along it, drawn star by star; each star has a core, a halo and four rays that
       shimmer. Figures: a sigma, a right triangle, a cube, a W, rising steps, a kite, an arrowhead.
       Hover surges the vectors and sends a shooting star.
     - **A real transition on choosing**: the chosen sky sweeps across, the camera pushes in, then the
       sky opens like an iris onto the Library's own background (whatever the mode), while the signs
       and the window's rim give way. For Math the constellations linger over the land for a moment.
     - **His second round on it (2026-11-15), all applied:** no pencil and no lantern; only "the
       occasional gliding bird" on the reading side and "the occasional shooting star" at night; the
       glow "way too bright", so constellations are now "very subtle and low-key, but also breathing
       and flowing", "just slightly more prominent than the background stars", about half the size,
       and they move and change shape; the figures are an isosceles triangle, a parallelogram, a
       sideways M and the sum sign (the last two are near twins; he has not said if that is what he
       meant); an observatory with a telescope stands on the ridge; the hills have three wooded
       layers with mist; the signs say "14 of 34 skills Proficient", never "stars lit"; **the more
       skills are Proficient, the more constellations are joined up** (the rest are loose stars);
       and **a sign must never cross the seam**, on phone or desktop.
     - **Third round (2026-11-15), applied:** the observatory "looks like it's floating": it is now
       set into the middle ridge with trees in front of its foot, and is a **glass dome** you can see
       the stars through (frame of struts, a telescope inside, a lit doorway) **with two dishes**
       beside it. **The book stays centred in its half**; the signs were made smaller to fit instead
       (he then asked for the Reading and Writing sign to stay at the foot of its half on a phone, with the book above it and never overlapping).
     Checked on desktop and phone: both halves hover, both choices transition and land in the right
     section, no shader errors. Not checked: a real phone's speed (this is a heavy scene on top of the
     landscape), the drag. Awaiting his verdict.
   - **Library page for each side, rebuilt 2026-11-15, awaiting his verdict.** He asked for it to be
     "very intuitive and easy to use", with figures "equally as utilitarian as they are beautiful".
     No retagging of the bank ("We're not going to retag anything now"). `Library.tsx` now has:
     **Next up** (the skill nearest Proficient, what it tests, and "Start skill set N"; first on a
     phone); **where your skills stand** (one number, one gold line, and the lanes: a dot per skill
     in the lane of its level, which is also the key); a **filter** (All, In progress, Not started,
     Proficient); and each **domain** with small lanes in its head and its skills as rows with
     **three pips, one per skill set** (the rule drawn: 8 questions a set, one level a set) and a
     star at Proficient. The constellation strips were removed from this page as decoration; stars
     stay in the hero. Research: Khan Academy's SAT course via REA (a key at the top, one mark per
     skill, "Up next for you", 127 skills in 14 units), Uxcel and Coursera (a lead card to continue).
   - **Library page, second round (2026-11-15), all applied; awaiting his verdict.** His rules:
     - **No shiny bar.** A **progress ring** instead: colour alone shows roughly how much is not
       started, Learning, Understanding and Proficient (the colours run into each other, never cut),
       and the middle shows the share Proficient **to one decimal** (28.9%).
     - **Skills are rounded squares, never circles.**
     - **Never number skill sets** ("some people won't get it ... they're just skill sets"): the
       button only ever says "Start skill set".
     - **Colour:** one hue in three clear steps (`--p1`, `--p2`, `--p3`). **Dark mode is marigold;
       light mode is deep evergreen**, chosen for contrast on warm glass (he asked for "a better
       color for contrast" and has not yet said if evergreen is it). The hero's reading sign uses
       the same evergreen in light mode.
     - **The three bars and the star sit on one line**, and the star's place is always kept so the
       bars line up down a column.
     - **Text big enough to read easily:** 13, 16 and 20 on these pages.
     - **Library icon:** three books in a row, the last leaning to the left on the others.
     - **Top right is Today:** the Daily 10 and the Challenge question, each with Start until done,
       with their own drawn icons and small fact marks (`practice.tsx`). "Next up" was removed.
     - **Where the modes live:** a "More ways to practise" piece on each side: time trials, endless
       mode, strategy quizzes, full-length exams, plus flashcards and the word game on Reading and
       Writing. He said "word line"; taken as the existing Wordle-style word game. Time trial and
       endless mode also appear on each skill's page.
     - **Flaunt the bank, subtly:** a quiet question count on every skill row, every domain and the
       side as a whole ("almost 11,000" questions, about 150 a skill, some held back for exams).
       The counts shown are stand-ins.
     - **Opening a skill slides over to a second page** focused on that skill (`SkillPage.tsx`):
       what it tests, the three named steps, the rule for the next skill set ("Get 5 right to move
       up to Proficient"), one "Start skill set" button, the lesson, and more practice on the skill.
   - **Library page, third round (2026-11-15), applied; awaiting his verdict.** He keeps evergreen
     for light mode. Further rules:
     - **Short, plain arrivals.** Fades were "way too prolonged": pieces now rise in 0.22s with no
       blur or stagger, and the slide to a skill is quick.
     - **Dark mode is not marigold** (its dim steps looked bronze, "poopy"): it is the same green
       family lit up, brightest for Proficient.
     - **Squarer boxes** on these pages: 16 outside, 10 inside.
     - **Icons have colour and their own movement**, played on hover or focus: the stopwatch hand
       turns, a light runs round the endless loop, the compass needle swings, the flashcards (a
       fan of index cards) fan out and back, Word Line draws its line, the exam sheet's bubbles
       fill, the Daily 10 ring sweeps, the bolt jolts. All centred on their tiles (measured).
     - **"Word Line"** is the word game's name. Its icon is a W drawn as one line through points.
     - **No subtitles on the practice modes**; they sit in one row, not a grid.
     - **Full-length exams** icon is an answer sheet of bubbles (the page looked like Google Docs).
     - **Daily 10** icon is a ring with "10" in it; the **Challenge** bolt has no star.
     - **Filters, in order:** All, Not started, Learning, Understanding, Proficient.
     - **A domain's squares are one row**, furthest along first (he disliked the stacked shape).
     - **The main button has all six states** (`GoButton` in `practice.tsx`): resting, hovered,
       focused, pressed, loading, disabled. It is filled with the progress colour and has an arrow.
     - **The lesson is done, not read** (2026-12-22; `_portal/lesson/`, `src/lib/lessons/`). One idea, then
       the student does it: nine kinds of step (`steps.ts`), one on the screen at a time, the place kept
       after each. A skill's lesson is its grammar rules, its own steps (`play/<id>.ts`) and two questions
       alone (`skills/<id>.ts`). The ten grammar lessons are listed in the Library under Standard English
       Conventions; a rule done in one place is done in the other. See every lesson at `/dev/lessons`.
       The narrated videos were removed the same day, so better ones can be made later.
     - **No rule sentence on the skill page** ("an unnecessary detail").
   - **Fourth round (2026-11-15, 23 notes), applied; awaiting his verdict.** Library pages:
     - **Green is the colour.** The same way round in both modes: **dark for Proficient, light for
       Learning**. Every mark has a thin edge so it stands clear of the glass. Bands and the ring are
       **cut clean where levels meet, no blending**.
     - **Domains first, then skills** (`Library` then `DomainPage` in `Library.tsx`): the side page
       shows the ring, Today, the ways to practise and the four domains as equal bands to compare;
       choosing a domain opens its skills with the filter; choosing a skill opens the skill page.
       The desktop side page fits one screen. **On a phone it is three pages** (Skills, Today,
       Practise) with buttons, not one long scroll.
     - **Start buttons are outlines that fill with green on hover**, with an orb while loading
       (`GoButton`). He asked for Claude's own orb or one from 21st.dev: 21st.dev was searched
       ("ai loader", "Orb Loader" exist, their code is paid) and the orb was drawn here instead.
     - **Icons:** time trials is the home page's racing stopwatch with flames (`WayArt.tsx`, way 5);
       endless is a marigold light running round the sideways 8; the compass has a red north and
       blue south and spins wildly before settling north; full-length exams is a booklet with a
       clock (a proposal); flashcards and Word Line are on both sides. No coins by the Challenge
       question, only the streak with a real flame. The Daily 10 icon is still undecided: ideas
       were put to him.
     - The lesson switch is one pill. The two right-hand boxes on the skill page end level with the
       lesson.
     Hero: it **fills the screen beside the menu** with the word "Library" inside it; shooting stars
     cross the sky; **sixteen kinds of constellation, with more stars each, all over the night**;
     letters fly out of the book glowing and fold into paper doves; a shorter, looser ribbon; many
     small birds in the dusk sky; the telescope is gone, the dome is raised and the dishes redrawn;
     the opening into a side is a plain soft circle, quicker.
   - **Fifth round (2026-11-15, 24 notes), applied; awaiting his verdict.**
     - **Hero is truly full screen**: it covers everything and only the menu lies over it. The seam
       is drawn first, then the two skies open out from it. The **desktop menu sits hard against the
       left edge** so a pointer thrown to the edge opens it.
     - **The book's pages carry the opening of the Odyssey, Book I** (Samuel Butler's 1900
       translation, out of copyright), set small and very faint; every turning leaf shows a
       different page; no figures. It was typed from memory: **check it against a printed Butler
       before it ships.** Letters rise glowing, fold into paper birds and fly off towards the sun;
       none fall back.
     - **Loader:** the `thinking-orbs` npm package (Jakub Antalik, MIT), state "working", shown only
       for the moment a press takes (0.45s in the demo). **Pages must be snappy.**
     - **Start buttons fill from an inner rectangle that grows outward.**
     - **Icons he settled:** Daily 10 is a sun with ten rays; Word Line is six bordered squares that
       hop and step through grey, two yellow, one green and two yellow, three green and one yellow,
       five green, all green; flashcards are a stack of opaque pale yellow index cards that fan out
       to the right and spring back; the compass has a white face, N E S W and notches between;
       endless is the sign itself in marigold paint with a travelling shine and glints; time trials
       keep the watch with redrawn flames; full-length exams are pages with lines of text and a
       turning clock; the bolt is solid and bright.
     - **More ways to practise is a grid of three by two.**
     - **No stars on skills** ("I don't even know if I really like the star idea"): three bars only,
       which glow and shimmer when filled.
     - **The ring cranks its way round**; joins between levels in the ring and in the bands are the
       colour of the edge.
     - **One domain is recommended** ("Start here: the most to gain"): the one with the smallest
       share Proficient.
     - **A compact header:** the page's name sits on the same line as the back pill, smaller.
   - **Sixth round (2026-11-15), applied; awaiting his verdict.** The Odyssey text must be
     **readable from the page and glow** (the "very faint" idea is withdrawn); the book should feel
     like "a book of great wisdom". Paper birds **fly off in every direction and never come back**.
     Choosing Reading and Writing: **the book comes to the middle and closes**, and the page arrives
     as it shuts. The ring opens fast and eases to a stop. **Not started is see-through** (glass
     inside an edge), never grey. **The labels beside the ring are buttons**: each opens every skill
     at that level across the side's domains. The desktop menu has its margin back, with an unseen
     strip at the far left edge that opens it. Flashcards stand upright and fan like a hand of
     cards; endless has no glints; he likes the exam, Word Line and compass icons. He did not like
     the thinking-orbs package's look (it was removed): the loader is now three orbs circling in
     step, drawn here. He points to how Claude's own thinking indicator moves as the model. The
     time-trial flames were redrawn a third time as tapering tongues; still unconfirmed.
   - **Seventh round (2026-11-15), applied; awaiting his verdict.**
     - **A level's list is its own page** (`LevelPage`): the count and the skills grouped by domain,
       with **no share and no filter**, because on one level those say nothing. He caught the earlier
       version showing "100% Proficient" and empty filters.
     - **"Weakest domain"** is the label (not "Start here"), on a second piece of glass stacked on
       the first, with no coloured edge. It is chosen by weight: each skill counts for how far it
       has climbed (0 to 3) and a domain's score is its average climb, so domains of different sizes
       compare fairly; a tie goes to the one with more not started. The method is never shown.
     - **The book closes like a real book**: halves fold together with the pages inside, held apart
       by the spine's width, and only then does it turn its cover to you. Check any 3D exit frame by
       frame; the first version showed pages outside.
     - **Library menu icon**: two upright books and a third leaning on them with its foot on the
       shelf, three colours, nothing clipping. Checked frame by frame through its hover.
     - Learning's green is a little greener. The compass has a real dial of ticks. The time-trial
       flames spring from the whole back half of the watch's rim (he said "right"; the watch races
       right, so they stream off the left: confirm). Numbers sit right beside their level in a
       domain's summary. The line under the ring reads "4,711 total math questions".
     - **A student's default picture is the fox** until they choose their own.
   - **Skill page: first version built 2026-11-15, awaiting his verdict.** `SkillPage.tsx` and
     `skill.module.css`. Pressing a skill in the Library opens it; a small glass button above the name
     goes back to the domain. In his order: the level first (three named steps that fill), then the
     lesson (a video frame marked "Coming this winter", and "Read the lesson"), then "Skill sets"
     (three, with Done and Up next, and one ink button to start the next). All of it is stand-in: no
     lesson, question or student data is read, the buttons lead nowhere, and "three skill sets" is a
     guess he has not confirmed.
4. The 16 characters, their unlock challenges and unlock animations, in the fox's style. The owl must be
   redrawn: he says it looks like a llama.
5. The welcome after payment (a new buyer lands in the portal with nothing special today).
6. The parent portal, after asking him about every feature.

## Rules for the build, from his answers

- **Menu by plan, five at most.** Free, Practice, Pro: Library, Progress, Rewards, More (Practice was
  dropped on 2026-11-15). Cohort:
  Homework, Library, Class, Progress, More. Private 10 and 20: Homework, Library, Schedule, Progress, More.
  More holds settings, account and upgrade (and Rewards and Chat on the taught plans).
- **Landing.** Practice and Pro land on the Library with a small progress overview. Cohort and Private land
  on Homework.
- **Mastery levels:** Not Started, Learning, Understanding, Proficient. **Rule (founder, 2026-11-15):** every skill starts at
  Not Started and moves up one level at a time; a skill set is 8 questions; so Proficient takes at least
  three skill sets, 24 questions. The skill page's three skill sets match this. Within a set: 3 right
  moves it up to Learning, 4 to Understanding, 5 to Proficient. A set must be finished in full to move a
  skill up or down. **The 72 skills are settled** (`src/app/dev/shell/skills72.ts`); the question bank is
  still tagged with the approved 39 and has not been retagged. A skill drops when missed later.
  Skipping the Daily 10 drops 1 to 3 skills at most. The code still has the old five names.
- **Library:** two sections, four domains each, then skills. Mastery shows as squares, already designed.
- **Homework (from Canvas): the to-do list.** Grouped by Reading and Writing, Math and full-length exams.
  Done work leaves; overdue stays about a week marked Missing, then closes. No grades.
- **Say "full-length exams".** The diagnostic is dropped; cohort students take the "cohort placement test".
- **Locks.** Only Free shows locked items. A locked thing says "Upgrade" when pressed.
- **Coherence, measured from Khan Academy, Duolingo and Canvas:** one font and two weights; three or four
  text sizes carry over 90% of the text; one corner radius for controls and at most one more for panels;
  one height for every button and field; one action colour on two or three greys, with red, green and gold
  only for states; spacing in steps of 8. The rejected mockups broke most of these.

## Loose ends from the same day (not portal work)

- **PR 296 is open and not merged:** the fix for the return address after paying behind a proxy, and the
  sign-in pills reading "Continue with Google, Apple, Microsoft" in that order. It needs his go-ahead.
- **Live today:** our own payment page (Link first), pay first then account, the home page no longer
  redirecting signed-in visitors, and the header's profile menu.
- **Stripe:** the site still runs on test keys. The live account has the seven prices and both site
  domains, but no webhook, and its keys are not in the site. See `docs/launch-checklist.md`.
- **Test copy:** `/Users/zakariabennis/Karman-Prep-wt/forms-walk` on port 3400 (launch entry `forms-walk`),
  local database, signed in as the stand-in student `dev_seed_student_free`
  (`DEV_IMPERSONATE_CLERK_ID` in its `.env.local`). It is not a branch: files are copied into it by hand.
- **A temporary Cloudflare tunnel** to the test copy may still be running, and its address is on Stripe's
  payment method domain list (live and test). Both can go.

## Library, eighth round (2026-11-15)

His rules from this round:

- **Time trials icon.** He likes the flame look. Flames always come off the left side of the clock. The
  clock is always optically centred in its box. Wind lines show it flying fast to the right.
- **Opening the Library** (first open, reload, going back) must feel like one quick, joined-up move. The
  seam, the reveal, the book and the signs now arrive together in about half a second.
- **Library icon:** no book may ever clip into another. Checked frame by frame through the hover.
- **Words on the book's pages:** slightly darker, with a warm glow.
- **Frost:** a little less by default (70% of the first setting). The demo bar has a Frost dial, 0% to
  160%, remembered on his computer (`kp-frost`). It sets `--frost-k` on the shell; every blur multiplies
  by it. When he settles on a number, make it the default and remove the dial.
- He said after this round he is ready to move to the next page. Ask which one; do not pick for him.
- **Time trials fire, redrawn (same day).** He sent two references: a stopwatch with one body of flame
  wrapped round its rim, and a photo of real, see-through fire. Rule: every flame touches the clock's
  circumference; none may sit apart. The fire is now one shape that starts behind the watch and streams
  left, in five see-through layers from deep red to pale gold. He said that is all for the Library for
  now.
- **Last Library changes (same day).** Each of the six "More ways to practise" buttons fills its whole
  third of the row, so most of the 3x2 is clickable. Time trials is only a clock at rest; the fire and
  the wind start on hover (or keyboard focus). The fire leans to the upper left, more on the top half
  than the bottom, as if the clock were falling down and to the right. On a phone there is no hover, so
  the fire shows only while the button is pressed or focused.

## Practice is dropped (founder, 2026-11-15)

A first Practice section was built and then removed the same day. His reason: "everything that practice
would be doing is exactly what library already does, but better, because it's all centralized." The
menu for Free, Practice and Pro is now Library, Progress, Rewards, More. Do not rebuild it. The ways to
practise stay in the Library. Next is Progress, planned with him by questions before anything is built.
His opening brief for Progress: overall preparation for the SAT; an analytics view of the work, time
and effort put in; a highlight of where the student is weak; and a history of past questions and
mistakes, "like a mistake log".

## Progress: planned by questions, step 1 built (2026-11-15), awaiting his verdict

His full answers are in the memory note `project_progress_spec.md`; read it before any Progress work.
Build order agreed with him, one step at a time, each shown before the next:
1. Predicted score and its graph. **Built.**
2. The six stats (questions answered, time invested, days practiced, accuracy, skills proficient, exams
   taken; all time by default, switch to 7 and 30 days), a one-month calendar shaded by how much was
   done with a day you can open, and a streak of days (a day counts only if the Daily 10 was done).
3. The three weakest skills, each with "Start skill set"; pacing as its own piece.
4. History on its own page behind a link: sessions, then one session's questions, filtered all,
   correct or missed (never "incorrect"). Bookmarks live here; a flagged row carries a flag icon.
5. The new-student page: the Daily 10 first.
6. The phone: no scrolling except in History. It need not be four pages if everything fits.

**Step 1** (`Progress.tsx`, `progress.module.css`, shown on `/dev/shell` under Progress): one centered
piece of glass. The total in the title serif, the largest thing on the page; "Up 140 since September
27"; Reading and Writing and Math smaller inside it; the countdown in the corner, only when a test date
is set. One line over time with full-length exams marked as rounded squares at their real scores.
Both axes fit the student (`dayMarks`, `scoreMarks`): days, then weeks, then months along the bottom;
steps of 20, 50, 100 or 200 up the side. Pointing at, dragging along or arrowing through the line turns
the score above it into that day's (total and both sections); a first version used a floating pop-up,
which covered the section scores and was removed. With fewer than two exams the same place says "Take
two full-length exams to see your predicted score". The demo bar has four made-up students (6 days, 3
weeks, 9 weeks, 7 months) to show the scaling. All numbers are stand-ins. Not built: the Free plan's
wording (the score comes with Practice or Pro), accommodations, changing the test date.

**Progress step 1, second round (2026-11-15), applied; awaiting his verdict.** He wants it to read
like a stock ("really addictive"):
- **Sections are buttons.** Pressing Reading and Writing or Math swaps the graph and the large number
  to that section; a Total button appears as the way back.
- **A ticker under the number:** a signed change over the chosen span ("+150 since September 27",
  "−30 in the last 7 days"), green up, red down.
- **Spans:** 7 days, 2 weeks, 1 month, 3 months, 6 months, all time (short labels on a phone). A span
  longer than the student's prediction history is greyed out.
- **Red when it fell.** The line, the fading fill under it and the exam points turn red when the score
  dropped over the span shown. He likes the fill that starts strong and fades out: keep it.
- **Exam points are circles with a ring breathing out**, the size of the old square. No squares here.
- **No key under the graph.**
- He asked to have the page opened for him: he does not know how to open localhost. Open the browser
  pane on `/dev/shell` for him whenever there is something to look at.
- **The ticker is not a sentence** (he sent two stock-app examples: "+29.60 past 5 days", "−7.23
  today"). A signed number and its span in one size, one weight and one color: "+150 all time",
  "−30 past 7 days", "+90 past month". Green up, red down. While a day is pointed at it reads
  "+80 since Sep 27".
- **Third round on the score (same day), applied:**
  - **Exam points are small**, with no white edge; the breathing ring stays. **The point being looked
    at is gray.**
  - **No empty stretch of graph.** Once the second exam is taken, the line runs from the first exam
    (the starting point) to today, with texture between exams from practice. The graph starts at the
    first exam, never before it.
  - **Spans appear as the student studies longer**: 7 days, 2 weeks, 1 month, 3 months, 6 months,
    1 year, all time. One is shown only once the history is that long; nothing is greyed out.
  - **Touch:** a finger dragged along the line keeps hold of it even if it strays off the graph;
    lifting returns to today. Vertical swipes still scroll the page.
- **Passing an exam on the line names it by number**: "Full-length exam 3", not its score (Practice
  has 1 to 5, Pro 1 to 20). The line it appears on is always kept, empty or not, so sliding across an
  exam never shifts the sections, the spans or the graph. **Anything that appears on hover must have
  its place reserved: nothing below may move.**

**Progress step 2 built (2026-11-16), awaiting his verdict.** He approved step 1 ("Yes, next step").
Files are now split: `progressData.ts` (the made-up students, the score line, a log of every day),
`ProgressScore.tsx` (step 1), `ProgressActivity.tsx` and `progressActivity.module.css` (step 2),
`Progress.tsx` (the page).
- **Layout.** On a wide desktop the score stands in the middle with the numbers at its left and the
  calendar at its right, all on one screen. Between 960 and 1199 wide the score is on top and the
  other two sit under it (this one scrolls). On a phone each piece is its own page with buttons
  (Score, Activity, Calendar) and none scrolls.
- **Six numbers:** accuracy (leading, with today's percent and a small line), questions answered,
  time invested, days practiced, skills Proficient, exams taken. A switch: 7 days, 30 days, all time
  (all time first shown). On 7 or 30 days each number carries a ticker against the span before,
  green up and red down; the place of every ticker is kept, so switching moves nothing.
- **Calendar:** one month at a time with arrows; each day a rounded square shaded in four steps of
  the green by questions done; today is ringed; pressing a day shows its questions, time, accuracy,
  Daily 10 and any exam in a box of fixed height. The streak counts days in a row with the Daily 10.
- The countdown is now one quiet line above the score at every width.
- Stand-ins: the whole daily log (`activity()`), the skills count, time. Not built: real idle-time
  tracking (his rule: only active time counts, mouse jigglers must not inflate it).

**Progress step 2, second round (2026-11-16), applied; awaiting his verdict.**
- **Seven numbers, in his order:** time invested, questions answered, skills Proficient, exams taken,
  pacing (added: "we should be tracking the pacing as well"), accuracy, days practiced. Accuracy is not
  the lead.
- **Each number is kept like a stock** (`progressStats.ts`): what it stands at now, a ticker of how
  far it moved over 7 or 30 days (none for all time), and a small line with a fading fill. Values are
  set in the serif of the predicted score. Green is for the better, red for the worse; for pacing,
  faster is better.
- **Each number is a button that opens its own page** (`ProgressStat.tsx`, his call left to me): the
  score piece again for that number, with the spans and the full stock line (`ProgressGraph.tsx`, now
  shared). Pacing's page states the SAT's 1:22 a question (standard time).
- **Calendar marks never overlap a neighbor:** today is a small bar under its date; the pressed day is
  a ring drawn inside its own square. No scaling.
- **The month's name is a button** that opens a list of every month the student has been here.
- **Full width:** the three pieces share the whole width of the page (1 : 1.9 : 1), like the Library's.
  He said "matches the horizontal space of that first top tab"; this is my reading, to confirm.
- The line explaining the colored numbers is gone ("reads as clutter").

**Progress step 2, third round (2026-11-16), applied; awaiting his verdict.**
- **A line that fell is red, always**, pacing included ("if there's a downward trend, it shouldn't be
  in green"). Color follows the direction of the line, not whether the change is good. For pacing this
  means getting faster shows red; he was told and can reverse it.
- **Calendar redrawn:** no outlines; a day with practice is a filled rounded square (four greens), a
  day without is the faintest glass, a day outside the student's time is only its number. Squares are
  as wide as their columns, so three-letter weekday names sit exactly over the dates (the old squares
  were capped at 44px and drifted left on wide screens). A line under the month says "15 of 15 days
  practiced". A Today button appears when away from today. Today is a dot under its date.
- **Day card:** the date and the streak share the first line; then that day's questions, time and
  accuracy as three numbers in the serif. "Daily 10" is no longer written there; a full-length exam
  still is. "A day counts when you finish the Daily 10" is removed.
- **Countdown is a badge** lying over the top right corner of the score piece; it takes no line.
- The score piece is now a column whose graph takes any spare height, so nothing else stretches.
- **Each number's page: he wants more creative, useful pages** than a bigger graph. Ideas were put to
  him for all seven; nothing more is built until he picks.

**Progress: the page behind each number, built (2026-11-16), awaiting his verdict.** He said "execute
on all those ideas". Every one is two panes across the whole page, the same width as the Library's
("the distance from the menu bar to the border on the other edge of the screen"): the stock piece at
the left (`ProgressStat.tsx`), the breakdown at the right for the same span (`ProgressDetails.tsx`,
stand-in figures in `progressBreakdowns.ts`). On a phone they are two pages, Trend and Breakdown.
- **Time invested:** by section, then by domain. His rules: domains, not skills, and never by kind of
  work (no "time on the Daily 10"). Also the days of the week it went on, and the average day.
- **Questions answered:** by domain and by kind of work, each band cut into right and missed; the
  hardest level met.
- **Skills Proficient:** the Library's rings for both sides; skills gained in the span and any that
  slipped. A skill pressed here opens on its own page in the Library (`onSkill` in `page.tsx`).
- **Exams taken:** each exam with its total, sections, date and change from the one before; the exams
  left in the plan as slots; a button to start the next.
- **Pacing (his design):** split into Overall, Reading and Writing and Math. **A dashed goal line
  across the graph**: the pace the real SAT allows (1:22 overall, 1:11 Reading and Writing, 1:35
  Math), multiplied by the student's extra time, so it sits higher at 1.5x or 2x. A line under the
  ticker says how far over or under the goal the student is. The demo bar has Standard, 1.5x and 2x
  time on this page until Settings holds accommodations. Also pace on right against missed answers,
  and the slowest skills.
- **Accuracy:** by domain, by difficulty level (1 to 7), and the three skills missed most.
- **Days practiced:** the last year as a grid of small squares, the streak now and the longest, the
  strongest weekday.
- Not done: the Breakdown page on a phone scrolls for four of the seven (60 to 240 pixels); History
  links wait for the History page; every breakdown figure is a stand-in.

**Pages behind the numbers, second round (2026-11-16), applied; awaiting his verdict.** His rules:
- **A title is one or two words.** "The days it went on" is "not a title". Now: By domain, By weekday,
  By mode, Sections, Gained, Slipped, Exams, By outcome, Slowest skills, By difficulty, Missed most,
  Past year, Streaks. **No subtitle unless it is needed** (the domain under each skill name and the
  line restating the pacing goal are gone).
- **A figure must be readable at once, with nothing to work out.** The bands filled against the
  largest domain were "unreasonable and illogical", and a band whose length meant one thing and whose
  cut meant another made him "think a lot". Now: time is each section's whole as one band cut into
  its four domains, with the domains keyed under it; questions and accuracy are a small table with
  column heads (Answered, Right), where Right is a band out of 100% beside its percent.
- **"All time" is not offered for a count that only adds up** (time invested, questions answered,
  skills Proficient, exams taken): there it is only the number again. Those open on the longest span
  the student has. Pacing, accuracy and days practiced keep it.

**Pages behind the numbers, third round (2026-11-16), applied; awaiting his verdict.**
- **A bug he caught:** the span picker sat "inside the trend". When a number reached a ceiling that
  is not a round step (72 of 72 skills), the top mark of the graph stopped short of it and the line
  was drawn up out of the graph, through the picker. `niceMarks` now always ends on a mark at or
  above the highest value, and the line and its fill are clipped to the plot. Check a graph with a
  student at the ceiling, not only the 9-week one.
- **Skills Proficient:** "Recent gains" and "Recent slips" replace Gained and Slipped. Together they
  are the eight to ten latest changes of level, up or down; every level counts, not only Proficient.
  Each row shows the Library's three bars and the level the skill is at now.
- **The right-hand panes end level with the trend**, always: the last pane takes the height left
  over and stays empty there ("if there's not enough recents, just keep it as empty space").
- **Questions answered:** each band is everything answered, green for right and red for missed. No
  heading over the bands.
- **Accuracy:** no bars at all; By domain and By difficulty are plain percents.
- **Exams taken has no trend** ("there doesn't need to be a trend for the full-length exams"): its
  page is the list alone, across the whole page.

**Pages behind the numbers, fourth round (2026-11-16), applied; awaiting his verdict.**
- **Six numbers now, not seven:** time invested, questions answered, skills Proficient, exams taken,
  pacing, days practiced. **Accuracy has no tile and no page of its own.** It lives inside Questions
  answered: a second button there swaps the number and the line to accuracy, By domain already shows
  the share right, and Missed most moved there.
- **Students never see anything by difficulty level**, "even though it's data that we collect". By
  difficulty and "hardest level" are deleted. Do not show level 1 to 7 to a student anywhere.
- **Exams taken has no line** on the main page either (its place in the row stays, empty).
- **Slowest skills is the ten slowest**, not three.
- **The big value is centered on the pane**; small words after it ("per question", "of 72") hang
  beside it without shifting it.
- **Escape goes back to Progress** from any number's page.
- **Days practiced:** its right-hand panes keep their own height; they do not stretch to the trend.
- **Phone: no scrolling.** A number's page has a button for the trend and one for each pane (up to
  four), and every one fits the screen. Measured: none scrolls.

**Progress step 3 built (2026-11-16), awaiting his verdict.** He closed step 2 with two last changes
and said to move on.
- **Days practiced grid grows with the student:** "Past 100 days" until they pass 100 days, then
  "Past 200 days", then "Past year" (`daysShown` in `progressBreakdowns.ts`).
- **Exams taken is the last of the six numbers** on the left.
- **Step 3, the three weakest skills** (`Weakest` in `ProgressActivity.tsx`): one row under the
  three panes, titled "Weakest skills". Each skill has its name (which opens it in the Library), why
  it is here ("38% right"), and a "Start skill set" button. A student with under two weeks or under
  150 questions gets three not-started skills, marked "Not started". Weakness is skills only; pacing
  is its own number. On a phone it is a fourth page, Skills. The choice of skills is a stand-in: his
  rule is least practice and exposure combined with accuracy.
- Next: step 4, History on its own page behind a link (sessions, then one session's questions, with
  all, correct and missed; bookmarks; a flag icon on flagged rows). Then the new-student page.

**Progress, round after step 3 (2026-11-16), applied; awaiting his verdict.**
- **The Weakest skills pane is removed** ("I don't need that pane"). Do not rebuild it. Step 3 of the
  plan is closed without it; the weakest skills still appear as "Missed most" inside Questions
  answered.
- **Exams taken is a plain list:** exam, date, pace per question, score. No bar, no sections, no
  change, no Start button. Each row is ready to open that exam's breakdown once that page exists.
- **One time setting for the whole Progress page.** The score and the numbers show the same bar and
  choosing a span on either sets both (`span` in `Progress.tsx`). **"Today" is a new first span**
  (1D), so a 7-month student has seven: Today, 7 days, 2 weeks, 1 month, 3 months, 6 months, all time.
  Both bars use the short names (1D, 7D, 2W, 1M, 3M, 6M, All) so seven fit their panes.
- He looks at Progress in a window between 960 and 1199 wide, where the score is on top, the numbers
  at the bottom left and the calendar at the bottom right. Check that layout as well as 1440.
- Next: step 4, History.

**Progress: phone pass (2026-11-16), applied; awaiting his verdict.** He asked for "a lot of mobile
checks": no spillage, no overlaps, as good to look at on a phone as on desktop.
- **Span names are short everywhere** (1D, 7D, 2W, 1M, 3M, 6M, 1Y, All). He liked seven fitting in
  one pill; the full names overflowed on Pacing and Days practiced, which offer All time.
- **The Frost slider is gone.** The glass is fixed at 70% (`--frost-k` in `shell.module.css`).
- **An audit script, `scripts/dev/progress-phone-audit.cjs`**, walks every Progress screen for two
  students on phones 360, 390 and 430 wide (180 screens) and reports text that spills from its pane,
  is cut off, overlaps other text, or makes the page scroll. It found 34 bad screens; all are fixed
  and it now reports none. Run it after any change to Progress. The same check passed on 42 desktop
  screens at 1100, 1440 and 1728 wide.
- What it found and what changed on a phone: the small words after a value ("per question") ran off
  the pane, so they sit under the value; the section buttons wrapped to two rows, so they share one
  row with the name over the value; the exams list wrapped each name over four lines and scrolled,
  so each exam is two lines; a short phone (740 tall) scrolled, so the graph and the big number are
  lower there; side labels on a low graph collided, so only those with room are written; the pacing
  goal's name sat on the line, so it moves to the end of the graph where the line is farther away.

**Progress: pacing drawn faster-side-up; the Mistake Log; the SAT badge (2026-11-16); awaiting his verdict.**
- **Pacing's graph is upside down on purpose** (his words: "It makes good progress look bad, so I'd
  rather just not have it go red if things are actually getting better"). Faster is at the top, so a
  student getting faster sees a line that rises and is green; getting slower falls and is red. The
  same holds for the small line on the Pacing number. When the goal is beaten the line is above the
  goal line. In code: `lessIsBetter` on the stat (`progressStats.ts`), `flip` on `Graph` and `Spark`,
  and `wayOf(change, lessIsBetter)`. The ticker still shows the change in time ("−0:07 all time"),
  now in green when it is a gain. His earlier rule holds everywhere: a line that falls is never green.
- **The Mistake Log is its own page in the menu** (`MistakeLog.tsx`, `MistakeSet.tsx`,
  `MistakeLogBar.tsx`, `MistakeLogRows.tsx`, `MistakeLogViews.tsx`; its data in `mistakeLogData.ts`). It was first
  built the same day as "History", a page behind a button on Progress; he renamed it and moved it.
  Do not bring the History name or the button back.
- **Where it sits.** Desktop menu, every plan: right under Progress, before Rewards. Phone bar for
  Free, Practice and Pro, in his order: **Progress, Mistake Log, Library, Rewards, More**, with the
  Library in the middle; the student still lands on the Library (`home` in `PLANS`). Each of the
  five has an equal fifth of the bar. The bar says "Mistakes" because "Mistake Log" does not fit a
  fifth of a phone; the page title and the desktop menu say "Mistake Log". He asked for the names to
  be less crowded and left the way open ("smaller or something else"); **he has not seen or agreed
  the short name.** Cohort and Private phones already have five in the bar, so there a "Mistake
  Log" button sits at the end of Progress's title row and the page shows a way back to Progress;
  **he has not been asked where it should live on those phones.**
- **The way through it** (his words: "we don't just have questions populating for no reason").
  Nothing is open until it is picked. (1) The log alone, across the whole page; with that width each
  sitting also shows its time and pace. (2) Pick a sitting: the log draws in to the left and a pane
  comes in from the right with an **overview**: score for an exam, correct, time, pace, one small
  square per question (green correct, red missed; a line per section when there are two), and the
  skills missed with their levels, each opening in the Library. It lists no questions. (3) "View
  questions" or "Missed only" goes on to the questions (All, Correct, Missed), and a question opens
  from there: the student's answer, the right answer, the explanation, a bookmark, arrows to the
  question before and after. No retry. Cohort and Private students also get a flag; flagging
  bookmarks the question. The pane has a close button, and Escape steps back one level at a time.
  **He likes the question view and means to build the quiz engine on it.**
- Three views, one bar: **Sessions** (opens here, since his way through starts by picking a
  sitting), **Missed** (every missed question, newest first) and **Bookmarks**. In the last two a
  row is a question, so picking one opens that question.
- **Three menus narrow all three views**, drawn in the app's own glass (he called the first ones "a
  random preset list"): **Activities** (he renamed it from "work"), **Domains** and **Skills**.
  Each takes several choices at once. Domains lists the eight under their two sections, and a
  section's own row takes all four. Skills opens on the eight domains only; a domain is opened to
  choose skills inside it. Domains and skills add to one another. A button says how many are chosen
  ("2 activities"), never the names, so nothing is cut short. Never by difficulty.
- With room, both panes scroll inside their own glass, so the page never scrolls. On a phone each
  step is its own page with the title row's back pill; the list shows 40 rows and "Show earlier"
  adds 40; coming back to the list returns to where it was left.
- The daily log records what each day was made of (`sets`, `fives`, `challenge` on `DayLog`), so the
  log's counts agree with the calendar. The challenge question adds one to a day's questions.
- **Stand-ins:** every sitting and answer is made up. The question shown for a past answer is one of
  eight samples written for this page, one per domain; the bank's real questions replace them when
  the log reads real answers. Bookmarks and flags changed on the page are not saved.
- **The SAT countdown badge is inside the score pane**, in its top right corner, the same distance
  from the top edge as from the right (24 on desktop, 18 on a phone). Under "20 days to your SAT" it
  gives the date ("December 5"; the year is added only when it is not this one). The days and the
  date are written in a color for how near the test is, with a band of light that crosses them every
  five seconds: **blue** when it is more than a month away, **gold** within a month (31 days),
  **red** within a week. The badge is a dark chip in both modes, because gold only reads as gold
  against something dark (on the light glass it had to be brown to be legible). In the medium-width
  layout he uses it shares the top of the pane with the title; elsewhere it has the top line to
  itself, so a long title can never run into it. The demo students show all three: 3 weeks (118
  days, March 13, 2027), 9 weeks (20 days, December 5), 7 months (6 days). His word for the colors
  was "relative, like shiny"; I read it as reflective and shiny, and told him so.
- **The calendar rings two days** in the badge's colors (`data-mark` on a day in
  `ProgressActivity.tsx`): the day of the SAT in ruby and the day 30 days before it in gold. The
  calendar now goes forward as far as the month of the SAT. Pressing the gold day says "30 days to
  your SAT" in the day's card.
- **Menu icons** (`stickers.tsx`): the Mistake Log is a little notepad with lines of writing, no
  cross; hovered, three pages flip up over its binding one after another (`flip` in
  `shell.module.css`). Progress is a line climbing across a graph to a clay point; he did not like
  the peak with a flag, nor the orange dot on the first climbing line. It is now an arrow climbing
  over green shade, as he described (see the menu icons note under Rewards).
- The phone audit (`scripts/dev/progress-phone-audit.cjs`) walks the Mistake Log's whole way
  through, with each menu open: 264 screens, none with anything wrong. Desktop: 42 screens, none.
- `page.tsx` is at 689 lines: split it before adding anything more to it.
- Not built: the exam breakdown page (an exam in the log shows its questions; the exam rows on Exams
  taken still open nothing), saving bookmarks and flags, real data, the test date in Settings.
- Next: his verdict; then the new-student page.

**Rewards: fourth round (2026-11-16); awaiting his next verdict.** Files: `Rewards.tsx`,
`RewardsBox.tsx`, `RewardsPassIcon.tsx`, `characters.tsx`, `rewardsData.ts` (which says what is settled
and what is made up), `rewards.module.css`. He gave four rounds of notes in one day; this is where it
stands.
- **They are coins.** He tried "tokens" for one round and came back: "tokens are just hard to say."
  Do not rename them again without his word. The coin is a gold piece with the fox's head **carved
  into** it: a reeded rim, a sunk field, the fox cut into the field with slanted eyes (`Coin` in
  `RewardsBox.tsx`). **The made-up student holds 100,000 coins because he asked for that many to
  test with**; a real student starts at none.
- **Settled by him and used here:** coins are spent only on Rewards and appear nowhere else; they
  are gold in every theme; they are earned by leveling up skills, full-length exam scores, time
  trials, endless mode and the Daily 10; the challenge-question streak raises a multiplier by 0.25x
  a day up to 5x and a missed day returns it to 1x; **a box holds only things to wear**, shown on
  the fox and never put on for the student ("Wear it" or "Keep for later"); 16 characters, each
  unlocked by its own challenge and by nothing else; the fox is every student's first, and **its
  name is Karman**.
- **The mystery box** is shaded on every face and tied in gold with a full bow. At rest it shakes
  now and then and gives off sparks. Opened, it hops, rays break out behind it, **the lid bursts
  outward in pieces**, and the prize rises out of it on the fox. This is his description from
  2026-11-16 and it replaces his 2026-10-30 rule of a burst into blocks.
- **Themes and skins are off the page.** His words: they "definitely might need to be rethought";
  he may base themes on places such as countries; light and dark stay tied to day and night. Do not
  put the first version's four themes and four skins back.
- **Passes take their place: things of real use**, each with the limit he set. **Product rule
  (his, 2026-12-19): a full-length exam can be started on any day, at most three in any 7 days;
  Cohort and Private never on the day of a class or session** (`src/lib/exams/start-rule.ts`).
  - **Exam pass:** removed on 2026-12-19 by his word, since exams open on any day. A held one is
    paid back at 3,000 coins (migration `20261219233000_exam_pass_refund.sql`). Do not bring it back.
  - **Streak saver:** keeps a streak through one missed day; once a week. He saw it and said it is
    fine.
  - **Second chance:** inside a skill set, after a miss, the student corrects the mistake and
    spends one so the run of right answers still counts and the skill can still level up (his
    example: three right, one wrong, corrected, and on to Understanding). **They are bought on
    Rewards ahead of time and kept; they cannot be bought in the middle of a skill set.** One may
    be used in a skill set. The skill set screen that uses them is not built.
  - The prices are mine (1,200, 300). A streak saver is held one at a time;
    second chances can be held in number.
  - Each has a small picture that moves when its row is hovered (`RewardsPassIcon.tsx`): the
    flame sinks to an ember and flares back; the circle with a cross pops into a green circle with
    a check mark.
- **Characters** (`characters.tsx` draws all 16 faces in code, in the fox's manner):
  - Each has its own name, written **under its square**, and a little story. The card never says
    what animal it is (his ask). The card sits **above** the faces.
  - One not yet unlocked is seen grayed out. How far along its challenge is runs round its square
    as **a green ring set into the edge** (he did not want the bars under the squares).
  - **The last three, the hardest, are black shapes named "???"** ("just like how Subway Surfers
    does it"), and their card says "A mystery until it is yours." with the challenge still told. He
    wants it to be a surprise: the three are animals whose outlines could be several things (the
    wolf, the badger, the red panda). The stag was one of them and its antlers gave it away, so it
    was moved up into the grayed-out ones. Keep antlers, long bills, spines and tails out of the
    mystery three.
  - He found the heron, the crane, the lynx, the squirrel and the otter hard to read; they are
    redrawn: the heron and the crane from the side (long neck and bill), the lynx with long ear
    tufts and ragged cheek ruffs, the squirrel with its tail and an acorn, the otter with whiskers
    and a pebble in its paws. **He has not judged the redrawn five or the rest.**
  - All names, stories and challenges are my draft, in order: Karman, Juniper (owl), Clover
    (rabbit), Maple (deer), Thistle (hedgehog), Bruno (bear), Pebble (otter), Hazel (squirrel), Reed
    (heron), Sable (lynx), Willow (crane), Rowan (stag), Cinder (phoenix), then the three mysteries:
    Flint (wolf), Barley (badger), Saffron (red panda).
- **Records, a second pane on the left under Coins,** to balance the page against Characters (his
  ask): lifetime coins, earned today, best day, boxes opened, longest streak, top multiplier. All
  six figures are made up.
- **The page.** With room, three columns on one screen: Coins over Records; the mystery box with
  Passes under it; Characters. In the medium-width window the box and passes sit side by side on
  top. On a phone a slim line always shows the coins held, and Box, Coins, Passes and Characters
  are pages; none scrolls.
- **Still made up:** every price and amount; the four things to wear (round glasses, party hat,
  crown, spring leaf); every name, story and challenge; the six records.
- **Open with him:** one phrase in his last notes that I could not make out ("Exchange would
  disable the links", said between the mystery characters and the grayed-out names) and did not
  build on; where a student sees and changes what they own; what themes and skins become; and the
  question raised on 2026-11-15 and never answered, that a streak multiplier that resets and
  mystery boxes are patterns flagged for under-18s.
- **Menu icons, each with a color of its own** (his list, 2026-11-16; `stickers.tsx`): **Progress is
  a graph**: its two axes, a line climbing to a small arrowhead, green shade under the line;
  hovered, the line is drawn from foot to tip with the shade spreading under it (his second note on
  it: the first arrow "springs upward, it's not drawn, and the arrowhead is way too big"). The
  Rewards trophy's star is gold; the Mistake Log's line is orange; the Library's books are red and
  green upright and blue leaning on its side. He said "the blue book on its side": I read that as
  the leaning book. If he meant lying flat, redraw it.
- `plans.ts` holds the menu lists that were in `page.tsx`. The phone audit walks Rewards too.

**Progress step 5, the new-student page: built (2026-11-16), awaiting his verdict.** He chose it as
the next piece. His rules (2026-11-15): the page tells a new student what to do first and sends them
there; the Daily 10 comes first; a full-length exam is suggested after 100 questions, as a suggestion
and not a gate; a predicted score needs two full-length exams; Free students never get one.
- **Nothing answered yet** (`ProgressStart.tsx`, `progressStart.module.css`): instead of three panes
  of zeros, Progress is one thing to do and what it leads to. Left: "Start here", "Daily 10" in the
  large serif the predicted score will use, one line, and "Start the Daily 10". Right, "Coming up",
  in order: your first answers (time, pacing and calendar start to fill in), 100 questions (a good
  time for a first full-length exam, "0 of 100"), two full-length exams (your predicted score, "0 of
  2"). On the Free plan the last one reads "Your predicted score, with Practice or Pro".
- **Some practice, no score yet** (`Waiting` in `ProgressScore.tsx`): the score's place still says
  "Take two full-length exams to see your predicted score". Under 100 questions and no exam it shows
  a band and "52 of 100 questions before your first exam", the main button is "Start the Daily 10",
  and a quiet "Take an exam now" sits under it (the 100 is not a gate). At 100 questions, or once
  one exam is taken, it shows the two exam slots and "Start a full-length exam", as before.
- **Free plan:** the score's place reads "Your predicted score comes with Practice or Pro" with an
  Upgrade button. The demo bar has a "Free plan" switch on Progress.
- Two more made-up students in the demo bar: **Day 1** (nothing answered) and **2 days** (52
  questions, no exam). `BEFORE_EXAM` (100) is in `progressData.ts`.
- Buttons lead nowhere yet (the Daily 10, exams and Upgrade are not wired), like the rest of the
  dev shell. The wording of the three "Coming up" lines is mine.
- With this, the five steps planned for Progress are all built. Open on Progress: his verdict on
  this page, the Progress icon, the exam breakdown page, accommodations and the test date in
  Settings, and real data.

## Rewards: fifth round, and the last touches to Progress and the Mistake Log (2026-11-16)

He said the Library, Progress, the Mistake Log and Rewards are done after this round. Next is the quiz
engine and each activity's beginning and end screens. Do not start it until he says so.

- **Things to wear: 100, each a thing of its own** (he rejected 200 made of color variants). They are in
  `accessoryHead.tsx` (40), `accessoryRest.tsx` (20 eyes, 20 neck, 20 side), drawn with `accessoryKit.tsx`
  and listed in `accessories.tsx`. `/dev/shell/sheet` shows all 100 on all 16 characters (1,600 checked).
- **The wardrobe is a screen of its own** (`Wardrobe.tsx`): things at the left, the character at the
  right, the page's back pill and Escape leave it. Over the character are the faces to try things on;
  a mystery character is left out until unlocked. "Unlock all 100 for testing" is for design only.
- **Once all 100 are won, no box can be opened**: the Open button goes and the note says "You have all 100".
- **Passes**: Streak saver, 1 every 2 weeks, keep up to 3. Second
  chance: buy any number, use 1 per skill (he corrected himself on this the same day). No time passes on
  the dev page, so a limited pass can be bought once.
- **The coin**: Karman as George Washington is on a dollar bill: the wig over the whole head, a roll at
  each side, ears up through it, coat and cravat. He approved it ("looks amazing").
- **The box** shakes in every direction, at rest and when pressed. On a prize, "Keep for later" is at the
  left in green and "Wear it" at the right, plain.
- **Night music offer**: removed with every other sound (founder, 2026-12-07: the site is silent).
- **Progress**: the day card shows "skills improved" in place of percent correct (a stand-in number). The
  right-and-missed bars on Questions answered are a brighter green and red.
- **Open**: he asked for AM and PM on the Mistake Log's times, but its "Time" column is how long a
  session took, not a time of day. Asked him which he means; nothing changed there yet. He also asked for
  Records to be "the same height as" Characters: the two columns now end level at every width; ask if he
  meant something else.

**Settled the same day:** the Mistake Log shows both: the time of day each session began ("6:44 PM", a
stand-in until sessions are logged) and lengths in words ("8m", "1m 36s"). The bars are a light leaf
green and a red as bright. The SAT badge is frosted glass laid on the score: lighter by day, darker by
night. **Next, by his word: the Cohort and Private students' tabs and what only they get.**

## Cohort and Private tabs: Homework, first version (2026-11-16), awaiting his verdict

His answers are in the memory note `project_student_portal_spec.md` (rounds of 2026-11-16). Built:
`Homework.tsx`, `homeworkData.ts`, `homework.module.css`, shown for `?plan=cohort` and `?plan=private`.
The whole week, a day beside a day, today marked; one list a day with the Daily 10 first; a color for
each kind of work (Reading and Writing blue, Math violet, Mixed teal, Pacing and strategy amber, Tests
rose) and a band over the week showing how much of each; arrows step to other weeks; the exam is on
Saturday; Done, Missing and Closed states. On a phone: a strip of seven days and the day pressed.
All the work is made up. Pressing work leads nowhere yet. **Not done:** on Cohort and Private phones he
wants the Mistake Log and Rewards under More, and there is no More page yet. Next after his verdict:
Class (next class and Join, the nine weeks, workshops, tutor and attendance), then Schedule, then Chat.

**Homework, second version (same day), after his verdict.** Three colors only (Reading and Writing
fuchsia, Math blue, Mixed green), no key, no bar, no done count. Work is shaded glass on the day's
glass, as bright by night as by day. The exam led the week as a tall gold card (now the banner). A day lists only what
is left; a Completed button at its foot opens done work. Columns are one height on desktop. The phone
strip shows dots in three fixed rows. (The music banner built that day was removed on 2026-12-07,
when the site went silent.)

**Homework, third version (same day), after his second verdict.** It opens on the **day**: at the left
Karman in a ring that fills as work is done, the count left, seven bars for the week (press one to go to
that day) and the next class; at the right the day's work, with arrows to other days and a Day / Week
switch. The exam is a banner on top with Karman in a graduation cap, drifting lights and stars, and it
says when it opens and closes. Only skill sets, strategy quizzes, flashcards and time trials are
homework (no Daily 10, no challenge question). A piece says its name and "8 questions"; a small picture
says its sort. Work is "liquid glass" in fuchsia, blue or green. Missed work is a red disc with a mark,
done a check, closed a lock. Files: `Homework.tsx`, `HomeworkBits.tsx`, `homeworkData.ts`,
`homework.module.css`. `/dev/shell` is now dark unless `?night=0`. He also asked for ideas for Settings.

**Homework, fourth version (same day).** The exam banner has a Start exam button on any day of its
week; on the day of a class or session it shows a days, hours, minutes, seconds clock to the day it
opens instead (changed 2026-12-19; demo bar: "Exam open" shows the open state). By day the banner is a dawn sky, by night the deep one. The week bars are gone. The
character is the student's own (`equipped.ts`, set by Rewards), leans toward the pointer, perks at a
press, and plays a trick when pressed (every fifth a somersault with stars). The next class is a big
button with a self-drawing chalkboard and a countdown; a class day's list is led by a lit pill with
Join on it (Join works from 10 minutes before; my number). Work is calmer tinted glass, one piece under
another. Each Math domain has its own picture and movement; all picture movement is GSAP
(`homeworkMotion.ts`; GSAP 3.15 was already installed). Pacing is not homework. **Pressing a piece still
to do finishes it** (check drawn, slides away, character cheers) so he can judge the finishing; remove
that once activities have their own screens.

**Homework, fifth version (same day).** The character's eyes look at the pointer (the fox's `.m-eyes`
group is moved; other faces have no such group yet) and it is raised to sit at the ring's middle. Math
domain pictures are gone. Every piece has a Start button (which, for now, finishes it). Strategy quizzes
have a compass and five questions. The exam banner is a window onto space: round stars, a ringed planet,
a moon, a shooting star; **no four-pointed stars anywhere on Homework** (he dislikes them; Rewards'
sparkles have not been changed). The class pill in the day's list is gone; in its place today's Daily 10,
until done, is a card with Start. Under the character a line of words changes every few seconds. The
class button always goes to Zoom (no link exists yet; it says "Opening Zoom"). Stepping days or weeks
slides the pieces in. **Phone bar:** pictures only, the middle one larger, fixed to the bottom with the
safe area (`layout.tsx` sets `viewport-fit=cover`). **Homework icon:** rows slide off, a tick lands with
confetti, and it loops while Homework is open.

**Homework, sixth version (same day).** Start and Review are glass buttons, not white; a finished piece
says Review and opened Completed work lies in a grid. The exam banner is a beach drawn in code: dusk with
a moon by night, sunset by day, swells and two waves washing up the sand (he asked whether real footage
could be found; he has been asked if he wants a free-license clip instead). The Daily 10 card is orange
fading to black with ten rounded squares breathing green. The character's whole body leans the way its
eyes look. The words under it stay ten seconds each. The class countdown ends five minutes before class.
The compass has eight edge marks and a one-line needle, red and blue. The profile picture is a plain
head and shoulders until a student sets one (no fox).

**Homework, seventh version (same day).** Daily 10: its dot wave is back, on a quieter orange with flowing
molten light and embers rising (his reference: the Nuclear Fallout finish in Call of Duty: Mobile).
**Challenge question** (`HomeworkChallenge.tsx`): a full-screen banner when Homework opens if it is not
done; sent away with Later, it sits beside the Daily 10 in one row; when either is done the other takes
the row; both land in Completed. Opened Completed work sits right under the remaining work at the same
width. Compass needle is two arrowheads, red and blue. The chalkboard writes and wipes smoothly. Title is
"Full-length exam 3" on desktop and "Exam 3" on phones. Phone bar at night is lighter frosted glass and
the middle icon stands in a lighter circle. **The exam banner's scene is still drawn; he wants real
looping footage of a beach (dusk for dark, sunset for light): a free-license clip must be found and he
must OK the download.** Twice in this session a style edit cut out the `.main`/`.arrow`/`.sort` rules of
`homework.module.css`; look at a picture after every CSS patch there.

**Homework, eighth version (same day).** The exam banner now plays **real film** of waves on a beach in
a loop: `public/portal/exam-shore-day.mp4` (Pexels 5288655) by day and `exam-shore-night.mp4` (Pexels
3179024, darkened) by night, each with a `.jpg` poster; he approved the downloads; Pexels' license is
free with no credit needed. Cut to about 9 seconds with a cross-faded join, 1280 wide, 0.7 MB and 2 MB.
The old drawn beach is hidden (`.shore`), to delete once he approves the film. **The menu no longer
opens by itself:** it opens only when the pointer rests on it (110 ms) or on keyboard focus, and it shuts
when the window loses focus or the pointer leaves the page (`page.tsx`). The challenge's picture is the
fox flying over a city with a detailed mask and a rippling cape (`HomeworkHero.tsx`), night or day with
the page. The Daily 10 has most of the head row. The default profile picture is a violet sky with a
figure. Every small picture now carries `fill="none"` itself, so a lost style rule cannot turn it black.

**Homework, ninth version (same day).** He rejected the real film in the exam banner ("looks really bad"
beside the drawn page), so the clips and the video are **removed** and the beach is **drawn again, to
look real**: `HomeworkShore.tsx` paints it on the graphics card every frame (sky with moon or sun, swell
under perspective, glitter path, three wave fronts that break into foam, a sheet of water running up the
sand and sliding back, wet sand that shines). Night in dark mode, day in light. The banner is taller (148
px desktop, 104 phone) so the scene can be read. Still with reduced motion; plain sky without WebGL.
(Replaced December 28: the beach is gone. Each of the 20 exams has its own scene in
`_portal/exam-scenes/`, growing as exam day nears; look at one with `scripts/dev/exam-scenes/look.mjs`.)
**The challenge banner's city is rebuilt** (`heroCity.ts`, `HomeworkHero.tsx`): four depths painted once
on canvases and slid at four speeds, with very varied heights and roofs, small many windows lit floor by
floor with glow, haze with distance, street trees and lamps, and rooftops passing in front of the fox.
The scene fills the whole card; the words are at the top and the buttons at the foot. The challenge card
on the Homework page has its hexagon mark back (he asked for that).

**Last touches before Chat (2026-11-16).** He called the city flight "amazing". The flying fox is
`HeroKarman.tsx`, rebuilt 2026-12-23: the site's own face, untouched, on a small rounded body drawn from a
model (`scripts/design/karman-hero`), so his suit fits and nothing clips, with a cape of simulated cloth. His
words: the face must not deviate from the existing Karman at all, cute, a little muscle, not "too comic
booky". By day the Daily 10 fades from orange into light, not
dark. A finished piece shows Review with no check beside it. **Prices are his now:** mystery box 250,
second chance 500, streak saver 1,500 (`rewardsData.ts`; the exam pass, 3,000, was removed 2026-12-19). **Next, by his word: Chat.**

**Icons and last Homework touches (2026-11-16).** The challenge's banner showed once a day until
2026-12-23; now the challenge never opens by itself (ENGAGEMENT-PLAN-2026-12-23.md, 35). The flying fox's body is rebuilt in a Funko Pop's proportions: short arms, a fist with
fingers and an open gloved hand, a blue suit with a gold shield and belt, red gloves and boots; the
mask's stitching is gone. The beach has no dry sand: all the sand in view is wet. **Menu icons**
(`stickers.tsx`): Homework's check is green; the trophy is redrawn with a bright yellow star; the
Library is three real books, the blue one tipped and about to fall until hovered, when it swings up and
all three bounce; the Mistake Log's pages turn over the binding; Schedule shows today's date under a red
band; Chat is a blue bubble behind and a gray one in front with three white dots that bob.

**Same day, later.** Text in the portal cannot be selected or copied (`.shell { user-select: none }`,
except in fields a student types in). The Library's blue book now leans toward the stack, on the green
one. Chat: the smaller blue bubble is behind with its tail to the left; the bigger gray one is in front
with its tail to the right. The Class icon and the Homework class button are a chalkboard by night and a
whiteboard with a blue marker by day.
**Site-wide, by his word:** text cannot be selected or copied anywhere on the site (`globals.css`, on
`body`), except in fields a visitor types in. The calculator is unchanged: its host element is given the
default back, and a count of what can and cannot be selected inside it is the same as before. This
reaches karmanprep.com only when the branch is merged and deployed.

## Class is gone; Chat is next (2026-11-16)

**The Class tab is removed** (menus, label and icon). Its class button is on Homework; its workshops are
in the Library (`Workshops.tsx`): for Cohort and Private, each side of the Library shows a Workshop
banner with Sign up where Free, Practice and Pro have Today (the Daily 10 and challenge are on Homework
for taught students); for Pro, "See upcoming workshops" at the top right of More practice opens
the list. The dev page cannot tell Practice from Pro, so the button shows for the whole "Free,
Practice, Pro" plan unless the Free switch is on. Workshops are stand-ins. **Chat** now has the middle
of the Cohort phone bar. Its icon: a big gray bubble in front with its tail to the left and three white
dots, a small blue one behind with its tail to the right; a red badge counts missed messages and turns
gold for a missed announcement (demo bar: "Unread"). The trophy by day is yellow with a white star.
**Chat itself is not built yet.** His answers are in the memory note `project_chat_spec.md`; the live
backend is described in `project_slack_chat.md`. He also wants: flagged or bookmarked questions posted
into a chat to discuss with classmates and tutor, and moderation that is very good and fast for text
and images (the pipeline exists; about 0.7 to 1 second a send when last measured).

## Chat, first version (2026-11-16), awaiting his verdict

Files: `chatStore.ts` (people, threads and messages held in memory, and what each action does),
`Chat.tsx` (the list, and the open chat beside it; on a phone a chat takes the page with a back pill),
`ChatThread.tsx` (bubbles, reactions, replies, receipts, typing, the place to write), `chat.module.css`,
and `shellBits.tsx` (the badge, the default profile picture, the demo switches).
- **Cohort:** Announcements (tutor only), Class chat, the tutor, classmates; "New chat" starts one with a
  classmate not yet written to. **Private:** the tutor's chat alone, no list.
- **Look:** iMessage: mine blue at the right, others gray at the left, names and small pictures in the
  class chat, a "Tutor" tag on the tutor.
- **Sending:** text, a photo from the device, or a bookmarked or flagged question as a card.
- **Extras:** pressing a message opens five reactions and Reply; Delivered then Read under the last own
  message in a private chat; three bobbing dots while someone writes.
- **After hours:** in the tutor's chat a note says the tutor is back at 9 AM and the assistant answers,
  tagged "Automated, not a person". Real Central time decides; the demo bar's "After hours" forces it.
- **The check:** a message with a phone number or an email address is not sent and says why. This is a
  stand-in for the live three-layer moderation, which this page is not wired to.
- **The badge** on the Chat icon reads the same store: red with the count, gold while an announcement is
  unread, gone when nothing is. It is inside the icon's box, so it does not move when the menu opens.
- The tutor's chat tells the student "Your parent can read this chat."
**Everything said in these chats is made up, and nothing is sent anywhere.** People's names are
stand-ins. Not built: wiring to the live chat and its moderation, the parent's view, Chat for Private
students on phones (their bar has no Chat; it would be under More, which does not exist yet).

**Chat, second version (2026-11-16), after his twelve notes.** New chat closes on a press anywhere or
Escape. Questions: "Bring a question" opens a full-screen grid of bookmarked and flagged questions with
sorts (All, Flagged, Reading and Writing, Math), each card saying its skill, side, source and opening;
a chosen question waits in the composer so words can be sent with it; a sent question opens to the
whole screen with its choices (`ChatQuestions.tsx`). No rings round pictures, a plain megaphone, a plain
red badge everywhere (no gold). Tutor presence: a dot by the name and a pill, green Online, red Offline,
yellow After hours (9 PM to 9 AM Central, assistant answers). **Checks (stand-ins in `judge`,
chatStore.ts):** contact details and social accounts are not sent and say why; vulgar or sexual words
are not sent and say only "Not sent" (tutor reviews; no warning, no second chance); passing answers is
not sent, brings one warning dialog, and the second time pauses the student's chats until the tutor
approves (demo bar: "Tutor approves"). **In a quiz** (demo bar) there is no chat and no badge. The
flicker he saw at the left of the message pane could not be reproduced here; the pane no longer fades in
per chat, its scrolling part has its own layer, and the Chat icon's dots bob only on hover.
**Must be built for real, not done:** the live moderation needs an answer-sharing check, a socials check
and the pause-until-reviewed state with a tutor review screen; quiz engines must switch Chat off.

**Chat, last touches (2026-11-16); he called Chat "very solid" and "good to go".** Reactions are twenty
custom pictures drawn in code, each with its own GSAP movement (`ChatEmoji.tsx`): thumbs up, thumbs
down, !!, ?, and a laugh come first; a plus opens the rest. No heart. The class chat's three faces fan
out when Chat opens and hop while someone is writing there. **What is left for Chat is the real thing:**
wiring this page to the live chat, and making the live moderation do what he asked (see
`project_chat_spec.md`): answer-sharing, socials, strict image checks, the pause, a tutor review screen.
He is especially worried about pictures, because most students are under 18.
**Chat reactions, second pass (2026-11-16).** Out: clapping hands, sad face, thinking face, flexed arm,
wave. In: a robot, a nervous face, a scared face, a cool face, a cross (drawn in stroke by stroke). The
tick bursts confetti; the target has a real arrow that flies in and quivers. Class chat faces are 28 px
again (the fan-out had left them shrunk). The message box's focus ring is drawn inside it; Enter sends,
and a question can be sent with no words. The warning is frosted glass with Karman frowning and shaking
his head (the stern feeling, `components/portal/karman`). **Next, by his word: the real moderation.**

## Live chat moderation: first changes (2026-11-16). NOT live until merged.

These touch the real chat (`src/lib/moderation`, `src/app/api/chat`), not the dev page.
- **Removed the five-minute pass** (`cache.ts` deleted). After one approved message, a sender's next
  messages and images skipped the OpenAI and Karman checks for five minutes; only the keyword list ran,
  and images have no keyword list. Now every message and image is checked every time. Cost: every send
  waits for the check, and during an OpenAI outage nobody can send.
- **Answer-sharing:** the Karman classifier's prompt now defines academic dishonesty and what is not
  (working a question out together), and returns a category. The pipeline rejects "cheating" on a new
  `integrity` layer with its own message; both send routes store it for the review page.
- Tests: moderation and chat route tests pass. **The prompt has not been tried against real messages**:
  that needs calls to OpenAI with his key (a few cents); ask first.
**Still to build:** counting integrity rejections per student (warning, then pause until a tutor
approves) needs a migration and route changes; tutor remove-from-class; holding every image until it
passes and a tutor look at borderline ones; socials check review; reactions, replies, receipts and
attached questions in the database; the new Chat page reading the live chat. Lawyer: duties if a sexual
image of a minor is uploaded, and consent for under-13s.

**Live chat: the warning and the pause (2026-11-16). NOT live until merged; the merge applies the
migration.** New table `chat_standing` (`supabase/migrations/20261116220000_chat_standing.sql`), rules
and reads in `src/lib/chat/standing.ts` (tested). In both send routes: answer-sharing the first time
returns `warning` with the rejection; the second time pauses the student; sexual content caught by the
OpenAI check pauses at once; a paused student gets 403 `{ paused: true }` on every send. Tutors and
admins are never paused. `/admin/moderation` lists paused students with "Lift pause"
(`POST /api/admin/moderation/lift-pause`, admin only). If the table is not there yet the code treats
everyone as in good standing. The classifier got 24 of 24 on sample messages (median 0.7 s).
**Not done:** the student-facing chat UI does not yet show `warning` or `paused` from the live routes
(the dev page shows stand-ins); tutors cannot lift a pause themselves (admins only); removing a student
from a class; holding images until checked; `src/types/supabase.ts` has `chat_standing` added by hand,
so run `npm run db:types` after the migration is applied.

**Moderation moves to Claude Haiku (2026-11-16). NOT live until merged.** By his word: Haiku 5.5 for
chat moderation (text and pictures), the after-hours assistant and FAQ, paid from his Anthropic credit.
Done: `src/lib/moderation/karman-classifier.ts` now asks `claude-haiku-5-5` (thinking off, low effort,
structured answer) about the words and every picture, returns a kind (sexual, cheating, contact,
conduct), and **fails closed**; a refusal by the model counts as flagged. The gpt-4o-mini call is gone.
OpenAI's free Moderation endpoint (Layer 2) is still there as a second check; he has been asked whether
to keep it. **The ANTHROPIC_API_KEY saved in .env.local was rejected as invalid** on 2026-11-16; he
has to paste a new one (the file was opened for him), and the same key must be set as a secret on the
Cloudflare Worker before this is deployed. Nothing has been run against the real API yet: rerun the
24 sample messages (`scratchpad/try-cheat.mts`) and try pictures once the key works.
**Not built yet:** the after-hours assistant and FAQ on Haiku.

**Haiku moderation tried for real (2026-11-16); still NOT live until merged.** His new key works
(`ANTHROPIC_API_KEY` in `.env.local`; it must be workspace-scoped; production needs it as a Worker
secret before any deploy). Results on hand-written samples: 32 of 32 text messages right (cheating,
fine, contact, conduct, sexual), median about 1.4 s, slowest 2.4 s; pictures are seen and described
correctly. Two more changes: (1) **only Karman's own uploaded pictures are accepted**
(`src/lib/chat/media.ts`; the send schemas refused nothing before, so any web address could be sent as
a "picture"), at most four a message; (2) the check **downloads each picture itself** and sends the
bytes, so it sees exactly what is stored. HEIC pictures cannot be checked and so are not delivered:
the upload route still accepts them and should convert or refuse them. Not tested: real explicit
images (never generate or fetch any; rely on the model and OpenAI's check), real student wording.

**After-hours assistant, iPhone photos, wider moderation test (2026-11-16). NOT live until merged.**
- `src/lib/chat-assistant/` (facts.ts, model.ts, claude.ts, tests): Claude Haiku 5.5 answers a student
  after hours from the site's own facts (offer.ts and the published FAQ, plus a few portal facts) and
  explains a bookmarked question step by step. It says it is automated, will not give a bare answer to
  a typed question, hands refunds, scheduling and anything unknown to the tutor (`needs_tutor`), and for
  distress gives 988 and sets `urgent`. Tried on nine real prompts; replies took 2 to 12 seconds.
  **Nothing calls it yet**: it needs the live tutor chat to invoke it and a way to alert a person on
  `urgent`.
- iPhone photos: `src/lib/chat/photo.ts` redraws a HEIC (or any photo over 1.5 MB) as a JPEG in the
  browser before upload; the two existing chat components use it; the upload route no longer takes
  HEIC. **Not tried on a real iPhone.** A browser that cannot open HEIC (Chrome on a desktop) shows a
  plain message.
- Moderation on 38 vaguer messages and pictures: 31 as expected at first; after tightening the prompt
  (ordinary swimwear and museum nudity are not sexual; login sharing is conduct; comparing answers
  after finishing is fine) the 16 rechecked cases were all right. Categories sometimes differ from
  mine (a vague "dm me, I have the thing" came back contact, not cheating) but were still blocked.
- Production needs `ANTHROPIC_API_KEY` as a Worker secret before deploy (noted in wrangler.toml).

## Chat is fully connected (2026-11-16, night)

The new Chat page (`/dev/shell`, still a dev-only page) uses the live chat whenever someone is
signed in and has a class chat or a tutor. Signed out it shows made-up classmates; the founder will
say when to remove them ("once I'm ready to take live students").

What is live, all through the real checks:

- Announcements (a kind of message in the class's own channel; only the tutor or an admin posts).
- The class chat, private chats with classmates, and the chat with the tutor.
- Photos, attached questions (kept on the message as they looked when sent), reactions, replies.
- Typing dots, the tutor's Online / Offline / After hours pill, unread marks, Delivered and Read.
- The after-hours assistant: from 9 PM to 9 AM Central a student's message to their tutor is
  answered in the same chat, marked "Automated, not a person". If it judges the student may be in
  danger it emails `MODERATION_ALERT_EMAIL` (the message itself is not copied into the email).
- A tutor can use the same page: their classes, their students, posting announcements.
- Tutors and admins are not held to the two student-only rules (answer-sharing, contact details).
  Every other rule applies to them.

Where things are:

- `src/app/dev/shell/chatLive.ts`: the page's connection. It asks for news every 5 seconds and for
  typing every 3 seconds while a chat is open and the page is in view.
- Routes: `/api/chat/me`, `react`, `read`, `presence` are new; `send`, `dm`, `messages`,
  `cohort-members`, `dm/threads` were extended. Helpers in `src/lib/chat/extras.ts` and
  `shared.ts`; the assistant's hook is `src/lib/chat-assistant/answer.ts`.
- Migration `20261117050000_chat_extras.sql` (reactions, questions, announcements, replies in
  private chats, assistant mark, read marks, presence). It is NOT on production: it runs when the
  branch is merged. Until then the new columns and tables do not exist there, and the code is
  written to keep working without them.

How it was tested:

- One real message was sent from the page as a test student in the test class "Stress Small Group
  1" on the real database (founder's OK, 2026-11-16). It was approved, stored and reached Slack.
- Everything new was tested against the local test database, never production: a 31-step
  two-person script (student, tutor, classmate, outsider) and a browser run with a student and a
  tutor side by side. Start that server with the `chat-local` entry in `.claude/launch.json`. A
  request header `x-dev-as: <seeded clerk id>` picks the person; it works only outside production
  and only while the local sign-in bypass is on.

Still open for Chat:

- Parents reading the tutor chat: waits for the parent portal.
- Switching Chat off during a skill set, quiz or exam: waits for the quiz engine.
- Tutors writing from Slack still do not appear in Karman; they use the page.
- The old chat page (`/dashboard/student/chat`) is still the one live students would see until the
  rebuilt portal moves to real addresses. It shows assistant messages with a label, but has no
  reactions, replies or questions.
- Removing a student from a class, and holding every photo until a person has looked, are not built.
- The test class holds old test messages with sexual words that the old check approved in May.
  They should be deleted before real students join that class.
- After merge: run `npm run db:types`.

## Quiz engine and data (2026-11-17, first slice)

He chose this first from his long list (memory: `project_big_list_nov17.md`), adding: "keep the
frosted background and drop the opaque colors and also redesign the calculator UI around as well
to match." **The live site already has a working quiz engine** (`src/components/quiz-flows/`,
`src/components/learn/quiz-shell/`, `src/lib/assembler/`): practice sets, the Daily 10, domain
quizzes, full-length tests, the diagnostic, time trials and the challenge question, on real
questions, graded on the server. So this is a restyle and an extension of that engine, not a new
one. Done in this slice:

- **The look.** Every quiz now sits on the portal's live landscape with frosted glass over it
  (`QuizWorld.tsx`; colors and glass in `quiz-shell.module.css`, day and night, following
  `data-kp-mode` like the portal). The opaque white page, the opaque bars, the still painting
  (`PaintingWindow.tsx`) and the stars in the margins (`Sky.tsx`) are deleted. An account theme
  no longer colors the quiz. The main button is the portal's green. He has not judged it yet.
  Note: in the build, `backdrop-filter` must be written with the `-webkit-` line first, or both
  lines are dropped.
- **What is recorded on every answer** (it was: the final answer, right or wrong, and seconds).
  Now also, in `quiz_response_signals` (migration `20261117070000`, one row a question a run,
  **not on production until merge**): time really worked, time away from the page and how many
  times it was left, idle time, time to the first action, every choice picked in order (so a
  change of mind and which way it went), what was crossed out, calculator opens and time, time
  on the explanation, visits, pastes, copies, mark for review, touch or mouse or keys, and the
  screen. Code: `src/lib/quiz/record.ts` (the record, pure and tested), `signals.ts` (what is
  sent), `use-answer-record.ts` (watches the quiz screen), `actionNoteAnswerSignals` and
  `src/lib/assembler/signals-store.ts` (saves it for a run that is the student's own).
- **What a tutor may want to look at:** `src/lib/quiz/integrity.ts` reads those records and lists
  facts (right sooner than it could be read, long away then right, pasted, left many times,
  copied) and calls it a pattern only across several questions. It is evidence for a person,
  never proof; it changes no grade and is never shown to the student. Nothing shows it yet: that
  is for the tutor's portal.
- **Tested** on the local test database (below): a real practice set recorded a changed answer,
  three seconds away, a copy and time on the explanation.

**Second slice (2026-11-17): his verdict on the frosted quiz.** He approved the direction and
sent a long list (memory: `feedback_quiz_engine_nov17.md`, every point in his words). Done:

- **Layout (desktop):** the question's page of glass covers almost the whole screen, a small
  margin from the edges, with the question in its middle; the room at its sides is for the
  pencil. Nothing about the glass changes when the pencil is picked up.
- **Top bar:** its own strip, the same frost a little denser (`--quiz-bar`). **Exit** is a small
  square of red glass. The quiz's name is centered. The clock is at the left: a small face whose
  hand goes round once a minute, pressed to put the time away (on a phone there is no Hide
  button), shifting toward red as a countdown runs out.
- **Answers:** no tick or cross at the right; a graded answer's glass takes a slight green or
  red tinge; hover lifts an answer; text a little larger and bolder; a crossed-out answer is
  grayed and cannot be pressed (no line through it). Math typed unevenly in the bank ("−9 x⁶")
  is evened out when shown (`src/lib/quiz/tidy-math.ts`); the bank itself is not changed.
- **No messages during a quiz:** the "Correct" and "Not quite" strip is gone, and so is the
  level line ("is now New"); a screen reader is still told the result.
- **Bottom bar:** each dot is a button (press to go to a question already reached; hold to open
  the big picker, with no phone menu); a tick or a cross shows clearly in it, and a dot just got
  right pops with a ring. The main button is raised, with every state. After a miss graded in
  front of the student, **Next waits three seconds** while the button fills, and an open
  calculator closes so the explanation has the room.
- **Explanation after a miss (wide screens):** the question's page draws in to the left and the
  explanation comes in at the right as a page of its own, about a third narrower, the same
  height, with a gap between them.
- **Typed answers:** one rounded box; "Your answer" sits inside and rises to the top right when
  the box is used; what may be typed is said inside the box until typing starts. On a phone the
  box has keys of its own (numbers, point, minus, fraction bar), since a phone's number pad has
  no "/".
- **Icons:** the highlighter, the pencil and the reference book (three lines a page) are
  redrawn; tools tip under the pointer and dip when pressed. **"Ask my tutor" (the hand) moved
  into More.** The reference opens as a pop-up over a dimmed screen (it already did).
- **Phone:** the calculator's side tab is off inside the quiz (`sideToggle={false}` on
  `CalculatorScope`); the top bar's own Calculator button opens it.
- **Pens:** by day a black pen and a blue highlighter first; by night white and yellow.

**Third slice (2026-11-17): his second round of notes** (memory: the same file). Done:

- **Reference sheet:** angle arcs and a right-angle square on every right triangle; the 30°, 60°
  and 45° labels are small and sit beside their arcs. Escape closes any pop-up wherever the
  cursor is (`NavigatorDialog`).
- **Header (wide screens):** the question's number at the far left of the page, the tools at
  the far right (it measures the page with a container query).
- **The explanation is never under the answers.** Wide: its own page at the right for any graded
  answer, right or wrong. Narrower: an "Explanation" tab above the bottom bar opens it as a
  sheet; after a miss the sheet rises by itself.
- **More menu:** hangs under the top bar, its right side in line with the page (`--quiz-bar-h`);
  Question animations is a switch; "Ask my tutor" reads **"Flag for my tutor"**
  (it does not promise an answer right away); Keyboard shortcuts opens as a pop-up like the
  reference.
- **Icons:** Exit is a door swung open; the clock is a stopwatch (a crown on top, a button at
  its shoulder); the highlighter is slimmer; the reference book has no lines.
- **Answers:** the picked letter's fill is a bright blue (`--quiz-pick`), red on a wrong pick,
  green on the right answer. Filled dots glow.
- **Send to the calculator:** one drawing (an arrow carrying the answer into a calculator), a
  small piece of the quiz's frosted glass, **inside the answer at its right**, shown while the
  pointer is on that answer; pressed, the arrow runs into the calculator. The quiz dresses the
  control from its own sheet (`pane.module.css`); the calculator's sheet keeps to its rule of
  using only its own colours (test TH-2). Test AR-12 now expects the new drawing.
- **Typed answers:** the phone and tablet keys are three across like a dial, **low on the
  screen** (put in a slot above the bottom bar), with a clear press and a short buzz where the
  device can (Android; iPhones do not let a web page vibrate). No keys on a desktop. The device's
  own keyboard is never called up. The box takes only digits, a point, a fraction bar and a
  minus (he listed the first three; the minus is kept because SAT answers can be negative).
- **Powers typed with a caret** in an explanation ("9x^3") are shown raised (`raisePowers`).

**Fourth slice (2026-11-17): his third round.** Done:

- **More menu and pop-ups:** the menu's top is level with the page behind it; menus, the
  reference and the shortcuts list are a neutral frost a little denser than the page
  (`--quiz-sheet`), no longer navy; the switches are a quieter green (`--quiz-switch`) and spring.
- **Reference:** the 60° and 45° labels are inside their triangles and every arc curves about
  its own corner.
- **Exit:** a solid red tile with a white cross and "Exit" under it (the pattern of Zoom's leave
  button, looked up on Mobbin; our own drawing).
- **One tool at a time:** the highlighter, the pencil, the reference and the calculator never
  share the screen; picking one up puts the others away (`toggleHighlighter`, `togglePencil`,
  `openReference` and the calculator's `onOpenChange` in `QuizShell.tsx`). The tool in use is
  marked by one lens that slides from tool to tool (`BarButton`'s `active`, a shared
  `layoutId`). The calculator is the one toggle, lit in blue while open.
- **Phones and tablets:** after grading, the explanation comes up from the bottom as its own
  page and the question draws up into the top half; each scrolls (no sheet, no tab).
- **Send to the calculator** is beside every math answer that can be sent, quiet until the
  pointer is on that answer.
- **Typed fractions** show stacked (top over bottom) as they are typed. Each key gives a short
  vibration where the device allows it (Android); there is no click sound (2026-12-07).
- **Calculator:** on a desktop it docks at the left and pushes the question right (it already
  did); its default width is now **half** the screen (`DOCK_DEFAULT_SHARE`). On a phone it
  covers the screen but for a small margin and rises from the bottom. Escape closes it from
  anywhere.
- **"Flag for my tutor"** already shows only to students in a cohort or with a 1:1 tutor
  (`hasTutor` in `src/lib/supabase/queries/quiz/tutor-link.ts`).

**Anti-cheating (he asked which of his tier 1 and tier 2 list can be done unseen; answered in
chat, nothing built):** already true: answers are graded on the server and never sent before
answering, instant quizzes hand out one question at a time, and behavior is recorded
(`quiz_response_signals`). Can be added unseen: request-speed limits, blank printing, a
per-student invisible mark, shuffled answer order. Not unseen (they change what a student
sees or does): hiding the page on focus loss or mouse exit, forced fullscreen, moving visual
noise, blocking developer tools, webcam tracking.

**Still open from his list** (none started): the calculator's own look and behavior (slide in
from the left taking half the screen on desktop, rise from the bottom with a small margin on a
phone, Escape to close, memory kept for the question and for bookmarked questions); the
"send to calculator" buttons beside answers and charts (still opaque squares; he wants a
calculator-and-export icon); drawing made easier, with easy erasing and undoing; the
highlighter's auto-switching color, easy removal and notes; endless mode's growing dots (there
is no endless engine); glass tints as themes in Rewards. He dictated "a like button by the
question answer choice": unclear, asked. `quiz-shell.module.css` is now about 790 lines and
should be split.

**Not done, in this order:**
1. **The calculator** restyled to match (its window is opaque: `--kcc-chrome`; it has 20 themes
   of its own in `src/lib/calculator/theme/themes.ts`, built by `npm run calculator:build`; read
   `docs/superpowers/specs/2026-10-16-calculator-design.md` first; contrast rule D9 must hold;
   never cut a feature). Waiting on his verdict on the quiz's look.
2. **Start buttons in the new portal** (`/dev/shell`) do not open the engine yet. The portal's 72
   skills (`skills72.ts`) do not line up with the bank's 39 skills and 92 sub-skills
   (`src/data/curriculum/skill-catalog.ts`, `src/lib/subskills/taxonomy.ts`): there is no id
   mapping, and making one is a decision for him (no retagging without his say).
3. **History:** the new Mistake Log runs on made-up sessions; the real ones are in `quiz_runs`
   and `quiz_run_responses`.
4. **Gaps still not recorded:** the order of choices is never shuffled; a question's version;
   time remaining; the full-length test's second-module route on each answer.
5. **Before this merges:** the privacy policy and parents must say what is recorded and why (the
   students are minors), and the lawyer should see it. He has been told; he has not answered.

**The local test database.** `docs/overnight/local-db.md`: a copy of the question bank and fake
accounts, on this Mac. The launch entry `chat-local` runs the app against it on port 3000 as a
seeded Cohort student, so quizzes can be answered without touching production. A real practice
set is at `/learn/set/<skill id>` (for example `ma-skill-circles`).

### Fourth round (2026-11-17, evening): built, awaiting his verdict

His words are in memory (`feedback_quiz_engine_nov17.md`, "Fourth round"). What was built:

- **Exit**: a person walking left through a door, on red frosted glass; black in light mode, white in dark.
- **Clock**: a stopwatch with tick marks and the turning hand. No Hide button: pressing the clock tucks it away.
- **Answers**: the right answer is brighter than a wrong one and its letter glows. The export-to-calculator
  button shows only while hovering that answer on desktop (always on touch).
- **More menu**: Flag for my tutor raises a flag and becomes Remove flag (`actionRemoveTutorFlag`); Report a
  problem has three spinning question marks; Keyboard shortcuts has an fn key. The menu hangs from the top bar,
  which is glass itself, so the browser gives it nothing to blur: it gets a second coat of the same glass.
- **Phone explanation** (`QuestionArea.tsx`): rises to just under the answers, never less than 30% of the area,
  and the grip at its top drags the line between question and explanation. Both are rounded pages with a 6px
  margin of the world around them.
- **Phone keypad** (`NumericEntry.tsx`): up while the box is in use, down on a real tap elsewhere (a scroll or a
  long press does not lower it), sliding both ways.
- **Calculator in the quiz**: the calculator's own files are unchanged for this. The quiz styles it from
  `quiz-shell.module.css`: docked, it is a rounded card with the same top and bottom as the question (it stops
  above the bottom bar by `--kcc-dock-bottom`, set by `useDock`); on a phone it stops under the top bar and its
  X is hidden, so the Calculator button is the one way to close it. Only the question is shifted now
  (`data-calculator-dock-shift` is on the question area), so the bottom bar stays full width. Escape closes it
  even while typing in it (`useEscape`). Keep it this way: adding props to the calculator's eager files broke its
  10,240-byte budget test (AR-33).
- **Question security** (nothing the student can see): `use-guard.ts` hides the question when the window loses
  focus, the mouse leaves, or the Mac screenshot keys go down, and shows it again at once; right-click and the
  developer-tool keys are blocked; printing gives a blank page; an invisible mark per student and sitting is
  drawn over the question (`traceMark`); more than one screen is noted with no permission asked
  (`screen.isExtended`). Screenshot keys and tool keys are counted in the answer record (`screenshot_keys`,
  `tool_keys`; the migration and the local database have them). `pace-guard.ts` refuses more than 20 answers
  or 8 quiz starts a minute.
- `QuizShell.tsx` was over the 700-line limit; `use-shell-effects.ts` now holds `useDock`, `useMissHold`,
  `useEscape`, `useNotice` and `useRewards`.

**Not done, and why:**

- **The calculator's inside is still its old dark blue.** He asked for "a whole UI design change ... a reskin".
  Show him two or three mockups first. Never cut a feature; the calculator's colors come only from `--kcc-*`
  tokens (TH-2, TH-3) and its tests must stay green.
- **Shuffling the answer order** (his item 8): not safe yet. Explanations name choices by letter ("Choice B is
  wrong because"), so a shuffle would make them point at the wrong answer. It needs the explanations rewritten
  or re-lettered at display time first.
- Before the recording and the hidden mark go live: students are minors, so the privacy policy, the parents and
  the lawyer need to cover it. He has not answered this yet.
- Still open from earlier rounds: easier drawing and erasing, highlighter color switching and notes,
  endless-mode dots, glass tints as themes. (Calculator memory: built 2026-12-01, see "Calculator memory
  and screens" below. The "like button" was dropped on 2026-11-29.)

### Fifth round (2026-11-17, night): built, awaiting his verdict

His words are in memory (`feedback_quiz_engine_nov17.md`, "Fifth round"). This replaces parts of the fourth round.

- **Beside the calculator (desktop):** the calculator is one card at the left, from 12px under the top of the
  screen to 12px above its bottom. The top bar, the question and the bottom bar are one card at the right, the
  same height, with 12px between the cards and 12px to each edge. `.stage` in `QuizShell.tsx` wraps the bars
  and the question and is what the calculator shifts (`data-calculator-dock-shift`). `useDock` and
  `--kcc-dock-bottom` are gone; `useBarHeight` measures the bar for the phone.
- **The bar squeezes** while the calculator is open (`data-calc` on the shell): the tools drop their words and
  the bar loses height; it relaxes when the calculator closes. On a phone too.
- **The calculator has no title bar in the quiz** (no name, undock, full screen, minimize or X): the Calculator
  button and Escape close it. Hidden from `quiz-shell.module.css`; the calculator's own pages keep theirs. A
  window someone left floating or maximized before keeps its bar, so it can still be moved.
- **The calculator is glass.** Two small changes inside the calculator, both his ask: `--kc-paper-fill` in
  `styles/tokens.css` (the graph panel's fill; the drawing still reads `--kc-paper`, which must stay a plain
  color or the grid vanishes) and `graph.css` using it. The quiz thins `--kc-paper-fill` and `--kc-list` and
  frosts the frame. Its menus use `--kc-list` too, so they are thinner than before; watch for that.
- **Exit:** a plain leave sign and the word, in a red glass pane the height of the clock, on its line.
- **Clock hidden:** a 40px square with only the stopwatch, hand still turning; on a phone it shrinks to the right.
- **Title:** centered on the screen on phones too (it spans the row).
- **More menu:** every row's words start on one line; drawings sit at the right under the switches. The flag
  and its pole show only while it goes up (or comes down), wave, and go.
- **Typed answer:** the box says "Type a number, decimal or fraction". "Your answer" appears at the top left
  only once something is typed.
- **Speeders:** `FREEZES` in `pace-guard.ts`: 130 answers in 15 minutes or 300 in an hour refuses answers until
  the window clears.

**His decisions on question security:** no canary questions; no leak lookup tool yet. Wanted and NOT built yet:
a daily cap on new questions per account (the "100 questions" he remembers is the Free plan's lifetime limit in
`plan-gate.ts`, not a daily cap; ask him for the number), sign-up limits per device and network, and sending one
question at a time.

### Sixth round (2026-11-17, late): the calculator on the quiz's glass, first pass

He liked the direction and asked for the whole calculator, screen by screen, in the quiz's design language.

- **How it is done.** The quiz sets the calculator's own variables from `quiz-shell.module.css` (the block
  "The calculator in the quiz"). The calculator gained small hooks, all declared in `styles/tokens.css` with
  defaults that leave it unchanged everywhere else: `--kc-paper-fill`, `--kc-list-fill` (panels; menus keep
  `--kc-list`, so they stay solid), `--kc-edge` (distance of the graph's buttons and the toolbar's ends from the
  edge), `--kc-label-halo` (0 turns off the paper outline round axis numbers; read in `render/renderer.ts`,
  used in `draw-grid.ts`), `--kc-radius-panel`, `--kc-radius-key`, `--kc-radius-key-wide`. After editing those
  styles run `npm run calculator:build`.
- **Rules he set:** the same frost as the question, **no color tinge**; grid, axes and numbers **pure white in
  dark, pure black in light**; no outlines on numbers; a clean margin between the edge and any button; softer
  corners; same functions and button places.
- `--kc-paper` must stay a plain hex (the renderer refuses anything else and the grid vanishes). The grid's
  strength comes from `--quiz-grid-major/minor`: the renderer draws the ink at the alpha those greys imply.
- **Done this pass:** frame, graph, toolbar, rows, keypad and its Functions panel, graph settings, the color
  pop-up, edit-list mode (colors and corners only).
- **Still to go through:** tables, sliders, regressions, the inference screens, the theme picker (it still
  offers the calculator's own themes, which the quiz now mostly overrides: hide it or keep it?), tooltips, the
  intersection dots (dark on dark at night), segmented controls (still square), error tips, the scroll bar.
- More menu: the flagpole stands over the question mark's dot; Keyboard shortcuts presses its key down and up
  before the list opens.
- **Security decisions changed:** NO daily cap. Sign-up limits and one question at a time: later, on his word.

### Seventh round (2026-11-17, late): calculator rows and settings

Built with the same method as the sixth round (variables set from the quiz; defaults in `styles/tokens.css`
leave the calculator unchanged elsewhere).

- **Rows** are cards like an answer (`--kc-row-gap/side/radius/fill/shadow`). A table sits in the same card;
  its cells are not restyled yet.
- **Switches** are the quiz's own: size, green, white thumb (`--kc-toggle-*`).
- **Radians / Degrees** is a tray with a pill for the choice (`--kc-seg-*`).
- **Text Size:** the default is in the middle of the track for every host (`sizeStop`, `sizeAtStop` in
  `TextSizeSlider.tsx`); the notches are quiet dots.
- **Left out of Graph Settings in the quiz:** the theme picker and the layout choice
  (`--kc-show-theme/layout: none`).
- **The calculator makes no sound** (founder, 2026-11-23). Its key sounds and their setting are gone. The
  rest of the site is silent too (founder, 2026-12-07).
- **A row's color circle only shows and hides its line** in the quiz (`--kc-style-menu: 0`, read by
  `styleMenuOff`): no style menu on a click, a long-press or Shift+Enter. The menu's code is kept.
- **Open question to him:** which "dots" look too striking. The graph's key-point dots are already plain black.
- **Next, in his order:** tables, sliders, regressions, the statistics screens; then tooltips, error tips, the
  scroll bar, the key-point dots at night.

### Eighth round (2026-11-17, late): calculator details, and Exit moved on phones

- **Phones:** the clock is at the left of the top row and Exit at the right, over More, so Exit is not pressed by
  mistake for Calculator (his reason). Desktop is unchanged.
- Calculator, all by variables set from the quiz (defaults in `styles/tokens.css`):
  - the row in hand has a softer ring (`--kc-focus-bar` at half strength);
  - no numbers on rows (`--kc-show-row-number`), no arrows on pop-ups (`--kc-show-arrow`);
  - the gear turns while pressed (`toolbar.css`, for every host);
  - the wrench, zoom and home buttons are the quiz's panes (`--kc-pill*`, 40px); no zoom buttons on phones
    (`--kc-show-zoom`, set under `.compact`);
  - key points are ink dots with a rim of the paper, white by night and black by day, and the dot that follows
    a curve has an ink rim (`--kc-poi-ink`, `render/draw-poi.ts`);
  - a thin scroll bar (`--kc-scrollbar-*`); tips are ink with the solid's color for words (`--kc-tooltip*`).
- **Calculator browser tests:** the suite's bundled test browser is not installed on this computer. Run it on
  the installed Chrome with a small config that sets `channel: "chrome"` (see the session's result below).
- **Next:** table cells, sliders, regressions, the statistics screens, error tips, and the add menu's rows.

### Calculator memory and screens (2026-12-01): built, awaiting his verdict

Branch `claude/calculator-memory-screens`. He asked for these on 2026-12-01 ("do all of them except video").

- **Memory.** Every question keeps its own calculator: leave question 3, come back, and its rows, table, sliders
  and graph window are there; a question's first visit is clean. Kept in the tab (`sessionStorage`), so a
  reload keeps it too. A **bookmarked** question's calculator is also kept with the bookmark in the browser
  (`localStorage`, by question id), so it is there in a later quiz and behind a new **Calculator** button in the
  Mistake Log's question view (shown only when there is kept work). Taking the bookmark off deletes it. Nothing
  goes to the server; it does not follow the student to another device. Code:
  `src/components/calculator/host/calculator-memory.ts`, `host/quiz-host.ts`, `src/lib/quiz/saved-calculator.ts`,
  `_portal/MistakeLogCalculator.tsx`. Spec: AR-58.
- **This replaces** his 2026-11-17 wording ("until the next question, then starts clean"): going back to a
  question now finds its work. Say so when showing him.
- **Screens.** Tables, sliders, regressions, the statistics screens and error tips are on the quiz's glass by
  the same method as the sixth round (new `--kc-*` hooks in `styles/tokens.css`, set in the quiz's calculator
  block). Eight vague error messages now say what to do. The error marker has a finger-sized press area. A
  slider says its value to a screen reader.
- **Not built:** box plots, histograms, dot plots, `stats()`, `random`, and the chi-square, uniform, Poisson and
  geometric distributions (spec Phase 3 and 4). The Mistake Log's calculator keeps the calculator's own title
  bar, for its X; he has not seen it.
- Pictures and a clip: `prototypes/shots/calculator-2026-12-01/`.

## Sweep of the student portal, and the More tab (2026-11-17)

He asked for a sweep of every student screen on phone, tablet and desktop. Every page was opened
at 390, 820 and 1440 wide (and Schedule at 320), dark and light, and looked at full size. No
page scrolls sideways and nothing hangs off an edge. What was found and fixed:

- **The More tab opened nothing.** It is the last of the five on a phone and a tablet, and it had
  no page, so Chat (Private), the Mistake Log and Rewards could not be reached there at all. It
  is now a page (`More.tsx`, `more.module.css`): a row for each page the plan's menu has that the
  five have no room for (`tuckedIn(plan)`), then the student, Light or Dark, and Sign out (which
  a desktop keeps in the profile's menu; that menu moved into the same file as `AccountMenu`).
  A page opened from More has a "More" button back and keeps More lit in the bar; the Mistake
  Log opened from Progress still goes back to Progress. More carries Chat's unread count when
  Chat is inside it. **Settings has no page yet**, so More has no Settings row; add one when it
  exists. He has not seen the More page.
- **Schedule, next-session card on a phone:** Join has the whole width and Move and Cancel share
  the row under it (Cancel used to drop to a row of its own).
- **Small lettering:** the exam countdown's labels on a phone are 11px (were 10) and the
  calendar's "SAT" 10px (was 9).
- **Seen and left alone** (judgment calls, for him): on a tablet Homework's top card has empty
  room at its right; on a desktop a Private student's single chat fills the left half only.

## Pain points for the next portals (2026-11-17)

`prototypes/portal-pain-points-2026-11-17.md`: what parents, tutors, owners, teachers and school
buyers complain about and praise in other companies' products, with sources and how far to trust
each part, and my reading of what it means for the parent, tutor, admin, teacher and school
portals. Read it before designing any of them. He has not responded to it yet.

## Schedule (2026-11-17, fifth version)

The Private student's Schedule tab, on `/dev/shell?plan=private`. His answers and every round of
verdicts are in the memory note `project_calendar_spec.md`. He approved the painted photographs
("Great. This looks good") and sent a round of fixes, all made; he has not yet seen them judged.

- **Hours:** the student's own character, the hours left, and a square for every hour, **ten to a
  row** (20 hours: two rows of ten; sized to fit up to fifty): green and glowing is free to book,
  blue is booked, gray is used; half an hour is half a square. A square that changes pops; hours
  just bought land one by one.
- **Next:** the whole card is a picture of a place in the light of the session's hour (see the
  next bullet). The date and time sit low on it over a shade that is as tall as the words (so
  it holds however they wrap) and fades out above them; measured against the palest pictures,
  the date and the time keep a contrast of at least 4.5 to 1. **Join is on the card**: until 5
  minutes before it says how long is left, in glass; then it is **the page's own green button**
  (`--go`, like Add hours and Confirm), with 10 minutes of grace. Move (blue) and Cancel (ruby)
  beside it. With nothing booked the card shows the sky as it is now. No tutor line, no time zone.
  `&soon=3` shows Join open.
- **Zoom links (for later):** a session has `joinUrl`. When the tutor's or the admin's portal sets
  one, Join opens it in a new tab (`meetingOf` in `scheduleData.ts` lets only an https address
  through) and marks the session joined. Nothing sets it yet: that comes with those portals.
- **The picture behind the next session: a real photograph, painted, then brought to life.** The
  history: he found every scene drawn in code "really cartoony", then plain photographs "too
  real", and approved the halfway. The scenes drawn in code are deleted.
  - `scripts/dev/paint-scenes.cjs` (run with the dev server up) lays each photograph in
    `public/scenes/` down in soft round brush strokes with storybook color and writes a
    `-painted.jpg` twin beside it. No AI: it is a filter, drawn on the graphics card. A place with
    a photograph of its day and none of its night also gets a night made from the day (moonlit
    blue). Options: `--brush`, `--passes`, `--keep`, `--color`, `--only <place>`.
  - **Eleven places**, every one he named: lake, mountains, cottage in the woods, beach with
    palms, desert dunes, jungle, bamboo forest, river (with a lagoon at sunrise), sakura, a
    blossoming orchard, and a flower meadow (the butterfly garden). Each has day, sunset and
    night; seven also have their own sunrise. Three nights are made from the day's photograph
    because no good real one was found: beach, sakura, orchard. He has not seen the ten new
    places yet.
  - `scenes/photos.ts` lists the places (`PLACES`), each with the lights it has, and for each
    picture where its sky ends, where its water is, what sways and what lives there.
    `pictureFor(seed, sky)` gives each session its own place (by its start time) among the places
    that have that light; sunrise and sunset stand in for each other.
  - `SchedulePhoto.tsx` adds the motion: water that ripples and glitters, mist, whatever stands in
    the wind swaying, ducks with wakes, a frog that leaps and leaves rings, birds, butterflies,
    falling petals, sand blowing off dunes, and at night fireflies, twinkling stars and a
    shooting star; the camera drifts.
  - To look: `&place=lake` (one place), `&sky=night|sunrise|day|sunset` (one light),
    `&photo=real` (the plain photograph, **the backup**), and `/dev/scenes` (every place in every
    light; `?place=`, `?sky=`, `?photo=real`). Sources of every photograph are in
    `public/scenes/README.md`; all are public domain.
- **Book:** whole weeks from **Sunday to Saturday**, with **no month label** in the squares. Dates
  are **squares with small rounded corners at every width** (`--tile` in
  `scheduleBook.module.css`). A day the tutor has time is **lighter than the glass behind it**; a
  day with none (the tutor's Sundays, in the stand-in) is **only an outline**; a day with a
  session of the student's own is filled with **one tone** of that session's sky (`--sky-fill`,
  with `--sky-ink` for lettering that reads on it: dark on the light ones) inside a border.
  **No two-color gradients anywhere** (his rule; one tone, lighter to deeper, is fine). The SAT's
  day is **ruby with a white outline and "SAT" in white, and a light crosses it** (off with
  reduced motion): this is where booking stops. One pill glides between dates (GSAP).
- **Times:** the tutor can be booked **from 8 am to midnight on the tutor's own clock**
  (`TUTOR_ZONE`, Central, and `TUTOR_HOURS` in `scheduleData.ts`; he said "my time", and Central
  is what the chat's hours use; he has not confirmed the zone). They are shown **in the student's
  own time**, and a time past the student's midnight is listed **under the student's next day**
  (`tutorStarts`, tested with New York). A session must end by the tutor's midnight. The list
  **scrolls on its own** with a bar that is always visible; taken times are grayed out; each time
  wears the color of its sky but **there are no sun or moon icons**. Which times are taken, and
  the closed Sundays, are a stand-in: **he will set his own availability in his own portal.**
- **Work on:** five things. Three skills that most need work (`recommend`), then **Pacing**,
  which shows **the student's pace now** ("1:24 a question", the Progress page's own number; a
  stand-in student's until results are read) and never a level, then **Full-length exam review**
  in **gold**. **Test-taking strategy is not offered.** Then a note for the tutor. **There is no
  "Every week" booking**: he took it out for fear of double bookings.
- **Booked or moved:** the whole screen celebrates (`ScheduleCheer.tsx`): confetti, the character,
  the day and time. It closes itself or at a press.
- **Sessions list:** each row washed with its sky, the date on one tone of that sky inside a
  border with lettering that reads on it (dark on the light ones), a friendly
  day word ("Tomorrow", "Saturday") and the length. No small pictures in the rows. Upcoming has a
  count on its tab; Past has none. A past session has a ring with a filled play mark, set a little
  right of the middle so it looks centered.
- **Calendar offer:** on a wide screen a small banner that slides in at the top right; on a phone the first thing on the page. Apple Calendar and
  Google Calendar stacked, each with its own icon (Apple Calendar's from Wikimedia Commons, Google
  Calendar's from the open svgl.app library).
- **Time zones are never written.** Every time is the student's own.
- **Add hours is real** (`SchedulePay.tsx`, `src/lib/schedule/hours.ts`, `/api/schedule/hours`):
  - One Stripe payment is opened when the tab opens; choosing another number of hours changes that
    same payment. The price is always worked out on the server.
  - **Card on file first:** if Stripe holds a card for the family, the sheet is one "Pay $X" button
    with "Visa ending 4242" under it: one press closes the purchase, on desktop as on a phone. A
    card used for hours is kept for next time (asked of cards only, so the pay-later ways stay
    offered). A Private package bought through the signed-in checkout now keeps its card too
    (`createCheckoutSession` in `stripe/client.ts`); a package bought through the guest checkout
    does not link its card to the account yet.
  - With no card on file the one-tap ways come first: Apple Pay and Google Pay on a phone (asked
    for in every browser that can), Link and Google Pay on a wide screen, where Apple Pay is left
    out. Everything else is behind an underlined "More ways to pay", with the most used ways first
    in the list (card first).
  - **Bulk is cheaper** (`hoursPriceCents`): each whole Private 20 inside the number is charged at
    the Private 20 price from `offer.ts` ($2,495 for 20, so 40 is $4,990); other hours are $149.50.
    No number of hours costs more than the next whole package: 17 to 19 hours are charged as 20,
    and the sheet offers 20 for the same price. He has not confirmed this exact rule.
  - Paid, the sheet celebrates (confetti, the character, the new hours as glowing green squares)
    and the hours card fills in.
  - Each paid purchase is kept once in `private_hour_purchases` (migration `20261117060000`, not on
    production until merge), by the page and by the webhook's new `payment_intent.succeeded` case.
    **The live Stripe webhook must be sent that event** (Dashboard, Developers, Webhooks).
  - **On a live Stripe key it refuses until `PRIVATE_HOURS_SALES=on`**, because bookings are not
    real yet.
  - Tested in Stripe's test mode with the published test card: 5 hours by card (12 to 17), then 1
    hour with that card on file in one press (17 to 18). Apple Pay and Google Pay cannot be tried
    on localhost: they need the registered domain.
  - The round "stripe" badge at the bottom right is Stripe's own test-mode tool. Customers never
    see it; the sheet tucks it away on a test key so previews look as customers will see them.
- The pay sheet and the celebrations are set in **Fredoka** (`src/app/fonts/web`, added to
  `portalFontVars`), because he did not want the serif on a "fun, engaging, point-of-payment page".
- Rules are pure functions in `scheduleData.ts` with tests; motion is GSAP in `scheduleMotion.ts`.
- States to look at: `&pack=10`, `&soon=3` (Join open), `&soon=-4` (already begun), `&empty=1` (no
  hours), `&full=1` (nothing open).

Sessions are still a stand-in held in memory. Not built: real bookings against the tutor's calendar
(the old `src/components/student-portal/calendar/` reads real bookings and is not connected here),
counting hours from real purchases, the real calendar feeds, a real recording player, the reminders
(email the day before, a text an hour before: texting needs a provider and his OK), the parent's
side, the tutor giving the late change back, the 30 minutes added when a tutor misses a session,
and real results behind "Work on" (it reads the Library's stand-in levels). The 12-month expiry and
the 30 minutes are promises to families and are not in `offer.ts` or the terms yet. His "monthly
limit or 3" was read as three moves a month and is not confirmed.

## The rebuilt portal is the only student portal (2026-11-21, PR 309)

The founder asked for the new portal to be the only one, student first, real data first (parent,
tutor and admin portals stay until their new versions exist). On branch
`claude/student-portal-swap` (built on PR 307's branch), not merged.

- **Where it lives:** `src/app/dashboard/student/_portal/` (moved from `src/app/dev/shell/`). The
  real page is `/dashboard/student`; `?page=library|progress|mistakes|rewards|homework|schedule|
  chat|settings` opens a tab. `/dev/shell` still shows the same portal with the made-up students and
  the demo switches (`?real=0` there forces the stand-ins when signed in).
- **Data:** read once on the server by `src/lib/portal/load.ts`, handed down through
  `_portal/portalData.tsx`. One file per screen in `src/lib/portal/`: `progress.ts`, `mistakes.ts`,
  `homework.ts`, `schedule.ts`, `rewards.ts` (+ `reward-actions.ts`), `settings-actions.ts`.
- **The 72 skills:** the bank is still tagged with the 92 old sub-skills, so each of the 72 reads the
  sub-skills that cover it (`src/lib/portal/skill-bridge.ts`, average of the practiced ones,
  rounded down). Delete the bridge when the retag lands.
- **Rewards:** coins are the existing point awards less what was spent; boxes, passes and the outfit
  are saved in a new table `portal_rewards` (migration `20261121200000`, applied on merge).
- **Schedule:** sessions from `bookings`, hours from the package plus `private_hour_purchases`, open
  times from the tutor's Cal.com calendar; book, move and cancel go through `/api/bookings/*`. The
  Schedule's own rules (three moves a month, one late pass, 90 and 120 minute sessions) are not
  enforced by that backend, which allows one move per booking and one length; real bookings are 60
  minutes.
- **Deleted:** the old Today, Homework, Library (with course and endless), Progress, Rewards,
  Schedule, Chat, quiz history, Settings and invite-parent pages and their components.
- **Still on the old look:** the scholarship page, and the old frame (`StudentPortal.tsx`) that
  `/billing`, `/join/class`, the tutor-code page, `/learn/tests` and the quiz screens' menus use.
  Each needs a page in the new look.
- **Still made up:** characters' unlock progress on Rewards, strategy quizzes, flashcards and Word
  Line (no pages yet), recordings and notes on past sessions.

## Quiz tools (2026-12-01): built, awaiting his verdict

Four items from his open list (memory: `project_quiz_engine_open_items.md`). Each already existed
in a first form; each was redesigned in the quiz's glass. Pictures, recordings and the two
alternatives for each open pick are in `prototypes/shots/quiz-tools-2026-12-01/` (its README says
which is which). Branch `claude/quiz-tools`.

- **Pen** (`PencilStrip.tsx`, `InkLayer.tsx`, `src/lib/quiz/ink/gestures.ts`): the tools are one
  small pane of glass in a row of their own. Pen or Eraser (a lens slides between them), the five
  inks side by side so a color is one press, then Undo and Redo. With the eraser in hand the inks
  give way to Clear all. The eraser shows as a soft ring and takes strokes as it passes, not when
  it lifts; one pass is one Undo. A mouse or finger line is rounded through its points. Two
  fingers tapped together undo (phones and iPads).
- **Highlighter** (`HighlightMenu.tsx`, `AnnotationLayer.tsx`): pressing a highlight opens one
  pane: its three colors, Note, Remove. A note is kept as it is typed (no Save); pressing anywhere
  else puts the pane away. A highlight with a note carries a small slip at its end, and resting
  the pointer on it shows the note. From the keyboard: Tab reaches each highlight, Enter opens
  it, Delete removes it.
- **Question selector** (`Navigator.tsx`, `nav.module.css`): tiles of glass. Unanswered is
  see-through, answered is filled, right and wrong are a soft tint across the tile, the question
  in front is the ink itself. Above them, a word and a count to look for (All, Unanswered or
  Missed, Marked, Saved); choosing one dims the rest in place. A phone gets a sheet with a handle.
  "Check your work" uses the same tiles.
- **Endless bar** (`Rewards.tsx`, `rewards.module.css`): bare dots, no track (his pick, 2026-12-01). One dot
  at the start, one more with each question up to ten; past ten the new dot comes in on the
  right and the oldest fades out on the left. Older ones scroll back and the count opens the
  selector. Endless mode itself (hearts, its start page, the server's picking by
  skill, domain and section) was already live from the 2026-11-22 build; nothing there changed.
- **His picks (2026-12-01):** the selector's tiles as built, and the bare dots for the endless
  bar. The other looks are deleted. The quiz's test page has an Endless demo now (`?set=instant&endless=1`).
- **Not done here:** the calculator (another session), the Playwright quiz specs were brought in
  line with the new controls but not run (this Mac has no matching Playwright browsers).

