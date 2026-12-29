# Tutor portal: report (2026-11-30 night)

Built from scratch on the student portal's own world and parts: the live landscape, the glass rail
on a desktop and the bar of five on a phone, the lens that glides, the springs, the sounds, the
Mistake Log's question view and the Schedule's painted places. The old tutor screens are deleted.

## Round three (2026-11-30 afternoon): Zoom transcripts and homework to confirm

His words: each tutor keeps their own Zoom plan (no seats on a Karman account); Karman reads each
session's full transcript, word for word with who said what, through Zoom's API to write the
status; homework is chosen automatically and the tutor only confirms it.

### What changed

1. **Zoom transcript pull.** A tutor connects their own Zoom once (user-level OAuth). Tokens are
   kept on the server, encrypted, and never reach a browser. After a session the transcript
   arrives two ways: Zoom calls `/api/webhooks/tutor-zoom` when it is ready
   (`recording.transcript_completed`), and opening the status page fetches it if it is not kept
   yet. Either way it is kept as the session's transcript (tutor and admins only) and the status
   is drafted from it. Sessions on a personal meeting link are matched by start time (the
   recording closest to the session's start, within an hour).
2. **Set-up check** in Account, under Zoom: four lines, each "Ready" or one action: Zoom connected
   (Connect), Paid Zoom plan (Upgrade), Cloud recording on (Turn this on), Audio transcript on
   (Turn this on). Read from Zoom's user API once connected. Until Karman's Zoom app is
   registered the first line says "Coming soon" and the rest "After connecting".
3. **Works today with no Zoom app:** the one notes box on the status page now takes a dropped or
   uploaded Zoom transcript file (.vtt) or any notetaker's, or pasted notes. It is kept word for
   word, one turn a line: `[0:12:05] Maya Chen: I picked B because...`. A line above the box says
   where it came from, how long it is and who spoke, and opens the full text. The one-off
   Fireflies key field is gone; "Get it from Zoom" and "Get it from Fireflies" show only when that
   account is connected.
4. **Homework to confirm.** One card: up to three picks, each with a one-line reason, "Confirm" as
   the main action and a quiet "Change". The rules, in order, over real data:
   taught today and still missed this week ("Taught today; 3 of 8 right this week"), this week's
   weakest (at least 3 answered, under 70% right), taught today, slow this week against the SAT's
   own pace ("Slow this week: 2 min 30 s a question"), and what cost the most on the last exam.
   Each overdue set leaves room for one fewer new set. With `ANTHROPIC_API_KEY` set, the model may
   reorder or narrow the picks, choosing only by number among those real candidates; anything else
   it says is ignored. "Always assign after each session" skips the Confirm: the picks are set as
   the status goes out.

5. **Zoom set-up guide** (his addition: assume the best for Zoom, and a picture-based guide). In
   Account, under Zoom, and from a session's notes ("Get transcripts from Zoom on their own").
   Six steps, one card each, in order: Check your Zoom plan, Turn on Cloud Recording, Turn on
   Create audio transcript, Record every meeting on its own (Automatic recording, Record in the
   cloud), Connect Zoom to Karman, Run a one-minute test. Each card has a picture, at most two
   short lines and one action. A step shows Done by itself when the set-up check sees it (the test
   is done once a recording from the last two weeks has its transcript). Back and Next sit at the
   bottom on a phone, in thumb reach; the picture sits beside the words on a desktop. Motion is off
   with reduced motion.
   - Pictures are drawn in code (`ZoomPictures.tsx`): a plain sketch of Zoom's web settings with
     the switch picked out by dimming the rest, a soft tint and a pointer (no outline). They are not Zoom's screenshots or artwork. To swap in real screenshots,
     save them as `public/tutor/zoom-guide/<step>.png` and list them in `ZOOM_SHOTS` in that
     file; nothing else changes.
   - Labels verified on Zoom's help centre (2026-11-30): "Settings", the "Recording" tab and its
     "General" section, "Cloud Recording" (KB0063923; one page writes "Cloud recording");
     "Advanced cloud recording settings", "Create audio transcript", "Save", and Pro, Business,
     Education or Enterprise (KB0065911); "Automatic recording", "Record in the cloud", "Record to
     computer" (KB0067954); side menu "Meetings", "Webinars", "Recordings and Transcripts",
     "Settings". Not verified: the live web portal itself (help pages can lag), and plan names on
     the pricing page beyond Basic, Pro and Business.
   - Built on his assumption that Pro's cloud transcript names each speaker. The help centre
     implies speaker labels (it lets you rename an "Unknown Speaker") but does not show the file.

6. **Review fixes.**
   - The status's homework sentence names exactly the picks on the homework card, and changes as
     the tutor changes them. The sentence about questions gone over reads naturally for one or
     several.
   - The guide's pictures show the target with the rest dimmed, a soft tint and a pointer, with no
     outline.
   - Step 1 now says only "You need a paid Zoom plan (Pro or higher)."
   - The blank cream area under the status page shows only in a full-page screenshot. In a real
     1440×900 window scrolled to the end, the landscape covers the whole page
     (`r3-status-end-desktop.jpg`).

### Zoom: confirmed by the docs, and untested

There are no Zoom credentials here, so nothing has been tried against a real Zoom account.
Confirmed in Zoom's developer docs (read 2026-11-30):
- OAuth: authorize `https://zoom.us/oauth/authorize`, token `https://zoom.us/oauth/token` with a
  Basic header, refresh with `grant_type=refresh_token`; access tokens last an hour, refresh
  tokens 90 days, always use the newest refresh token (docs: integrations/oauth).
- Beta (unpublished) apps can be used only by members of the developer's own Zoom account
  (docs: integrations/create).
- Webhook URL validation (`endpoint.url_validation`, HMAC SHA-256 of `plainToken`) and the
  `x-zm-signature` check (`v0:{timestamp}:{body}`) (docs: api/webhooks). Both are unit-tested.
- Granular scope names `cloud_recording:read:list_user_recordings`,
  `cloud_recording:read:list_recording_files` (docs: integrations/oauth-scopes-granular).
- `GET /users/{userId}/recordings` takes `from` and `to` (one month at most);
  `recording_files` carry `file_type`, `download_url`, `status`; a `TRANSCRIPT` file exists.
- Zoom's help centre: audio transcripts are saved as VTT files.

Not confirmed (pages truncated or not readable), so check on the first real connection:
- The user settings field names `recording.cloud_recording` and
  `recording.recording_audio_transcript`, and `type` 1 = Basic on `GET /users/me`.
- That the VTT names each speaker as `Name: words` (the parser also reads WebVTT voice tags).
- The `recording.transcript_completed` payload (the code reads only `object.host_id` and
  `object.start_time`, then fetches with the tutor's own token, not the payload's download token).
- The scope names `user:read:user`, `user:read:settings` and `meeting:write:meeting`.

### What you register with Zoom (plain steps)

Corrected 2026-12-29 against Zoom's docs of that day.

1. At marketplace.zoom.us: Develop, Build App, **General App**. In Basic Information choose
   **User-managed** (each tutor connects their own account). Fill in both the Development and the
   Production side; tutors outside your Zoom account use the Production one.
2. OAuth redirect URL, and the same in the OAuth allow list:
   `https://karmanprep.com/api/tutor/link/zoom/callback`.
3. Scopes, seven:
   - `user:read:user` and `user:read:settings` (whose account, and the set-up check)
   - `meeting:write:meeting` and `meeting:update:meeting` (make and move a session's meeting)
   - `cloud_recording:read:list_user_recordings` and `cloud_recording:read:list_recording_files`
     (find a session's recording and its transcript)
   - `cloud_recording:read:recording` (Zoom asks for it before it sends the message in step 4)
4. Access, Event Subscriptions: add one, by Webhook. Event: Recording, **"Recording transcript files have
   completed"** (`recording.transcript_completed`). Who it is for: **only users who have added this app**.
   Address: `https://karmanprep.com/api/webhooks/tutor-zoom`.
   Put the Secret Token on the site (step 5) and deploy first: Zoom checks the address when you save.
5. Four secrets with `npx wrangler secret put`: `ZOOM_OAUTH_CLIENT_ID`, `ZOOM_OAUTH_CLIENT_SECRET`,
   `ZOOM_OAUTH_WEBHOOK_SECRET` (the Secret Token) and `TUTOR_SECRETS_KEY` (item 1 below, if not done).
   The Production side has its own client ID and secret: use those.
6. The deauthorization address, asked for before publishing, is the same as in step 4: when a tutor removes
   the app in Zoom, what we keep to reach their Zoom is deleted.
7. **Tutors on their own Zoom accounts** can connect only once Zoom allows it. Before the app is published,
   press **Request to Share** (Beta Test). Zoom asks for security papers and answers in days; the link lasts
   four weeks, can be made longer twice, and lets in at most 100 people. Until then only people inside
   Karman's own Zoom account can connect. `ZOOM_APP_PUBLISHED=on` once the app is published.
8. Each tutor, once, in their own Zoom (a paid plan): Settings, Recording (shown as Recording & Transcript in
   some accounts), turn on Cloud Recording, Create audio transcript, and Automatic recording in the cloud. The set-up guide in Account
   walks them through it. Transcripts are made in English only, and only for recordings begun afterwards.

### For you to decide

- Picks are set due in a week, like before. Say if you want a different default.
- Transcripts are visible to the tutor and admins. A screen for you to read any tutor's
  transcripts is not built; they are in the `session_transcripts` table.

### Tutor files changed in round three (for the portal consistency session)

- `src/app/api/webhooks/tutor-zoom/route.ts`
- `src/app/tutor/_portal/AccountLinks.tsx`
- `src/app/tutor/_portal/SetupGuide.tsx`
- `src/app/tutor/_portal/StatusPage.tsx`
- `src/app/tutor/_portal/StatusTiles.tsx`
- `src/app/tutor/_portal/ZoomPictures.tsx`
- `src/app/tutor/_portal/settings-actions.ts`
- `src/app/tutor/_portal/status-actions.test.ts`
- `src/app/tutor/_portal/status-actions.ts`
- `src/app/tutor/_portal/tutor.module.css`

Server files (no visuals): `src/lib/tutor-portal/` ai, homework-rec, links, status, status-server,
transcript, zoom, zoom-setup, zoom-webhook (and their tests).

### Screenshots (round three)

In `prototypes/shots/tutor-2026-11-30/`, each looked at full size:
- The set-up guide, every step on desktop and phone: `r3-guide-1-desktop.jpg` to
  `r3-guide-6-desktop.jpg`, and `r3-guide-1-phone.jpg` to `r3-guide-6-phone.jpg`.
- Account with the six-line set-up check: `r3-account-desktop.jpg`, `r3-account-phone.jpg`.
- The status page: `r3-status-desktop.jpg` and `r3-status-phone.jpg`, and scrolled to the end:
  `r3-status-end-desktop.jpg` and `r3-status-end-phone.jpg`. With a Zoom transcript file
  dropped in and opened: `r3-status-transcript-desktop.jpg`. Homework after Change:
  `r3-homework-change-desktop.jpg`.

## Round two (2026-11-30 morning): his first look

His words: balance the desktop, keep it simple, a brief built from the student's data, statuses
baked in, his own Zoom, his notetaker. What changed, in his order:

1. **Balance.** Every desktop page is one even grid: two equal columns, the two tiles of a row share
   one height (tops and bottoms line up), an odd last tile spans the row, and a long list scrolls
   inside its tile. Today is four equal tiles: the next session beside This week, Needs you beside
   a colored Students glance (on track in green, slipping and late homework in coral). A student,
   a class and Account each split into a few views (Plan, Skills, Statuses; Plan, Attendance,
   Students; You, and Zoom, email and notes), so no view has more than four tiles.
2. **The brief.** A student's Plan view is four tiles: **Last exam** (total and change, Reading and
   Writing and Math bars with their change, the skills that cost the most points, how many
   questions ran slow and where), **Struggling with** (the skills missed most since the last
   session, one square per answer, flagged ones counted, "Add" puts one in the plan), **Teach
   today** (the tutor's own ordered plan, started from the brief: move up or down, remove, add any
   of the 72; saved as it changes) and **Homework**. A class's Plan view: the skills the most
   students missed, the spread of the class's latest exams on one line (lowest, middle, highest,
   and each student's score), Teach today for the class, and class posts.
3. **Statuses.** "End session" opens the status page: four tiles. **Status**, drafted in his own
   format (Session Duration with the date, time in the family's time zone and length; Session
   Summary in two paragraphs, third person, past tense, topics and strategies only, ending with
   what remains the priority; Next Steps with the homework and the next session; Best regards and
   the tutor's name; subject "Maya Status (11/28)"). **Send**: their portal always (the parent
   portal's notes and the daily email), Messages (the parent's chat), Email from Karman (replies
   go to the tutor) or From my email (Gmail or Outlook, once linked); plus Copy, Open in my email
   app, and "I sent it myself" to record one sent another way. **Session notes** and **Homework**
   (below).
4. **Homework from the session.** Recommended from what was taught first, then what is still
   missed, then what cost points on the exam, skipping anything already set; preselected, set in
   one press, due in a week. "Always assign after each session with Maya" sets them the moment
   the status goes out.
5. **Zoom.** Account, "Zoom, email and notes": paste a personal meeting link once. From then on
   every session with no meeting of its own has **Start on Zoom** for the tutor (Today's next
   session card and session mode) and **Join** for the student (Schedule) and parent (Sessions),
   using that link. **Connect Zoom** is built behind a configuration check: once on, Start makes a
   real meeting for the session (waiting room on, cloud recording on) and stores its Start and Join
   links on the booking, and "Get it from Zoom" pulls the recording's transcript. Until then it
   says "Coming soon".
6. **Notetaker.** One intake for every notetaker on the status page: paste a transcript or notes,
   upload a .txt, .vtt, .srt or .md file, or "Get it from Fireflies" (the tutor's own key) or
   "Get it from Zoom". The status is drafted again from it. With no AI key it reads only which of
   the 72 skills the notes name (free, private). With the Anthropic key the score report reader
   already uses, it also rewrites the two summary paragraphs from the notes (claude-opus-5-5, the
   same path as `src/lib/score-reports/check.ts`); the rewrite is thrown away if it breaks the
   format.

### Screenshots (round two)

`prototypes/shots/tutor-2026-11-30/r2-*.jpg`: Today, the brief, the status page and session mode
with Start on Zoom, each on desktop and phone; the class's Plan and Account's Zoom, email and notes
on desktop. Checked at full size; fixed after looking: squashed exam bars, a half-empty session
page, a short status box, thin right-hand tiles on Today.

### What is stored, and who sees it

- `session_transcripts`: the transcript or notes as text, with the session, tutor and student.
  Read only by that tutor's actions (and admins with the service role). Never shown to a student
  or parent. RLS on with no policies.
- `tutor_settings`: the Zoom link in plain text (it is a link students open anyway); the Fireflies
  key and the Zoom, Gmail and Outlook sign-in tokens **only encrypted** (AES-256-GCM with
  `TUTOR_SECRETS_KEY`). With no `TUTOR_SECRETS_KEY` on the server, none of these is stored: the
  Fireflies key is typed in for each fetch and used once, and the account links say "Coming soon".
- `tutor_session_plans` (Teach today), `tutor_student_prefs` (always assign).

### What needs you (in order of value)

1. **Merge, then add one secret** (only you can): `TUTOR_SECRETS_KEY`, 32 random bytes in base64
   (`openssl rand -base64 32`), with `npx wrangler secret put TUTOR_SECRETS_KEY`. Without it, no
   key or account link can be kept.
2. **Zoom app:** replaced by the steps in Round three, "What you register with Zoom".
3. **Gmail (From my email):** Google Cloud console, a project, enable the Gmail API, OAuth consent
   screen (External, app name Karman, scope `gmail.send`; Google verifies apps that send mail,
   which takes a few weeks; up to 100 test users work at once), an OAuth client of type Web with
   redirect `https://karmanprep.com/api/tutor/link/google/callback`. Set `GOOGLE_MAIL_CLIENT_ID`
   and `GOOGLE_MAIL_CLIENT_SECRET`.
4. **Outlook (From my email):** Microsoft Entra admin center, App registrations, New, "Accounts in
   any organizational directory and personal Microsoft accounts", redirect (Web)
   `https://karmanprep.com/api/tutor/link/microsoft/callback`, API permissions (Microsoft Graph,
   delegated) `Mail.Send`, `User.Read`, `offline_access`, then a client secret. Set
   `MICROSOFT_MAIL_CLIENT_ID` and `MICROSOFT_MAIL_CLIENT_SECRET`.
5. **Email from Karman** already works wherever `RESEND_API_KEY` is set (it is on the live site).
6. **AI-written summaries** need nothing new if `ANTHROPIC_API_KEY` is already on the live site;
   each status written from a transcript is one call.

### New sentences a tutor reads (round two, for your approval)

- Today: "Students", "on track", "slipping", "homework late", "All students", "Start on Zoom",
  "Zoom link".
- Student: views "Plan", "Skills", "Statuses". "Last exam", "Predicted now 1300", "Cost the most
  points", "Slow on 6 of 98, most in Advanced Math", "No full-length exam yet", "Their score and
  what cost points show here after one." "Struggling with", "Since yesterday", "Missed 3 of 4, 1
  flagged", "Add", "In plan", "Nothing missed", "What Maya gets wrong in practice shows here, most
  missed first.", "Go through the questions". "Teach today", "3 of 5", "You said you'd cover",
  "Covered", "Your pick", "Add a skill", "Choose one of the 72", "Nothing planned", "Add a skill
  below, or from what they missed.", "Assign these". "Statuses", "No statuses yet", "The status
  you send Maya's parents after each session shows here.", "Status for Maya's parents".
- Class: views "Plan", "Attendance", "Students". "Since the last class", "2 of 4", "Last exams",
  "Middle 1250", "lowest", "middle", "highest", "No exams yet", "Each student's latest
  full-length score lands on this line after their first.", "Assign these to the class",
  "Nothing posted yet", "Homework you set for the whole class shows here."
- Session: "Start on Zoom", "End session", "Add your Zoom link in Account, then Start opens it."
- Status page: "Status", "From the session" / "Uses your notes" / "Written from your notes",
  "Subject", "Send to Maya's parents", "Their portal", "Messages", "Email from Karman", "From my
  email", "Send", "Copy", "Open in my email app", "I sent it myself: save it to their portal",
  "No parent email on file, so it goes to their portal.", "Email is off on this server, so it goes
  to their portal.", "Copied. Paste it into a text or an email.", "Maya's parents have it", "In
  their portal, in Messages, by email." "Session notes", "Only you see these", "Paste a transcript
  or notes from Zoom, Fireflies, Granola, Wispr or any notetaker. The status is written again from
  them.", "Use these notes", "Upload a file", "Get it from Zoom", "Get it from Fireflies",
  "Fireflies key, for this one fetch", "Added. The status uses it now.", "No transcript was found
  for this session yet." "Homework", "Taught today", "Still missing it", "Cost points on the
  exam", "Assign 3", "Set, due in a week.", "Always assign after each session with Maya", "Nothing
  to add", "Homework set too, as you asked for every session."
- Account: views "You", "Zoom, email and notes". "Your meeting link. Start opens it for you, and
  Join opens it for your students and their parents.", "Your Zoom link", "Save", "Connect Zoom",
  "A meeting for each session, and its transcript for the status.", "Connect", "Disconnect",
  "Coming soon", "Email", "Statuses can go out from your own address. Until you link one, they go
  from Karman and replies come to you.", "Gmail", "Outlook", "Link", "Unlink", "Notetaker",
  "Granola, Wispr, Otter or any other: paste or upload the notes on a session's status page.
  Fireflies and Zoom can be fetched from there too.", "Fireflies key", "Save key", "Remove",
  "Saved, encrypted.", "Fireflies keys can't be kept here yet. You type yours in when you fetch a
  transcript, and it isn't kept."
- The status itself: see `src/lib/tutor-portal/status.ts` (every sentence the draft can write).

### Follow-ups

- `src/app/tutor/_portal/tutor.module.css` is about 1,500 lines; the size check skips CSS, but it
  should be split by screen.
- Statuses are for Private sessions (bookings). A class has its brief and plan, but no per-family
  status yet.

## Design and feature calls (mine, for your verdict)

1. **One portal, two menus.** A Karman tutor: Today, Students, Schedule, Chat, Pay. An affiliate
   tutor: Students, Code. On a phone the fifth picture is the tutor's initial (Account), and Pay is
   reached from there.
2. **Today is about the next session.** The next session sits on the same painted place the
   student's Schedule shows for it (same picture, picked by its start time), with "Open brief" and
   "Start session" on it, and "Join on Zoom" ten minutes before. Under it, one list: "Needs you"
   (notes owed to parents, questions students flagged, students slipping).
3. **The brief builds itself** from the student's real answers since the last session: what they
   answered and how many right, what the tutor promised last time ("Next time" on the last note),
   and three things to teach today, each with its reason ("Missed 4 of 6", "Cost 30 points on the
   exam", "Promised last time", "Down to 40% right").
4. **Session mode** puts the student's missed questions in a row, flagged ones first, and shows
   each in the Mistake Log's own question view, big enough to share on Zoom. Each question looked at
   counts as covered.
5. **The parent note is drafted from what was covered.** "End session" opens a note already
   written (skills worked on, questions gone through, homework, next session), plus "Next time".
   One press sends it: to the parent portal's notes, into the next daily report, and by email when
   email is on. It also tells the next brief what was promised.
6. **Homework builds itself from weak skills.** "Assign these" opens with the brief's three skills
   picked; any of the 72 can be found by name; one due date. It lands in the student's Homework as a
   skill set and ticks itself off when the student finishes that set. Nobody marks it.
7. **Slipping** means what the guarantee asks: a cohort student who has missed as many classes as
   it allows (2), under 90% of homework done, or nothing answered for 5 days.
8. **Classes:** attendance is one press per student per class ("Here", "Missed"), and the guarantee
   counts it. "Assign" sets the same skill sets for every student, each tracked on its own, so the
   class page shows who practiced.
9. **Affiliate seats are 40**, as the tutors page promises (the code allowed 50).
10. **Old addresses keep working.** Links in emails and from Stripe and Cal.com go to the new pages.

## Built and working (checked in a headless browser on real local data)

| Screen | Who | Checked |
| --- | --- | --- |
| Today: next session on its painted place, Needs you, This week | Karman tutor | desktop and phone, dark and light, screenshots |
| Students: classes, roster table (predicted, this week, last on, slipping), filters | both | desktop and phone, screenshots |
| Student page: Brief, Homework, Skills (72), Score, Notes | both | desktop, text and clicks |
| Session mode: missed questions in the Mistake Log's question view | Karman tutor (and "Go through misses" for affiliates) | desktop, real questions |
| Parent note: drafted, edited, sent | Karman tutor | pressed through; rows checked in the database |
| Assign homework (student and class) | both | pressed through; arrived in the student's Homework count |
| Class page: attendance, practice, class posts | Karman tutor | desktop, text |
| Schedule (week), Pay (hours, earned, Ready to pay out), Account (look, Cal.com, Stripe, sign out) | Karman tutor | desktop, text |
| Chat (the student portal's own Chat) | Karman tutor | desktop: Maya's real thread shows |
| Students and Code (code, link, seats, remove, plan, billing) | affiliate | phone, text (Students); Code built, not fully pressed |

What the sending of a note writes: `parent_session_notes` (parent portal Messages), the tutor's
`tutor_notes` row (what the daily report quotes), the session's status on `bookings` (and on
`sessions` when linked, which makes it payable), `status_email_log`, and an email to the parents
when email is switched on (it is off locally, so none was sent).

## Built, not checked in a browser

- Remove a student and New code (affiliate), Billing button, Pay out button (Stripe Connect), the
  Cal.com event-type picker, attendance presses (the action is tested for refusals only).
- Phone screenshots of the student page, session mode and Code.

## Not built (next)

1. Open hours set inside Karman. Today students book the times open on the tutor's Cal.com calendar;
   Account connects it.
2. Class notes to parents after a class (the note is Private sessions only).
3. Extra time for a student (the old timing control was removed with the old pages).
4. A Chat badge on the menu for unread messages.
5. The draft for an older session uses today's brief; it is meant to be edited.

## Migrations (local Docker database only, never live)

- `20261130300000_tutor_class_attendance.sql`: `class_attendance` (who came to each class).
- `20261130300100_tutor_affiliate_40_seats.sql`: affiliate seats default to 40; tutors at 50 move to 40
  unless more than 40 students are on their code.

## Shared files changed (small)

- `src/lib/student/homework.ts`: tutor homework on one of the 72 opens that skill and ticks itself off.
- `src/app/api/chat/me/route.ts` and `src/app/dashboard/student/_portal/chatLive.ts`: a tutor with only
  Private students has Chat too.
- `src/lib/tutor-affiliate/rules.ts` (+ tests): seats from `TUTOR_AFFILIATE_PLAN.maxStudents` (40).
- Tests pointing at old tutor addresses updated (`tests/visual/*`, `tests/e2e/portals-mvp.spec.ts`).

## Deleted (replaced)

- After merging `claude/overnight-1129`, admin no longer used the old tutor components, so `src/components/tutor/` (StudentDetailTabs, FlaggedTab, QuizHistoryTab) and the old `src/app/tutor/actions`, `action-schemas` and `timing-actions` files were removed too.

The old `/tutor` pages (staff layout, briefing, student detail tabs, answers, practice review,
status draft, cohort, schedule, earnings, payouts, settings, billing), `src/components/tutor/`,
`src/components/tutor-affiliate/`, `src/lib/educator-briefing/`, the old tutor actions and their tests.
Old addresses redirect (`src/app/tutor/[...old]/page.tsx`).

## Every new sentence a tutor reads (for your approval)

Titles: Today, Students, Schedule, Chat, Pay, Code, Account, Session, Misses, Needs you, This week,
Brief, Teach today, Homework, Skills, Score, Notes, Attendance, Practice, Class posts, Classes, Your
code, Seats, Plan, Booking calendar, Payouts, Ready to pay out, Rate, Hours.

Buttons: Open brief, Start session, Open class, Join on Zoom, Whole week, Assign, Assign these, Message,
Go through misses, End session, Done, Send to parents, Here, Missed, Share link, Link copied, New code,
Remove, Make a new code, Billing, Connect Cal.com, Set up payouts, Finish setup, Open Stripe, Pay out,
Sign out, Try again, Take back.

Lines:
- "Note for Maya's parents" / "Session yesterday" / "Late" / "7 h left"
- "Maya flagged a question" / "Gone quiet", "Homework behind", "Missed classes", "On track"
- "You said you'd cover" / "answered", "right", "days on" / "Missed 2 of 3", "Cost 30 points on the
  exam", "Promised last time", "Down to 40% right", "Stuck at 55% right"
- "Nothing answered since last time. The plan fills in as Maya practices." / "Nothing missed since last time."
- Note draft: "Today Maya and I worked on X and Y." "We went through 6 questions Maya had missed since
  last time." "Homework: X." or "No new homework this time; the Daily 10 keeps going." "Next session:
  Saturday, December 5."
- After sending: "Maya's parents have it" / "By email and in their portal." or "In their portal."
- Assign: "From the brief", "Find a skill", "Due", "Next session", "In 3 days", "In a week", "No skill by
  that name.", "3 skill sets in Maya's Homework", "Due Saturday. Done ticks itself off."
- Class: "No classes missed" / "Missed 1 of 8" / "The guarantee allows 2 missed classes."
- Code: "Students tap your link, or type the code in Settings." / "37 seats left" / "Renews Dec 28." /
  "The plan has ended. Students are on Free until it restarts." / "The old code stops working. Students
  already on it stay." / "Ben moves to the Free plan and the seat opens. Open homework from you is taken back."
- Account: "Students book the times open on your Cal.com calendar." / "Which event is the Karman
  session?" / "Open for booking" / "Pay goes to your bank through Stripe."
- Pay: "No rate set yet. Karman sets it." / "Set up payouts in Account first." / "Nothing to pay out yet."
- Empty states: "All caught up: Notes owed to parents, flagged questions and students who slip show up
  here." "A quiet week." "No students yet." "Nobody is slipping." "No homework yet." "No notes yet."
  "No classes held yet." "No sessions held yet: Hours and pay fill in as you teach." "No chats yet."

## Screenshots

`prototypes/shots/tutor-2026-11-30/` (Today and Students, phone and desktop, dark and light; a student's page on desktop and phone, and session mode on desktop, all dark). The rail shows the word KARMAN, never a lone K.
Scripts to walk it again: `scripts/dev/tutor-walk.mjs`, `tutor-probe.mjs`, `tutor-flow.mjs`
(set `KP_CHROME` to Playwright's headless shell).

## Review fixes (2026-11-30, from OVERNIGHT-REVIEW-2026-11-30.md)

Every tutor finding, fixed with a test:

- **S1, the Zoom webhook:** every request, the URL validation included, must carry a valid
  `x-zm-signature` before anything is answered, and only a short plain token (letters, digits, dash,
  underscore, 8 to 64) is hashed. `src/lib/tutor-portal/zoom-webhook.ts` (`answerWebhook`),
  `src/app/api/webhooks/tutor-zoom/route.ts`; test `zoom-webhook.test.ts`.
- **S2, double payout:** sessions are claimed with a conditional update (`payout_status = pending`)
  and a row count check; a second request at the same moment claims none and moves no money, and
  only its own claims are rolled back. Stripe gets idempotency keys from the request id
  (`src/lib/integrations/stripe/connect.ts` takes an optional key).
  `src/app/tutor/_portal/payout-actions.ts`; test `payout-actions.test.ts`.
- **S2, statuses on sessions that didn't happen:** a status for a cancelled or no-show session is
  refused, in the action and again in `sendStatus`. `status-actions.ts`, `status-server.ts`,
  `access.ts` (`ownsBooking` returns the status); tests in `status-actions.test.ts`,
  `status-server.test.ts`.
- **P4:** the payout method is checked with Zod. Test `payout-actions.test.ts`.
- **P5:** the old session-note link sends only the session's own tutor (or an admin) on to it.
  `src/app/tutor/[...old]/page.tsx`; test `page.test.ts` beside it.
- **B4, tutor roster:** quiz runs, exams, homework, flags and answers are read a page at a time past
  the 1,000-row cap, answers in chunks of run ids. `src/lib/tutor-portal/paged.ts`, `load.ts`;
  test `paged.test.ts`.
- **B5, a transcript on the wrong student:** a recording counts only if it started inside the
  session's own time (15 minutes before it to 10 minutes before its end); the webhook trusts only
  a single matching session; the Zoom meeting is kept with the transcript, and one meeting can
  belong to one session only (migration `20261130300400_session_transcripts_zoom_meeting.sql`,
  not yet applied locally because Docker was off). `zoom.ts`; test `zoom.test.ts`.
- **B6, London time:** "today", "late" and "due" follow the tutor's time zone in the roster and the
  student page. `paged.ts` (`dayIn`), `load.ts`, `student.ts`; test `paged.test.ts`.
- **B11, Private students also in a class:** a student with Private sessions with this tutor stays
  Private (so statuses are asked for and paid); the Private bookings read leaves out class
  bookings. `rules.ts` (`trackFor`), `student.ts`; test `rules.test.ts`.
- **B12, sessions going unpaid:** a status needs the session's pay record before anything is
  written, and a failed pay update is reported to the tutor instead of passing silently.
  `status-server.ts`; tests in `status-server.test.ts`.
- **B13, Zoom silently disconnecting:** a refresh saves only over the tokens it started from; when
  another refresh won, its tokens are used; when Zoom refuses the refresh token the account shows
  as not connected. A network failure leaves it connected. `links.ts`; test `links.test.ts`.
- **Affiliate tutors reading Karman tutors' notes:** an affiliate sees only their own notes.
  `student.ts`.
- **Model cost:** homework picking calls the model only when there is a transcript, and the
  transcript sent is capped at 20,000 characters (30,000 for the summary), down from 90,000 in all.
  `status-server.ts`.
- **R4, long dashes:** the status time range reads "7-8 PM"; the payout email and Stripe
  descriptions lost their long dashes and middle dots. `status.ts`, `payout-actions.ts`.

Not changed, and why:

- **R2, the 2.5% instant payout fee** stays in `payout-actions.ts`. It is Stripe's cost passed on,
  not a price or claim Karman offers, so `offer.ts` is not its home; say if you want it there.
- **R5, the tutor stylesheet's size** is left to the portal consistency session, which owns visuals.
- **Not tutor code, but the same flaw as S1:** Karman's own Zoom webhook
  (`src/app/api/webhooks/zoom/route.ts`) also answers URL validation before checking the
  signature. It is outside this branch's scope; worth the same fix.
