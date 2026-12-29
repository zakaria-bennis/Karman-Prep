// ============================================================
// KARMAN SITE COPY: every word on the marketing pages.
// First written 2026-10-25 with the Conversion Copywriter skill.
//
// The founder asked for the whole site's words to be gone through on 2026-12-22. Change a heading only when he asks.
// A new heading says plainly what the section offers.
// How to edit: change the words after a label ("headline:", "text:" ...)
// and keep the label. Leave a line empty after the colon to hide it.
// Lists use " | " between items; in pairs, " = " splits left from right.
// Prices, dates and other numbers are ${...} slots filled from offer.ts:
// change those in src/lib/marketing/offer.ts, never here.
//
// Sections: 1 to 14 the home page (2 and 3 are Feature.tsx's rows, which no page
// shows today), 21 to 29 the SAT Program, 31 to 36 private tutoring, 51 to 56 the
// guarantee, 58 the pricing page, 61 to 66 About, 71 the FAQ, 81 to 84 the
// research (site-copy-research.ts), 101 to 104 and 140 to 141 Schools, 111 to 114 and 142 to 144 the
// tutors' page, 90 the photos' alt text. "## Site" holds the header, menu,
// footer and the loading and form messages ("form ...").
//
// House rules: no em dashes, nothing the offer doesn't promise, tutoring
// results with "Karman 1:1 tutoring, median 16 weeks" (the home page's opening
// leaves it off: founder, 2026-11-10), no numbered list markers.
//
// How it sounds (founder, 2026-12-22): clear first, personality second. Say what a thing is, never what the
// reader can already see. It is a guarantee, never a "promise". The home page talks to the student ("you");
// the pages a parent pays on talk to the parent ("your student").
// ============================================================

import { CLIMB } from "./climb";
import {
  PRO_CARD_LINE,
  PRO_FREE,
  PRO_MAX_GAIN,
  PRO_REMEDY,
  PRO_STEPS,
  PRO_TARGETS,
} from "@/lib/pro-guarantee/words";
import {
  CALL_MINUTES,
  COHORT_SCHOLARSHIP as SCH,
  CONTACT,
  DEPOSIT_OPENS,
  FREE_PLAN as FREE,
  GUARANTEE as G,
  type GuaranteeTrack,
  guaranteeBandLabel,
  guaranteeMax,
  guaranteedGain,
  INTAKE,
  FIRST_COHORT,
  MARCH_PROGRAM as MP,
  PLAN_RENEWAL,
  GIVEN_PRO as GP,
  PRIVATE_PACKAGES,
  PRO_GUARANTEE as PG,
  PRO_PLAN as PRO,
  QUESTION_BANK as QB,
  TRACK_RECORD as TR,
  TUTOR_AFFILIATE_PLAN as TA,
  TUTOR_TRIAL,
  formatPrice as $,
} from "./offer";
import { BOOKING } from "@/lib/bookings/rules";
import { comesBack } from "@/lib/play/reviews";
import { withLiveWords } from "@/lib/live-words/request";
import { numberWord as w, NumberWord as W } from "./number-words";
import { copyWithFills, parseCopy, type CopySection, type ParsedCopy } from "./site-copy-format";
import { RESEARCH } from "./site-copy-research";

const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

/** The days a missed skill is asked again, when each answer is right: "Day 2", "Day 5", "Day 12". */
const BACK = comesBack(3).map((day) => `Day ${day}`);
/** The Pro guarantee's own sentences (src/lib/pro-guarantee/words.ts), built from offer.ts. */
const PRO_CLAIM = PRO_STEPS.map((s) => `${s.title} = ${s.text}`).join(" | ");
const [P10, P20] = PRIVATE_PACKAGES;
const CLASS = MP.paidSeats;
/** The FAQ's price question names no month, so it stays true as each cohort closes (it reaches /faq,
 *  its JSON-LD and the chat assistant). Founder's wording: awaiting his yes (asked 2026-12-09). */
const COHORT_COST_ASK = "What does the cohort cost, all in?";
/** The most each track guarantees. The target itself depends on the starting score (offer.ts, GUARANTEE). */
const UP_TO = {
  cohort: `Up to +${guaranteeMax("cohort")} points`,
  private: `Up to +${guaranteeMax("private")} points`,
} as const;
/** "1200 or lower", "1210 to 1300": the starting scores each band covers. */
const BAND_LABELS = G.bands.map((_, i) => guaranteeBandLabel(i));
const targetsFor = (track: GuaranteeTrack) =>
  G.bands.map((b, i) => `+${b[track]} from a start of ${BAND_LABELS[i]}`).join(", ");
const TARGETS = `The target depends on the starting score: ${targetsFor("cohort")}. From ${G.noGuaranteeFrom} we guarantee a higher score, or your student gets ${w(G.highStartProMonths)} months of ${PRO.name} free. A ${G.topScore} always counts.`;
const TOP = G.bands[G.bands.length - 1];
const PROOF = `Karman's 1:1 students gained ${TR.averageGain} points on average. ${TR.sourceLabel}.`;
const SPLIT = `a ${$(MP.depositAmount)} deposit and ${w(MP.installments.count)} payments of ${$(MP.installments.amount)}`;
const PRIVATE_BONUS = G.private.packages;
/** "five free sessions on Private 10 and ten on Private 20": what a private family may take instead of money. */
const PRIVATE_SESSIONS = `${w(PRIVATE_BONUS[P10.id].freeSessions)} free sessions on ${P10.name} and ${w(PRIVATE_BONUS[P20.id].freeSessions)} on ${P20.name}`;
/** Where a family uploads a score report in the portal (src/app/dashboard/student/_portal/SettingsScores.tsx). */
const UPLOAD_PLACE = "in the portal, under Settings, New scores";
/** The last step of the Cohort's and Private's guarantee, the same words in both. */
const SEND_NEW = `Within ${G.claimDays} days of the SAT, upload the new score report ${UPLOAD_PLACE}, or email it to ${G.claimEmail}.`;
/* the home page's question bar opens on a student's real situation (founder, 2026-12-17: "slightly longer",
   "more intricate"); a swimmer is not sold fixed class times, so the honest fit is Private 10, which the student
   books alone (coordinator, 2026-12-17). Every number comes from offer.ts, and no date that can pass. */
const OPEN_START = 1150;
const OPEN_GAIN = guaranteedGain(OPEN_START, G.trackOf["private-10"]);

const COPY = copyWithFills`
## 1 Opening
headline: Personalized SAT tutoring that raises scores by ${TR.averageGain} points on average
button: Get your study plan
button note: Average from Karman 1:1 tutoring. Free to start, no payment required.

## 2 Live classes
headline: Live classes with only ${w(CLASS)} students
feature title: ${W(MP.classesPerWeek)} live classes a week, cameras on
feature text: ${W(MP.totalClasses)} classes of ${MP.classMinutes} minutes, ${w(MP.classesPerWeek)} a week. Small enough that every student answers out loud.
card title: Plus a weekly live session
card text: Pacing, Desmos and how the adaptive second module works, alternating with workshops on the skills students miss most.

## 3 One-on-one reviews
headline: Private tutoring that goes over every mistake
feature title: Every mistake, one by one
feature text: In private tutoring, your student's tutor opens the test they just took and works through each question they missed until the method makes sense.

## 6 How we teach
headline: Ten ways we raise your score
ways: Skill practice = Practice one skill at a time, for all ${QB.skills} skills on the SAT. A streak of right answers moves a skill up a level. | Video lessons = About seven minutes on each of the ${QB.skills} skills, showing you the fastest way to solve it. | Explanations = Why the right answer is right and each wrong one is wrong, with graphics and step-by-step Desmos walkthroughs. | The Daily 10 = Ten questions a day, from the skills you miss most. | The Challenge = Two hard questions a day. Small steps are proven to get people to put in more time. | Time trials = The same section in less and less time, for as long as your accuracy holds. | Full-length practice tests = Timed like the real exam and scored like it as well, minus the Saturday morning panic. | Live teaching = Classes of ${w(CLASS)} and private one-on-one, with a tutor who understands your weaknesses before saying hello. | Help after hours = Stuck at 11 at night? Message your tutor, and our AI answers right away. Your tutor reads it in the morning. | The parent portal = Your parents see what you finished today and where your score is heading, so you stay on track and nobody has to nag.
research link: See the research behind it
art words: Today | ${BACK.join(" | ")} | 3 in a row | Got it right | Got it wrong | Common slip | Same questions | Less time | Score | Reading and Writing | Math | Your turn | 11:42 PM | Why is it C? | AI | You | Your parents

## 8 Guarantee
headline: The score goes up, or we pay you back
text: Your student attends the classes, takes the practice tests and does the weekly practice. If the score doesn't go up as much as we guaranteed, you get your money back.
promise: ${UP_TO.cohort}
promise note: ${TARGETS} Measured from an official SAT score from the last ${G.baselineMonths} months, or, for a student with no SAT score yet, from our placement exam, a full-length practice SAT taken in the portal. A PSAT doesn't count.
line start: Starting score
line weeks: ${W(MP.weeks)} weeks of work
line end: The SAT
outcomes: The target or more = Your student got the score we guaranteed. | Half the target or more = Half the price back (${usd(MP.price / 2)}), or the next cohort free. You choose. | Under half the target = The full ${$(MP.price)} back, or the next cohort free. You choose.
we do title: What we do
we do: ${W(MP.classesPerWeek)} live classes a week, taught by an expert in the field | ${W(MP.fullLengthTests)} full-length adaptive practice tests | Weekly rotating live workshops | The full ${PRO.name} platform: ${QB.verifiedCount} questions with written explanations, adaptive time trials, skill mastery, skill breakdowns and the Daily 10 | A parent portal that is always open, and a progress report every day
you do title: What your student does
you do: Attend at least ${G.minClassesAttended} of the ${MP.totalClasses} live classes | Take all ${w(MP.fullLengthTests)} full-length tests, each in one timed sitting | Do at least ${G.practicePct}% of the weekly practice, tracked on the dashboard | Take the SAT your cohort ends on
covers: These are the cohort's terms | ${P10.name} and ${P20.name} carry the guarantee too, with their own targets: half or all of the price back, or ${PRIVATE_SESSIONS}. You choose | A student's first Karman program, once per student | Paid in full, or every installment paid on time
claim: Within ${G.claimDays} days of the test, upload the College Board score report ${UPLOAD_PLACE}, or email it to us. Nothing is taken out of a refund.
link: The guarantee, in full

## 9 Universities
headline: We're twelve for twelve
text: The top 12 universities in the country have one thing in common: a Karman student on campus. Plenty of the schools right behind them do too.
link: See average SAT scores by college

## 10 Your number
headline: ${UP_TO.private}, or your money back
text: Go to class, take the practice tests and keep up with your weekly practice. If your score doesn't go up as much as your plan's guarantee, you get your money back.
stamp unit: points
stamp ring: or your money back
outcomes: Up ${G.bands[0].private} points or more = You got what you came for. | Up ${G.bands[0].private / 2} to ${G.bands[0].private - 10} points = You get half of your money back. We order the small coffee. | Up less than ${G.bands[0].private / 2} points = You get all of your money back. We make our coffee at home.
link: The guarantee, in full

## 12 Tutors
headline: Every one of us has mastered the SAT
text: We're PhD students, medical students and professors, and we've brought several students to the 1500s. We genuinely care about your success and will take you as far as you can go.
credentials: PhD students = Doing original research in their own field. | Medical students = He mastered the MCAT. Now he teaches the SAT. | Published writers = His work is edited by professionals. | Peer-reviewed researchers = Published in her own field. | Professors = Teaches at the college level.

## 13 Ask
headline: FAQ
label: Ask Karman a question
box: Type your question
send: Send
typing: Karman is typing
busy: That's as many questions as we can answer for now. Try again later, or email us and a person will reply:
broke: Our assistant couldn't answer just now. Email us and a person will reply.
note: Answers are automated. Please leave out personal details.
opener: I have an ${OPEN_START} and I swim most weeknights. Which plan fits, and what if my score doesn't go up? = ${P10.name}. You get ${P10.hours} one-on-one sessions and book them around swimming. From an ${OPEN_START}, we guarantee +${OPEN_GAIN} points. If you go to your sessions, take the practice tests and practice each week but still fall short, you choose: money back or ${PRIVATE_BONUS[P10.id].freeSessions} free sessions.

## 14 Receipts
headline: We keep the receipts

## 21 Program: opening
text: Live classes with students at the same level, lessons and practice for every SAT skill, ${w(MP.fullLengthTests)} full-length practice tests, and a score guarantee.
headline: A higher SAT score in ${w(MP.weeks)} weeks
button: Reserve a seat
starts: Classes start {start}.
clock label: Registration closes in
clock: days | hours | min | sec

## 22 Program: the climb
headline: Everything your student practices shapes the next class
text: ${W(MP.classesPerWeek)} live classes a week for ${w(MP.weeks)} weeks. Between them, your student has all of these, and their tutor sees the results before choosing what to teach.
tools: A lesson for every skill = A video and practice for each of the ${QB.skills} skills on the SAT. | The Daily 10 = Ten questions a day on the skills they miss most. | Time trials = The same skills against the clock, to build speed. | The Challenge = Two hard questions a day, to raise the ceiling. | Full-length exams = ${W(MP.fullLengthTests)} of them, timed and scored like the real SAT. | The Mistake Log = Every miss is kept, explained and practiced again.
score: Predicted score
test: Practice test {n}
next: Next class: {what}
classes: Commas, missed in the Daily 10 | Linear functions, slow in time trials | Transitions, missed on the exam | Slope, back in the Mistake Log | Inferences, missed in the Challenge | Quadratics, slow in time trials | Circles, missed on the exam | Percentages, missed in the Daily 10
last: Ready for the SAT
gained: {n} points since the first class
first: The starting score
goal: Guaranteed ${CLIMB.start + (guaranteedGain(CLIMB.start, "cohort") ?? 0)}
link: Take a free SAT practice test

## 29 Program: the value
headline: What the seat is worth
rows: ${MP.totalClasses} live classes, ${MP.classMinutes} minutes each = Your student gets ${MP.totalClasses} hours of live instruction from an expert in the field. = ${$(MP.totalClasses * (P10.price / P10.hours))} | ${PRO.name}, for the whole program and the two weeks before it = Every question, the Daily 10 and the weekly workshops. = ${$(PRO.threeMonths)} | ${W(MP.fullLengthTests)} full-length practice tests = One a week, reviewed in class. = Complimentary | Cohort chat and after-hours support = Questions answered between classes. = Complimentary | A report for you, every day = Topics reviewed, predicted score, a note from the tutor. = Complimentary
total: ${$(MP.totalClasses * (P10.price / P10.hours) + PRO.threeMonths)}
price label: The ${w(MP.weeks)}-week cohort
price: ${$(MP.price)}

## 23 Program: the portal
headline: We run the prep, and you stay close to it
sees: The predicted score, next to the target | What your student finished today, and what's left | Notes from the tutor, in plain words | Whether the guarantee is on track | One press to remind your student or write to the tutor | A progress report by email every day
alt: The parent portal in week {week}: Wyatt's predicted score is {score} and his target is {target}, beside what he finished today.
week: Week {n}
to go: {n} to go
past: {n} past target

## 24 Program: the guarantee
headline: How the guarantee works
ours title: What we do
ask: Their latest SAT score
bands: ${G.bands.map((b, i) => (i === 0 ? `Up to ${b.upTo}` : `${G.bands[i - 1].upTo + 10} to ${b.upTo}`)).join(" | ")} | ${G.noGuaranteeFrom} and up
points: points in ${w(MP.weeks)} weeks, or your money back.
high title: A higher score
high: From ${G.noGuaranteeFrom}, we guarantee a higher score. If it doesn't go up, your student gets ${w(G.highStartProMonths)} months of ${PRO.name} free.
terms title: What your student does
sides: A class of ${w(CLASS)}, matched by starting score = Your student learns with students at their level, from a tutor trained to teach that level. Our tutors are PhD students, medical students and professors. = Attends ${G.minClassesAttended} of the ${MP.totalClasses} live classes | ${QB.proTests} full-length exams, with ${MP.fullLengthTests} chosen for your student = Each is timed and scored like the real SAT, and the next class goes over what the group missed. = Takes the ${MP.fullLengthTests} exams we assign | A practice plan that changes with every answer = It pulls from ${QB.verifiedCount} original questions across every SAT skill. A missed skill comes back until it sticks. = Does ${G.practicePct}% of the weekly practice | Help between classes, every day = A tutor answers in the class chat, and a live workshop each week covers the skills students miss most. = Takes the same SAT as the class | You see everything we see = You get a daily report, notes from the tutor and your own parent portal. = Sends their starting score before the first class
grace: One class can be made up at a workshop, and one test can be up to a week late as well.
link: The guarantee, in full
colleges link: Average SAT scores by college

## 27 Program: close
bonus: ${PRO.name} opens two weeks before class, or right away when you pay in full. A personal prep plan comes with it.
plan: Prep plan
later: Can't start in {month}? The next cohorts start the weeks of {starts}.
later one: Can't start in {month}? The next cohort starts the week of {start}.

## 31 Private: opening
headline: A private tutor who gets to know your student
text: They learn how your student thinks, build each session around what your student needs, and stay with them from the first session to the last.
team: Our tutors are PhD students, medical students and professors.
alt: The tutor's page for Maya, a student: the three skills of the next lesson, each with why it is missed and what to do, above the tutor's own note on how Maya learns.

## 35 Private: trust
headline: You know what happened in each session
points: An update within 24 hours = What the tutor taught, what's improving and what comes next, after each session. | Direct texting with the tutor = By iMessage or WhatsApp, between sessions. | A recording and a recap = Watch any session again, or read the short version.
alt: The tutor's notes in Maya's parent portal, one after each session: what Maya can do now, what helps, and what comes next.

## 32 Private: booking
headline: Sessions that move when your week does
label: Try booking a session, nothing is sent
points: Any open hour = Your student books it on the tutor's calendar, and moves it if something comes up. | Room for requests = A topic from school, or a question from last week? Your student adds a note, and the tutor sees it before the session. | No fees to cancel or reschedule = Up to ${G.private.cancelHours} hours before a session starts, with ${w(BOOKING.movesAMonth)} free moves a month.
request: Can we go over the last exam?
pick day: Pick a day
pick time: Pick a time
earlier: Earlier days
later: Later days
none: No open times this day

## 33 Private: packages
headline: Two ways to work one-on-one
small package: ${P10.name} = ${$(P10.price)}
large package: ${P20.name} = ${$(P20.price)}
small lead: Everything in ${PRO.name}, plus
small bullets: ${W(P10.hours)} 60-minute sessions, once a week | A tutor from our team of PhD and medical students | A study plan that guides every session | A full practice test every week | Homework that adapts to their weak spots | A recording and a recap of each session | An update for you within 24 hours of each session | Direct texting with the tutor, by iMessage or WhatsApp | ${UP_TO.cohort}, or money back or ${PRIVATE_BONUS[P10.id].freeSessions} free sessions
large lead: Everything in ${P10.name}, plus
large bullets: ${P20.hours} sessions | No limit on sessions per week | Our best guarantee: ${UP_TO.private.charAt(0).toLowerCase()}${UP_TO.private.slice(1)} | Money back or ${PRIVATE_BONUS[P20.id].freeSessions} free sessions if we miss
save: Save
per: a session
buy: Buy {plan}
call title: Not sure which one?
call text: Talk it through with us for ${CALL_MINUTES} minutes, free.
call link: Schedule a free call
guarantee title: ${UP_TO.private}, or your money back
link: The guarantee, in full

## 34 Private: choose a package
headline: Private tutoring
pick: Choose a package
small sessions: ${P10.hours} one-hour sessions
large sessions: ${P20.hours} one-hour sessions
small promise: ${UP_TO.cohort}, or your money back
large promise: ${UP_TO.private}, or your money back
per: a session
buy: Buy {plan}
buy note: After you pay, we match your student with a tutor and they book their sessions in the portal.
call: Or book a free call first
call note: Free, ${CALL_MINUTES} minutes, and optional. We answer your questions.

## 36 Private: close
headline: Schedule a free call
form first: First name
form last: Last name
form phone: Phone
form email: Email
form button: Schedule my call
form done: We'll call you at {time} on {day}.
form home: Back to the home page

## 51 Guarantee: opening
headline: ${UP_TO.private}, or your money back
text: If your score doesn't go up as much as your plan's guarantee, you get your money back.
pro headline: Up to +${PRO_MAX_GAIN} points, or ${PRO_FREE}
pro text: If your score doesn't go up as much as your plan's guarantee, you get ${PRO_FREE} of ${PRO.name} on us.
button: See the plans

## 52 Guarantee: points
columns: Starting SAT score | Cohort and ${P10.name} | ${P20.name} | ${PRO.name}
high: ${G.noGuaranteeFrom} or higher = A higher score, or ${w(G.highStartProMonths)} months of ${PRO.name} free
none: No guarantee

## 53 Guarantee: if we miss
headline: If the score falls short
rows: Half the points or more = Half your money back = We order the small coffee. | Less than half the points = All your money back = We make our coffee at home.
note: Or choose free classes instead: the next cohort, or ${PRIVATE_SESSIONS}.
beside: On ${PRO.name}: ${PRO_FREE} on us.
pro row: ${PRO_FREE.charAt(0).toUpperCase()}${PRO_FREE.slice(1)} of ${PRO.name} = On us, to try again for the next SAT.
pro note: The free plan has no guarantee, and neither does ${GP.name} from a school or a tutor.

## 55 Guarantee: both sides, in the open
sides: How the guarantee works
private we do: One-on-one sessions with the same tutor, at hours your student picks | A full practice test every week, and a session that goes through the mistakes | Homework that adapts to their weak spots | The full ${PRO.name} platform: ${QB.verifiedCount} questions with written explanations and the Daily 10 | A note to you after every session, and a parent portal that is always open
private you do: Attend every session | Take the full-length practice test each week | Do at least ${G.practicePct}% of the weekly practice | Take the SAT within ${G.private.satWithinDays} days of the last session
pro we do: Count your student's days on ${PRO.name}, the Daily 10 and the exams in the portal | Adaptive daily quizzes based on their weaknesses | ${W(QB.proTests)} full-length practice tests | A live workshop every week | A parent portal that is always open
pro you do: Stay on ${PRO.name} for ${PG.windowDays} days straight | Finish the Daily 10 on at least ${PG.dailyTenDays} of those days | Take ${PG.fullExams} full-length exams in the portal | Take the SAT after the ${PG.windowDays} days
headline: Check where the guarantee stands on any day
text: Nothing about it is hidden, and parents are always in the loop through their portal.
points: In your parent portal = You can see classes attended, homework completed and full-length exams taken, next to what the guarantee requires. | Updates sent by email = The same numbers come to your inbox, so you're never out of the loop. | No surprises = If your student falls behind on the guarantee, you hear it from us first, while there is still time to catch up.
on track: On track
message: Wyatt missed a class this week. He can make it up at the next workshop, and the guarantee stays on track. | Thank you, he'll be there!

## 56 Guarantee: claim
headline: How to claim it
switch: Which plan = Cohort = Private = ${PRO.name}
cohort steps: Send the starting score = Before the first class, upload your student's official SAT score report in the portal. No SAT yet? They take our placement exam, a full-length practice SAT in the portal. | Go to class = Your student attends at least ${G.minClassesAttended} of the ${MP.totalClasses} live classes. One class can be made up at a workshop. | Practice every week = They take all ${w(MP.fullLengthTests)} full-length practice tests and do ${G.practicePct}% of the weekly practice. One test can be up to a week late. | Take the SAT = They take the SAT their cohort ends on. | Send the new score = ${SEND_NEW}
private steps: Send the starting score = Before the first session, upload your student's official SAT score report in the portal. No SAT yet? They take our placement exam, a full-length practice SAT in the portal. | Go to every session = Your student attends every one-on-one session. They can move one up to ${G.private.cancelHours} hours before it starts. | Practice every week = They take the full-length practice test each week and do at least ${G.practicePct}% of the weekly practice. | Take the SAT = They take it within ${G.private.satWithinDays} days of the last session. | Send the new score = ${SEND_NEW}
pro steps: ${PRO_CLAIM}
scenes: Starting score | Day 1 | ${PG.windowDays} days | Live classes | Every session | Practice tests | Weekly practice | Daily 10 | Practice exams | The SAT | New score
note: The guarantee covers a student's first Karman program, paid in full or with every installment on time. A ${G.topScore} always counts as reaching the score. Nothing is taken out of a refund.
pro note: The points are measured on the official SAT. The portal counts the days, the Daily 10 and the exams for you.
proof: What we check, to keep it fair for every family

## 58 Pricing
headline: Choose a plan that suits your student
self: Self-study
tutor: With a tutor
month: a month
term year: 12 months
term three: 3 months
term one: Monthly
billed year: billed {total} once
billed three: billed {total} every 3 months
billed one: billed every month
tag year: Best value
tag three: Recommended
more year: 12 months of ${PRO.name}. It doesn't renew.
more launch: Launch price until {date}.
more renews: ${PLAN_RENEWAL}
by the month: Paid by the month, the same time costs {price}.
plan now: You're on {plan}, {price}.
plan renews: It renews on
plan due: Your last payment did not go through.
plan manage: Manage plan
plan trouble: Billing could not open. Email {email} and we will sort it out.
plan required: Pick a plan to keep going.
pro bullets: ${QB.verifiedCount} SAT questions | ${W(QB.proTests)} full-length practice tests | Your predicted SAT score, updated as you practice | Adaptive daily quizzes based on your weaknesses | A handwritten explanation for every question | A live workshop every week | Progress your parents can see for themselves
pro bullets for a parent: A predicted SAT score, updated as they practice | Adaptive daily quizzes based on their weaknesses | A parent portal to follow their progress
pro button: Start ${PRO.name}
pro line: ${PRO_CARD_LINE}
cohort line: ${UP_TO.cohort}, or your money back.
cohort bullets: Everything in ${PRO.name} | A group of ${w(CLASS)} at your student's level | ${MP.totalClasses} hours of live class | A full practice test every week | A cohort chat, answered by a tutor every day | A report for you every day
cohort unit: ${w(MP.weeks)} weeks
cohort note: or ${SPLIT}
cohort button: Reserve a seat
sat: Select your SAT date
starts: Classes start the week of
closes: Enrollment closes
small line: ${UP_TO.cohort}, or money back or ${PRIVATE_BONUS[P10.id].freeSessions} free sessions.
small bullets: Everything in ${PRO.name} | ${P10.hours} hours one-on-one, once a week | Book and reschedule your own sessions | A full practice test every week | A note to you after every session
large line: Our best guarantee: ${UP_TO.private.charAt(0).toLowerCase()}${UP_TO.private.slice(1)}.
large bullets: Everything in ${P10.name} | ${P20.hours} hours one-on-one, no limit on sessions per week | A personalized study plan | Priority booking | Money back or ${PRIVATE_BONUS[P20.id].freeSessions} free sessions if we miss
save: Save
a session: a session
private button: Buy {plan}
link: The guarantee, in full
award badge: scholarship
award badge sub: One student per cohort wins it
award name: The Summit Scholarship
award sub: {amount} awarded to the top student of every cohort.
award refund: Your full program, refunded
award bonus: Extra, for your student's hard work
award how: Send us the score report within one month of scores coming out. | Within ${SCH.payWithinDays} days of approval, the program price is refunded to the original payment method and the bonus goes to the parent who paid, by bank transfer. | Open to the class that starts ${FIRST_COHORT.startLabel}.
award close: Close
every: Every plan
fits: Fits you best
included: Included in {plan}.

## 61 About: opening
headline: SAT prep where parents can see everything
text: Karman prints every rule of its guarantee where you can read it, and shows parents and tutors every answer a student gives. No black box. No "just trust us."
button: Get your study plan
second button: See how we teach
stat: +${TR.averageGain}
stat label: points, on average, for our 1:1 students
stat source: ${TR.sourceLabel}

## 62 About: three things
headline: Three things we refuse to do
rows: Keep tutors guessing = Every answer your student gives reaches their tutor before the next session. | Hide the rules = The guarantee's terms are one click from the home page, in full. | Go quiet after you pay = Parents get the same numbers the guarantee is measured on, every day.

## 63 About: how we teach
headline: How we teach: live lessons, full practice tests and daily practice
text: We started as one-on-one tutoring, and a tutor still teaches every lesson live. Around the lessons, your student takes timed full-length tests, reviews every question missed, and practices a little each day. The programs add what research keeps backing: spaced review of mistakes, mixed practice and small groups.
proof: ${PROOF}
link: See the research we built it on

## 64 About: our own rules
headline: Our rules for honest marketing
list: No testimonials until real ones exist | Every result says where it came from | No fake deadlines and no made-up scarcity | Every cohort's results published, dropouts included, once 15 to 20 SAT scores exist
note: Catch us breaking one and you can quote this page back at us.

## 65 About: close
headline: Try Karman for free
text: Your student gets ${FREE.questionLimit} practice questions and a full-length practice test. You see exactly how we teach before you spend a dollar. No catch.
button: Get your study plan

## 66 About: who is behind Karman
headline: Karman started with one tutor
text: {name} taught more than ${TR.studentsTutored.replace("+", "")} students one-on-one for the SAT. They gained ${TR.averageGain} points on average.
team: Karman is that teaching, now with a team behind it.
source: ${TR.sourceLabel}
credentials: Medical students = He mastered the MCAT. Now he teaches the SAT. | Published writers = His work is edited by professionals. | Peer-reviewed researchers = Published in her own field. | Professors = Teaches at the college level.

## 71 FAQ
next start: The week of {start}.
next closes: Registration closes {close}.
next later: After that, cohorts start the weeks of {starts}.
next later one: After that, a cohort starts the week of {start}.
headline: Ask us anything, we won't leave you on read
label: Questions about Karman
box: Ask anything about Karman
person: Would you rather talk to a person?
person link: Contact us
groups: Price | The guarantee | The classes | Getting started
money: ${COHORT_COST_ASK} = ${$(MP.price)}, or ${SPLIT}. There is no materials fee and no platform fee. | Is the ${$(MP.depositAmount)} deposit refundable? = Yes. It holds the seat and counts toward the ${$(MP.price)}. You can reserve and pay right away. You can also book a free call with us first. | When does ${PRO.name} open on the cohort? = Right away when you pay in full. With the ${$(MP.depositAmount)} deposit, ${DEPOSIT_OPENS.before}. | How much is ${PRO.name}? = ${$(PRO.monthly)} a month, ${$(PRO.threeMonths)} for three months or ${$(PRO.year)} for twelve. It's every question, with full-length tests, the Daily 10 and its own guarantee. | Can we pay for three months at once? = Yes. ${PRO.name} is ${$(PRO.threeMonths)} for three months, or ${$(PRO.year)} for twelve. ${PLAN_RENEWAL} | Is there a scholarship? = Yes. The student with the top SAT score in every cohort gets a ${$(SCH.amount)} scholarship: the ${$(SCH.refund)} back, plus ${$(SCH.meritBonus)}.
promise: How many points do you guarantee? = It depends on the starting score. ${UP_TO.private} on ${P20.name}, and ${UP_TO.cohort.toLowerCase()} on the cohort and ${P10.name}. | What if the score doesn't go up enough? = On the cohort and private tutoring, you get money back. If your student gains at least half of the guaranteed points, you get half the price back. If they gain less than half, you get all of it back. Instead of money, you can take the next cohort free, or on private tutoring ${PRIVATE_SESSIONS}. You choose. | What does my student have to do? = Four things. Attend at least ${G.minClassesAttended} of the ${MP.totalClasses} live classes, take all ${w(MP.fullLengthTests)} full-length tests, do ${G.practicePct}% of the weekly practice, and take the SAT their cohort ends on. | Which SAT counts for the guarantee? = On the cohort, the SAT the cohort ends on. On private tutoring, within ${G.private.satWithinDays} days of the last session. | Does ${PRO.name} have a guarantee? = Yes. On the official SAT: ${PRO_TARGETS}. Your student uploads a score report, keeps ${PRO.name} for ${PG.windowDays} days, finishes the Daily 10 on ${PG.dailyTenDays} of them and takes ${w(PG.fullExams)} full-length exams. ${PRO_REMEDY} | My student already scores high. Is that covered? = Up to ${TOP.upTo}, yes. From a start of ${BAND_LABELS[3]} the target is +${TOP.cohort} points on the cohort and ${P10.name}, and +${TOP.private} on ${P20.name}. From ${G.noGuaranteeFrom} we guarantee a higher score, or your student gets ${w(G.highStartProMonths)} months of ${PRO.name} free. | How do I claim the guarantee? = Upload the College Board score report ${UPLOAD_PLACE}, within ${G.claimDays} days of the test. Or email it to ${G.claimEmail}.
classes: Who teaches the classes? = A Karman tutor teaches the live classes. The cohort has no one-on-one sessions; private tutoring does. | How big are the classes? = ${W(MP.paidSeats)} students at most. Each cohort is one score band (${MP.scoreBands.join(", ")}), so the whole class works at the same level. | What if my student misses a class? = The guarantee counts live attendance: at least ${G.minClassesAttended} of the ${MP.totalClasses} classes. A recording doesn't count toward it. One class can be made up at a workshop, and one test can be up to a week late as well. | When does the next cohort start? = {next cohort} | What do I see as a parent? = A report every day on the cohort: the practice done, the predicted score and a note from the tutor.
start: Can we try it first? = Yes. The free plan has ${FREE.questionLimit} practice questions and a full-length practice test, no payment required. | Do you use real College Board questions? = No. Those questions are College Board's property. Our team of writers writes our own, to match the real SAT's format, skills and difficulty. Software then checks them for accuracy, and for anything too close to a College Board question. | Can a Bluebook score be the starting score? = No. The starting score is an SAT score report from the last ${G.baselineMonths} months, or our placement exam. | My student is already at ${INTAKE.scoreFrom}. Is there still room to improve? = Yes, all the way to a ${G.topScore}. At this level a few small weaknesses are left, and they're hard to spot from the outside. Our study plan finds them and builds each week around them. ${PRO.name} adds live workshops on specific weaknesses, and a private tutor works through them one-on-one.
close headline: Still deciding? Try Karman for free
close text: ${FREE.questionLimit} practice questions and a full-length practice test. No payment required, so there is nothing to cancel.
button: Get your study plan

## 101 Schools: opening
headline: Know who needs help before the SAT
text: Karman gives every student SAT practice at their own level. Teachers see what to teach this week, and which students need them.
button: Book a call
second button: See a class
on mac: A teacher's Today in the school portal. Teach this week: slope and rate of change, which 4 of 12 students miss. Beside it, two students who are slipping, and how many have finished each homework.
on phone: The same page on a phone: the skill to teach this week, then the students who need their teacher.

## 102 Schools: what a school gets
headline: What your school gets
students: ${QB.verifiedCount} questions across all ${QB.skills} SAT skills | A written explanation for every question | ${QB.proTests} full-length practice tests | A daily set that brings back what they missed
teachers: The one skill to teach next, when enough of the class misses it | Homework that grades itself | A short list of who is slipping and who has stopped practicing | A report on each class, ready to print
leaders: Every class and teacher on one page | How many students practiced each week | The average practice test score each month | Student data that is never sold or used for ads
note: ${GP.without}

## 103 Schools: how it starts
headline: We set it up with you
rows: You tell us what you need = A short call about your students, your schedule and your test dates. | We create your school = Then you invite your teachers. | Students join with a code = Each class has its own. There is no list of names to upload.

## 104 Schools: the call form
headline: Book a call about your school
text: We reply within one school day.

## 105 Schools: partner map
headline: districts already use Karman
text: Across {states} states. Pick one to see its districts.
search: Find your district
search hint: Type a district's name
all: All states
back: Back to the whole map
one: district
many: districts
none: Not on the map yet. Book a call and yours can be next.

## 111 Tutors: opening
headline: Walk into every session knowing what to teach
text: Karman shows you what each student missed and why, lines up the questions to go over together, and writes the status email to their parents.
button: Start as a tutor affiliate
button note: New tutors get ${TUTOR_TRIAL.days} days free, then ${$(TA.monthly)} a month for up to ${TA.maxStudents} students. ${PLAN_RENEWAL}
second button: See the tutor portal

## 112 Tutors: what your students get
headline: What your students get
rows: Our flagship plan, for free = ${PRO.name} is ${$(PRO.monthly)} a month on its own. Your students pay nothing while your plan is active. | ${QB.verifiedCount} original questions = All ${QB.skills} SAT skills, in seven levels. The top one is supposed to hurt. | Explanations that show the work = Graphics, step-by-step Desmos walkthroughs and an AI tutor for whatever is still unclear. | Time trials = They get down to the speed the SAT needs, without losing accuracy. | ${QB.proTests} full-length practice tests = Timed and scored like the real exam, minus the Saturday morning panic.
note: ${GP.without}

## 113 Tutors: what you get
headline: You teach, we take the notes
rows: Prepare in minutes = See what to teach next, which homework is done, and what cost them points on their last practice test. | Go over mistakes together = Every question they missed, on the same screen they practice on. Then set the homework, and see when they finish it. | Keep parents updated = We write the status email for you, based on the session. Edit it, then send it to the parents in one click. | All your students, one screen = Scores, homework, practice and test dates. Anyone falling behind is at the top. | Practice that works = Daily questions, timed sets and full-length tests, each backed by a published study.
research link: See the research behind it

## 114 Tutors: close
headline: Put your students on Karman
text: A new tutor's first ${TUTOR_TRIAL.days} days are free, with their students on ${PRO.name}. Then ${$(TA.monthly)} a month for up to ${TA.maxStudents} students. ${PLAN_RENEWAL} If you stop, your students keep their accounts and move to the Free plan.
button: Start as a tutor affiliate

## 121 Teach: opening
headline: Teach the SAT at Karman
text: Teach students live and online, one-on-one or in classes of ${w(CLASS)}.
button: Start your application
button note: About ten minutes, with your video.
card title: What you walk into
rows: You know what to teach = Karman shows you what each student missed and why, before the session starts. | The questions are ready = Every question they got wrong, on the same screen they practice on. | Homework is one step = Set it at the end of the session, from what they still miss. | One student, start to finish = A student keeps the same tutor the whole way through.

## 122 Teach: how applying works
headline: How to apply
steps: Tell us about you = Your background, your teaching and your resume. | Teach one question = Pick any SAT question and teach it to us on video, in two minutes or less. | We watch you teach = A person at Karman reads your application and watches your video. | We talk = If it looks like a fit, we email you to set up a call.

## 123 Teach: the application
heading: Your application
prompts: Say your name and what you teach. | Pick one SAT question you like and read it out loud. | Teach it as if a student who got it wrong is on the call.
done: A person at Karman reads it and watches your video. If it looks like a fit, we email you to set up a call.

## 131 Contact
headline: Talk to Karman
back: Back to the home page
today: Today
automatic: I answer automatically. A person reads every message.
hello: Hi, I'm Karman. Here's how to reach us.
call title: Book a free call
write: Anything = ${CONTACT.general} | Account = ${CONTACT.support} | Payments = ${CONTACT.billing} | Guarantee = ${G.claimEmail}
ask: Or text us right here.
name label: Name
name hint: Type your name
email label: Email
email hint: Type your email
message label: Message
send: Send
again: Try again
sending: Sending
sent: Sent
not sent: Not sent
thanks: Thanks, {name}. We got your message. A person will read it and write to {email}.
error message: Write your message first.
error long: That's too long to send here. Shorten it, or email ${CONTACT.general}.
error offline: You're offline. Your message is safe here. Try again once you're back online.
error server: That didn't go through on our side. Try again in a minute, or email ${CONTACT.general}.
error many: That's a lot of messages at once. Wait a minute, then try again.

## 132 Where to go next
label: Where to go next
program: The SAT Program = ${W(MP.classesPerWeek)} live classes a week in a group of ${w(CLASS)}, for ${w(MP.weeks)} weeks.
private: Private tutoring = One tutor, working around your week.
pricing: Pricing = Every plan and every price, side by side.
guarantee: The guarantee = How many points we guarantee, and what you get back if we miss.
about: About Karman = What we do, and what we refuse to do.
research: The research = The studies behind how we teach.
faq: FAQ = Quick answers, or ask a question of your own.
contact: Contact = Ask a question, book a call or write to us.
tutors: For tutors = Run your own students on Karman.
teach: Teach at Karman = Apply with a two-minute video.
privacy: Privacy Policy = What we collect, and why.
refunds: Refund Policy = What is refunded, plan by plan.
cookies: Cookie Policy = What we keep in your browser.
test link: Take a free SAT practice test
abroad link: SAT prep outside the U.S.

## 141 Schools: a class in the portal
headline: See how a whole class is doing
class: Period 2 SAT Prep

## 142 Tutors: the portal's screens
opening: A student's page in the tutor portal: a predicted 1430, the SAT date, this week's practice, the next session with a button to join it, and the next lesson. | The status email to that student's parents, already written.
screens: A student's page: a predicted 1430, four hours of practice this week, the next session with a button to join it, the three skills of the next lesson, the last practice exam with the skills that lost the most points, and the homework. | A session: the student's mistakes grouped by domain and skill, each with where it was made, a graph, the question with the student's answer and the right one, and the explanation. | The status email to the parents, written from the skills taught, the last practice exam and the homework being set. | Seven students on one screen, predicted 1300 to 1470, each with an SAT date, homework, this week's questions, their next session and whether they are on track. | A student's progress: a predicted 1430, up from 1290 in two months, with a calendar of the days practiced.
sample: The students are made up. The portal is real.

## 144 Tutors: teach for us
text: Want to teach for Karman instead?
link: Apply to tutor

## 90 Photos
program alt: A student at her desk in the evening, in a live online class on her laptop, earbuds in, smiling at something the tutor said.
private alt: A tutor at home, mid-explanation to a student on a video call, one hand raised to make the point.
test alt: A student at a kitchen table, chin on his hand, working through a timed practice test on a laptop.
guarantee alt: A parent on the sofa in the evening, reading on a phone, a cup of tea beside them.
about alt: Three teammates on a gym bench during a break at practice, one showing another something on her phone.
lin alt: A tutor at her desk at home, mid-explanation on a video call, one hand open as she makes a point.
daily alt: A runner on the bleachers after practice, answering questions on his phone, a towel beside him.
start alt: A student just home from school, backpack still on one shoulder, opening her laptop at the kitchen counter.
call alt: A mother and her daughter side by side at the dining table, listening closely on a video call.
bus alt: A student in a window seat on the bus, earbuds in, working through questions on his phone.

## Site
logo: Karman
start free: Get your study plan
portal link: Go to my portal
program link: The SAT Program
private link: Private tutoring
schools link: Schools
tutors link: For tutors
pricing link: Pricing
free test link: Free practice test
college scores link: College SAT scores
abroad link: Outside the U.S.
guarantee link: The guarantee
faq link: FAQ
about link: About
research link: The research
sign in link: Sign in
sign up link: Sign up
teach link: Teach at Karman
contact link: Contact
terms link: Terms of Service
privacy link: Privacy Policy
cookies link: Cookie Policy
refunds link: Refund Policy
email: ${CONTACT.general}
footer programs: Programs
footer guides: SAT guides
footer company: Company
footer help: Help
footer legal: Legal
footer about: About Karman
footer call: Book a free call
footer terms: Terms
footer privacy: Privacy
footer refunds: Refunds
footer cookies: Cookies
footer follow: Follow
facebook link: Facebook
instagram link: Instagram
tiktok link: TikTok
youtube link: YouTube
sat note: SAT® is a trademark registered by the College Board, which is not affiliated with, and does not endorse, Karman Prep.
menu: Menu
pause: Reduce motion
play: Resume motion
dark mode: Dark mode
intro skip: Skip
not found title: Umm... where are we?
not found text: This page does not exist.
not found home: Go to the home page
error title: Something went wrong on our side
error text: The page didn't load. Try again, or come back in a minute.
error retry: Try again
form sending: Sending
form error email: That email looks incomplete. It needs an @ and a domain, like name@gmail.com.
form error your name: Add your name, so we know who to ask for.
form error phone: Add a phone number we can reach you on, with the area code.
form error slot: Pick a day and a time for the call.
form error network: That didn't go through because the connection dropped. Your answers are still here.
form error server: That didn't go through on our side. Your answers are still here. Try again in a minute, or write to ${CONTACT.general}.
pricing pro button: Start ${PRO.name}
`;

/** Every word on the marketing pages, as written here. */
export const SITE_COPY = `${COPY.text}\n${RESEARCH.text}`;

/* ---------- reading the copy ---------- */

const PARSED = parseCopy(SITE_COPY);

/** The written words with every ${...} value marked, for the live-words locks (src/lib/live-words). */
export const MARKED_COPY: ParsedCopy = parseCopy(`${COPY.marked}\n${RESEARCH.marked}`);

/** The written words, before any live change: the live-words checks compare against these. */
export const WRITTEN_COPY: ParsedCopy = PARSED;

/** One numbered section's labels. Missing labels read as "". Words put live from the Page Studio
 *  replace the written ones while a page that waited for them (liveWords) is drawn. */
export function section(n: number): CopySection {
  return withLiveWords(n, PARSED.sections[n] ?? {});
}

/** The header, menu, footer, pricing and form words. Never changed live: they are on every page. */
export const SITE: CopySection = PARSED.site;

export { list, pairs } from "./site-copy-format";
export type { CopySection } from "./site-copy-format";
