"use client";
// The score report for a full-length practice test (the level check has its own, LevelCheckReport):
// one predicted total and
// one number per section (never a range, never called official), then every question with the
// student's answer, the right answer and its explanation.
import Link from "next/link";
import { useState } from "react";
import { ReviewedQuestion } from "@/components/learn/quiz-shell/ReviewedQuestion";
import { Card, Cta, Num, SectionHeader } from "@/components/portal";
import type { RunReview, RunView } from "@/lib/assembler/run-types";
import type { StudentQuizQuestion } from "@/types/quiz";
import { AnswerShapes } from "./LevelBanner";
import { FlowFrame } from "./FlowFrame";
import { SkillsMoved, weakestSkill } from "./RunEnd";
import type { ShellUser } from "./types";
import s from "./flows.module.css";

export function TestReport({
  user,
  run,
  exitHref,
}: {
  user: ShellUser;
  run: RunView;
  exitHref: string;
}) {
  const result = run.result!;
  const predicted = result.predicted;
  const next = weakestSkill(result.skills);
  return (
    <FlowFrame user={user} title={run.title}>
      <Card>
        <section className={s.hero} aria-labelledby="report-title">
          <h2 className="kp-title" id="report-title">
            Your predicted score
          </h2>
          {predicted && (
            <>
              <p className={s.bigScore}>
                <Num big>{predicted.total}</Num>
              </p>
              <p className={s.split}>
                <span>
                  Reading and Writing <Num count>{predicted.reading}</Num>
                </span>
                <span>
                  Math <Num count>{predicted.math}</Num>
                </span>
              </p>
            </>
          )}
          <p className="kp-meta">
            Our estimate from this practice test, built from Karman&rsquo;s question bank.
          </p>
          <div className={s.actions}>
            {next && (
              <>
                {/* a phone: a long skill's name stands over the button, which keeps to one line */}
                <p className={s.nextSkill} aria-hidden="true">
                  {next.label}
                </p>
                <Cta href={`/learn/set/${encodeURIComponent(next.skillId)}`}>
                  Practice<span className={s.nextName}> {next.label}</span>
                </Cta>
              </>
            )}
            <Link className="kp-link" href={exitHref}>
              Done
            </Link>
          </div>
        </section>
      </Card>
      <Card>
        <SectionHeader title="Each section" />
        <ul className={s.sectionList}>
          {result.sections
            .filter((section) => section.total > 0)
            .map((section) => (
              <li key={section.key}>
                <span>{section.title}</span>
                <Num>
                  {section.right} of {section.total}
                </Num>
              </li>
            ))}
        </ul>
      </Card>
      <SkillsMoved skills={result.skills} title="Skills in this test" />
      <SectionReviews run={run} />
    </FlowFrame>
  );
}

/** Every question of each section, folded: opened, a question is drawn whole with its explanation. */
function SectionReviews({ run }: { run: RunView }) {
  return (
    <>
      {run.sections
        .filter((section) => section.questions.length)
        .map((section) => (
          <Card key={section.key}>
            <details className={s.review}>
              <summary>
                <span>Review {section.title}</span>
                <AnswerShapes
                  answers={section.questions.map((q) => ({
                    id: q.id,
                    correct: !!run.reviews[q.id]?.isCorrect,
                  }))}
                />
              </summary>
              <ol className={s.reviewList}>
                {section.questions.map((q, i) => (
                  <Reviewed
                    key={q.id}
                    q={q}
                    number={i + 1}
                    topic={section.topics[q.id]}
                    review={run.reviews[q.id]}
                  />
                ))}
              </ol>
            </details>
          </Card>
        ))}
    </>
  );
}

function Reviewed({
  q,
  number,
  topic,
  review,
}: {
  q: StudentQuizQuestion;
  number: number;
  topic: string | undefined;
  review: RunReview | undefined;
}) {
  // a test holds dozens: each is drawn when it is opened
  const [open, setOpen] = useState(false);
  return (
    <li>
      <details onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className={s.reviewHead}>
          {/* one line of words: loose in the row, each piece was squeezed on its own ("Qu / est / ion") */}
          <span>
            Question <Num>{number}</Num>
            {topic ? ` · ${topic}` : ""} ·{" "}
            {review?.isCorrect ? "Right" : review?.studentAnswer ? "Missed" : "Not answered"}
          </span>
        </summary>
        {open && review && <ReviewedQuestion q={q} number={number} review={review} />}
      </details>
    </li>
  );
}
