// /admin/people/[id]: one person on one page. Plan, payments, progress and the guarantee, family,
// class, sessions, homework and notes, with the few things he does for them.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchHomeworkForStudent } from "@/lib/admin/students";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadPerson, openClasses, roleWord } from "@/lib/admin/portal/people";
import { PLAN_LABEL } from "@/lib/admin/plans";
import {
  Avatar,
  Band,
  Chip,
  Empty,
  Figure,
  Figures,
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
  UnlinkButton,
} from "./PersonControls";

export const metadata: Metadata = { title: "Person | Karman admin" };
export const dynamic = "force-dynamic";

const KIND: Record<string, string> = {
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

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  const p = await loadPerson(id);
  if (!p) notFound();
  const now = Date.now();
  const student = p.role === "student";
  const [classes, homework] = await Promise.all([
    student ? openClasses() : Promise.resolve([]),
    student
      ? fetchHomeworkForStudent({ id: p.id, clerkId: p.clerkId }).catch(() => null)
      : Promise.resolve(null),
  ]);
  const paid = p.charges.reduce((t, c) => t + c.amount, 0);
  const refunded = p.refunds.reduce((t, r) => t + r.amount, 0);
  const g = p.guarantee;
  const sub = p.subscriptions.find((s) => s.status === "active" || s.status === "past_due") ?? null;
  const comps = p.grants.filter((gr) => gr.source === "admin" && !gr.revokedAt);

  return (
    <div className={ui.stack}>
      <Link href="/admin/people" className={ui.glassBtn} style={{ justifySelf: "start" }}>
        <svg
          viewBox="0 0 16 16"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M10 3.5 5.5 8l4.5 4.5" />
        </svg>
        People
      </Link>

      <Pane label={p.name}>
        <div className={ui.who}>
          <Avatar name={p.name} role={p.role} />
          <div className={ui.stack} style={{ gap: 6 }}>
            <h2>{p.name}</h2>
            <div className={ui.chips}>
              <Chip>{roleWord(p.role)}</Chip>
              {student && (
                <Chip tone={p.plan.planId === "free" ? undefined : "gold"}>{p.planLabel}</Chip>
              )}
              {student && !p.onboarded && <Chip tone="warn">Not onboarded</Chip>}
            </div>
          </div>
        </div>
        <dl className={ui.facts}>
          <div>
            <dt>Email</dt>
            <dd>{p.email ?? "None"}</dd>
          </div>
          <div>
            <dt>Joined</dt>
            <dd>{day(p.createdAt)}</dd>
          </div>
          {student && (
            <>
              <div>
                <dt>Last practice</dt>
                <dd>{p.lastActive ? when(p.lastActive, now) : "Not yet"}</dd>
              </div>
              <div>
                <dt>SAT date</dt>
                <dd>{p.satDate ? day(p.satDate) : "Not set"}</dd>
              </div>
              <div>
                <dt>Goal</dt>
                <dd>{p.goal ?? "Not set"}</dd>
              </div>
            </>
          )}
        </dl>
      </Pane>

      <div className={ui.cols}>
        <div className={ui.stack}>
          {student && (
            <Pane title="Progress">
              <Figures n={3}>
                <Figure
                  label="Predicted"
                  value={show(p.score.current)}
                  note={p.score.first ? `Started at ${p.score.first}` : "No test yet"}
                />
                <Figure label="Questions" value={show(p.answered)} note="Answered" />
                <Figure
                  label="Official SAT"
                  value={p.official.length ? p.official.at(-1)!.total : "–"}
                  note={p.official.length ? day(p.official.at(-1)!.date) : "None on file"}
                />
              </Figures>
            </Pane>
          )}

          {g && (
            <Pane title="Guarantee" tone={g.met ? "good" : undefined}>
              {g.baseline === null ? (
                <p className={ui.note}>
                  No starting score yet. It is set by an official SAT or the placement exam.
                </p>
              ) : g.none ? (
                <p className={ui.note}>
                  Started at {g.baseline}: no points target. The promise is a higher score.
                </p>
              ) : (
                <>
                  <Figures n={3}>
                    <Figure label="Start" value={g.baseline} />
                    <Figure label="Target" value={show(g.target)} note={`+${g.needed}`} />
                    <Figure
                      label="Gained"
                      value={`+${g.gained}`}
                      tone={g.met ? "good" : undefined}
                    />
                  </Figures>
                  <Band
                    parts={[
                      {
                        share: g.needed ? g.gained / g.needed : 0,
                        tone: g.met ? "good" : undefined,
                      },
                    ]}
                    label={`${g.gained} of ${g.needed} points gained`}
                  />
                  <p className={ui.note}>
                    {g.met ? "Target reached." : `${(g.needed ?? 0) - g.gained} points to go.`}
                  </p>
                </>
              )}
            </Pane>
          )}

          {student && (
            <Pane title="Plan">
              <Rows>
                <Row
                  title={p.planLabel}
                  detail={SOURCE[p.plan.source] ?? p.plan.source}
                  end={
                    sub?.currentPeriodEnd ? (
                      <span className={ui.note}>Renews {day(sub.currentPeriodEnd)}</span>
                    ) : p.plan.grant?.expiresAt ? (
                      <span className={ui.note}>Ends {day(p.plan.grant.expiresAt)}</span>
                    ) : undefined
                  }
                />
                {p.grants
                  .filter((gr) => gr.id !== p.plan.grant?.id)
                  .map((gr) => (
                    <Row
                      key={gr.id}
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
              <PlanControls
                userId={p.id}
                comps={comps.map((c) => ({
                  id: c.id,
                  label: c.planId ? PLAN_LABEL[c.planId] : "Plan",
                }))}
                subscription={
                  sub && (sub.planId === "practice" || sub.planId === "pro")
                    ? {
                        id: sub.id,
                        planId: sub.planId,
                        term: sub.billingTerm === "quarter" ? "quarter" : "month",
                      }
                    : null
                }
              />
            </Pane>
          )}

          <Pane title="Payments">
            {p.charges.length + p.refunds.length + p.hourPurchases.length === 0 ? (
              <Empty title="No payments">Purchases, renewals and refunds show here.</Empty>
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
                <Rows label="Payments">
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
                      tone="warn"
                      title="Refund"
                      detail={r.reason ?? day(r.issuedAt)}
                      end={`−${money(r.amount)}`}
                    />
                  ))}
                </Rows>
              </>
            )}
          </Pane>

          {homework && homework.items.length > 0 && (
            <Pane title="Homework">
              <Rows label="Homework">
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
            </Pane>
          )}
        </div>

        <div className={ui.stack}>
          {student && (
            <Pane title="Class">
              {p.cohort ? (
                <Rows>
                  <Row
                    href={`/admin/cohorts/${p.cohort.id}`}
                    title={p.cohort.name}
                    detail={`Since ${day(p.cohort.joinedAt)}`}
                  />
                </Rows>
              ) : (
                <p className={ui.note}>Not in a class.</p>
              )}
              <ClassControls userId={p.id} current={p.cohort?.id ?? null} classes={classes} />
              {p.tutor && (
                <Rows>
                  <Row href={`/admin/people/${p.tutor.id}`} title={p.tutor.name} detail="Tutor" />
                </Rows>
              )}
            </Pane>
          )}

          {(p.role === "student" || p.role === "parent") && (
            <Pane title="Family">
              {p.family.length === 0 ? (
                <p className={ui.note}>{student ? "No parent linked." : "No student linked."}</p>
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
            </Pane>
          )}

          {p.students.length > 0 && (
            <Pane title="Students">
              <Rows>
                {p.students.map((s) => (
                  <Row
                    key={s.id}
                    href={`/admin/people/${s.id}`}
                    lead={<Avatar name={s.name} />}
                    title={s.name}
                  />
                ))}
              </Rows>
            </Pane>
          )}

          {p.sessions.length > 0 && (
            <Pane title="Sessions">
              <Rows>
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
                        {s.status}
                      </Chip>
                    }
                  />
                ))}
              </Rows>
            </Pane>
          )}

          <Pane title="Notes">
            <NoteForm userId={p.id} />
            {p.notes.length > 0 && (
              <Rows label="Notes">
                {p.notes.map((n) => (
                  <Row key={n.id} title={n.body} detail={`${n.author}, ${when(n.at, now)}`} />
                ))}
              </Rows>
            )}
          </Pane>

          <Pane title="More">
            <MoreControls userId={p.id} role={p.role} student={student} retakes={p.retakes} />
          </Pane>
        </div>
      </div>
    </div>
  );
}
