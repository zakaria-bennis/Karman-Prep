# Parent portal

## Built: the faces, centered, and Schedule (draft pull request 932)

Dark pictures of the real pages are in `built/`, each one `-phone` and `-laptop`:

- `schedule-private-booked-2-children`: a Private child with a session, two children.
- `schedule-private-nothing-booked-3-children`: a Private child with nothing booked, said once, three children.
- `schedule-cohort-3-children`: a Cohort child's class times. Nothing to book, move or cancel.
- `schedule-1-child`: one child, so no faces. On a phone there is nothing above the page.
- `schedule-then-pro-child-opens-home`: a parent on Schedule presses a Pro child's face, and Home opens. Schedule is not in the menu.
- `home-3-children` and `home-1-child`: the same top line on Home.

Good to know before showing them:

- **More than three children:** six faces fit on one line of a phone with a short name open. More go on in a second centered line, so none is hidden.
- **Two children with the same animal** each show their name. Every student starts as the fox, so this will be common.
- **The small colored dots** on the faces in the drawing are not built. They need each child's news read on every page. That belongs with today's actions, which are not picked yet.
- **On a laptop** the faces are centered over the page's panels. That is 42 px right of the middle of the whole window, because the menu takes the left. The other way is a small change.
- **The hours bar** fills with what is left: 0 of 20 left is empty, 5 of 10 is half, 10 of 10 is full.
- **Book with 0 hours left** already works, so nothing changed. Pressing Book says "No hours left" at once, before any day or time, with one button, "Add hours". It opens Account, where Private 10 and Private 20 have Buy buttons. Two cases to know: a child whose SAT date has passed, or who is on the Cohort now, is not sold hours. For the first, Account says why. For the second, it says nothing, so "Add hours" leads to a page with nothing to buy. Read in the code, not tried.
- **The Day page on a phone** keeps its way back to Home: an arrow with the faces, "Home" with one child.
- **Private with one session and nothing after it** still says "Only the one above" in the list. It is the only such line on the page.
- **Light mode** was checked and is right. A white rabbit is a little faint on the pale glass.

Held until the founder has chosen in words: a different Schedule for Pro and Cohort, inviting the second parent, messages, and the tutor's side. The drawings below stay as they are.

# Mockups to choose from

Drawn inside the real parent and tutor portals with invented families. Night pictures only, phone and laptop, in `pictures/`.

| What | Choices |
| --- | --- |
| The first screen: A, with today's actions | `today-1-one-list` one list for the whole family, most urgent first, with the line for each child beside it. `today-2-under-each-child` each child's actions under their name, in the one panel. Both with 1, 2 and 3 children and on a calm day. |
| Changing child, from every page | Chosen: the faces, centered. Built, see above. |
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
