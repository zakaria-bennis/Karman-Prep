// /admin/people/[id]: one person in five modules. Who they are (with the main action), Progress with
// the guarantee, Money (plan and payments), Work (homework, class, sessions), and a folded More
// (family, students, notes, and the rare actions).
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchHomeworkForStudent } from "@/lib/admin/students";
import { adminPage } from "@/lib/admin/portal/guard";
import { personName, titled } from "@/lib/admin/portal/titles";
import { loadSchoolSeats, withSchoolHomework } from "@/lib/admin/portal/school-seat";
import { schoolProDay } from "@/lib/school/ending";
import { schoolWord } from "@/lib/admin/portal/school-staff";
import { loadPerson, openClasses, roleWord, tutorChoices } from "@/lib/admin/portal/people";
import { dayWords } from "@/lib/admin/portal/class-fit";
import type { PersonSession } from "@/lib/admin/portal/person-sessions";
import { PLAN_LABEL } from "@/lib/admin/plans";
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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const p = await params;
  return titled("Person", () => personName(p.id));
}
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

/** SAT scores are written without a comma: 1300. */
const sat = (score: number | null | undefined) => score ?? "–";

/** A session's stored state in the words the other portals use. */
const SESSION_WORD: Record<string, string> = {
  scheduled: "Booked",
  completed: "Done",
  cancelled: "Canceled",
  no_show: "Missed",
  not_held: "Not held",
  unclear: "Unclear",
  late: "Not written up",
};
const TONE: Record<string, "good" | "bad"> = { completed: "good", cancelled: "bad" };

/** When each is, and for a tutor's with whom. */
function Sessions({ label, list }: { label: string; list: PersonSession[] }) {
  return (
    <Rows label={label} max={4}>
      {list.map((s) => {
        const facts = [dayWords(s.at), s.minutes && `${s.minutes} minutes`].filter(Boolean);
        return (
          <Row
            key={s.id}
            href={s.who?.href}
            title={s.who?.name ?? facts[0]}
            detail={facts.slice(s.who ? 0 : 1).join(", ") || undefined}
            end={<Chip tone={TONE[s.status]}>{SESSION_WORD[s.status] ?? s.status}</Chip>}
          />
        );
      })}
    </Rows>
  );
}

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  const p = await loadPerson(id);
  if (!p) notFound();
  const now = Date.now();
  const student = p.role === "student";
  const privatePlan = p.plan.planId === "private-10" || p.plan.planId === "private-20";
  const [classes, homework, tutors, ends, seats] = await Promise.all([
    student ? openClasses() : Promise.resolve([]),
    student
      ? fetchHomeworkForStudent({ id: p.id, clerkId: p.clerkId })
          .then((h) => withSchoolHomework(h.items, { userId: p.id, clerkId: p.clerkId }))
          .catch(() => null)
      : Promise.resolve(null),
    student && (privatePlan || p.tutor) ? tutorChoices() : Promise.resolve([]),
    p.role === "tutor" || p.role === "affiliate_tutor"
      ? endsForStudents(p.id).then(endsWords)
      : Promise.resolve(null),
    student ? loadSchoolSeats(p.id).catch(() => []) : Promise.resolve([]),
  ]);
  const paid =
    p.charges.reduce((t, c) => t + c.amount, 0) + p.hourPurchases.reduce((t, h) => t + h.amount, 0);
  const refunded = p.refunds.reduce((t, r) => t + r.amount, 0);
  const g = p.guarantee;
  // the plan in force: a 12-month one ends, and so does a canceled one
  const inForce = p.plan.subscription;
  const grantEnds = p.plan.grant?.expiresAt;
  const planEnds =
    inForce?.cancelAt ??
    inForce?.currentPeriodEnd ??
    (grantEnds && p.plan.grant?.source === "school" ? schoolProDay(grantEnds) : grantEnds);
  const renews =
    !!inForce && inForce.billingTerm !== "year" && !inForce.cancelAtPeriodEnd && !inForce.cancelAt;
  const sub = p.subscriptions.find((s) => s.status === "active" || s.status === "past_due") ?? null;
  const comps = p.grants.filter((gr) => gr.source === "admin" && !gr.revokedAt);

  const givenBy = (grant: { id: string; source: string }) => {
    const source = SOURCE[grant.source] ?? grant.source;
    const why = p.why.get(grant.id);
    return why ? `${source}: ${why}` : source;
  };
  // a school's teacher keeps the account they signed up with; what they are is in the school's list
  const atSchool =
    p.school && !p.school.closed ? schoolWord(p.school.admin ? "admin" : "teacher") : null;
  const both = p.role === "admin" || p.role === "parent";

  const facts = [
    {
      label: "Email",
      value: isErased(p.email) ? "Deleted" : (p.email ?? "None"),
      wide: true,
    },
    ...(p.school
      ? [
          {
            label: "School",
            value: p.school.closed ? `${p.school.name}, closed` : p.school.name,
            wide: true,
          },
        ]
      : []),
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
  const hasWork = student || p.sessions.length + p.teaches.length > 0;
  const [ahead, over] = [false, true].map((o) => p.sessions.filter((x) => x.over === o));
  const hasFamily = p.role === "student" || p.role === "parent";
  // who has a page in Leads, where their History is (lib/admin/crm/model.ts, typeOf)
  const hasHistory =
    !isErased(p.email) && (hasFamily || p.role === "affiliate_tutor" || !!p.school);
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
                {(!atSchool || both) && <Chip>{roleWord(p.role)}</Chip>}
                {atSchool && <Chip>{atSchool}</Chip>}
                {student && <Chip>{p.planLabel}</Chip>}
                {student && !p.onboarded && <Chip tone="warn">Not onboarded</Chip>}
              </div>
            </div>
            {p.role !== "admin" && <SeeAs userId={p.id} />}
          </div>
          <Facts items={facts} />
          {hasHistory && (
            <Link className={ui.link} href={`/admin/crm/u-${p.id}`}>
              See what happened and who did it
            </Link>
          )}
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
                value={sat(p.score.current)}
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
            {p.noGuarantee ? (
              <p className={ui.note}>
                No guarantee: their Cohort was paid for after its first class.
              </p>
            ) : null}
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
                  Started at {g.baseline}, target {sat(g.target)}.{" "}
                  {g.predicted === null
                    ? "No predicted score yet."
                    : `Predicted ${g.predicted}: a prediction, not a result.`}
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
                  detail={
                    p.plan.grant
                      ? givenBy(p.plan.grant)
                      : p.plan.planId === "free" && seats.length > 0
                        ? // the seat is listed under Class: both are true, so this says how
                          `No paid plan. The seat at ${seats[0].school} gives no Pro now`
                        : (SOURCE[p.plan.source] ?? p.plan.source)
                  }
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
                      title={gr.planId ? PLAN_LABEL[gr.planId] : "Plan"}
                      detail={givenBy(gr)}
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
              <PlanControls
                userId={p.id}
                name={p.name}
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
                  {homework && homework.length > 0 ? (
                    <Rows label="Homework" max={4}>
                      {homework.map((h) => (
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
                  {p.cohort || p.tutor || seats.length > 0 ? (
                    <Rows>
                      {p.cohort && (
                        <Row
                          href={`/admin/cohorts/${p.cohort.id}`}
                          title={p.cohort.name}
                          detail={`Since ${day(p.cohort.joinedAt)}`}
                        />
                      )}
                      {seats.map((x) => (
                        <Row
                          key={x.classId}
                          title={x.name}
                          detail={`${x.school}, since ${day(x.joinedAt)}`}
                        />
                      ))}
                      {p.tutor && (
                        <Row
                          href={`/admin/people/${p.tutor.id}`}
                          title={p.tutor.name}
                          detail="Tutor"
                        />
                      )}
                    </Rows>
                  ) : null}
                  {!p.cohort && !seats.length && <p className={ui.note}>Not in a class.</p>}
                  <ClassControls userId={p.id} name={p.name} current={p.cohort} classes={classes} />
                  {(privatePlan || p.tutor) && (
                    <TutorControls userId={p.id} name={p.name} current={p.tutor} tutors={tutors} />
                  )}
                </div>
              )}
              {p.teaches.length > 0 && (
                <div className={ui.stack}>
                  <h3 className={ui.sub3}>Classes</h3>
                  <Rows label="Classes" max={4}>
                    {p.teaches.map((c) => (
                      <Row
                        key={c.id}
                        href={`/admin/cohorts/${c.id}`}
                        title={c.name}
                        detail={c.satDate ? `SAT ${day(c.satDate)}` : undefined}
                      />
                    ))}
                  </Rows>
                </div>
              )}
              <div className={ui.stack}>
                <h3 className={ui.sub3}>Sessions</h3>
                {ahead.length > 0 ? (
                  <Sessions label="Sessions" list={ahead} />
                ) : (
                  <p className={ui.note}>None booked.</p>
                )}
              </div>
              {over.length > 0 && (
                <div className={ui.stack}>
                  <h3 className={ui.sub3}>Past sessions</h3>
                  <Sessions label="Past sessions" list={over} />
                </div>
              )}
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
                            detail={
                              f.email && !f.name.includes(f.email) ? f.email : roleWord(f.role)
                            }
                            end={
                              <UnlinkButton parent={student ? f : p} student={student ? p : f} />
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
                    <li key={n.id} className={ui.said}>
                      <p>{n.body}</p>
                      <small>{`${n.author}, ${when(n.at, now)}`}</small>
                    </li>
                  ))}
                </Rows>
              )}
            </div>
            <div className={ui.stack}>
              <h3 className={ui.sub3}>Account</h3>
              <MoreControls
                userId={p.id}
                name={p.name}
                role={p.role}
                student={student}
                retakes={p.retakes}
                school={p.school}
              />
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
