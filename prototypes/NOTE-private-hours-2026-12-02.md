# Private hours: buy and top up from the portals, 2026-12-02

The founder: "Students can buy private hours for a student just at any time, right? They can call, but
they can also just purchase. They can also top up at any time if they want to. There actually should
have already been a sign-off or checkout page for that."

## The checkout page he meant

It exists: our own payment page, `/checkout/pay`, reached through `/checkout/start?plan=private-10` (or
`private-20`). The public Private tutoring page already used it. Nothing new was built for paying; the
portals now link to it.

## What changes

- **Student, Settings, Plan:** a "Private hours" group. Private 10 and Private 20 with their hours and
  price (from `offer.ts`), each with Buy, and "Talk to us first" with Book a call. Buying again tops up:
  each package adds its hours to what is left. This was already allowed; nothing refused a second
  package.
- **Parent, Account, Plan:** the same two packages for the student open on screen ("10 hours for Maya,
  $1,495"), each with Buy. The hours land on **the student's account**, never the parent's. The parent
  pays and the parent's card is used.
- **A parent with two or more students** who starts from the public page is asked "Who are the hours
  for?" and picks one. **A parent with none** is asked to connect their student first, with "Or book a
  call" beside it.
- **The call stays** the other way in, on both screens and on the public page.
- **Receipts, payer only.** A parent sees the receipt for a package they paid, in Account, Plan. A
  student sees receipts only for packages they paid themself. Neither sees the other's.
- **Replaced:** the 2026-12-01 parent-walk fix sent a parent's package purchase to the free call. That
  refusal is gone; a parent now buys for a connected student.
- **Also closed:** the Schedule tab's "Add hours" payment (`/api/schedule/hours`) no longer accepts a
  parent's account, which would have put hours on the parent.

## How it works underneath

- The checkout carries two names: `userId`, the student who gets the hours, and `buyerId`, the parent
  who pays. Only the payer can open the payment page; the student cannot open the parent's.
- Hours come from the plan grant written for the student. The payment page and Stripe's webhook both
  write it, keyed on the checkout, so it is written once however many times either runs.

## How it was checked

See the pull request: tests, and a walk on the local database with Stripe test keys and the published
test card, as a student and as parents, on phone and desktop, with Stripe's webhooks forwarded to the
local server.

## For the founder

1. **New words** on the two screens: "Private hours", "Talk to us first", "Book a call", "Buy", "Who
   are the hours for?", "Choose", "Private hours go on your student's account, so connect them first.",
   "Or book a call". Change any you like.
2. **After paying, a parent lands on the parent portal's home**, not on the student's Account page.
3. **New words** for rule 2 below: "Your Pro plan has ended, so you won't be billed for it again.
   Private includes everything in it." (paid screen and Stripe's receipt), and "Private hours aren't
   offered with the Cohort." (when a Cohort student or their parent reaches checkout by a link).
4. **Unused part of the month:** the cancel uses Stripe's default, which ends the plan at once and
   neither refunds nor credits the days left. Nothing in the code refunds or prorates it. Your call.
5. **When the hours run out:** Private's Pro-level access lasts until the end of the SAT day on the
   student's profile (or with no end while none is set), whether or not hours are left; the hours
   themselves show a use-by 12 months after purchase. After that the student is on Free, because the
   Pro plan was cancelled. Nothing renews it.

6. **Refunding a Private package** takes the hours and the Private plan back, but the Practice or Pro
   plan it cancelled stays cancelled, so the student lands on Free. Restarting their plan is a
   separate step.
7. **A package that would not count is not sold.** Private counts until the SAT date on the profile.
   If that date has passed, checkout says to set the next SAT date first. If it ever happens
   anyway, Pro is kept and you get an alert.

## His two rulings (2026-12-02)

"As soon as they get Private, they are auto-canceled from Pro. Make sure that's seamless so they don't
lose Pro features. Cohort students cannot buy one-on-one hours."

**Cohort students cannot buy hours.** The student's Account shows no Private hours, the parent's
Account shows no Buy for a Cohort child, and the parent's "Who are the hours for?" lists only their
other students. The server refuses too: checkout start, the payment page (it does not open), and the
webhook (no hours on a Cohort seat; the founder gets one alert to refund it, which only a race could
cause). The ranking fix stays as a safety net: if a Cohort student ever holds a package too, they
still show as Cohort. Live database on 2026-12-02 (read only): 0 accounts hold both.

**What the review added (2026-12-02):** the cancel runs once per checkout and touches only a plan that
started before the purchase, so an old paid link reopened months later can never cancel a Pro bought
since. Nothing is cancelled when the hours were refunded, disputed or taken back, or when the package
does not count. A subscription Stripe does not know is treated as ended. The refund alert for a Cohort
payment is kept until it is really sent. Extra Schedule hours and a guest purchase claimed by a Cohort
account are refused too. The Cohort check also sees a paused or revoked seat, a class membership and a
paid reservation.

**What the second review changed (2026-12-02):** "on the Cohort" now means on it now: a Cohort plan in
force, one paused for a missed payment, a paid seat for a cohort that has not ended (one not started
yet included), or a class in a cohort that has not ended. A refunded seat, a finished cohort or a
class the student left no longer blocks hours. The Account screens ask the same check the server
refuses with, so they always agree. Live database, read only: 308 accounts are still listed in a
cohort that has ended (nothing closes those), so the older check would have barred them for good; 0
have a seat for an ended cohort; 0 have a paused or refunded Cohort grant. Other fixes: a plan
started after the payment (not after the checkout opened) is left running and the founder is told; a
Pro that Stripe has but our records do not yet is found and cancelled; the refund alert goes out once
even when two steps send it at the same moment; a parent whose student's SAT date has passed is told
to ask the student to set it; the paid Schedule sheet no longer says hours were added for a refused
Cohort payment; the receipt names the student when a parent paid.

**Private ends Practice or Pro, with no gap.** Only after the package is confirmed paid (the payment
page or the webhook, whichever is first; both are safe to repeat), the hours are granted first and
then the student's Practice or Pro subscription is cancelled in Stripe at once. Private includes all
of Pro, so no feature is lost in between. If Stripe refuses the cancel, the student keeps everything,
the webhook answers "try again" so Stripe resends it (shown under Broken in admin until it goes
through), and the founder gets one alert. Not before payment: a bank payment still on its way
cancels nothing until the money arrives.

A Private student who buys more keeps Private and shows the larger package's name.
