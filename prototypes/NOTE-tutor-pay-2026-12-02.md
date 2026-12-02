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

- One hourly rate per tutor (`users.hourly_rate`). The same rate for Private and for class. There is
  no separate Private or Cohort rate in the code, so none was added.
- A Private session gets its pay record when the tutor sends its status: hours taught, in 15-minute
  steps, times the rate that day.
- A new rate prices statuses sent after it. Pay already recorded keeps its amount.

## Approval: one setting, not the founder's decision yet

He has not said whether pay should wait for his approval. The orchestrator's reading: money should not
move on a tutor's own word. So it is built that way, behind one line:

`src/lib/tutor-pay/rules.ts` : `export const PAY_NEEDS_APPROVAL: boolean = true;`

- `true`: a status makes pay **Ready**. The tutor can pay out only what he has **Approved**.
- `false`: a status makes pay payable at once, as before. The screen still shows rates, holds and
  totals.

With it on, the tutor's "Ready" number and the Pay out button count approved pay only.

When this merges with the setting on, any pay already waiting in the live database becomes Ready and
needs his approval before the tutor can pay it out.

## Hold

Hold stops one session's pay: it cannot be approved or paid out until Release. Hold takes back an
approval. A session already sent to Stripe cannot be held here.

## For the founder

1. **Should pay wait for your approval?** Built as yes. One line to change.
2. **Classes are not in pay.** A class session has no status to send, so no pay record is ever made
   for it, and classes do not show on this screen. How should class teaching be paid?
3. **The tutor is not told that pay waits on you.** Their Pay tab shows less under Ready until you
   approve. A line there such as "Waiting on Karman" would be new copy, so it is not added.
4. **Every tutor is at $35 an hour** until you set a rate. That is the database's default.
5. **Three layouts to pick from.** Pictures are in `prototypes/tutor-pay-options/`:
   - A, Folds (built): totals on top, a fold per tutor.
   - B, Inbox: everything to approve in one list on the left, totals and rates on the right.
   - C, Cards: one card per tutor with their four numbers and one Approve button.

## How it was checked

- Migration `20261202010000_tutor_pay_approval.sql` (three columns on `sessions`, one index) was run
  on the local Docker database only. Never on the live one.
- Pictures use fake tutors and invented numbers in the local database.
- Every action validates with Zod and checks the real admin role before any read or write.
