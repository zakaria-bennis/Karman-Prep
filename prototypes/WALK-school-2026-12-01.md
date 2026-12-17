# School walk, 2026-12-01

The whole school path, walked in a real browser on a local copy: the public Schools page and its form, a
Karman admin making the school, the school admin, two teachers, three students, and a second school to test
the walls between them. Phone 390, iPad 820 and desktop 1440, dark and light. The raw log and screenshots are
outside the repository, in `Karman-Prep-walks-2026-12-01/school/`.

Counts: 0 blockers, 6 major (4 fixed here, 2 need the founder), about 14 minor (3 fixed here).

Against the founder's words of 2026-11-30 ("very simple", "ten seconds"): the rebuilt portal holds up. Today is
three cards. A class is students, eight bars and its homework. Empty states are one line and one button.

## Fixed on this branch

| What was wrong | Now | Re-walked |
| --- | --- | --- |
| Typing in any school pop-up: each keystroke dropped focus for a moment. Quick typing kept one letter of a class name, and Enter did nothing | focus stays in the field; Enter works | yes |
| Due dates in the evening: homework set for "Tomorrow" at 9:48 pm read "Due today" (days were counted in UTC) | the Central day everywhere: class, homework, report, board, suggestion | yes |
| A nudge whose email was refused still said "Nudged 2 students" and blocked those students for 20 hours | only emails that went out are counted and recorded | yes |
| Karman admin, New school: the window opened behind the page's panels and its button could not be pressed | opens on top | yes |
| A pop-up put focus on its Close button, not on its first field | the field | yes |
| The class report was dated tomorrow in the evening | today | yes |

## Access: the careful part

Nothing leaked. Tried by address, signed in as each:

- **Admin of another school:** both classes, the board, the report, an assignment, a student link, every list.
  "Nothing here" or a 404 each time. No name, code or title of the first school on any screen.
- **Teacher of another class in the same school:** the other teacher's class, board, report and assignment, and
  her own class with a seat id from his. Nothing of his shown.
- **Teacher on admin pages** (School, Teachers, Billing, Karman's own admin): sent back to Today.
- **Student** and **a teacher after removal:** sent to the student portal.

Server actions were read, not attacked: each one re-checks the class against the member's school and classes,
and the existing tests cover the refusals.

## Needs the founder

1. **"65 districts already use Karman"** beside the Schools form. No school exists in the database yet. Source
   it or drop it.
2. **A student's Homework says "Nothing assigned"** while three school assignments wait. Each shows only on its
   due day. A student should see what is waiting when they open Homework.
3. **A school's call request tells nobody.** It waits in the admin's Schools page until someone opens it.
4. **Make a new code** and **Close this class** act at once, with no ask. The old code stops working that
   second.
5. **Today, Classes and Homework on a desktop** end at about 40% of the screen height for a small school.
6. **Light look:** some grey lines are hard to read on the bright mountain picture.
7. **"Each seat includes 5"** full-length tests, in the Assign sheet: check the number.

## Minor, not fixed

"1of 7 Days practiced" is missing a space. The admin's list says "free until Thu, Dec 2" with no year. A new
student who opens a class link sees the "Free plan" welcome card first. A typed class name survives Escape.
Three buttons are 36 px tall. A teacher's account has the role "student" underneath and can open the student
portal. Stripe's trial ends one day before the date Billing shows.

## Not walked

- **A teacher accepting an invite, and a new teacher's first sign-up.** Both need a real, verified sign-up.
  Worth one try on the live site: a new teacher may meet the student sign-up questions first.
- **Paying for renewal.** Stripe's test checkout opened with the right total (2 seats, $16 a year after the
  free year). I did not get the card form filled, so the return to Billing is unwalked.
- **Adding students by list or file.** There is no such screen: students join by code or link only.
- **A real nudge or invite email arriving.** The local copy has no mail key.

## Test rows

Both test schools and everything under them were deleted from the live database, with the call request and
its CRM contact. Left: eight test accounts named `dev_seed_walks_*`, and one unpaid Stripe test checkout.
