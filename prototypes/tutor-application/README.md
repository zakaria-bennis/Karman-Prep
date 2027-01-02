# The new tutor application: a working drawing

The real page is being built at `/teach` from this drawing (`src/components/site/teach`, `src/lib/apply`), and the drawing's
own address is gone. What is built and what is left stands in the pull request. Below is the drawing as it was approved.

Open it at `/dev/tutor-application` on the dev server. `?list=1` lists every screen. It returns 404 in production, saves
nothing outside the browser, sends nothing and reads no database. Nothing on the live site changed.

- `phone.mp4` and `laptop.mp4`: the whole way through, with every shape of the opening first. The pointer on the laptop was
  added for the film. Each one comes closer to the math question once, so the equations can be read.
- `link.mp4`: the private link, made on a phone and opened on a laptop.
- `flight.mp4`: the letter and the tern, close up.
- `phone/` and `laptop/`: every screen as a picture.
- `week-shapes.webp`: the three shapes drawn for the week. The middle one was chosen: it is the easiest to press.

## What it is

The first page is one screen: a title, a short paragraph and one button. Beside them are thousands of points of light. They
rise like mist from the water and gather into one figure after another:

1. A 30-60-90 triangle, with x, x√3 and 2x.
2. A 45-45-90 triangle, with x, x and x√2.
3. The quadratic formula, all of it: x = (−b ± √(b² − 4ac)) / 2a.
4. Keep, change, flip: 2/3 ÷ 4/5. Then the sign changes, and the 4 and the 5 trade places: 2/3 × 5/4.
5. One from Reading and Writing: "The rain stopped; we went out." The semicolon comes last.

Each stands still for more than two seconds. `shapes/figures.ts` lays them out and `figures.test.ts` checks them.
`shapes/engine.ts` moves them on the graphics card: a soft spring for each point and one slow current for all. It draws 30
times a second while a figure stands, and stops out of sight. With reduced motion one triangle stands still. A press on the
drawing holds it, and another lets it go on. The letters come from real typefaces (`public/tutor-lake/CREDITS.md`).

The button opens a still lake in mist, before sunrise, that stays to the end. Each answer lets more light over the water.
On sending, the application folds into a letter and is thrown up into the air. It tips back, slows and hangs at the
top, and an Arctic tern that was already coming by takes it in passing, dips under it and is gone into the sunrise.

The questions stand on five short screens (`src/app/dev/tutor-application/ask.ts`):

- **Your name**, email, and 18 or older.
- **Where you are:** the country first, in a list that can be searched, with the United States on top. The state is asked
  only for the United States. The phone takes numbers from any country.
- **Your week:** hours from under 5 to 35 to 40, all 21 times, and the first day.
- **Your setup:** computer, camera, microphone, reliable internet, and a tablet with a pen. Yes or no to each.
- **Your score and resume.**

Nobody is asked for a time zone (`where.ts`). It is read from the device's own clock setting and kept only if the country
and state they chose really have it. Otherwise it is the zone where most people there live. This is exact for Russia and
Texas too, and needs no IP address.

Nobody picks a section or a format. The first page says it in one sentence: every tutor teaches both sections, in
one-on-one sessions, small classes and workshops.

The drop-downs, the calendar and the week are Karman's own (`Drop.tsx`, `Week.tsx`) and work by hand, by keyboard and for a
screen reader. Then come two lessons on video (reading, then math), and a last look at everything, section by section, with
the button at its end.

The progress bar is the onboarding's own component (`src/app/onboarding/_steps/Parts.tsx`), not a copy.

The page is always dark, by day too: it is one hour at one lake.

## The question

Pressing Record starts the recording. Only then does the page ask the server for a question, so before that it is not in
the page, in its code or in anything it loaded (`question.ts`; checked in the browser by reading every answer the server
gave). It keeps recording while they read and teach. Recording again gives another question.

The question is drawn by the quiz's own components (`QuizQuestion.tsx`), so it looks as it does to a student. Exit, Next,
the clock and the tools are left out.

The questions here are made up. This repository is public, so none is from the question bank or taken after one.

In the real build:

1. Record starts the recording and asks the server to begin an attempt. The server checks the application's private
   token, picks a question at random from a short list of hard ones that the founder has chosen, leaving out those this
   applicant has seen, and writes down the attempt, the question and the time.
2. The list holds only question ids, in the database and never in the code. The answer and its explanation are never sent.
3. The upload names its attempt. The server refuses one that comes much later than the recording could have lasted. The
   founder sees every attempt, so asking again and again to shop for a question is visible. There is a limit on attempts.
4. What this cannot stop: someone filming the screen with a phone, or a second person applying to see questions. The list
   should be long enough, and changed now and then. A video chosen from the device instead of recorded (offered only when
   the camera does not work) should be marked as such for the founder.

## Two questions for the teaching call

These left the form and are asked live. In the real build they stand on the admin's page for the teaching call, each with
room for notes:

- Why do you like tutoring?
- Tell me about a student you helped. What were they stuck on, what did you do, and what changed?

## Continue on a laptop

At the two videos, a phone offers "Continue on a laptop". It makes a private link with three ways to send it: Share (the
phone's own sheet, with AirDrop), Copy, and an email to the address they gave. The laptop opens at the same step with
everything filled in. A laptop does not show the offer. In this drawing the link opens the made-up applicant on the same
dev server, and no email is sent.

In the real build:

1. The link is long and random, at least 128 bits. The server keeps only its hash. Nothing of the person is in the address.
2. It works for seven days. Making a new one ends the old one, and the applicant can end it from the phone.
3. After the application is sent, it opens nothing any more.
4. The page is never indexed (`noindex`), sends no referrer, and is left out of analytics.
5. The answers and the files are saved on the server from the first screen on, so there is something to open. A video made
   on the phone is there as well.
6. The email goes only to the address in the application, and only a few times an hour.
7. If both are open, the last change wins, and the other one says so.

## Gift cards

Nothing is given for the application itself, and nothing is sent by the page. The founder sends each thank-you, one to a
person, after meeting them live.

## The tern and the letter

`scripts/dev/tutor-lake/flight.py` works the flight out. The letter weighs 12 grams and is pulled by gravity and by the
air on each part of its face, so it slows, tips and flutters. Its throw was found by trying thousands of them until the
letter came down to where the tern would be. The tern flies at 7 to 8 meters a second, slows to 5 at the catch, drops
about 30 centimeters under the pull, and beats its way back to speed. At the catch time runs slower, to 0.42. The letter
then hangs from its bill and swings in its wind.

The tern is built and rendered in code, feather by feather, and drawn larger than life so it is seen on a phone. The page
plays it as a small film laid into the lake, fetched while they are on the video steps. Until just before the catch the
letter is the page's own, with their name on it. If the film is not ready in time, or with reduced motion, the light
comes and the last words stand, and nothing flies.

    python tern_film.py <folder> way
    python tern_film.py <folder> film 768 40 0 420 1
    python pack.py <folder> public/tutor-lake

## Before it is built for real

- The videos go to Cloudflare R2, private, not to Supabase storage: the free plan there holds 1 GB in all, about 20
  videos. The phone sends each video straight to R2 in parts, so a weak connection goes on where it stopped. Only an admin
  can open one, and each is removed after a time the founder chooses. The live application still uses the Supabase bucket
  (`src/lib/apply/store.ts`); that changes with the real build.
- The question's attempt and the R2 upload start together, so the parts arrive while they teach.
- Try it on an iPhone and on a middle-price Android phone. Neither was at hand: it was checked in Chromium only.
- The cookie notice must be answered before the recording step, or it covers the question on a phone.
- The words move to `src/lib/marketing/site-copy.ts`; the amounts to `offer.ts`.
