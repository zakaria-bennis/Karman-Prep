# Parent portal: mockups to choose from

Drawn inside the real parent and tutor portals with invented families. Night pictures only, phone and laptop, in `pictures/`.

| What | Choices |
| --- | --- |
| The first screen: A, with today's actions | `today-1-one-list` one list for the whole family, most urgent first, with the line for each child beside it. `today-2-under-each-child` each child's actions under their name, in the one panel. Both with 1, 2 and 3 children and on a calm day. |
| Changing child, from every page | `switch-1-menu` the name opens a menu. `switch-2-faces` all the faces, always there. |
| Writing a message | `message-1-one-sheet` one sheet, one tap says who answers. `message-2-two-conversations` two conversations. |
| A child with no tutor | `message-no-tutor` Karman answers, and the sheet says so. |
| The tutor's side | `tutor-1-parents-first` parents above students. `tutor-2-beside-the-student` each parent under their student. |

`draw.mjs` draws them again from a running local copy.

## Questions for the founder

- **Today's actions: which one?** `today-1` one list (the pick here: everything to do is in one place, most urgent on top), or `today-2` under each child.
- **Changing child on the other pages?** `switch-1` a menu under the name (the pick: long names fit), or `switch-2` all the faces, always showing.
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
