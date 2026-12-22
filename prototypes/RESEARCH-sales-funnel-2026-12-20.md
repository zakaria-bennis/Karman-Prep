# How Acely and ArborBridge sell, and what Karman should take from each

Researched 2026-12-20. Research only: no code changed, nothing paid, no trial started, no message sent.
It adds to `RESEARCH-acely-2026-12-19.md` (features, prices, guarantee rules). This file is about
selling only.

## How to read this

- **I saw** = I loaded the page or the screen myself today. Acely's signed-in screens were walked in
  the founder's own free Acely account in Chrome. I stopped at the card form.
- **REA saw** = the REA browser capture of the public home page (which outside services the page
  calls).
- **Their page says** / **Third party says** = read by a research helper, with the source.
- **My reading** = my inference. Not a fact.

## The short version

Acely and ArborBridge are two different machines.

- **Acely is a product that sells itself.** The student comes in from ads and search, answers five
  questions, and lands on a study plan that is blurred after the first lines. Every screen offers a
  3-day trial. The student sends a link to a parent. The parent pays without making an account.
- **ArborBridge is a person who sells.** The parent or a counselor comes in, and every page ends in
  one form. A staff member calls back within a business day and sells hours at $240 each.

Karman sells both kinds of product (self-study at $39 to $69, teaching at $995 to $2,495) and today
has neither machine. One "Start free" button leads everyone to a free plan that never asks for the
sale.

## 1. Acely, step by step

| Step | What happens | Source |
|---|---|---|
| Traffic | The home page loads Snapchat, TikTok, Reddit and Google ad trackers. No Meta tracker fired in the first six seconds (a cookie banner may hold it back). About 400 Google ads and about 38 Meta ads are listed in the public ad libraries. Creators post with $10 codes. | REA saw; third party |
| Search | About 110 blog posts, 49 Desmos guides, about 390 college score pages, 6 "Acely vs X" pages. | Their sitemap |
| Home page | One button, "Try for free", five times. Hero, three steps ("20 minutes a day"), named students with before and after scores, press, prices on the home page, 15 questions. | I saw |
| Sign-up | Role, name, exam, where you are, account, current score, goal score, test date. The account screen says the plan is almost ready. Then the trial offer. | Their sign-up pages; walked on 2026-12-19 |
| First screen | The study plan is the home screen. It shows current score, goal score and days until the exam. Today's first lines are readable, the rest is blurred under "Unlock your whole plan" and "Start my free trial". | I saw |
| Every screen | A bar across the top: unlock everything with a 3-day free trial, with an Upgrade button. Locked pages (Performance) open the same offer. | I saw |
| The offer | A list of five things the trial unlocks, "Trusted by 100,000+ students", one button. | I saw |
| Plan choice | "$0 today", then three terms shown per month: Annual $49 (Best value), Quarterly $99 (preselected), Monthly $149. Two buttons: continue, or **"Ask a parent to pay"**. | I saw |
| Ask a parent | A screen with one link and a Copy button. It says the student can keep practicing free meanwhile. After that, the offer shows "Waiting on your parent" and a resend link. | I saw |
| Parent page | Headline: the student's name "wants to try Acely for the SAT". A guarantee badge, three benefits, five questions, Continue. | I saw |
| Parent plan | "Confirm their plan", with the student's choice marked as their pick. | I saw |
| Parent card | "$0 today", the charge date, the amount, the guarantee restated beside the card, a promo code field, and "No account is created for you." | I saw; stopped here |
| After | Referral: give $50, get $50. Student ambassadors paid $50 per sign-up. A weekly newsletter carries the sales. | Their help pages |

**Why it works (my reading):** the student does the wanting and the parent does the paying, and Acely
built a bridge between the two. The study plan makes the gap personal (1200 now, 1500 wanted, 76
days), then the lock sits on exactly the thing the student now wants.

**Where it hurts them:** "no credit card" is printed beside a trial that needs a card. The trial is 72
hours and can bill a full year. Reviews report a $637 charge three days after sign-up and a cancel
button they could not find. Renewal notices go to the student, not the payer. Their numbers disagree
across pages.

## 2. ArborBridge, step by step

| Step | What happens | Source |
|---|---|---|
| Traffic | Counselors and independent college consultants send families. Free diagnostics are built into the software those consultants use. Parent webinars through employer benefit programs. The form asks "how did you hear" with counselor answers first. Google's ad library shows no US ads. No social trackers on the site. | Third party; I saw the form; REA saw |
| Home page | One action: "Send us a message to get started". Second: "See pricing". Seven named testimonials. One number: nine in ten students score in the top 5%. | I saw |
| The form | On the foot of most pages: first name, email, phone, country, role (parent, student, counselor...), how to contact, how you heard, what you want. It feeds HubSpot. They promise a reply in one business day. | I saw; REA saw |
| The close | A "director of client relations" talks to the family. Five staff hold that title. | Their about page |
| Diagnostic | Through counselors: a free proctored test, a report to student, parent and counselor, then a free 30-minute lesson. | Third party |
| The proposal | A calculator: with 15, 30 or 45 hours, this share of past students reached your target. The same sizes as the packages. | Their score data page |
| Price | $240 an hour. Packages of 15, 30 and 45 hours give bonus hours, not a discount (about $3,600, $7,200, $10,800). No guarantee found. | Their pricing page |
| What the parent keeps seeing | Lesson notes, homework stats and practice exam reports after each session. | I saw |

**Why it works (my reading):** a family spending thousands wants to talk to someone first. Every page
leads to that talk. The price is justified by what the parent can see.

## 3. Karman today, the same steps

Read from the code on `main` (commit `02f81576e`).

| Step | Karman today |
|---|---|
| Traffic | No ad trackers found in the site layout. No search pages beyond the main ones. |
| Home page | "Start free" in the hero. Seven sections. **No closing button at the bottom.** Prices are not on the home page. |
| Sign-up | The account is made first, then eleven screens of questions. The current score, hours per week and study habits are asked, used once to pick a product, then thrown away. Only the SAT date and goal are saved. |
| First screen | A welcome, then the Library. No plan. |
| Free plan | 100 questions, one full-length exam, the daily challenge. Enough for about a week of real use with no reason to pay. |
| The ask | An upgrade sheet appears only when a limit is hit. No trial exists (the Terms say so). |
| Parent | **A student cannot hand the purchase to a parent.** Inviting a parent is locked on Free and Practice. |
| Plans | Eight: Free, Practice, Pro, Cohort, Private 10, Private 20, Schools, Tutor. |
| Tutoring sale | `/call` and `/reserve` exist. No form on every page, no stated reply time, no report used as the opening. |
| Study plan | Does not exist. Decided on 2026-12-19: a study plan for Pro students. |

## 4. The gaps, in order of cost

1. **Nothing asks for the sale.** Acely asks on every screen. ArborBridge asks on every page.
2. **No bridge from student to parent.** This is Acely's close.
3. **No study plan.** It is Acely's hook and its most praised feature.
4. **The free plan gives the product away without a next step.**
5. **Too many plans in one view.** Acely shows one product with three terms. ArborBridge shows hours.
6. **One door for two buyers.** A $69 student and a $2,495 parent get the same button.
7. **No traffic plan.** A funnel sells nothing without visitors. Acely buys them. ArborBridge is sent them.
8. **Proof.** Still the hardest gap. It cannot be copied, only earned.

## 5. Proposed model (for the founder to decide)

**Two doors.**

**Door one, self-study, Acely's machine done cleaner.**

- One self-study product at the front: Pro.
- Sign-up becomes five questions that end in a study plan, not a product pick.
- The plan is the first screen in the portal. The whole plan is visible in outline. Day one is open.
- A Pro trial offered at the plan. Longer than Acely's three days, with a reminder to the payer
  before any charge, and cancel in two taps.
- "Ask a parent" on the offer. The parent page shows the student's own start score, goal, SAT date
  and plan, the guarantee, what the parent gets (the daily report), and the price. No account needed
  to pay.
- Free becomes a taste: the placement exam, the score, the plan, day one, the daily challenge.

**Door two, teaching, ArborBridge's machine at one-founder size.**

- For the Cohort and Private: one action, "Talk to us", on every teaching page, with a short form
  and a one-business-day promise.
- The opening offer is a free score analysis: placement exam, report, and a short call.
- Prices stay public.

**What Karman should not copy:** "no card" beside a card trial, a trial that bills a year, invented
student counts, planted posts.

## 6. What I could not verify

- What Acely's parent sees after paying, and the emails that follow.
- Acely's and ArborBridge's real conversion numbers. Nobody publishes them.
- ArborBridge's call script, contract and refund terms.
- Reddit pages (blocked).

## 7. The rest of the market (added the same day)

Khan Academy and College Board left out at the founder's word. Prices read from each seller's own
pricing page on 2026-12-20 unless marked "third party". Not opened: Reddit threads and most review
pages, so praise and complaints are leads, not proof.

### Self-study, by the cost of three months

| Band | Who | What the price buys |
| --- | --- | --- |
| Free | Preppinbee (15,000+ questions, all free), free tiers of OnePrep, Lumist, Piqosity, LearnQ | Question banks, one to five tests |
| $50 to $150 | 1600.io $60, Piqosity $89, Albert $98, Achievable $99, Lumist $99, LearnQ $100, Magoosh $129, OnePrep Lite $147, UWorld question bank $149, **Karman Pro $149** | Software only, often a whole year for one payment |
| $150 to $400 | TestNinjas $159, Kaplan On Demand $199, OnePrep Pro $207, **Acely $297**, Princeton Review Self-Paced $299, UWorld course $349, PrepScholar $397, Testive $399 | A video course, a study plan, many full tests, a known name, a guarantee |

OnePrep Pro sells at $99 a month, $207 for 3 months, $468 a year.

**My reading:** Karman Pro is priced in the software-only band but includes what the upper band
charges for (a lesson and a video for each skill, 20 exams, a guarantee, a parent report). Free
question banks are everywhere, so the count of questions is not what families pay for.

### Live classes, by price per live hour

| Seller | Price | Live hours | Class size | Per hour |
| --- | --- | --- | --- | --- |
| Kaplan Live Online (third party) | $799 | 18 | not stated | $44 |
| PrepMaven | $895 | 18 | "capped" | $50 |
| Compass | from $1,045 | 20 | up to 15 | $52 |
| Princeton Review Essentials (third party) | $949 | 18 | not stated | $53 |
| **Karman Cohort** | **$995** | **18** | **up to 6** | **$55** |
| Test Innovators | $1,299 | 20 | up to 8 | $65 |
| PrepScholar | $895 | 9 | up to 9 | $99 |

Every class at or under Karman's price has nine to fifteen students or does not state its size.

### Private tutoring, by hourly rate

| Seller | Per hour |
| --- | --- |
| Wyzant average (third party), SoFlo, Prep Expert, Varsity Tutors, Huntington | $60 to $100 |
| **Karman** (Private 20, Private 10) | **$125 to $150** |
| Kaplan (third party), PrepScholar, Princeton Review | $150 to $200 and up |
| ArborBridge, Compass, Revolution Prep Premium | $240 to $300 |

### What the higher-priced sellers do

A free call before buying. A free diagnostic as the opening. Packages where the hourly rate falls as
hours rise. A guarantee only on the bigger package. Installments or financing. Class students offered
tutoring at a lower rate. A short refund window (7 days at Magoosh and Princeton Review). Promo codes
tied to the season.

**Evidence is thin.** Nerdy (Varsity Tutors) told shareholders in its third-quarter 2026 letter that
it has sold by turning leads into customers on sales calls. Stripe's own marketing claims more sales
on purchases over $250 when financing is offered. No test prep company publishes how many calls or
diagnostics turn into sales.

**What not to copy:** "Only 3 spots left" that is not true, a countdown that never ends (one seller's
Black Friday banner was still up on December 20), and prices hidden behind a call.

### One number from Karman's own prices

A full Cohort is 6 seats at $995 for 18 teaching hours: about $332 per teaching hour. Private tutoring
brings $125 to $150 per hour. With one tutor, a full Cohort earns more than twice as much per hour
taught.
