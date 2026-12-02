# Parent walk, 2026-12-01

The whole parent path walked in a real browser (Chrome at phone 390, tablet 820, desktop 1440; dark and
light) on the local copy, with test accounts and Stripe test cards. The full report, screenshots and the
list for the founder are outside the repository.

## Counts

| Severity | Found | Fixed here | Left |
|---|---|---|---|
| Blocker | 4 | 4 | 0 |
| Major | 13 | 5 | 8, each needs a decision |
| Minor | 21 | 1 | 20 |

No case was found of a parent seeing a student's data before the student's yes, or another family's data.
It was tried on every tab and by address, as the payer, as a second parent with the forwarded link, while
asked, after a no and after a disconnect.

## Fixed on this branch

- **Legal, FAQ, About, Research and Guarantee text was blank under 940 px.** The payment page's list and
  the company pages' body shared the class `co-in`, and the list's narrow-screen rule hid both. Test:
  `src/app/(site)/styles/page-body.test.ts`.
- **Deposit seats never got their three payments.** The webhook scheduled them only when it marked the
  seat paid itself; the payment page does that first. Now once per checkout, whenever the reservation
  exists.
- **Installments used the first cohort's dates for every cohort.** Now the seat's own
  (`cohortStartDate`).
- **A parent account could pay for Private 10 or 20 and the hours landed on the parent's own account.**
  A parent account is now sent to the free-call page.
- **Receipts showed to every connected parent.** Now only to the one who paid (`src/lib/parent/billing.ts`).
- **The parent who paid for a Cohort seat lost receipts and "Card and invoices" once the student
  connected.** Billing now falls back to the seat's customer.
- **A second paid seat was invisible to a parent who already followed a student.** Its card now shows on
  Account.
- **"Needs you" minutes after paying.** A missing starting score counts only once classes have begun.
- **The confirmation email always said $995.** It now states what Stripe took.
- Booking emails: no long dashes or middle dots. Family emails are written to `DEV_MAIL_LOG` locally.

## Needs the founder

1. How a parent buys Private hours for a student (today: only through the call).
2. A receipt a parent can find after paying in full: Stripe's page shows no invoice history.
3. What a parent sees and is emailed after a refund: today the seat vanishes without a word.
4. The waiting screen shows two "send a link" cards; one of them makes a free account with no seat.
5. "Financing available": Stripe reports Affirm and Klarna as not activated for live mode.
6. Emails a parent never gets: installment charged or failed, refund, the student's yes or no, a bank
   payment clearing. The old welcome email for Practice and Pro breaks the copy rules.
7. The student's first visit to the Connect link is covered by two pop-ups that lead to the exam.
8. A seat reserved with "Not sure yet" and the deposit is charged on the first cohort's dates.

## Not walked

Real sign-up and sign-in (the local copy stands in for Clerk), the live site (site password), real email
delivery, Apple Pay, Google Pay, bank payments, a real iPhone, production speed, the scheduler that sends
the daily email and alerts, and installments on their dates.

## Checks

`npx tsc --noEmit`, `npm run lint` (0 errors), `npm run format:check`, `npm run check:sizes`, and 335 tests
in the folders touched. Not run here: the full `npm test` and `cf:build`.
