// /admin/cohorts/[id]: one class. Its students with their score, attendance and where each stands on
// the guarantee (CLASSES_MAY_MISS in offer.ts), its classes and its homework.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadClass, satDatesAhead, tutorsList } from "@/lib/admin/portal/classes";
import { CLASSES_MAY_MISS, MARCH_PROGRAM } from "@/lib/marketing/offer";
import {
  Avatar,
  Chip,
  Empty,
  Figure,
  Figures,
  Pane,
  Row,
  Rows,
  Sub,
  day,
  outOf,
  show,
  ui,
  when,
  type Tone,
} from "../../_portal/ui";
import { AddDays, ChangeDay, ClassDays } from "../ClassDays";
import { AddStudent, ChangeClass, SetupToggle, TakeOut } from "../ClassControls";

export const metadata: Metadata = { title: "Class | Karman admin" };
export const dynamic = "force-dynamic";

/** "Mon, Mar 1, 5:00 PM", Central. */
const dayAndTime = (iso: string) =>
  `${day(iso)}, ${new Date(iso).toLocaleTimeString("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit" })}`;

const RISK: Record<string, [string, Tone]> = {
  fine: ["On track", "good"],
  watch: ["Off track", "warn"],
  lost: ["Guarantee lost", "bad"],
  unknown: ["Not yet", undefined],
};

export default async function ClassPage({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  const now = Date.now();
  const [c, tutors, ahead] = await Promise.all([
    loadClass(id, now),
    tutorsList(),
    satDatesAhead(now),
  ]);
  if (!c) notFound();
  const { row } = c;
  const atRisk = c.members.filter(
    (m) => !m.late && (m.risk === "watch" || m.risk === "lost")
  ).length;
  const upcoming = c.sessions.filter((s) => Date.parse(s.at) >= now && s.status !== "cancelled");
  // what is coming first, then the past ones, the latest first
  const days = [
    ...c.sessions.filter((s) => Date.parse(s.at) >= now),
    ...c.sessions.filter((s) => Date.parse(s.at) < now).reverse(),
  ];

  return (
    <div className={ui.stack}>
      <Pane
        title={row.name}
        action={
          <span className={ui.actions}>
            {row.archived ? (
              <Chip>Closed</Chip>
            ) : (
              <ChangeClass
                cohortId={row.id}
                now={{
                  name: row.name,
                  tutorId: c.tutorId ?? "",
                  satDate: c.satDate ?? "",
                  seats: row.seats,
                }}
                tutors={tutors}
                satDates={[...new Set([...(c.satDate ? [c.satDate] : []), ...ahead])].sort()}
              />
            )}
            <SetupToggle cohortId={row.id} done={c.setupDone} />
          </span>
        }
      >
        <Figures n={4}>
          <Figure label="Seats" value={outOf(row.filled, row.seats)} />
          <Figure
            label="Classes held"
            value={row.total ? outOf(row.held, row.total) : show(row.held)}
            note={upcoming[0] ? `Next ${when(upcoming[0].at, now)}` : "None booked"}
          />
          <Figure
            label="Off track"
            value={show(atRisk)}
            tone={atRisk ? "warn" : undefined}
            note={`More than ${CLASSES_MAY_MISS} missed loses it`}
          />
          <Figure label="Tutor" value={row.tutor ?? "None"} />
        </Figures>
      </Pane>

      <Pane title="Students">
        {c.members.length === 0 ? (
          <Empty title="No students yet">Add a student by email, or place one from Classes.</Empty>
        ) : (
          <Rows label="Students in this class">
            {c.members.map((m) => {
              const [word, tone] = m.late ? (["No guarantee", undefined] as const) : RISK[m.risk];
              const g = m.guarantee;
              return (
                <Row
                  key={m.id}
                  href={`/admin/people/${m.id}`}
                  lead={<Avatar name={m.name} />}
                  title={m.name}
                  detail={
                    <span style={{ display: "grid", gap: 6 }}>
                      <span>
                        {[
                          m.predicted ? `Predicted ${m.predicted}` : "No predicted score yet",
                          m.attended === null ? null : `${m.attended} attended, ${m.missed} missed`,
                          m.madeUp ? `${m.madeUp} made up at a workshop` : null,
                          m.late
                            ? "paid for after the first class"
                            : m.start === "unknown"
                              ? "start could not be read"
                              : g?.target
                                ? `target ${g.target}`
                                : null,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    </span>
                  }
                  end={<Chip tone={tone}>{word}</Chip>}
                />
              );
            })}
          </Rows>
        )}
        <AddStudent cohortId={row.id} full={row.filled >= row.seats} />
        {c.members.length > 0 && (
          <Sub summary="Take a student out">
            <Rows>
              {c.members.map((m) => (
                <Row key={m.id} title={m.name} end={<TakeOut userId={m.id} cohortId={row.id} />} />
              ))}
            </Rows>
          </Sub>
        )}
      </Pane>

      <div className={ui.cols}>
        <Pane
          title="Classes"
          action={
            row.ended ? undefined : (
              <AddDays cohortId={row.id} left={MARCH_PROGRAM.totalClasses - row.total} />
            )
          }
        >
          {c.sessions.length === 0 ? (
            <Empty title="None scheduled">
              Add the class days. They go on every student&rsquo;s calendar.
            </Empty>
          ) : (
            <ClassDays>
              <Rows label="Live classes" max={6}>
                {days.map((s) => (
                  <Row
                    key={s.id}
                    title={dayAndTime(s.at)}
                    detail={
                      s.status === "cancelled"
                        ? undefined
                        : s.present !== null
                          ? `${s.present} present`
                          : Date.parse(s.at) < now
                            ? "Who came isn't known yet"
                            : undefined
                    }
                    end={
                      s.status === "cancelled" ? (
                        <Chip tone="bad">Called off</Chip>
                      ) : Date.parse(s.at) < now ? (
                        <Chip tone="good">Held</Chip>
                      ) : row.ended ? (
                        <Chip>Coming</Chip>
                      ) : (
                        <ChangeDay key={s.at} sessionId={s.id} at={s.at} />
                      )
                    }
                  />
                ))}
              </Rows>
            </ClassDays>
          )}
        </Pane>
        <Pane title="Homework">
          {c.homework.length === 0 ? (
            <Empty title="None set">Homework the tutor sets for the class shows here.</Empty>
          ) : (
            <Rows label="Homework" max={6}>
              {c.homework.map((h) => (
                <Row key={h.id} title={h.title} detail={h.due ? `Due ${day(h.due)}` : undefined} />
              ))}
            </Rows>
          )}
        </Pane>
      </div>
    </div>
  );
}
