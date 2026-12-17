# Tutor walk, 2026-12-01

The whole tutor path, walked in a browser on the local dev server (live database, test accounts only)
at phone 390, tablet 820 and desktop 1440, dark and light, as a brand-new tutor, a working tutor with
a class and a Private student, a second tutor, and an affiliate tutor with no plan. Screenshots and
full notes are kept outside the repository.

## Counts

| | Found | Fixed here | Needs the founder |
| --- | --- | --- | --- |
| Blocker | 1 | 1 | 0 |
| Major | 8 | 2 | 6 |
| Minor | 16 | 4 | 12 |

## Privacy: what a tutor can see of a student who is not theirs

Tried by address, signed in as one tutor, against another tutor's student, class and sessions.

- Another tutor's student: "This student isn't one of yours."
- Another tutor's class: "This class isn't one of yours."
- Made-up ids, old `/tutor/...` addresses, `/admin`, the parent and student portals: all refuse or send
  the tutor back to `/tutor`. A student who opens `/tutor` lands in the student portal.
- An affiliate tutor opening a Karman student by address is refused.
- Every server action checks the tutor again (code read end to end). No leak found.

Two things are allowed by design and are his call (see the list below): a tutor taken off a student can
still open and send the status of a session they taught, and a Karman tutor reads the last six parent
notes for their student from every tutor.

## Fixed in this branch

**Blocker**

1. **No newly booked Private session could ever get its status sent.** Sending needs a pay record, and
   nothing in the code makes one when a session is booked (only an old one-time backfill did). The tutor
   saw "This session has no pay record yet, so its status can't go out. Tell Karman.", the parent got
   nothing, and the session could never be paid. Now the first status makes the pay record.
   Re-walked: status sent, parent's notes and Messages written, session shows as $35 ready to pay.

**Major**

2. **Saving a Zoom link that is not a link crashed.** The server threw, the tutor saw no message at all.
   Now: "Paste your Zoom meeting link, starting with https://". Re-walked.
3. **A tutor could not start a chat with a Private student.** New chat listed class students only.
   Private students are now in the list. Re-walked: message sent and stored.

**Minor**

4. Schedule: the "4 sessions, 4 hours" line sat straight on the landscape and could not be read. It now
   has its own glass. Re-walked dark, light and phone.
5. Schedule on Next week said "Nothing booked this week."
6. The status page's Homework card said the student "already has homework on what was taught" when the
   student had none.
7. Start on Zoom: a dropped connection left an empty tab open and said nothing.

## Needs the founder

**Major**

1. **A tutor can pay themself with no approval.** Sending a status makes the session payable, and Pay
   out moves the money through Stripe at once. A status can be sent for any session whose start time has
   passed and is not cancelled, whether or not it took place. Fix 1 above means this now covers new
   Private sessions too, as it already did for old ones.
2. **A tutor taken off a student keeps the status page of sessions they taught** (parents' email
   addresses, homework picks, and Send). Closing it would also stop a status they still owe.
3. **Tutors cannot chat with parents.** A status reaches the parent's Messages, but the parent's reply
   goes to the admin inbox, not to the tutor. The tutor portal shows no parent messages.
4. **A student who joined today shows as slipping.** Today says "Needs you 4" with every student marked
   Quiet, and the Students card says "0 on track, 3 slipping". Same day-one alarm as the parent portal.
5. **A student's page takes about 7 seconds to open** on the dev server (4 to 5 more for a status
   draft), and the same wait repeats on Start session and after Assign or Take back. Measured locally
   against the live database, not on the live site.
6. **Desktop balance.** At 1440 wide the content is 1,120 wide beside the rail: about 100 free on the
   left, 220 on the right. The screens themselves are two even columns.

**Minor**

7. Pay shows "$35 an hour" for every tutor: the database gives every user a rate of 35. "No rate set
   yet. Karman sets it." can never show.
8. When the email copy of a status fails, the tutor is not told. The screen truthfully lists only the
   ways that worked.
9. Pay: "earned" counts sessions held, while Payout stays at $0 until statuses go out.
10. Message on a student's page opens Chat, not that student's chat.
11. A tutor's chat with a student is headed "Classmate".
12. Phone: two exam rows on the brief are both cut to "Rhetorical synthesis:..." and cannot be told
    apart.
13. Affiliate tutor with no plan who opens the welcome page reads "We're still confirming your payment
    with Stripe" though nothing was paid.
14. There is no availability screen. Availability lives in Cal.com (Account, Connect Cal.com).
15. The Stripe transfer description says "KarmanPrep".
16. A Karman tutor sees the last six parent notes for their student from every tutor.
17. Look is Dark by default whatever the device says (his rule of 2026-11-18). Light works everywhere.
18. Phone Chat logs a few failed background requests (status 400). Chat still works; not traced.

## What works as asked

- **New tutor:** every tab opens with a plain empty state, phone and desktop.
- **The brief** for a student shows the last full-length exam and what cost the most points, what they
  are struggling with now, and a plan built from both. A class has the same three. Two even columns on
  desktop, one on a phone, no sideways scroll at any size.
- **Zoom not registered:** Account says "Coming soon" beside Zoom, Gmail and Outlook, and says Fireflies
  keys cannot be kept safely yet. Start on Zoom opens the session's link, or the tutor's own saved link.
  Nothing crashes and nothing claims to be connected. The six-step set-up guide opens and closes.
- **Statuses:** the draft writes itself; Copy and "Open in my email app" work; Send reaches the parent's
  portal and Messages. A second send is refused.
- **Homework:** assign, due date, take back. Attendance saves. Class chat and Announcements send.
- **Pay out with no bank set up:** "Set up payouts in Account first."
- **Affiliate plan:** the price shows as $199 a month, read from `offer.ts`, on `/for-tutors` and in the
  portal. No hard-coded price found.
- Keyboard order on Today is sensible, reduced motion stops the animations, Sign out returns home.

## Not walked

Zoom, Gmail, Outlook, Fireflies, Cal.com and Stripe payouts once connected (none is set up locally).
Paying for the affiliate plan and redeeming a code. The parent and the student opening the tutor's
message in their own browser (the saved rows were checked in the database instead). The iPhone simulator.

## Checks

`npx tsc --noEmit`, `npm run lint`, `npm run format:check`, `npm run check:sizes` pass. Tutor tests pass
(17 files, 104 tests). The full test run and the Cloudflare build were left to the orchestrator.

## Test rows left in the live database

All mine, all marked `walkt`: users `dev_seed_walkt_tutor`, `_other`, `_new`, `_aff`, `_kid_a`,
`_kid_c`; two cohorts named "Walk test cohort A/B (walkt)" with three members; three tutor assignments
(one to the student walk's test student, read only); four class or pay sessions and three bookings; one
status with its parent note, tutor note, family message and email log row; one cancelled homework; one
attendance mark; a saved Zoom link; one class chat message and one direct message.
