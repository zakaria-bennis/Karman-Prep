# The new tutor application: a working drawing

Open it at `/dev/tutor-application` on the dev server. `?list=1` lists every screen. It returns 404 in production, saves
nothing outside the browser, sends nothing and reads no database. Nothing on the live site changed.

- `phone.mp4` and `laptop.mp4`: the whole way through. On the phone the board is left alone and plays by itself. On the
  laptop the line is clicked (the pointer was added for the film).
- `flight.mp4`: the letter and the tern, close up.
- `phone/` and `laptop/`: every screen as a picture.

## What it is

The first page is one screen: a title, a short paragraph and one button. On the right is a student's work on the quiz's own
board, with one honest mistake: the 6 kept its plus sign when it crossed the equals sign. The tutor's red pen has ringed it.

| As it was written | Put right |
| --- | --- |
| 2x + 6 = 14 | 2x + 6 = 14 |
| 2x = 14 + 6 | 2x = 14 − 6 |
| 2x = 20 | 2x = 8 |
| x = 10 | x = 4 |

- Touch the ringed line: the red pen puts the minus in, and each line below is rewritten in turn.
- Touch a right line: it gets a small green tick.
- Touch a line that follows from the slip: the ring swells once, to say "look up there".
- Touch nothing: after about eight seconds it plays once by itself.
- With reduced motion the corrected work stands there. Each line is a button, read aloud as it stands.

The handwriting is real pen strokes from a public collection (`public/tutor-lake/CREDITS.md`), not a font.

The button opens a still lake in mist, before sunrise, that stays to the end. Each answer lets more light over the water.
On sending, the application folds into a letter and is thrown up into the air. It tips back, slows and hangs at the
top, and an Arctic tern that was already coming by takes it in passing, dips under it and is gone into the sunrise.

The questions are the ones approved on December 31 (`ROUND-4.md`), on eight short screens
(`src/app/dev/tutor-application/ask.ts`). The drop-downs and the calendar are Karman's own (`Drop.tsx`) and work by hand, by
keyboard and for a screen reader. The state's list has all fifty states and DC. The time zone is filled in from the device.
Then come two lessons on video (reading, then math), and a last look at everything, section by section, with the button at
its end.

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
