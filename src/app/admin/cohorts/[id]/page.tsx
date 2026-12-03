// /admin/cohorts/[id]: one class. Its students with their score, attendance and where each stands on
// the guarantee (CLASSES_MAY_MISS in offer.ts), its classes and its homework.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadClass } from "@/lib/admin/portal/classes";
import { CLASSES_MAY_MISS } from "@/lib/marketing/offer";
import {
  Avatar,
  Chip,
  Empty,
  Figure,
  Figures,
  Meter,
  Pane,
  Row,
  Rows,
  Sub,
  day,
  outOf,
  show,
  signed,
  ui,
  when,
  type Tone,
} from "../../_portal/ui";
import { AddStudent, SetupToggle, TakeOut } from "../ClassControls";

export const metadata: Metadata = { title: "Class | Karman admin" };
export const dynamic = "force-dynamic";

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
  const c = await loadClass(id, now);
  if (!c) notFound();
  const { row } = c;
  const atRisk = c.members.filter((m) => m.risk === "watch" || m.risk === "lost").length;
  const upcoming = c.sessions.filter((s) => Date.parse(s.at) >= now && s.status !== "cancelled");

  return (
    <div className={ui.stack}>
      <Link
        href="/admin/cohorts"
        className={ui.btn}
        data-kind="small"
        style={{ justifySelf: "start" }}
      >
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
        Classes
      </Link>
      <Pane title={row.name} action={<SetupToggle cohortId={row.id} done={c.setupDone} />}>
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
              const [word, tone] = RISK[m.risk];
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
                          m.predicted ? `Predicted ${m.predicted}` : "No test yet",
                          m.attended === null ? null : `${m.attended} attended, ${m.missed} missed`,
                          g?.baseline && g.needed
                            ? `${signed(g.gained)} of ${signed(g.needed)}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                      {g?.needed ? (
                        <Meter
                          value={g.gained / g.needed}
                          label={`${outOf(g.gained, g.needed)} points`}
                        />
                      ) : null}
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
        <Pane title="Classes">
          {c.sessions.length === 0 ? (
            <Empty title="None scheduled">
              Live classes show here once they are on the calendar.
            </Empty>
          ) : (
            <Rows label="Live classes" max={6}>
              {c.sessions.slice(-12).map((s) => (
                <Row
                  key={s.id}
                  title={day(s.at)}
                  detail={
                    s.present === null
                      ? Date.parse(s.at) < now
                        ? "Attendance not recorded"
                        : "Coming"
                      : `${s.present} present`
                  }
                  end={
                    <Chip
                      tone={
                        s.status === "cancelled"
                          ? "bad"
                          : Date.parse(s.at) < now
                            ? "good"
                            : undefined
                      }
                    >
                      {s.status === "cancelled"
                        ? "Canceled"
                        : Date.parse(s.at) < now
                          ? "Held"
                          : "Coming"}
                    </Chip>
                  }
                />
              ))}
            </Rows>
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
