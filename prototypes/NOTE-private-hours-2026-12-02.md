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
3. **A Practice or Pro student who buys hours becomes a Private student** (the Private menu, label and
   guarantee) while the hours last, and their Practice or Pro subscription keeps billing until they
   cancel it. Recommendation: keep it so, and say on the pay page that Private includes everything
   in Pro, so they can cancel the subscription if they like.

## Hours on top of the Cohort

The first walk found a Cohort student relabeled "Private 10" after buying hours: the plan shown was
the "higher" one, and the Private menu replaced the class's (its chat became the tutor-only chat, the
class reminders went, and the parent's guarantee switched to the Private one). Fixed: the Cohort now
ranks ahead of the private packages, so the student stays Cohort in every portal (menu, class chat,
homework, the nine weekly exams, the class guarantee) and simply has the hours as well:

- **Student:** the Cohort menu plus Schedule (on the desktop after the Library; on a phone under
  More), hours left in Account, booking and moving sessions from the hours.
- **Parent:** the student still shows as Cohort with the class guarantee, plus the Schedule tab.
- **Admin:** the student shows as Cohort; both purchases are listed.
- **Onboarding:** a Cohort student who has not finished it is still placed in a class.
- **Ops:** sessions are booked with the student's own tutor, so an admin must assign a 1:1 tutor to a
  Cohort student who buys hours (a class tutor is not enough).

A Private student who buys more keeps Private and shows the larger package's name.
