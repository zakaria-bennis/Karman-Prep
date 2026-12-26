# Karman Prep privacy policy: DRAFT for a lawyer

Date: 2026-12-01.

**Do not publish this.** It is a draft for a lawyer to review. It was written by an AI coding
assistant, not a lawyer, and it is not legal advice. It says in plain words what the code does
today, taken only from `docs/privacy/data-inventory-2026-12-01.md`. It does not say what the law
requires. Lines in [square brackets] are decisions nobody has made yet.

The live privacy page (`src/app/(site)/privacy/page.tsx`) was not changed.

---

## Part 1. The policy (for parents and students)

### Who we are

Karman Prep helps students get ready for the SAT. We run karmanprep.com. Most of our students are in
high school, so we wrote this for parents and for students.

Questions: [privacy@karmanprep.com, to be confirmed].

### The short version

- We keep what a student does in Karman: answers, timings, scores, messages and tutoring sessions.
- A student's tutor sees their work. A linked parent sees a summary and the chat with the tutor. A
  teacher sees a summary if the student joined a school class.
- Computer programs (AI) read chat messages, uploaded score reports and tutoring session
  transcripts.
- Tutoring sessions on Zoom may be recorded and written out word for word.
- We do not sell personal data. We do not show ads. No outside analytics or advertising company
  gets our usage records.
- Today we keep most data until you ask us to delete it. [Retention periods to be decided.]

### What we keep

**Your account.** Name, email, profile picture and role (student, parent, tutor, teacher). Your
sign-in is handled by a company called Clerk. We also keep the internet address (IP) you signed up
from, to spot one person making many accounts.

**What you tell us when you start.** SAT date, goal score, school year, recent SAT or PSAT scores,
the days and times you are free, your time zone, and how you heard about us. A student may also
give us a parent's email and phone number. If a student has extra time on tests, we keep that
setting.

**Practice and exams.** Every answer, whether it was right, how long it took, whether a hint was
used, and the skill level before and after. For full-length practice exams we also keep how many
times an answer was changed.

**How a question was worked on.** During a quiz the browser also tells us: time spent on the
question, time spent away from the page and how many times the page was left, each choice picked in
order, choices crossed out, calculator use, and how many times something was pasted or copied or
the keys for a screenshot or for browser developer tools were pressed. We also keep the screen
size, whether it is a touch screen, whether a second screen is attached, and the time zone offset.
We use this to pace practice and to help a tutor understand how a student works. [If "Worth a look"
ships: a tutor may see patterns drawn from it. It never changes a grade by itself.]

**What we do not keep.** Pencil drawings, highlights and notes made on a question stay in your
browser. We do not save them.

**Score reports.** If you upload a College Board score report, we keep the file, the name and
scores on it, and the result of our check for edits.

**Messages.** Class chat, direct messages with a tutor or a classmate, photos sent in chat, and a
parent's messages to our team. Messages that break the rules are kept too, with the reason.

**Tutoring sessions.** Bookings, who attended and for how long, and the tutor's notes. Sessions on
Zoom may be recorded. A word-for-word transcript, with each speaker's name, may be saved. [Consent
wording and process to be decided.]

**Payments.** Stripe handles the card. We never see or store the full card number. We keep the plan,
the payment status and Stripe's reference numbers. When someone reserves a seat we keep the parent's
name, email and phone and the student's first name.

**Using the website.** Pages opened, time on a page, clicks on some buttons, the site you came
from and the size of your device. On the public website we do this only where the rules allow it or
you said yes, and never if your browser sends "Do Not Track" or "Global Privacy Control". Inside a
signed-in account we always record it, because it is part of how the product works.

**If you contact us.** Your name, email, phone, what you asked, and notes our team writes to follow
up.

### Who can see a student's information

| Who                                             | What they see                                                                                                                                                               |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The student                                     | Their own work, scores and messages. Not the "how a question was worked on" record                                                                                          |
| Their tutor                                     | Answers, skill levels, exams, homework, flagged questions, chat with the student, session transcripts and notes                                                             |
| A parent the student has linked                 | Time spent, skill levels, one predicted score, homework, sessions, the tutor's notes, payments, and the words of the student's chat with the tutor. No questions or answers |
| A teacher, if the student joined a school class | Name, skill levels, recent activity, homework done, and exam scores. No single questions or answers                                                                         |
| Classmates                                      | Class chat messages and name                                                                                                                                                |
| Karman staff (admins)                           | Everything, to run the service. When an admin views the site as a person, it is logged                                                                                      |

A parent is linked only after the student sees the adult's name and email and says yes.

### Computer programs (AI) that read your information

- **Every chat message and photo** is checked by two AI services (OpenAI and Anthropic) before it is
  delivered, to keep chat safe.
- **At night** (9 PM to 9 AM Central) an AI assistant answers a student's message to their tutor.
  The answer is marked as written by the assistant. The tutor reads it in the morning.
- **Uploaded score reports** are read by an AI model (Anthropic) to read the scores and look for
  signs of editing. A person on our team makes the final call.
- **Session transcripts** are read by an AI model (Anthropic, or DeepSeek in an older tool) to draft
  the session summary and suggest homework. The tutor reviews it before it is sent.
- **A parent's messages to our team** may be read by an AI model (Anthropic) that drafts a reply. A
  person sends every reply.

[What these companies may do with the data, and for how long they keep it, to be confirmed from
their contracts.]

### Companies that help us run Karman

| Company                     | What for                                                  |
| --------------------------- | --------------------------------------------------------- |
| Clerk                       | Sign-in                                                   |
| Supabase                    | Our database and uploaded files                           |
| Cloudflare                  | Hosting the website, and storing some uploaded files      |
| Stripe                      | Payments                                                  |
| Resend                      | Sending email                                             |
| Zoom                        | Live sessions, recordings and transcripts                 |
| Fireflies                   | Transcripts, when a tutor uses it                         |
| Cal.com                     | Booking private sessions                                  |
| Slack                       | A copy of class chat for tutors and staff                 |
| Anthropic, OpenAI, DeepSeek | The AI uses listed above                                  |
| Google or Microsoft         | When a tutor sends a session summary from their own email |
| Sentry                      | Error reports                                             |

[List to be trimmed to what is switched on at launch.]

### How long we keep it

- Website usage records: 13 months, then deleted.
- Everything else: today there is no time limit. We keep it until you ask us to delete it.
  [Retention periods to be decided with the lawyer before launch.]
- Recordings stay in Zoom. [How long: to be confirmed.]

### Your choices

- **See or fix your information.** Write to us.
- **Delete your account.** Write to us, or use "Delete my account" in Settings, which opens an email
  to our team. A person does the deletion. [Time to complete: to be decided.]
- **Parents.** You may ask what we hold about your child and ask us to delete it. [Process and
  proof of who is asking: to be decided.]
- **Marketing email.** You can ask us to stop at any time. [Unsubscribe link in every email: to be
  confirmed.]
- **Leaving a class or a tutor.** A student can leave a tutor's roster. [School class: to be
  confirmed.]

### Children

[To be written with the lawyer: the minimum age, how we check it, and what we do if a younger child
signs up. Today the site asks for a school year, not an age.]

### Schools

[To be written with the lawyer: what Karman is to the school, what the school agrees to, and who
answers a parent's request.]

### Changes

We will tell you by email before a change that matters. [Notice period to be decided.]

---

## Part 2. For students: the one-minute version

- **We save your work.** Every answer, how long it took, and your scores.
- **We also notice how you work on a question.** For example how long you were away from the page,
  and whether you pasted or copied. It helps your tutor help you.
- **Your tutor can see your work.** Your parent can see how much you practiced, your levels and
  scores, and **your chat with your tutor**. Your parent cannot see your answers or your chats with
  classmates.
- **Your teacher**, if you joined a school class, sees your levels, activity and exam scores.
- **Chat is checked.** A computer program reads every message and photo before it is delivered.
  Our team can read chat too. At night an AI assistant may answer you. It always says it is the
  assistant.
- **Tutoring sessions may be recorded** and written out word for word. [How you are told and asked:
  to be decided.]
- **Your drawings and highlights are yours.** They stay on your device.
- **You stay in charge of who is linked.** A parent is linked only when you say yes.
- **Want something deleted?** Tell us, or ask a parent to.
- **We do not sell your information and we do not show ads.**

---

## Part 3. Questions for the lawyer

These are open questions, not conclusions. Each one points to the inventory section it comes from.

### Age and children

1. Does COPPA apply to Karman, given that nothing in the code asks for an age or birth date and
   nothing stops a child under 13 from signing up? (Inventory 1, 16 row 12.)
2. Should we block sign-ups under 13? If so, what is an acceptable way to ask for age?
3. The live page says we do "not knowingly collect" from under 13. Is that statement safe to keep
   while we ask no age at all?
4. A school could enroll a class that includes students under 13. Does that change the answer?

### Consent for minors aged 13 to 17

5. Do we need a parent's consent before a 13 to 17 year old makes an account, or before specific
   features (chat, recording, AI processing)? Does it vary by state?
6. Texas is the governing law in our terms. Do Texas laws on minors' data and on online services
   for minors (for example the SCOPE Act) apply to us, and what do they require?
7. A student can type in a parent's email and phone before that parent has any contact with us. Is
   that acceptable, and what must we tell the parent? (Inventory 1.)
8. A minor accepts our terms alone today. Are those terms enforceable, and do we need the parent to
   accept?

### Recording and transcripts

9. Our tools create Zoom meetings with cloud recording on, and store word-for-word transcripts with
   speaker names, with no consent step in the product. Our terms say private sessions are "not
   recorded without explicit consent". What consent do we need, from whom (student, parent, tutor),
   and how should it be recorded? (Inventory 8, 16 rows 3 and 22.)
10. Students and tutors may be in different states. How do all-party consent states (for example
    California, Florida, Illinois, Washington) affect recording a session with a minor?
11. Is Zoom's own "this meeting is being recorded" notice enough, or do we need our own?
12. Cohort classes have several minors in one recording, and students can open the recording link
    later. Does each family need to consent, and may a family opt out?
13. Tutors use their own Zoom accounts and their own Fireflies keys. Who is responsible for those
    recordings, and do we need a written agreement with each tutor?

### AI processing

14. Chat messages and photos from minors are sent to OpenAI and Anthropic for safety checks.
    Session transcripts and score report PDFs are sent to Anthropic, and in an older tool to
    DeepSeek. What must we disclose, and do we need consent? (Inventory 9.)
15. Do we need a data processing agreement with each AI provider, and what should it say about
    training on our data and about retention?
16. DeepSeek is a company based in China. Is sending transcripts of minors' tutoring sessions there
    acceptable, or should that tool be switched off?
17. At night an AI answers a minor directly. Are there rules on AI chat with minors that apply, and
    is our "marked as written by the assistant" label enough?
18. An AI gives a "looks real" or "needs a look" verdict on score reports that affect the guarantee
    and the scholarship. A person decides in the end. Is there anything we must tell families about
    this automated step?

### Monitoring during quizzes

19. We record time away from the page, pastes, copies, screenshot keys, developer-tool keys and
    whether a second screen is attached, and the student is never shown this record. What must we
    disclose, and does a minor or parent need to agree? (Inventory 3.)
20. An unmerged feature would show a tutor patterns from this data, including that two named
    classmates gave the same wrong answers. Does showing one student's data to explain another's
    create a problem? What wording and safeguards do we need before it ships? (Inventory 14.)
21. Do any state laws on student monitoring or on biometric or behavioral data apply to this kind
    of record?
22. If a parent asks to see this record, must we show it?

### Schools

23. When a school buys seats, does FERPA apply to the data we hold, and are we a "school official"
    acting for the school? What agreement must the school sign? (Inventory 12.)
24. Which state student-privacy laws apply (for example California SOPIPA, New York Education Law
    2-d, Illinois SOPPA, Texas rules), and do any require a specific contract or public listing?
25. Students join a school class themselves with a code, using an account that may already hold
    data from home use. Whose data is it then, the school's or the family's? What happens to it
    when the school's license ends?
26. A school student's account has the same chat, AI and tracking features. Must any be switched
    off or changed for school seats?
27. Do schools expect us to sign the Student Privacy Pledge or a state data privacy agreement
    (for example the SDPC National Data Privacy Agreement)?

### What parents may see

28. A linked parent can read the words of their teen's chat with the tutor, and gets a daily email
    about the teen's work. Is the student's "yes" to the link enough, and must we tell the student
    exactly what the parent will see before they say yes? (Inventory 10.)
29. A database rule would let a linked parent read everything their child sent in class chat and to
    classmates, though the portal does not show it. Should that rule be removed? (Inventory 7.)
30. If a 17 year old turns 18, does the parent's access need to change?
31. In separated families, up to four adults can be linked. Is there anything we must check?
32. If a parent asks for all data about their child, including chat with classmates and the quiz
    behavior record, what must we hand over, and what about other students named in it?

### Sensitive data

33. We store an extra-time setting (time and a half, double). Is that disability-related data, and
    does it need special handling or consent? (Inventory 1.)
34. Score report PDFs may show a birth date and other personal details. Should we limit what we
    keep from them, or delete the file once checked? (Inventory 6.)
35. Chat is monitored for self-harm and safety, and the team is emailed when a student may be in
    danger. Do we have any duty to act or to tell a parent, and what should our process be?
36. We keep "integrity strikes" and moderation records about minors with no time limit. Is that
    acceptable?

### Retention and deletion

37. Almost everything is kept with no limit. The live policy promises deletion 90 days after
    cancellation and 7 years for payment records, and neither is built. What retention periods
    should we set for each kind of data? (Inventory fact 3, 16 rows 8 to 10.)
38. How long may we keep transcripts, recordings, chat and the quiz behavior record of a minor after
    they leave?
39. Deletion is by email to support and done by hand. What deadline and what proof of identity do
    we need, and what must be deleted at Zoom, Slack, Resend, Stripe and the AI providers too?
40. Does anything need to be kept even after a deletion request (payments, guarantee claims,
    safety reports)?
41. The live policy promises access, correction and a machine-readable copy within 5 business days.
    No tool exists. Should we change the promise or build the tool?

### Other statements on the live site

42. The page's search description says "GDPR and CCPA compliant". May we say either? Do we meet the
    size tests for CCPA at all, and should we accept sign-ups from the EU or UK?
43. The policy says row-level security means users "can only access their own data", while tutors,
    parents, teachers and admins see student data by design. How should this be worded?
44. The policy says marketing email is sent "only with your explicit consent", while lead forms add
    an address to our mailing list. What consent do we need?
45. We keep the IP address at sign-up. The policy says our usage records never store it. Is the
    current wording misleading?
46. Class chat is copied to Slack. Must that be disclosed by name?
47. Do we need a signed data processing agreement with each company in the table before launch?
48. Does our governing-law clause (Texas) limit which state privacy laws families can rely on?
49. If there is a data breach, who must we notify, and how fast, given that most users are minors
    and some are school students?
