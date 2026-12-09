# Learning science yardstick for the Karman learning screens

Compiled 2026-12-02 for the UX audit. Every entry says which link was actually read and how. "Read in full" means the full text was opened and the numbers below were taken from it. "Abstract only" or "secondary" means exactly that. Anything not opened is marked **not read, from memory** or **not read, secondary**.

Evidence labels: meta-analysis / controlled study (lab) / classroom or field RCT / large field experiment / correlational / company report (not peer reviewed) / opinion or review.

---

## 1. Cognitive load theory

### Sweller, van Merriënboer & Paas (2019). Cognitive Architecture and Instructional Design: 20 Years Later. _Educational Psychology Review_ 31, 261–292

- Read in full: https://link.springer.com/content/pdf/10.1007/s10648-019-09465-5.pdf (open access)
- The 1998 paper this updates was **not read** (the 2019 paper restates its effects).
- What it says:
  - **Intrinsic load** depends on the material _and_ what the learner already knows (element interactivity). It can only be changed by changing what is taught or by building the learner's knowledge. **Extraneous load** comes from how material is shown and what the screen asks the learner to do, so design can remove it. In 2019 the authors redefine **germane load**: it no longer adds to the total. Instead it shifts working memory away from extraneous work toward the intrinsic material.
  - **Worked-example effect:** studying full worked solutions beats solving the same problems for novices (first shown in algebra, Sweller & Cooper 1985). The authors say the evidence is very strong, with two limits: worked examples help experts less, and good ones are hard to write.
  - **Split-attention effect:** when a diagram and the text explaining it each make sense only together, placing them apart forces the learner to join them in their head, which hurts learning. Fix it by integrating them physically. The same applies in time: narration must play alongside the animation it describes.
  - **Redundancy effect:** when two sources each make sense alone and say the same thing (a diagram plus text restating it), showing both is worse than showing one. The learner spends effort finding out they are identical.
  - **Expertise reversal effect:** aids that help novices shrink, vanish, and can reverse as expertise grows. Worked examples help novices, while experts gain more from solving problems.
  - **Guidance-fading effect:** fade worked examples into completion problems, then into full problems, as expertise grows.
  - **Transient information effect:** spoken or animated content that disappears can overload working memory when it is long and complex.
- Evidence strength: review of a large body of controlled studies, mostly lab and classroom experiments with small samples. The authors do not pool effect sizes in this paper.

---

## 2. Mayer's multimedia learning principles

### Mayer, R. E. "Research-based principles for designing multimedia instruction" (chapter in _Applying Science of Learning in Education_, the APA Division 2 e-book, updated version citing Mayer 2021 _Multimedia Learning_, 3rd ed.)

- Read in full: https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf
- The 2021 book itself was **not read**. All numbers below are Mayer's own medians as given in this chapter, measured on transfer tests. He treats d > 0.40 as educationally important.

| Principle           | What to do                                                            | Tests positive | Median d                        | Boundary conditions Mayer gives                                                                                        |
| ------------------- | --------------------------------------------------------------------- | -------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Multimedia          | Words and pictures together, not words alone                          | n/a            | 1.35                            | n/a                                                                                                                    |
| Coherence           | Cut extraneous material such as "seductive details"                   | 18 of 19       | 0.86                            | Strongest for low working memory, system-paced lessons, and very interesting extras                                    |
| Signaling           | Cue the essential parts with outlines, headings, highlighting, arrows | 26 of 28       | 0.70 (verbal 0.69, visual 0.71) | Strongest for low-knowledge learners and complex material, and when cues are used **sparingly**                        |
| Redundancy          | Do not add on-screen captions to narrated graphics                    | 8 of 12        | **0.10**                        | Weakens or reverses when the lesson is slow or learner-paced, text is short, or the learner reads in a second language |
| Spatial contiguity  | Put words next to the part of the graphic they describe               | 9 of 9         | 0.82                            | Strongest for low prior knowledge, complex lessons, interactive formats                                                |
| Temporal contiguity | Narration at the same time as the animation                           | 8 of 8         | 1.31                            | n/a                                                                                                                    |
| Segmenting          | Break a lesson into learner-paced parts with a Continue button        | 7 of 7         | 0.67                            | Strongest when material is complex or the lesson is fast                                                               |
| Pre-training        | Teach names and features of key parts first                           | 10 of 10       | 0.78                            | May not help high-knowledge learners or simple, slow, learner-paced lessons                                            |
| Modality            | Spoken rather than printed words with graphics                        | 18 of 19       | 1.00                            | Printed words can be better for technical terms, second-language learners, and learner-paced lessons                   |
| Personalization     | Conversational style ("your lungs", not "the lungs")                  | 13 of 15       | 1.00                            | May not apply to experienced learners or long lessons                                                                  |
| Image               | A speaker's face on screen does **not** reliably help                 | n/a            | not reported as positive        | A static image can distract                                                                                            |

- Note: older Cambridge Handbook figures circulate online (for example redundancy 16 of 16 at d = 0.86). Mayer's newer count is much weaker (0.10), so use the newer figure.
- Evidence strength: Mayer's own meta-analytic medians. Most experiments are short lab lessons (lightning, brakes, pumps) with undergraduates and immediate transfer tests, so they are not SAT practice and not long term.

---

## 3. Retrieval practice and spacing

### Roediger & Karpicke (2006). Test-enhanced learning. _Psychological Science_ 17(3), 249–255

- Read in full: https://psychology.ecu.edu/wp-content/pv-uploads/sites/216/2019/03/Roediger-Karpicke-2006.pdf
- Exp. 1: students read a prose passage, then either restudied it or took a free-recall test with **no feedback**. After 5 minutes restudy won (81% vs 75%, d = 0.52). After 2 days testing won (68% vs 54%, d = 0.95), and after 1 week testing won again (56% vs 42%, d = 0.83).
- Exp. 2 (SSSS vs SSST vs STTT): after 5 minutes SSSS was best (83/78/71%). After 1 week the order flipped: STTT 61%, SSST 56%, SSSS 40% (STTT vs SSSS d = 1.26). Over the week SSSS lost 52% of what it knew, SSST 28%, STTT 14%. The repeated-study group read the passage 14.2 times, the repeated-test group 3.4 times.
- Students in the SSSS group _predicted_ they would remember best. They were wrong.
- Evidence: controlled lab study with undergraduates and prose passages.

### Karpicke & Blunt (2011). Retrieval practice produces more learning than elaborative studying with concept mapping. _Science_ 331, 772–775

- Read in full: https://www.bates.edu/research/files/2018/07/science.1199327.full_.pdf
- One week later, retrieval practice beat concept mapping by about 50% (d = 1.50 in Exp. 1). The advantage held for inference questions and even when the final test asked students to draw concept maps (d ≈ 1.0 in Exp. 2).
- Students predicted that repeated studying would be best and retrieval worst, the opposite of what happened.
- Caveat from the WWC quick review (secondary): the concept-mapping students got no training in the method.
- Evidence: controlled lab study with undergraduates and science texts.

### Cepeda, Pashler, Vul, Wixted & Rohrer (2006). Distributed practice in verbal recall tasks: a review and quantitative synthesis. _Psychological Bulletin_

- Abstract only, via the Europe PMC API (PMID 16719566). The full text was **not read**.
- 839 assessments, 317 experiments, 184 articles. The best gap between study sessions grows as the time until the test grows.
- Evidence: meta-analysis.
- Also read in full: the authors' own 2006 summary, Pashler, Rohrer & Cepeda, _APS Observer_ (https://www.yorku.ca/ncepeda/publications/PRC2006.pdf). It reports that with a 6-month test delay, the best gap was 10–20% of the delay. Gaps that are too long cost only a little, while gaps that are too short cost a lot. In one math study, back-to-back practice sets were scarcely better than doing only one set.

### Cepeda, Vul, Rohrer, Wixted & Pashler (2008). Spacing effects in learning: a temporal ridgeline of optimal retention. _Psychological Science_ 19, 1095–1102

- Read in full (in-press version): https://escholarship.org/content/qt0kp5q19x/qt0kp5q19x.pdf
- More than 1,350 people learned trivia facts online, reviewed them after a gap of up to 3.5 months, and were tested up to 1 year later.
- The best gap is about **20% of the test delay for delays of a few weeks, falling to about 5–7% for one year**. Best gaps were 1, 11, 21 and 21 days for test delays of 7, 35, 70 and 350 days. With study time held equal, the best gap raised recall by 64% (d = 1.1) over a same-day review.
- The authors' own takeaway: to choose the spacing, first decide how long the material must be remembered.
- Evidence: large controlled experiment run online. The material was trivia facts, not problem solving.
- Also read: Cepeda et al. (2009) _Experimental Psychology_ abstract (https://escholarship.org/uc/item/1n15d7xr.pdf). An optimal gap raised recall by up to 150%, and the authors stress cumulative reviews.

**For an SAT product:** the test date is known. With 8 weeks to go, a gap of roughly 20% (about 10 days) between reviews of a skill fits this research. With 2 weeks to go, the gap should be 2–3 days.

---

## 4. Dunlosky, Rawson, Marsh, Nathan & Willingham (2013). Improving students' learning with effective learning techniques. _Psychological Science in the Public Interest_ 14(1), 4–58

- The full monograph was **not reached**: the SAGE page returned 403 and the university copy sits behind a login.
- Read instead: the authors' own summary for teachers, Dunlosky, "Strengthening the Student Toolbox," _American Educator_, Fall 2013 (https://www.aft.org/ae/fall2013/dunlosky).
- Ratings:
  - **High utility:** practice testing and distributed practice.
  - **Moderate utility:** elaborative interrogation, self-explanation and interleaved practice.
  - **Low utility:** summarization, highlighting/underlining, the keyword mnemonic, imagery for text, and rereading.
- Details in the summary: practice tests work best as recall (not just recognition), with feedback, repeated until each item is recalled correctly. Interleaving was strong for math (about 3 times better one week later in a volume-problem study) but not for every domain. Self-explanation: about 90% vs under 30% in one logic study. In one survey, 84% of students at an elite university studied by rereading.
- Evidence: a narrative review that rates many controlled studies. Note: the summary article does not use the words "high/moderate/low". Those labels are the monograph's and are **not read, from memory**, though they are widely reported and match the summary's groupings.

---

## 5. Interleaving

### Rohrer & Taylor (2007). The shuffling of mathematics problems improves learning. _Instructional Science_ 35, 481–498

- Read in full: https://www.gwern.net/doc/psychology/spaced-repetition/2007-rohrer.pdf
- Exp. 2: students learned four kinds of volume problems with blocked or mixed practice. During practice the blocked group did better (89% vs 60%). One week later the mixed group did far better (63% vs 20%, d = 1.34).
- Exp. 1: spreading practice across sessions beat massing it, 74% vs 49%.
- Evidence: lab study with college students. Very small samples (about 8 per group in Exp. 2).

### Rohrer, Dedrick, Hartwig & Cheung (2020). A randomized controlled trial of interleaved mathematics practice. _Journal of Educational Psychology_ 112(1), 40–52

- Read in full (online-first 2019 version): https://www.gwern.net/doc/psychology/spaced-repetition/2019-rohrer.pdf
- Preregistered cluster RCT in 54 seventh-grade classes over 4 months. On an unannounced test one month later, interleaved practice scored 61% vs 38% for blocked (d = 0.83). Teachers ran it without training. The What Works Clearinghouse rated the study positive (secondary: https://ies.ed.gov/ncee/wwc/Study/88770).
- Evidence: classroom RCT. Strongest single source here.
- **For the audit:** interleaving looks worse _during_ practice. A screen that shows a dip in accuracy on mixed sets is expected, not a bug.

---

## 5b. Tutoring (read 2026-12-02, for the Research page's tutoring line)

### Bloom (1984). The 2 sigma problem. _Educational Researcher_ 13(6), 4–16

- Read in full (scanned copy): https://www.gwern.net/doc/psychology/1984-bloom.pdf
- Two of Bloom's doctoral students (Anania, Burke) randomly assigned students to a regular class of about 30, the same
  class with mastery learning (short tests, corrections, retests), or a tutor for one to three students with the
  same tests and corrections. Four samples, grades 4, 5 and 8, probability and map-making, 11 lessons over 3 weeks.
  The paper gives no student counts.
- Tutored students averaged about 2 standard deviations above the regular class; mastery learning about 1.
- Bloom's own caveats: tutoring is "too costly" at scale; the scores were "highly skewed", so the percentile reading
  is rough.

### VanLehn (2011). The relative effectiveness of human tutoring, intelligent tutoring systems, and other tutoring systems. _Educational Psychologist_ 46(4)

- **Abstract only** (ERIC: https://eric.ed.gov/?id=EJ946764). Human tutoring against no tutoring: d = 0.79, "much
  lower" than the believed 2.0.

### Nickow, Oreopoulos & Quan (2020). The impressive effects of tutoring on PreK-12 learning. NBER Working Paper 27476

- Read in full: https://www.nber.org/papers/w27476
- 96 randomized trials, preK to grade 12, tutoring against untutored control groups: pooled effect 0.37 SD; about
  0.25 SD in trials of more than 400 students. Larger with teacher or paraprofessional tutors, in earlier grades and
  during the school day.
- Evidence: meta-analysis of randomized trials; a working paper, not peer reviewed.

### von Hippel (2024). Two-sigma tutoring: separating science fiction from science fact. _Education Next_

- Read in full: https://www.educationnext.org/two-sigma-tutoring-separating-science-fiction-from-science-fact/
- Bloom's 2 sigma was never reproduced: narrow tests on unfamiliar topics, tutoring bundled with mastery retesting
  (about 1.1 SD of the gain), and tutoring in place of class time rather than added to it.

**For the page:** the Research page now cites Nickow et al. (2020) with "learned more", not Bloom's "far better".

---

## 6. Feedback

### Kluger & DeNisi (1996). The effects of feedback interventions on performance. _Psychological Bulletin_ 119(2), 254–284

- Read in full: https://mrbartonmaths.com/resourcesnew/8.%20Research/Marking%20and%20Feedback/The%20effects%20of%20feedback%20interventions.pdf
- 607 effect sizes from 131 papers (23,663 observations). Feedback helped on average (d = 0.41), but **over a third of feedback interventions lowered performance**.
- Feedback works less well the more it pulls attention toward the self and away from the task. Feedback that discourages, praises, or threatens self-esteem weakened the effect. Feedback that gave the correct solution, or showed change over time (improvement since last time), strengthened it. Computer-delivered feedback tended to do better than feedback from a person. The authors also cite older studies in which adding feedback to computer-aided instruction made learning worse.
- Evidence: meta-analysis, mostly of adults and workplace or lab tasks.

### Hattie & Timperley (2007). The power of feedback. _Review of Educational Research_ 77(1), 81–112

- Read in full: https://www.uky.edu/~gmswan3/575/Hattie_Timperly_2007.pdf
- Across 12 earlier meta-analyses (196 studies), the average feedback effect was 0.79. Their Table 2: cues 1.10, feedback 0.95, reinforcement 0.94, computer-assisted feedback 0.52, goals plus feedback 0.46, corrective feedback 0.37, reward 0.31, punishment 0.20, **praise 0.14**, programmed instruction −0.04.
- Their model asks three questions: where am I going, how am I going, where to next. Feedback works at four levels: task, process, self-regulation, and self. Feedback aimed at the self (for example "great student") is the least effective. Praise works best when it is tied to the task rather than to the person.
- Evidence: a synthesis of meta-analyses. Its averaging method has been criticised (an outside debate, **not read here**). Treat the numbers as rough.

### Shute (2008). Focus on formative feedback. _Review of Educational Research_ 78(1), 153–189

- Read in full: https://myweb.fsu.edu/vshute/pdf/shute%202008_b.pdf
- Guideline tables:
  - **Do:** focus feedback on the task, not the learner. Give elaborated feedback (what, how, why) rather than just right or wrong. Deliver it in manageable pieces. Keep it as simple as possible. Give it only **after** the learner has attempted the problem.
  - **Avoid:** comparisons with other students, overall grades shown with comments (the grade crowds out the comments), discouraging messages, and praise ("sparingly, if at all").
  - **Timing:** use immediate feedback for difficult new tasks, procedural skills and low achievers. Consider delayed feedback for easy tasks, transfer, and high achievers.
- Evidence: narrative review. The guidelines are the author's synthesis, not a pooled analysis.

### Butler, Karpicke & Roediger (2007). The effect of type and timing of feedback on learning from multiple-choice tests. _J. Exp. Psych.: Applied_ 13(4), 273–281

- Read in full: https://pcllab.github.io/downloads/2007/2007_Butler_Karpicke_Roediger_JEPA.pdf
- Students who got feedback after a multiple-choice test beat those who got none (0.65 vs 0.42, d = 1.13). Delayed feedback beat immediate (0.70 vs 0.60, d = 0.47), apparently because the delay works as a spaced review. "Answer until correct" was no better than simply showing the right answer.
- Important nuance: the authors suspect classroom studies favour immediate feedback because students skip delayed feedback, especially on items they got right. They stress that **feedback on correct answers matters** and must actually be looked at.
- Evidence: controlled lab study with undergraduates.

### Metcalfe, Kornell & Finn (2009). Delayed versus immediate feedback in children's and adults' vocabulary learning. _Memory & Cognition_ 37(8), 1077–1087

- Abstract only, via the Europe PMC API.
- For sixth graders learning school vocabulary, delayed feedback beat immediate feedback, which beat none. For college students, the advantage disappeared once the time to the final test was equalised.
- Evidence: controlled study, including school-age children.

### Kulik & Kulik (1988). Timing of feedback and verbal learning. _Review of Educational Research_ 58(1), 79–97

- **Not read (no open copy).** Described second-hand in Butler et al. (2007), which was read: delayed feedback usually wins in lab studies, while immediate feedback usually wins in applied classroom studies.
- Evidence: meta-analysis (53 studies, per a secondary source).

**Takeaway on timing:** the evidence is mixed. Immediate, elaborated feedback after each item is the safe default for practice with struggling learners. Delayed review of an exam can work as spaced practice, but only if the screen makes students actually go through it, right answers included.

---

## 7. Learning from errors

### Butterfield & Metcalfe (2001). Errors committed with high confidence are hypercorrected. _JEP: LMC_ 27(6), 1491–1494

- **Not read (paywalled).** Known from the Metcalfe (2017) abstract and Fazio & Marsh (2010), both read.

### Metcalfe (2017). Learning from errors. _Annual Review of Psychology_ 68, 465–489

- Abstract only, via the Europe PMC API.
- Making errors and then getting corrective feedback helps learning. Errors held with **high confidence** are corrected more readily than low-confidence ones. Feedback that includes an analysis of the reasoning behind the mistake is crucial. Metcalfe suggests letting students make and correct errors in low-stakes practice to perform well when the stakes are high.
- Evidence: review of mostly lab studies.

### Fazio & Marsh (2010). Correcting false memories. _Psychological Science_ 21(6)

- Read in full: https://pmc.ncbi.nlm.nih.gov/articles/PMC4084803
- Undergraduates corrected more than two thirds of their errors after feedback, and high-confidence errors were corrected more often (small gamma ≈ .13). The authors' explanation is that surprising feedback gets more attention.
- Evidence: lab study.

### Eich, Stern & Metcalfe (2013). The hypercorrection effect in younger and older adults

- Read in full: https://pmc.ncbi.nlm.nih.gov/articles/PMC3604148/
- Strong in young adults (gamma .51) and weak in older adults (.14). The paper's literature review says the effect has also been found in children (that children's study was **not read**).
- Evidence: lab study.

### Kornell, Hays & Bjork (2009). Unsuccessful retrieval attempts enhance subsequent learning. _JEP: LMC_ 35(4)

- Abstract only, via Europe PMC. Hays, Kornell & Bjork (2012) read in abstract and conclusion: https://sites.lifesci.ucla.edu/psych-bjorklab/wp-content/uploads/sites/13/2016/07/Hays_Kornell_RBjork_inpress.pdf
- Trying to answer and failing, then seeing the answer, beats simply reading the question and answer together, even when the question was impossible to answer. In the 2012 paper, failed tests helped when feedback came **immediately**. With delayed feedback the benefit showed up only on a reversed final test.
- Evidence: controlled lab studies.

**For the audit:** let students commit to an answer before showing anything, then correct them straight away with the reasoning. A confidence tap is optional, but high-confidence misses are the ones most worth showing again. A Mistake Log is supported, as long as it shows why the answer was wrong, not just the right letter.

---

## 8. Motivation, rewards and mindset

### Deci, Koestner & Ryan (1999). A meta-analytic review of experiments examining the effects of extrinsic rewards on intrinsic motivation. _Psychological Bulletin_ 125(6), 627–668

- Read in full by running text recognition on the scanned PDF: https://selfdeterminationtheory.org/SDT/documents/1999_DeciKoestnerRyan_Meta.pdf
- 128 studies. Expected tangible rewards undermined free-choice intrinsic motivation, whether they were given for taking part (d = −0.40), for finishing (d = −0.36) or for performance (d = −0.28). **Unexpected** tangible rewards had no effect (d = 0.01). Positive verbal feedback **raised** motivation (d = 0.33 on behavior, 0.31 on interest).
- Tangible rewards hurt **children more than college students** (d = −0.39 vs −0.27), and verbal rewards did not raise children's intrinsic motivation at all. Reward effects depend on whether the reward feels controlling or informative.
- Evidence: meta-analysis of lab experiments, mostly with tasks people already found interesting. SAT drills are rarely interesting in themselves, a limit the critics (Cameron & Pierce, **not read**) stress.
- **For the audit:** coins that are expected and paid for simply completing a set are the riskiest kind. Surprise rewards and informative feedback ("you can now do X") are the safest.

### Yeager et al. (2019). A national experiment reveals where a growth mindset improves achievement. _Nature_ 573, 364–369

- Read in full: https://escholarship.org/content/qt4xx99912/qt4xx99912.pdf (CC-BY)
- Two online sessions, under an hour in total, given to 12,490 ninth graders in 65 representative US schools, randomized by student and preregistered.
- **Lower-achieving students:** GPA rose by 0.10 grade points (standardized effect **0.11**). The share earning D or F averages fell from 46% to 41% (5.3 points). Across all students, enrolment in advanced math rose by 3 percentage points.
- Effects were larger in schools whose peer norms supported challenge-seeking. They were near zero for higher achievers.
- Evidence: large field RCT. The effects are real but **small** and conditional.
- **For the audit:** growth-mindset messages are cheap and low-risk, but do not expect them to move scores much. Their reach depends on the surrounding culture.

### Streaks and broken streaks: Silverman & Barasch (2023). On or off track: how (broken) streaks affect consumer decisions. _Journal of Consumer Research_ 49(6)

- **Not read (paywalled).** Known from university press releases only: https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions and https://udel.edu/udaily/2024/march/power-of-streaks-motivation-jackie-silverman
- Across seven studies, an unbroken streak raised later engagement, while a broken streak lowered it. People sometimes switched to a different activity rather than restart. The authors advise not highlighting broken streaks and offering ways to keep a streak alive.
- Psychology Today notes the streaks studied were short and the tasks were simple lab tasks.
- Evidence: controlled studies with consumers (secondary).

---

## 9. Duolingo

### Settles & Meeder (2016). A trainable spaced repetition model for language learning. _ACL_

- Read in full: https://aclanthology.org/P16-1174.pdf
- Half-life regression (HLR) predicts how likely a learner is to recall a word, with 45% or more lower error than the older Leitner and Pimsleur methods.
- In live A/B tests (about 1 million users over 6 weeks), HLR vs Leitner left overall activity roughly flat (+0.3%) but **cut practice sessions (−7.3%)**. A later version raised daily return to any activity by 12% and to practice by 9.5%.
- Every outcome was **engagement (next-day return), not measured learning**.
- Evidence: company research paper, peer reviewed at a computer science venue, with a large field experiment.

### Yancey & Settles (2020). A sleeping, recovering bandit algorithm for optimizing recurring notifications. _KDD_

- Read in full: https://research.duolingo.com/papers/yancey.kdd20.pdf
- An algorithm chose daily reminder wording while handling novelty (a template works less well with repetition and "recovers" after a rest). Result: +0.5% total daily active users and +2% new-user retention. Engagement only.
- Evidence: peer-reviewed company paper with a large field experiment.

### Duolingo blog posts (company reports, not peer reviewed). All read:

- "Improving the streak" (Anton Yu, 2020): https://blog.duolingo.com/improving-the-streak. Separating the daily goal from the streak gave +3.3% day-14 retention, +1% daily active learners, and +10.5% learners on a streak (+19% among new learners). Fewer people reached their daily goal, though. The author says habit comes first, early on, over how much someone learns per day.
- "The habit-building research behind your Duolingo streak" (Osman Mansur, 2022): https://blog.duolingo.com/how-duolingo-streak-builds-habit. Streak animations gave +1.7% day-7 retention for new learners. Allowing two Streak Freezes gave +0.38% daily active learners. Learners who reach a 7-day streak are 3.6 times as likely to finish a course, but that figure is **correlational**.
- "How do Duolingo Leaderboards work?" (2023): https://blog.duolingo.com/duolingo-leagues-leaderboards/. Leaderboards were tested in 2018 and the post says they "aren't for everyone". You can opt out by making your profile private. No effect numbers are given.
- "Behind the metric: Time Spent Learning Well" (Rachel Salvador, 2024): https://blog.duolingo.com/time-spent-learning-well. Duolingo dropped "total sessions" because it rewarded grinding short, easy sessions. It moved its monthly challenge from XP to quests because of XP farming, and raised XP for real lessons (about +1.8M learning minutes a day). This is a frank admission that game metrics can drift away from learning.
- Leaderboards' "+20% time" claim from the CEO: seen only in a search snippet, **not verified**.

### Hadi Mogavi et al. (2022). When gamification spoils your learning. _L@S '22_

- Abstract only: https://arxiv.org/abs/2203.16175
- Qualitative study: nine years of forum posts plus 15 interviews. Fixation on points, badges and leaderboards can push learning aside, driven by competitiveness, too much playfulness, and herding.
- Evidence: qualitative.

---

## 10. Khan Academy and College Board

### Khan Academy & College Board (2017). 20 hours of Official SAT Practice associated with 115 points

- Read: https://blog.khanacademy.org/studying-for-the-sat-for-20-hours-on-khan-academy/
- About 250,000 students in the class of 2017. Gains were measured from the PSAT/NMSQT to the SAT. Twenty hours was associated with +115 points and 6–8 hours with +90, described as nearly double the gain of non-users. The comparison group is not defined.
- Evidence: **correlational, company report**. The students chose how much to practise.

### Weatherholtz et al. (2020). Use of Khan Academy Official SAT Practice and SAT achievement: an observational study. Khan Academy and College Board technical report

- Read in full: https://research.collegeboard.org/pdf/osp-technical-report.pdf
- More than 500,000 students in the class of 2019. Once typical PSAT-to-SAT growth and other factors are controlled for, 6 or more hours of practice is linked to **+21 points** on the first SAT, and **+39** when students used at least one "best practice": leveling up skills, taking a full-length practice test, or following personalized skill recommendations.
- The report says the 2017 data implied only about **+30 added points**, not 115, once typical growth is removed. Most students used none of the best practices. The authors state they cannot rule out self-selection.
- Evidence: correlational, with propensity-score checks. Reviewed by outside experts but not peer reviewed.
- **This is the honest number to cite, not 115.**

### Khan Academy efficacy summaries

- Read: https://blog.khanacademy.org/multiple-studies-show-khan-academy-drives-learning-gains-evidence-for-our-platforms-effectiveness (vendor summary). Lists RCTs, including Hamilton County, Tennessee: about 0.06 SD a year, mostly from practice, and students rarely used the AI tutor in a meaningful way. Also an Oreopoulos et al. mastery-learning RCT (0.12–0.22 SD), plus quasi-experimental and correlational work. The underlying NBER papers were **not read**.
- Read: https://blog.khanacademy.org/new-study-finds-every-minute-spent-on-khan-academy-can-lead-to-learning-gains (2023). Compares the same 100,000 students year over year. More use goes with more MAP Growth gain: 5 extra hours a year ≈ +1 MAP point. "30 minutes a week" is a recommendation, not a tested threshold.
- From search snippets only, **not read**: the 2022–23 MAP Accelerator figures (30+ minutes a week linked to about 20% higher-than-expected gains, effect 0.36, about 9% of students reaching that dose).
- Khan research on hints was **not found**, so nothing is claimed here.
- Evidence: a mix. A few RCTs with small effects; the rest correlational, and all company-run.

---

## 11. Test anxiety and timed practice

### Ramirez & Beilock (2011). Writing about testing worries boosts exam performance in the classroom. _Science_ 331, 211–213

- Abstract read via Europe PMC, plus the University of Chicago release (https://news.uchicago.edu/story/writing-about-worries-eases-anxiety-and-improves-test-performance). The full paper was **not read**.
- Two lab studies and two randomized field studies. Writing about one's worries for about 10 minutes just before an exam raised scores, mainly for habitually anxious students.
- Lab: under pressure, the control group's accuracy fell 12% while the writing group's rose 5% (n = 20). Among anxious ninth graders in biology: B+ with writing vs B− without.
- A later college replication found no effect (PMC8192598; seen only in a search snippet, **not read**).
- Evidence: small field RCTs. The replication is mixed.

### Maki, Zaslofsky, Codding & Woods (2024). _Journal of School Psychology_

- **Not read.** Known only from Education Week coverage: https://www.edweek.org/teaching-learning/do-timed-tasks-really-worsen-math-anxiety/2024/08
- 113 fourth and fifth graders. A visible timer vs silent timing made no difference to reported anxiety. Harder problems raised anxiety whatever the timing. There was no untimed condition.
- Evidence: small controlled study, with children younger than Karman's users.

### Namkung, Peng & Lin (2019). Meta-analysis of math anxiety and math performance in school-aged students. _Review of Educational Research_

- **Not read, from a search snippet.** The relationship is about r = −.34 across 131 studies.
- Evidence: meta-analysis of correlational studies.

**Takeaway:** there is no strong evidence that a visible timer alone harms teenagers. The SAT is timed, so timed practice has face validity. Anxiety tracks difficulty and stakes. The supported moves are cheap ones: let students choose when to see the timer, use low-stakes framing, and offer a short worry-writing prompt before a full exam (small studies, mixed replication).

---

## Proposed checklist for learning screens (16 items)

Each item: **item**: pass test a reviewer can apply to a screen or flow (source).

1. **Answer before help**: no explanation, hint or right answer is visible until the student has picked or typed an answer, or chosen "I don't know" (Shute 2008; Kornell et al. 2009).
2. **Immediate, elaborated feedback in practice**: after each answer in practice modes, the screen gives the correct answer _and_ why, not just a tick or cross (Shute 2008; Butler et al. 2007; Hattie & Timperley 2007).
3. **Feedback on right answers too**: a correct answer still offers the explanation within one tap, and the flow does not skip it by default (Butler et al. 2007).
4. **Wrong-choice reasoning**: for a wrong answer, the explanation addresses the specific choice the student picked (Metcalfe 2017; Kluger & DeNisi 1996, correct-solution feedback).
5. **Explanation beside the question**: the explanation sits next to, or in the same view as, the question and any figure it refers to, with no scrolling or switching to connect them (split attention: Sweller et al. 2019; spatial contiguity d = 0.82, Mayer).
6. **No decoration in the learning view**: during a question, nothing on screen is unrelated to solving it. No coin counters animating, no ads for other features, no extra trivia (coherence d = 0.86, Mayer; Sweller et al. 2019).
7. **Sparing signals**: no more than one or two highlighted elements per explanation, and highlights mark the key step, not decoration (signaling is strongest when used sparingly, Mayer).
8. **Explanations in steps**: long explanations are broken into labelled steps the student moves through at their own pace (segmenting d = 0.67, Mayer; Shute's "manageable units").
9. **Worked examples fade with skill**: lessons for a new skill open with a full worked example, and later sets for students already scoring well on that skill show fewer worked steps (worked-example, expertise reversal and guidance-fading effects, Sweller et al. 2019).
10. **Retrieval over rereading**: every lesson ends in questions the student must answer, not a summary to reread, and review modes are quiz-based (Roediger & Karpicke 2006; Karpicke & Blunt 2011; Dunlosky 2013).
11. **Spacing tied to the test date**: the review scheduler uses the student's SAT date, and the gap between reviews of a skill is roughly 10–20% of the days left, never same-day repeats only (Cepeda et al. 2008; Pashler et al. 2006).
12. **Mixed practice exists and is explained**: Daily 10 and review sets mix skill types, and the screen does not treat a dip in accuracy on mixed sets as failure (Rohrer & Taylor 2007; Rohrer et al. 2020 RCT, d = 0.83).
13. **Mistake Log shows reasoning and comes back**: each logged mistake shows the student's answer, the right answer and why, and logged items reappear later in spaced reviews (Metcalfe 2017; Hays et al. 2012).
14. **Feedback about the task, not the person**: no copy says "you're smart" or "genius" or ranks the student against peers on a learning screen. Praise, if any, names what was done well (Kluger & DeNisi 1996; Hattie & Timperley 2007, praise 0.14; Shute 2008).
15. **Rewards inform rather than control**: coins are not the main headline on the end screen. Progress in the skill comes first, and coins are not paid simply for opening or finishing a session regardless of effort, with surprise bonuses preferred to fixed per-set pay (Deci et al. 1999; Duolingo's move from XP to learning-time metrics, 2024).
16. **Broken streaks are not shamed**: when a streak breaks, the screen offers a way back (freeze, repair, or a fresh start) and does not lead with the loss (Silverman & Barasch 2023, secondary; Duolingo streak freeze blog).
17. **Timers are the student's choice outside exams**: in untimed practice modes the timer can be hidden or is off. Full-length exams show SAT-style timing, and a brief optional "write down your worries" prompt appears before an exam (Ramirez & Beilock 2011; Maki et al. 2024, secondary).
18. **Score claims stay honest**: any predicted score or "hours lead to points" claim on screen says how it was measured. No reuse of the 115-point figure without its correlational caveat (Weatherholtz et al. 2020; CLAUDE.md marketing honesty).

---

## Read vs not read

**Read in full (21):** Sweller et al. 2019; Mayer chapter; Roediger & Karpicke 2006; Karpicke & Blunt 2011; Cepeda et al. 2008; Pashler, Rohrer & Cepeda 2006; Rohrer & Taylor 2007; Rohrer et al. 2020; Kluger & DeNisi 1996; Hattie & Timperley 2007; Shute 2008; Butler et al. 2007; Fazio & Marsh 2010; Eich et al. 2013; Deci et al. 1999; Yeager et al. 2019; Settles & Meeder 2016; Yancey & Settles 2020; College Board/Khan 2020 report; Dunlosky 2013 _American Educator_ summary (the authors' own); the 4 Duolingo blog posts and 3 Khan blog posts are counted as one company-report group.

**Abstract or press release only (8):** Cepeda et al. 2006 meta-analysis; Cepeda et al. 2009; Metcalfe et al. 2009; Metcalfe 2017; Kornell et al. 2009; Hays et al. 2012; Ramirez & Beilock 2011; Hadi Mogavi et al. 2022.

**Not read, secondary or from memory (8):** Dunlosky 2013 full monograph; Butterfield & Metcalfe 2001; Kulik & Kulik 1988; Silverman & Barasch 2023; Maki et al. 2024; Namkung et al. 2019; the NBER Khan RCT papers; the Khan MAP Accelerator 30-minutes-a-week figures.
