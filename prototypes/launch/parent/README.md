# Parent portal

## Built: the names bar and Schedule (pull request 932, merged)

The faces are gone. The founder asked for names, on a bar like the one at the bottom. Dark pictures of the real pages are in `built/`, each one `-phone` and `-laptop`:

- **Two children:** `schedule-private-booked-2-children`, a Private child with a session.
- **Three children:** `schedule-private-nothing-booked-3-children` and `schedule-cohort-3-children`.
- **Long names:** `long-name-3-children`, with Maximiliano-Alexander open.
- **The selector sliding:** `selector-1-before`, `selector-2-sliding` and `selector-3-after`. The middle one is 64 thousandths of a second after the press.
- **One first name twice:** `two-children-one-first-name`, where both whole names show.
- **One child, no bar:** `schedule-1-child`.
- **From Schedule to a Pro child:** `schedule-then-pro-child-opens-home`. Home opens, and Schedule is not in the menu.
- **A day:** `day-3-children`. On a phone its way back to Home stands under the bar.

Good to know before showing them:

- **The animal is gone** from the Today circle and from the welcome card a parent sees before a child is connected. No other parent page had one. The parent's page no longer reads the child's character at all.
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

Held until the founder has chosen in words: a different Schedule for Pro and Cohort, and inviting the second parent. The drawings below stay as they are.

## Built: Home and Progress (pull request 952, live)

The founder approved the drawing on December 30. The drawings are gone; these are the real pages, dark, in `built/`, each one `-phone` and `-laptop`:

- `home-private-next-session`, `home-cohort-next-class`: the next session and the next class.
- `home-private-nothing-booked`: nothing above the two halves, and a week with no practice.
- `home-pro-one-child`: Pro, one child.
- `home-payment-failed`.
- `home-no-score-3-children`: no score yet, three children, one long name.
- `home-did-not-load`: parts that could not be read.
- `progress`.

### The job of each screen

- **Home:** how is this week going, and what is next?
- **Progress:** how far has my child come, and in which skills?
- **Guarantee:** is the promise on track, and what does it still need?
- **Schedule:** when are the sessions, and how do I book or move one?
- **Chat:** talk to the tutor or to Karman support.
- **Account:** the plan, the payments and who is in the family.

### Different from the drawing

- **On a phone** the countdown stands under the day and time. "Wednesday 10:30 PM" fits on one line at 320 px.
- **The Guarantee on a phone:** a Private or Cohort family could reach it only from the old Home. One line on Progress opens it now.
- **Remind** moved from Home to the Day page (Progress, Calendar, "Open this day"). The program page promises it.
- **The banner shows one thing at a time,** so a parent with no hours left and a session sees both the banner and the session.
- **Every number is read from the student's own record.** The made-up families have small weeks, so the bars are smaller than in the drawing.

## Built: a parent writes to the tutor (pull request 954, a draft)

It stands on 952, with the newest `main` in it, and goes live after 952. Dark pictures of the real pages are in `built/`, each one `-phone` and `-laptop` unless it says otherwise. Every family is made up.

- **The parent:** `chat-parent-tutor` (Helen writes to Elena), `chat-parent-support` (Karman support answered), `chat-parent-notes`, `chat-parent-student` (Nora's own chat, to read), `chat-parent-no-tutor` (only Karman support), `chat-parent-tutor-changed` (phone).
- **The tutor:** `chat-tutor-today` (parents waiting more than a day), `chat-tutor-list` (parents above the students), `chat-tutor-parent`.
- **The founder:** `chat-founder-list`, `chat-founder-chat` (Helen's message with the ones before it, the plan, and the box that answers her), `chat-founder-answered` (laptop).

### How it works

- **Two names on top:** the tutor by first name, and Karman support. Notes and the student's own chat are two smaller buttons beside them.
- **A payment message** goes to the tutor. The founder's Today and Leads, Messages show it by itself, and it opens on the page that answers it. Neither the parent nor the tutor is told a copy was made.
- **Follow-ups count too:** "Can you fix that?" within an hour of a payment message is copied as well.
- **When it is not clear, the copy goes.** "Can we cancel Thursday?" is copied. "Is she paying attention?" is not.
- **After a refund, or with a new tutor,** the parent still reads the old words. The old tutor does not. A new tutor starts with an empty chat.
- **Two parents** each have their own chat with the tutor. Neither sees the other's.
- **A parent with two students** is on a tutor's list once for each.
- **A tutor with many families** sees four parents, plus every one that is new or waiting, then "Show all".
- **"Can't make it"** for a class now goes to the tutor, not to the founder. With no tutor it goes to Karman support.
- **A status sent to chat** arrives in the tutor's chat with each parent.
- **No email goes out** when someone answers. The marks are inside the portal, as before.
- **Database:** one new table, written and not applied.

### Wording that is not the founder's, ten options each

The first of each is what is built now.

**An empty chat with the tutor**
1. Ask Elena anything about Nora
2. Say hello to Elena
3. Elena teaches Nora. Ask away
4. Questions about Nora go here
5. Write to Elena about Nora
6. How is Nora doing? Ask Elena
7. Your chat with Elena starts here
8. Tell Elena what would help Nora
9. Nothing here yet
10. You and Elena, about Nora

**A tutor who has stopped teaching the student**
1. Elena no longer teaches Nora
2. Elena is not Nora's tutor anymore
3. This chat is closed
4. Elena can't answer here now
5. Nora has no tutor right now
6. You can still read this chat
7. This chat with Elena has ended
8. Elena has stopped teaching Nora
9. Elena taught Nora until now
10. For anything new, ask Karman support

**The tutor's button that clears a waiting parent** (the founder's own side already says the first)
1. No reply needed
2. No answer needed
3. Done
4. All good
5. Nothing to answer
6. Mark as answered
7. Clear it
8. Leave it there
9. Take off Today
10. Got it

**A parent on the tutor's Today**
1. Helen Marsh wrote / Nora's parent, yesterday
2. Helen Marsh is waiting / Nora's parent, since yesterday
3. Answer Helen Marsh / Nora's parent
4. Nora's parent wrote / Helen Marsh, yesterday
5. A parent is waiting / Helen Marsh, for Nora
6. Reply to Helen Marsh / Nora's parent, one day
7. Helen Marsh has a question / Nora's parent
8. Waiting a day / Helen Marsh, Nora's parent
9. Helen Marsh, about Nora / yesterday
10. Nora's parent is waiting / since yesterday

**On Home, when the tutor wrote first**
1. Elena wrote to you
2. Elena sent you a message
3. A message from Elena
4. New from Elena
5. Elena has news about Nora
6. Elena wrote about Nora
7. Elena left you a note
8. You have a message from Elena
9. Read what Elena wrote
10. Elena says hello

**Over the copy, on the founder's side**
1. Helen Marsh to Elena
2. Helen Marsh wrote this to Elena
3. A payment question for Elena
4. Said to Elena
5. From the chat with Elena
6. Asked in Elena's chat
7. Elena got this from Helen Marsh
8. About a payment, to Elena
9. Helen Marsh asked Elena
10. Copied from Elena's chat

**Too many messages at once**
1. That's a lot of messages at once. Wait a few minutes, then send it again.
2. Slow down a little. Try again in a few minutes.
3. Too many at once. Try again in a few minutes.
4. Wait a few minutes before the next one.
5. This one did not send. Wait a few minutes.
6. You've sent a lot. Take a short break.
7. Give it a few minutes, then send this.
8. One moment. You can write again soon.
9. Not sent yet. Try again in ten minutes.
10. You can send more in a few minutes.

## The program page shows the new Home (branch claude/program-parent-pictures, a draft)

Dark pictures of the page: `program-opening` (the Parent portal tab in the opening) and `program-portal` (the section about the portal), each `-phone` and `-laptop`. The student is Wyatt, the made-up one that page already uses.

- **In the opening:** the real new Home.
- **The day's work:** it left Home for the Day page, so it is taken there. It is shorter, so its glass ends where it does. A phone shows only the score there, as before.
- **Not changed, and old too:** the big score beside it. The real Progress page now says "Score since Feb 27, +190". The picture still says "Predicted score 1400".

## For the founder: every animal a parent still meets

Checked in the code on `main`, December 30, after 932.

**Inside the parent portal: none.** An earlier version of this list named the cookie card's fox. That was wrong: the card is kept off every portal page already, so there was nothing to take out.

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

**Two separate questions for him,** because they are different in size:

- **The pages before the portal,** which students see too: take the foxes off those a parent uses to pay, reserve and book a call, off all of them, or leave them? The pick here: paying, reserving and booking a call.
- **The logo:** leave it? The pick here: yes. It is the brand's name, not a companion.

# Mockups to choose from

Drawn inside the real parent and tutor portals with invented families. Night pictures only, in `pictures/`.

| What | Choices |
| --- | --- |
| Inviting the second parent | `invite-1-by-email` or `invite-2-by-link`. |

`draw.mjs` draws them again from a running local copy.

## Questions for the founder

- **Inviting the second parent?** `invite-1` type their email and Karman sends it (the pick: the row can say who it waits for), or `invite-2` share a link yourself.

## After the invitation

The same rows for both ways: sent, waiting for Nora, yes, no, no answer (`invite-then-1` to `invite-then-5`). The second parent opens the invitation, then the student is asked, and nothing is shown before a yes. It is for one child: another child is asked separately. A no can be cleared, with no "Ask again" beside it. An unanswered invitation runs out after 14 days, as a student's own invitation does today, and can be sent again.

Building it needs a small database change: today an invitation keeps the student but not which parent sent it, so that parent could not be shown where it stands.

## The repairs (pull request 922)

`repairs/` has the repaired screens as they are in the draft, dark, phone and laptop. The number in each name is the repair's number in the pull request. Repair 4 is an email's link, so it has no picture.
