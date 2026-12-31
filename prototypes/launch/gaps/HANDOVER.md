# Gap list: where it stands, and what the founder answered

Written December 31, 2026, so another session can go on. The list itself, all 169 gaps in 16 batches, is
[README.md](README.md). The evidence is in [inventory.md](inventory.md) and [threads.md](threads.md).

## Done and merged

| Batch | Pull request |
| --- | --- |
| 1, Today tells you everything | 949 |
| 2, class days and Cohort classes | 953 |
| 3, payment trouble | 957 |
| 4, buying safely | 958 |
| 5, emails | 960 |
| 6, sessions, answers and the Schedule | 962 |

G129 (chat emails), listed under batch 13, was built in batch 5.

**Not built from those batches, and why:** G142 and G159 are LAUNCH 2's (parents). G81 is LAUNCH 7's (private
calls). G171: his rule stands, someone with both plans stays a Cohort student. G113: nothing to build, he turns the
emails on at launch in Admin, Emails.

## Still open

Batch 8 is being built on `claude/gaps-endings`. After it, in his order (families first): 11, 13, 7, then 9, 10, 12,
14, 15. Batch 16 (G35) is LAUNCH 6's.

**First step for whoever goes on:** check the open gaps against `main`. Pull requests 952, 954, 956 and 961 (the
parent's Home, parent chat, Zoom attendance, session recordings) came after the list was written and may have closed
some of them. Nobody has compared them yet.

## His answers for the open batches

- **G76:** Welcome and the placement exam on the first visit. The tour and the challenge on the next.
- **G34:** the streak and the Daily 10 end at the student's own midnight. The Challenge stays the same for everyone.
- **G33:** "Congratulations, you've completed all 20 exams", with confetti. The button is "Review your mistakes" on
  desktop and "Review mistakes" on mobile.
- **G174:** forward the three old pages, then delete them.
- **G106:** a class made up at a workshop counts when the student presses Join. The tutor marks nothing.
- **G149:** Cohort and Private get a Guarantee page like Pro's, with their own rules and a button to send a claim.
- **G175:** finish the Zoom recording first. The promise stays.
- **G123:** only the Zoom record decides whether a tutor came.
- **G133:** a paying parent and the tutor are told, nobody else.
- **G105:** accepting a tutor sends an email with a link to set up the account. Declining sends a short, kind one. Both
  only when he presses.
- **G26:** hide the "Coming soon" services.
- **G96:** one quiet line on sign-up for tutors and schools.
- **G55:** nothing to build.
- **G102, G103:** the private call's times are LAUNCH 7's. **G45** is LAUNCH 1's.

**Waiting for his answer:** should a Private student see the note their tutor writes after a session? Today it goes
only to the parents, and the student's page says so.

## Rules he gave on the way

- One batch at a time, one draft pull request each, with dark pictures of the real screens. He says yes to each.
- A question for him goes at the top of the pull request, under "Questions for the founder", with a pick.
- Titles carry no period. Karman never signs as a person: use "Karman support".
- A family reads times in their own time zone, with no zone named. Name it only when theirs is not known. His own
  screens stay in Central.
- Database changes only add, and come with an undo file.
- This repository is public: nothing about security, no real questions and no real names in it.

## Found on the way

- Leaving a quiz that was reached by clicking through the portal reloads the whole page (`Shell.tsx` uses `pushState`,
  then `PlayLayer`'s close calls `router.refresh`). Seen on a local copy only. For batch 8.
- A score report sent with a seat, before there is an account, gets no email when it is refused.

## Not tried for real

No real payment, email, calendar or Zoom call was used in batches 1 to 6. Changing the length of Pro still needs a try
in Stripe's test mode.
