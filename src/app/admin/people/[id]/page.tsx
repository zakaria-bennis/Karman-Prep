// /admin/people/[id]: one person in five modules. Who they are (with the main action), Progress with
// the guarantee, Money (plan and payments), Work (homework, class, sessions), and a folded More
// (family, students, notes, and the rare actions).
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchHomeworkForStudent } from "@/lib/admin/students";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadPerson, openClasses, roleWord, tutorChoices } from "@/lib/admin/portal/people";
import { PLAN_LABEL, type GrantInfo } from "@/lib/admin/plans";
import { isBillingTerm } from "@/lib/integrations/stripe/prices";
import { centralDay } from "@/lib/dates/test-day";
import { isErased } from "@/lib/account/erased";
import { endsForStudents } from "@/lib/admin/portal/outside-tutor";
import { endsWords } from "@/lib/admin/portal/ends-words";
import { DeletePerson } from "./DeletePerson";
import { StartSet } from "./StartSet";
import { StartVoid } from "./StartVoid";
import {
  Avatar,
  Chip,
  Empty,
  Facts,
  Figure,
  Figures,
  Fold,
  Pane,
  Row,
  Rows,
  day,
  money,
  show,
  ui,
  when,
} from "../../_portal/ui";
import {
  ClassControls,
  FamilyControls,
  MoreControls,
  NoteForm,
  PlanControls,
  SeeAs,
  TutorControls,
  UnlinkButton,
} from "./PersonControls";

export const metadata: Metadata = { title: "Person | Karman admin" };
export const dynamic = "force-dynamic";

const KIND: Record<string, string> = {
  first: "First payment",
  renewal: "Renewal",
  one_time: "Purchase",
  deposit: "Deposit",
  installment: "Installment",
  booked: "Purchase",
};

const SOURCE: Record<string, string> = {
  subscription: "Paid by subscription",
  purchase: "Bought",
  school: "School seat",
  "tutor-affiliate": "Tutor's code",
  admin: "Given by you",
  none: "No paid plan",
};

/** Where a Cohort seat or a Private package paid at a checkout is canceled; none for a plan given any other way. */
const cancelPage = (gr: GrantInfo) =>
  gr.source === "purchase" && gr.planId && gr.sourceRef?.startsWith("cs_")
    ? `/admin/cancel/${gr.sourceRef}`
    : undefined;

/** A session's stored state in the words the other portals use. */
const SESSION_WORD: Record<string, string> = {
  scheduled: "Booked",
  completed: "Done",
  cancelled: "Canceled",
  no_show: "Missed",
  not_held: "Not held",
  unclear: "Unclear",
};

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  const p = await loadPerson(id);
  if (!p) notFound();
  const now = Date.now();
  const student = p.role === "student";
  const privatePlan = p.plan.planId === "private-10" || p.plan.planId === "private-20";
  const [classes, homework, tutors, ends] = await Promise.all([
    student ? openClasses() : Promise.resolve([]),
    student
      ? fetchHomeworkForStudent({ id: p.id, clerkId: p.clerkId }).catch(() => null)
      : Promise.resolve(null),
    student && (privatePlan || p.tutor) ? tutorChoices() : Promise.resolve([]),
    p.role === "tutor" || p.role === "affiliate_tutor"
      ? endsForStudents(p.id).then(endsWords)
      : Promise.resolve(null),
  ]);
  const paid =
    p.charges.reduce((t, c) => t + c.amount, 0) + p.hourPurchases.reduce((t, h) => t + h.amount, 0);
  const refunded = p.refunds.reduce((t, r) => t + r.amount, 0);
  const g = p.guarantee;
  // the plan in force: a 12-month one ends, and so does a canceled one
  const inForce = p.plan.subscription;
  const planEnds = inForce?.cancelAt ?? inForce?.currentPeriodEnd ?? p.plan.grant?.expiresAt;
  const renews =
    !!inForce && inForce.billingTerm !== "year" && !inForce.cancelAtPeriodEnd && !inForce.cancelAt;
  const sub = p.subscriptions.find((s) => s.status === "active" || s.status === "past_due") ?? null;
  const canCancel = p.grants.filter((gr) => !gr.revokedAt && cancelPage(gr));
  const comps = p.grants.filter((gr) => gr.source === "admin" && !gr.revokedAt);

  const facts = [
    { label: "Email", value: isErased(p.email) ? "Deleted" : (p.email ?? "None") },
    { label: "Joined", value: day(p.createdAt) },
    ...(student
      ? [
          { label: "Last practice", value: p.lastActive ? when(p.lastActive, now) : "Not yet" },
          { label: "SAT date", value: p.satDate ? day(p.satDate) : "Not set" },
          { label: "Goal", value: p.goal ?? "Not set" },
        ]
      : []),
  ];
  const noPayments = p.charges.length + p.refunds.length + p.hourPurchases.length === 0;
  const hasWork = student || p.sessions.length > 0;
  const hasFamily = p.role === "student" || p.role === "parent";
  const moreHint = [
    hasFamily ? "Family" : null,
    p.students.length > 0 ? "Students" : null,
    "Notes",
    "Account",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className={ui.stack}>
      <div className={ui.cols}>
        <Pane label={p.name} wide>
          <div className={ui.who}>
            <Avatar name={p.name} role={p.role} />
            <div className={ui.whoMain}>
              <h2>{p.name}</h2>
              <div className={ui.chips}>
                <Chip>{roleWord(p.role)}</Chip>
                {student && <Chip>{p.planLabel}</Chip>}
                {student && !p.onboarded && <Chip tone="warn">Not onboarded</Chip>}
              </div>
            </div>
            {p.role !== "admin" && <SeeAs userId={p.id} />}
          </div>
          <Facts items={facts} />
        </Pane>

        {student && (
          <Pane
            title="Progress"
            action={
              g ? (
                <Chip>
                  {g.none ? "No target" : g.target ? `Target ${g.target}` : "No start yet"}
                </Chip>
              ) : undefined
            }
          >
            <Figures n={g ? 3 : 2}>
              <Figure
                label="Predicted"
                value={show(p.score.current)}
                note={p.score.first ? `First exam ${p.score.first}` : "No exam yet"}
              />
              <Figure label="Questions" value={show(p.answered)} note="Answered" />
              {g ? (
                // the guarantee's saved start, only on a plan that carries the guarantee
                <Figure
                  label="Start score"
                  value={p.start ? p.start.score : "–"}
                  note={
                    p.startUnknown
                      ? "Could not be read"
                      : p.start
                        ? `${p.start.source === "placement" ? "Placement exam" : p.start.source === "report" ? "Score report" : "Set by an admin"}, ${day(centralDay(new Date(p.start.at)))}`
                        : p.startVoided
                          ? "Voided, none set"
                          : p.startInReview
                            ? "Exam or report in review"
                            : "None on file"
                  }
                />
              ) : null}
            </Figures>
            {g &&
              (g.baseline === null ? (
                <p className={ui.note}>
                  No starting score yet. It is set by an official SAT or the placement exam.
                </p>
              ) : g.none || !g.needed ? (
                <p className={ui.note}>
                  Started at {g.baseline}: no points target. The guarantee is a higher score.
                </p>
              ) : (
                <p className={ui.note}>
                  Started at {g.baseline}, target {show(g.target)}. Predicted {show(g.predicted)}: a
                  prediction, not a result.
                </p>
              ))}
            {g && p.startVoided ? (
              <p className={ui.note}>
                The start was voided. The family sees In review until you set one.
              </p>
            ) : null}
            {g && p.start ? <StartVoid startId={p.start.id} choices={p.startChoices} /> : null}
            {g && !p.start && !p.startUnknown && p.clerkId ? (
              <StartSet who={{ clerkId: p.clerkId }} choices={p.startChoices} />
            ) : null}
          </Pane>
        )}

        <Pane
          title="Money"
          wide={!student}
          action={
            p.stripeUrl ? (
              <a className={ui.link} href={p.stripeUrl} target="_blank" rel="noreferrer">
                Open in Stripe
              </a>
            ) : undefined
          }
        >
          {student && (
            <>
              <Rows>
                <Row
                  title={p.planLabel}
                  detail={SOURCE[p.plan.source] ?? p.plan.source}
                  end={
                    planEnds ? (
                      <span className={ui.note}>
                        {renews ? "Renews" : "Ends"} {day(planEnds)}
                      </span>
                    ) : undefined
                  }
                />
                {p.grants
                  .filter((gr) => gr.id !== p.plan.grant?.id)
                  .map((gr) => (
                    <Row
                      key={gr.id}
                      // one that ended by itself or was canceled: its page says what went back, or is to
                      href={gr.revokedAt ? cancelPage(gr) : undefined}
                      title={gr.planId ? PLAN_LABEL[gr.planId] : "Plan"}
                      detail={SOURCE[gr.source] ?? gr.source}
                      end={
                        <Chip>
                          {gr.revokedAt
                            ? "Ended"
                            : gr.expiresAt && Date.parse(gr.expiresAt) < now
                              ? "Expired"
                              : "Also"}
                        </Chip>
                      }
                    />
                  ))}
              </Rows>
              {canCancel.length > 0 && (
                <div className={ui.actions}>
                  {canCancel.map((gr) => (
                    <Link
                      key={gr.id}
                      className={ui.btn}
                      data-kind="small"
                      href={cancelPage(gr) ?? ""}
                    >
                      Cancel the {gr.planId === "cohort" ? "Cohort seat" : PLAN_LABEL[gr.planId!]}
                    </Link>
                  ))}
                </div>
              )}
              <PlanControls
                userId={p.id}
                comps={comps.map((c) => ({
                  id: c.id,
                  label: c.planId ? PLAN_LABEL[c.planId] : "Plan",
                }))}
                subscription={
                  sub && sub.planId === "pro"
                    ? {
                        id: sub.id,
                        term: isBillingTerm(sub.billingTerm) ? sub.billingTerm : "month",
                      }
                    : null
                }
              />
            </>
          )}
          {noPayments ? (
            student ? (
              <p className={ui.note}>No payments yet.</p>
            ) : (
              <Empty title="No payments">Purchases, renewals and refunds show here.</Empty>
            )
          ) : (
            <>
              <Figures n={2}>
                <Figure label="Paid" value={money(paid)} />
                <Figure
                  label="Refunded"
                  value={money(refunded)}
                  tone={refunded ? "warn" : undefined}
                />
              </Figures>
              <Rows label="Payments" max={4}>
                {p.charges.slice(0, 12).map((c, i) => (
                  <Row
                    key={`c${i}`}
                    title={`${PLAN_LABEL[c.planId as keyof typeof PLAN_LABEL] ?? c.planId}, ${KIND[c.kind] ?? c.kind}`}
                    detail={day(new Date(c.at).toISOString())}
                    end={money(c.amount)}
                  />
                ))}
                {p.hourPurchases.map((h, i) => (
                  <Row
                    key={`h${i}`}
                    title={`${h.hours} extra hours`}
                    detail={day(h.at)}
                    end={money(h.amount)}
                  />
                ))}
                {p.refunds.map((r, i) => (
                  <Row
                    key={`r${i}`}
                    title="Refund"
                    detail={r.reason ?? day(r.issuedAt)}
                    end={`−${money(r.amount)}`}
                  />
                ))}
              </Rows>
            </>
          )}
        </Pane>

        {hasWork && (
          <Pane title="Work" wide>
            <div className={ui.trio}>
              {student && (
                <div className={ui.stack}>
                  <h3 className={ui.sub3}>Homework</h3>
                  {homework && homework.items.length > 0 ? (
                    <Rows label="Homework" max={4}>
                      {homework.items.slice(0, 12).map((h) => (
                        <Row
                          key={h.key}
                          title={h.title}
                          detail={h.dueOn ? `Due ${day(h.dueOn)}` : (h.detail ?? undefined)}
                          end={
                            <Chip
                              tone={
                                h.tone === "ok"
                                  ? "good"
                                  : h.tone === "fail"
                                    ? "bad"
                                    : h.tone === "warn"
                                      ? "warn"
                                      : undefined
                              }
                            >
                              {h.status}
                            </Chip>
                          }
                        />
                      ))}
                    </Rows>
                  ) : (
                    <p className={ui.note}>None set.</p>
                  )}
                </div>
              )}
              {student && (
                <div className={ui.stack}>
                  <h3 className={ui.sub3}>Class</h3>
                  {p.cohort || p.tutor ? (
                    <Rows>
                      {p.cohort && (
                        <Row
                          href={`/admin/cohorts/${p.cohort.id}`}
                          title={p.cohort.name}
                          detail={`Since ${day(p.cohort.joinedAt)}`}
                        />
                      )}
                      {p.tutor && (
                        <Row
                          href={`/admin/people/${p.tutor.id}`}
                          title={p.tutor.name}
                          detail="Tutor"
                        />
                      )}
                    </Rows>
                  ) : null}
                  {!p.cohort && <p className={ui.note}>Not in a class.</p>}
                  <ClassControls userId={p.id} current={p.cohort?.id ?? null} classes={classes} />
                  {(privatePlan || p.tutor) && (
                    <TutorControls userId={p.id} current={p.tutor?.id ?? null} tutors={tutors} />
                  )}
                </div>
              )}
              <div className={ui.stack}>
                <h3 className={ui.sub3}>Sessions</h3>
                {p.sessions.length > 0 ? (
                  <Rows label="Sessions" max={4}>
                    {p.sessions.slice(0, 8).map((s) => (
                      <Row
                        key={s.id}
                        title={when(s.at, now)}
                        detail={s.minutes ? `${s.minutes} minutes` : undefined}
                        end={
                          <Chip
                            tone={
                              s.status === "completed"
                                ? "good"
                                : s.status === "cancelled"
                                  ? "bad"
                                  : undefined
                            }
                          >
                            {SESSION_WORD[s.status] ?? s.status}
                          </Chip>
                        }
                      />
                    ))}
                  </Rows>
                ) : (
                  <p className={ui.note}>None booked.</p>
                )}
              </div>
            </div>
          </Pane>
        )}

        <Fold title="More" hint={moreHint} wide>
          <div className={ui.trio}>
            {(hasFamily || p.students.length > 0) && (
              <div className={ui.stack}>
                {hasFamily && (
                  <>
                    <h3 className={ui.sub3}>Family</h3>
                    {p.family.length === 0 ? (
                      <p className={ui.note}>
                        {student ? "No parent linked." : "No student linked."}
                      </p>
                    ) : (
                      <Rows label="Family">
                        {p.family.map((f) => (
                          <Row
                            key={f.id}
                            lead={<Avatar name={f.name} role={f.role} />}
                            title={
                              <Link className={ui.link} href={`/admin/people/${f.id}`}>
                                {f.name}
                              </Link>
                            }
                            detail={f.email ?? roleWord(f.role)}
                            end={
                              <UnlinkButton
                                parentId={student ? f.id : p.id}
                                studentId={student ? p.id : f.id}
                              />
                            }
                          />
                        ))}
                      </Rows>
                    )}
                    <FamilyControls userId={p.id} other={student ? "parent" : "student"} />
                  </>
                )}
                {p.students.length > 0 && (
                  <>
                    <h3 className={ui.sub3}>Students</h3>
                    <Rows label="Students">
                      {p.students.map((s) => (
                        <Row
                          key={s.id}
                          href={`/admin/people/${s.id}`}
                          lead={<Avatar name={s.name} />}
                          title={s.name}
                        />
                      ))}
                    </Rows>
                  </>
                )}
              </div>
            )}
            <div className={ui.stack}>
              <h3 className={ui.sub3}>Notes</h3>
              <NoteForm userId={p.id} />
              {p.notes.length > 0 && (
                <Rows label="Notes" max={4}>
                  {p.notes.map((n) => (
                    <Row key={n.id} title={n.body} detail={`${n.author}, ${when(n.at, now)}`} />
                  ))}
                </Rows>
              )}
            </div>
            <div className={ui.stack}>
              <h3 className={ui.sub3}>Account</h3>
              <MoreControls userId={p.id} role={p.role} student={student} retakes={p.retakes} />
              {p.role !== "admin" && p.email && (
                <DeletePerson
                  userId={p.id}
                  name={p.name}
                  email={p.email}
                  role={p.role}
                  ends={ends}
                />
              )}
            </div>
          </div>
        </Fold>
      </div>
    </div>
  );
}
