# Parent portal

## Built: the names bar and Schedule (draft pull request 932)

The faces are gone. The founder asked for names, on a bar like the one at the bottom. Dark pictures of the real pages are in `built/`, each one `-phone` and `-laptop`:

- **Two children:** `schedule-private-booked-2-children`, a Private child with a session.
- **Three children:** `schedule-private-nothing-booked-3-children`, `schedule-cohort-3-children` and `home-3-children`.
- **Long names:** `long-name-3-children`, with Maximiliano-Alexander open.
- **The selector sliding:** `selector-1-before`, `selector-2-sliding` and `selector-3-after`. The middle one is 64 thousandths of a second after the press.
- **One first name twice:** `two-children-one-first-name`, where both whole names show.
- **Today's ring, no animal:** `home-3-children` and `home-1-child`.
- **One child, no bar:** `schedule-1-child` and `home-1-child`.
- **From Schedule to a Pro child:** `schedule-then-pro-child-opens-home`. Home opens, and Schedule is not in the menu.
- **A day:** `day-3-children`. On a phone its way back to Home stands under the bar.

Good to know before showing them:

- **The animal is gone** from the Today circle and from the welcome card a parent sees before a child is connected. No other parent page had one. The parent's page no longer reads the child's character at all.
- **The ring** is the portal kit's own, with "0 of 4 done" in the middle. "Not started yet" and "2 of 4 done" beside it are gone, because the ring says them. Under it stands only what it can't say: "36 minutes so far", or "Day off". On a phone it is centered now, and a little larger.
- **One line changed in the shared kit:** a ring at zero no longer shows a thin line at its top. The school portal's rings get that too.
- **The headings' font** is untouched here. The places behind the pages differ between pictures because they change by day.
- **The bar on a phone** has the bottom bar's edges (12 px each side), glass, selector and motion. It is the same style, not a copy.
- **The selector moves at the press.** Before, it waited for the child's page to come.
- **The bar scrolls away with the page.** Only the bottom one stays.
- **Equal shares, with one exception:** a name with a long word takes the room it needs. Long names go on a second line inside the bar, and a big family goes on in a second row. Tried with two to six children, on phones 390 and 320 px wide. No name is cut.
- **On a laptop** the names are centered over the page's panels, 42 px right of the middle of the whole window, because the menu takes the left.
- **The hours bar** fills with what is left: 0 of 20 left is empty, 5 of 10 is half, 10 of 10 is full.
- **Book with 0 hours left** already works, so nothing changed. Pressing Book says "No hours left" at once, before any day or time, with one button, "Add hours". It opens Account, where Private 10 and Private 20 have Buy buttons. A child whose SAT date has passed, or who is on the Cohort now, is not sold hours. For the first, Account says why. For the second it says nothing. Read in the code, not tried.
- **Light mode** was checked and is right.

Held until the founder has chosen in words: a different Schedule for Pro and Cohort, inviting the second parent, messages, and the tutor's side. The drawings below stay as they are.

# Mockups to choose from

Drawn inside the real parent and tutor portals with invented families. Night pictures only, phone and laptop, in `pictures/`.

| What | Choices |
| --- | --- |
| The first screen: A, with today's actions | `today-1-one-list` one list for the whole family, most urgent first, with the line for each child beside it. `today-2-under-each-child` each child's actions under their name, in the one panel. Both with 1, 2 and 3 children and on a calm day. |
| Changing child, from every page | Chosen: the names, in a bar at the top. Built, see above. |
| Writing a message | `message-1-one-sheet` one sheet, one tap says who answers. `message-2-two-conversations` two conversations. |
| A child with no tutor | `message-no-tutor` Karman answers, and the sheet says so. |
| The tutor's side | `tutor-1-parents-first` parents above students. `tutor-2-beside-the-student` each parent under their student. |

`draw.mjs` draws them again from a running local copy.

## Questions for the founder

- **Today's actions: which one?** `today-1` one list (the pick here: everything to do is in one place, most urgent on top), or `today-2` under each child.
- **Writing a message?** `message-1` one sheet, one tap says who answers (the pick), or `message-2` two conversations.
- **The tutor's side?** `tutor-1` parents above students (the pick: a waiting parent is seen first), or `tutor-2` each parent under their student.
- **Inviting the second parent?** `invite-1` type their email and Karman sends it (the pick: the row can say who it waits for), or `invite-2` share a link yourself.
- **A tutor has not answered a parent?** It shows in the founder's inbox after one day (the pick), after two days, or never.

## After the invitation

The same rows for both ways: sent, waiting for Nora, yes, no, no answer (`invite-then-1` to `invite-then-5`). The second parent opens the invitation, then the student is asked, and nothing is shown before a yes. It is for one child: another child is asked separately. A no can be cleared, with no "Ask again" beside it. An unanswered invitation runs out after 14 days, as a student's own invitation does today, and can be sent again.

Building it needs a small database change: today an invitation keeps the student but not which parent sent it, so that parent could not be shown where it stands.

## What today's actions are made of

Only what the portal already holds: a failed payment, a paused Cohort, hours nearly gone, a missed session, an answer from the tutor, a class today, and a day not started. With one child the actions stand at the head of that child's own Home. A test registration date is left out: Karman keeps the SAT dates, but the registration deadlines are often empty.

## The repairs (pull request 922)

`repairs/` has the repaired screens as they are in the draft, dark, phone and laptop. The number in each name is the repair's number in the pull request. Repair 4 is an email's link, so it has no picture.
