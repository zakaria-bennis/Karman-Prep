# The new tutor application: a working drawing

Open it at `/dev/tutor-application` on the dev server. `?list=1` lists every screen. It returns 404 in production, saves
nothing outside the browser, sends nothing and reads no database. Nothing on the live site changed.

- `phone.mp4` and `laptop.mp4`: the whole way through.
- `swan.mp4`: the swan, close up.
- `phone/` and `laptop/`: every screen as a picture.

## What it is

One place from the first moment to the last: a still lake in mist, before sunrise. There is no card, no panel and no
website bar. Each answer lets more light over the water. On sending, the application folds into a letter and drifts down
to the lake. A swan lands, takes it and flies off with it into the sunrise.

Steps: a greeting; name, email and 18 or older; best SAT score and resume; one lesson on video; a look over it; send.
The progress bar is the onboarding's own component (`src/app/onboarding/_steps/Parts.tsx`), not a copy.

The page is always dark, by day too: it is one hour at one lake.

## The question

Pressing Record starts the recording. Only then does the page ask the server for a question, so before that it is not in
the page, in its code or in anything it loaded (`question.ts`; checked in the browser by reading every answer the server
gave). It keeps recording while they read and teach. Recording again gives another question.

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

## The swan

It is built and rendered in code (`scripts/dev/tutor-lake/`): body, about 5,000 feathers, wings, wingbeat, landing and
the letter in its bill. The page plays that as a small film laid into the lake (2 MB on an iPhone, 3.5 MB where only the other format plays, fetched while they are on
the video step), with its reflection, rings and spray drawn live. If it is not ready in time, or with reduced motion, the
light comes and the last words stand, and nothing flies.

    python swan_film.py <folder> way
    python swan_film.py <folder> swan 640 40 0 510 1
    python swan_film.py <folder> mirror 360 16 66 430 1
    python pack.py <folder> public/tutor-lake

## Before it is built for real

- The videos go to Cloudflare R2, private, not to Supabase storage: the free plan there holds 1 GB in all, about 20
  videos. The phone sends its video straight to R2 in parts, so a weak connection goes on where it stopped. Only an admin
  can open one, and each is removed after a time the founder chooses. The live application still uses the Supabase bucket
  (`src/lib/apply/store.ts`); that changes with the real build.
- The question's attempt and the R2 upload start together, so the parts arrive while they teach.
- Try it on an iPhone and on a middle-price Android phone. Neither was at hand: it was checked in Chromium only.
- The cookie notice must be answered before the recording step, or it covers the question on a phone.
- The words move to `src/lib/marketing/site-copy.ts`; the amounts to `offer.ts`.
