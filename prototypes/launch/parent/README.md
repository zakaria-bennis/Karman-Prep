# Parent portal

## Built: the names bar and Schedule (pull request 932, merged)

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

## For the founder: the parent's Home, drawn again

His changes of December 30 are in. Not approved yet, and nothing is built. Dark pictures in `pictures/`, each one `-phone` (the whole page) and `-laptop`:

- `home-private-next-session`: Private, with the next session.
- `home-cohort-next-class`: Cohort, with the next class.
- `home-pro`: Pro, nothing above the two panes.
- `home-payment-banner`: a payment that failed.
- `home-new-student-no-score`: no score yet.
- `progress-beside-home`: Progress as it would be, for the same child as the first picture.

### The job of each screen

- **Home:** how is this week going, and what is next?
- **Progress:** how far has my child come, and in which skills?
- **Guarantee:** is the promise on track, and what does it still need?
- **Schedule:** when are the sessions, and how do I book or move one?
- **Chat:** talk to the tutor or to Karman.
- **Account:** the plan, the payments and who is in the family.

### What changed

- **Laptop:** two halves. The score at the left, this week at the right. The line now climbs steeply enough to see.
- **The bars** for practice and homework are the button's yellow. No blue.
- **The next session or class** is the full-length exam banner: its living scenes, its laptop height (148 px, about twice the last drawing) and its countdown. On a phone it is 148 px too, where the exam's is 104. Balloons for a session, northern lights for a class. The scenes with animals (koi, butterfly, hummingbird and others) must be left out for parents.
- **The tutor's first name only.** The last name was in the drawing alone. The local copy already gives the first name.

### Home and Progress, apart

- **Only on Home:** today's score with the goal, the last four weeks without buttons, the days to the SAT, this week, the next session or class.
- **Only on Progress:** how far the score has moved ("+110 since Nov 15, 1200 to 1310"), Reading and Writing and Math, the spans of time, the exams, the skills, the calendar, and the long practice-time line, which moves here from Home.
- **Leaves Progress:** the goal line and the days to the SAT.

### Good to know

- **The score lines are the local copy's made-up scores.** The week's times and homework counts are invented for the drawing. "Late" for a whole week must be counted when it is built.
- **"Practiced", not "studied":** the site records time on questions only.
- **What leaves Home:** Today's ring, skills at Platinum, the guarantee line, and the tutor's latest note with its Write button.
- **For whoever builds it:** two graphs on one page share the ids `kp-graph-plot` and `kp-graph-fill`, so the second is cut off. Each graph needs its own. The countdown's cells were made darker here, because they were hard to read over a balloon.
- **`home-sketch.patch`** is the drawing's code. It is a sketch, not finished work.

## For the founder: every animal a parent still meets

Checked in the code on `main`, December 30, after 932.

**Inside the parent portal: one.**

- **The cookie card.** A fox with a cookie, at the bottom of the screen, for a visitor who is asked about cookies. It is the same card on the whole site, students included.

Home, Progress, Guarantee, Schedule, Booking, Chat, Account, Day and the welcome card have none.

**The logo.** The "a" in "karman" is a fox's head, so the fox is wherever the logo is:

- the loading screen of the parent portal
- the top of every email to a parent
- the page where a parent pays for Pro from a student's link
- error and missing pages, and the top and foot of the website
- the icon in the browser tab, and on a phone's home screen

**On the way in, before the portal:**

- **After paying:** a fox cheers on the payment page.
- **After reserving a Cohort seat:** the fox talks a parent through a few questions about their child.
- **Starting an account:** the same fox guides the first questions, before a parent says they are the parent. Students see it too.
- **After booking a call:** the same cheering fox.
- **Pricing:** a fox with a medal on a plan card.
- **The guarantee page:** a fox beside the sample message to a parent.
- **The program page:** a fox beside the time left to join.
- **The contact page:** a fox in the chat.
- **A missing page:** a confused fox.

**Three separate questions for him,** because they are different in size:

- **The cookie card:** no fox inside the parent portal, or no fox for anyone? The pick here: no fox inside the parent portal.
- **The pages before the portal,** which students see too: take the foxes off those a parent uses to pay, reserve and book a call, off all of them, or leave them? The pick here: paying, reserving and booking a call.
- **The logo:** leave it? The pick here: yes. It is the brand's name, not a companion.

The drawings below that are still waiting (messages, the tutor's side) show animals beside children's names. If one is chosen, it is drawn again without them.

# Mockups to choose from

Drawn inside the real parent and tutor portals with invented families. Night pictures only, in `pictures/`. The new Home is described above.

| What | Choices |
| --- | --- |
| Changing child, from every page | Chosen: the names, in a bar at the top. Built, see above. |
| Writing a message | `message-1-one-sheet` one sheet, one tap says who answers. `message-2-two-conversations` two conversations. |
| A child with no tutor | `message-no-tutor` Karman answers, and the sheet says so. |
| The tutor's side | `tutor-1-parents-first` parents above students. `tutor-2-beside-the-student` each parent under their student. |

`draw.mjs` draws them again from a running local copy.

## Questions for the founder

- **Writing a message?** `message-1` one sheet, one tap says who answers (the pick), or `message-2` two conversations.
- **The tutor's side?** `tutor-1` parents above students (the pick: a waiting parent is seen first), or `tutor-2` each parent under their student.
- **Inviting the second parent?** `invite-1` type their email and Karman sends it (the pick: the row can say who it waits for), or `invite-2` share a link yourself.
- **A tutor has not answered a parent?** It shows in the founder's inbox after one day (the pick), after two days, or never.

## After the invitation

The same rows for both ways: sent, waiting for Nora, yes, no, no answer (`invite-then-1` to `invite-then-5`). The second parent opens the invitation, then the student is asked, and nothing is shown before a yes. It is for one child: another child is asked separately. A no can be cleared, with no "Ask again" beside it. An unanswered invitation runs out after 14 days, as a student's own invitation does today, and can be sent again.

Building it needs a small database change: today an invitation keeps the student but not which parent sent it, so that parent could not be shown where it stands.

## The repairs (pull request 922)

`repairs/` has the repaired screens as they are in the draft, dark, phone and laptop. The number in each name is the repair's number in the pull request. Repair 4 is an email's link, so it has no picture.
