# Tutor pay in the admin portal, 2026-12-02

The founder: "we should have a tutor pay as a place in the admin portal so we can set pay and rates."

## Where it is

Money, last tab: **Tutor pay** (`/admin/money?tab=pay`).

- Four numbers on top: Ready, Approved, On hold, Paid.
- One fold per tutor: their rate (type a number, Save rate), **Approve all**, and their sessions of the
  last 4 months (a session shows once its status has gone out). Each session has Approve and Hold, or Release when it is on hold.
- A tutor with pay waiting is open and listed first.

## What "paid" means today

Nothing in this screen sends money. The only thing that moves money is the tutor's own **Pay out**
button in the tutor portal. It sends a Stripe transfer to the tutor's connected account and then a
payout to their bank. "Sending" means the tutor pressed it and Stripe has the money. "Paid" means
Stripe said it reached the bank.

## The pay model was not changed

- One hourly rate per tutor (`users.hourly_rate`), his to change at any time. Pay records do not tell
  kinds of session apart (only Private sessions get one), so there is no separate rate per kind.
- A Private session gets its pay record when the tutor sends its status: hours taught, in 15-minute
  steps, times the rate that day.
- A new rate prices statuses sent after it. Pay already recorded keeps its amount.

## Approval: his setting, on the screen

He said he should be able to adjust pay "just at any time". He has not said whether pay should wait for
his approval, so it starts ON and he can switch it in Money, Tutor pay (top right of the totals):

- **On** (the start): a status makes pay **Ready**. The tutor can pay out only what he has
  **Approved**. Turning it off asks for a second press.
- **Off**: a status makes pay payable at once, as before. Holds still hold.

It is kept in the database (`tutor_pay_settings`, one row) and read fresh each time. If it cannot be
read, it counts as on. With it on, the tutor's "Ready" number and the Pay out button count approved pay
only.

When this merges, any pay already waiting in the live database becomes Ready and needs his approval
before the tutor can pay it out, unless he turns approval off.

## Hold

Hold stops one session's pay: it cannot be approved or paid out until Release. Hold takes back an
approval. A session already sent to Stripe cannot be held here.

## For the founder

1. **Should pay wait for your approval?** It starts on. He can turn it off on the screen.
2. **Classes are not in pay.** A class session has no status to send, so no pay record is ever made
   for it, and classes do not show on this screen. How should class teaching be paid?
3. **The tutor is not told that pay waits on you.** Their Pay tab shows less under Ready until you
   approve. A line there such as "Waiting on Karman" would be new copy, so it is not added.
4. **Every tutor is at $35 an hour** until you set a rate. That is the database's default.
5. **Layout.** He is busy, so the simplest was picked and built: A, Folds (totals on top, a fold per
   tutor with the rate beside the sessions). The other two are kept as pictures for the record in
   `prototypes/tutor-pay-options/`: B, Inbox (everything to approve in one list, rates in their own
   pane) and C, Cards (a card per tutor with four numbers).

## How it was checked

- Migration `20261202010000_tutor_pay_approval.sql` (three columns and one index on `sessions`, and the one-row `tutor_pay_settings`) was run
  on the local Docker database only. Never on the live one.
- Pictures use fake tutors and invented numbers in the local database.
- Every action validates with Zod and checks the real admin role before any read or write.
