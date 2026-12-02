# Admin walk, 2026-12-01

The founder's own portal, walked in a browser on the local dev server (live database, read only for
every real row) at phone 390, tablet 820 and desktop 1440, dark and light. Screenshots and full notes
are kept outside the repository, because the admin screens show real people.

## Counts

| | Found | Fixed here | Needs the founder |
| --- | --- | --- | --- |
| Blocker | 2 | 2 | 0 |
| Major | 10 | 3 | 7 |
| Minor | 13 | 1 | 12 |

## The guard

No admin page and no admin action opened to anyone but an admin.

- **By address:** 54 admin addresses tried as a student, a parent, a Karman tutor, an affiliate tutor,
  a school admin, a teacher and an unknown account. 48 answered, every one a refusal (sent to the
  student portal, or "Not found"). None returned a page. The other six are routes that cannot run on
  the local server at all (they use the real sign-in directly); their code checks the admin role
  before anything else.
- **By calling the action:** six admin actions called with real inputs as five non-admin accounts
  (save a note, place in a class, give a retake, view as a person, view as a role, search). All
  refused: "Only admins can do this." or "Admin role required". Search returned nothing.
- **By reading:** all 106 exported admin actions and 14 route handlers read one by one. Each checks
  the real role itself, before any read or write.
- The dev server crashed twice under this test, so the address test was run three times and the
  results joined.

## Fixed in this branch

**Blocker**

1. **A parent's message could never reach the inbox.** Leads, Messages listed only conversations the
   assistant had already read. With the assistant off, over its daily limit, or failed, the parent was
   told "Sent. We usually answer within a day." and the founder saw "No messages yet". A message
   written four hours earlier in another walk was sitting unseen. The inbox and its "waiting" count are
   now built from the messages themselves (`src/lib/admin/portal/inbox.ts`, with tests). Re-walked: both
   waiting conversations listed, a reply sent, the count dropped.
2. **New class and New school could not be used on desktop.** The form opened behind the panels below
   it, with only its title showing. It is now drawn at the top of the portal. Re-walked on desktop and
   phone: a class was made, empty forms say what is missing, Escape closes.

**Major**

3. **Review and Questions said "No generated questions" while the bank holds 29,232.** The count runs
   close to the database's time limit; when it ran over, the page showed zero. It is now read first and
   alone, tried three times, then counted skill by skill, and kept for five minutes. If all of that
   fails the page says it did not load instead of showing a false zero.
4. **Saving a note on a person always failed** ("Something went wrong") for anyone who was not already
   a contact in Leads. Re-walked: saved and shown.
5. **A class page ignored the tutor's attendance marks.** It read Zoom's record only, and Zoom is not
   connected, so every class read "Attendance not recorded". The tutor's marks now come first.

**Minor**

6. On a person's page the Place button ran out of its column over the next one.

## Needs the founder

**Major**

1. **Tutor pay has no place in the admin portal.** No list of what is owed, no approval, no way to set
   a tutor's hourly rate (every tutor is at the database default of $35). A tutor pays themself from
   their own portal. Money, Tutors shows revenue by tutor, which reads like pay.
2. **A tutor cannot be assigned to a student here.** A person's page shows the tutor but has no
   control to set or change one.
3. **Generated questions are one tap from students.** Settings has a single switch with no second
   press. It is on (hidden) now. Turning it off shows all 29,232 at once, read or not: review decisions
   are kept as notes only, and a rejected question is not hidden on its own.
4. **Money counts test accounts.** It shows 516 paying customers and $29,543 in 30 days before launch.
   Test and stress rows in the live database are counted as real, and test classes sit in Classes.
5. **Questions is slow.** 19 to 25 seconds on first open on the dev server, then fast for five minutes.
   The real cure is in the database (an index or a small counts table). Measured locally only.
6. **Two different numbers for missed classes.** The admin class page says "More than 3 missed loses
   it"; the tutor's class page says "The guarantee allows 2 missed classes".
7. **Refunds are read only, and a parent's page says "No payments".** Refunds are made in Stripe. The
   payment shows on the student's page, not on the parent who paid.

**Minor**

8. Settings, Testing switch: the line under it (a name, a time, "free") is not explained.
9. Leads, Pipeline lists tutors and test accounts as leads.
10. Phone, Leads: long email addresses break over three lines in each row.
11. A toast is gone in about three seconds; an error can be missed.
12. Seeing the app as a person took 30 seconds the first time on the dev server, with only "Opening".
13. When a page fails, the admin sees the site's plain error page, not the portal.
14. While viewing as a person, four presses still write as that person: accept or decline an invite,
    "become a parent", and Reserve.
15. Ten older question-workshop actions do not validate their inputs with Zod (admin only).
16. If the hide switch cannot be read, it counts as off for up to 30 seconds.
17. The older Workshop pages (Conversation, Moderation, Jobs) keep their earlier plain look.
18. Old test classes and an old tutor name still show in Classes and in the New class tutor list.
19. No link to the review board was found in the portal.

## What works as asked

- **Ten-second read:** Today, People, Money, Classes, Private, Schools, Questions, Claims, Leads and
  Settings each lead with a few large figures, in two even columns on desktop and one on a phone. All
  ten open at all six views with no sideways scroll. Colors carry meaning (amber for waiting, green for
  on track).
- **Daily jobs walked:** find a person, open their page, see their plan, payments and refunds, place a
  student in a class, give a plan (asks for a reason), make a class, answer a parent and mark it
  handled, open the made-up student, parent and tutor views.
- **Empty and full:** Schools and Claims with nothing; People with 710.

## Not walked

Taking a student out of a class and changing a role (both ask for a second press; my script missed it,
and the test student was put back by hand). Hiding, fixing, approving or rejecting a question, because
that writes to the live bank. Refunds, scholarship payouts, the Money snapshot. Seeing the app as a
real person end to end.

## Checks

`npx tsc --noEmit`, `npm run lint`, `npm run format:check`, `npm run check:sizes` pass. Admin tests pass
(14 files, 155 tests). The full test run and the Cloudflare build were left to the orchestrator.

## Test rows left in the live database

All mine, marked `walka`: one class "ZZ walka class"; one parent message, one staff reply and its
handled mark; one note on a test student; one view-as log row. No real row was changed. Nothing was
written to the question bank. No payment or refund was made.
