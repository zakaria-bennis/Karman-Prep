// /admin/private: private tutoring in one place. Hours sold and used with the students waiting for a
// tutor ("Matching you with a tutor" on their side), each student's hours as used, booked and left,
// the next two weeks of sessions, and the tutors folded underneath.
import type { Metadata } from "next";
import phone from "../_portal/phone.module.css";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadPrivate } from "@/lib/admin/portal/private";
import { KeptList } from "../_portal/beside";
import {
  Avatar,
  Chip,
  Empty,
  Figure,
  Figures,
  Fold,
  Pane,
  Row,
  Rows,
  Split,
  day,
  show,
  ui,
  when,
} from "../_portal/ui";

export const metadata: Metadata = { title: "Private" };
export const dynamic = "force-dynamic";

const TZ = "America/Chicago";
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });

/** When, in as few words as say it, so it is never cut between the hour and its AM: "tomorrow 10 AM". */
const soon = (iso: string, now: number) => when(iso, now).replace(":00", "").replace(/^To/, "to");

export default async function PrivatePage() {
  await adminPage();
  const now = Date.now();
  const d = await loadPrivate(now);
  const all = [...d.waiting, ...d.students];
  const used = all.reduce((t, s) => t + s.used, 0);
  const left = all.reduce((t, s) => t + s.left, 0);
  const booked = all.reduce((t, s) => t + s.booked, 0);
  /** As the rows say it: to a tenth. */
  const tenth = (n: number) => show(Math.round(n * 10) / 10);
  const days = new Map<string, typeof d.calendar>();
  for (const c of d.calendar) {
    const k = day(c.at);
    days.set(k, [...(days.get(k) ?? []), c]);
  }

  return (
    <div className={ui.cols}>
      <Pane title="Hours" wide>
        <Figures n={4}>
          <Figure
            label="Packages"
            value={show(d.sold.packages)}
            note={`${show(d.sold.hours + d.sold.extra)} hours sold`}
          />
          <Figure label="Hours used" value={tenth(used)} note={`${tenth(booked)} more booked`} />
          <Figure label="Hours left" value={tenth(left)} note="Across every student" />
          <Figure
            label="Waiting"
            value={show(d.waiting.length)}
            note="For a tutor"
            tone={d.waiting.length ? "warn" : undefined}
          />
        </Figures>
        {d.waiting.length > 0 && (
          <Rows line label="Students waiting for a tutor">
            {d.waiting.map((s) => (
              <Row
                key={s.id}
                href={`/admin/people/${s.id}`}
                lead={<Avatar name={s.name} />}
                title={s.name}
                detail={`${s.plan}, bought ${when(s.since, now)}`}
                end={<Chip tone="warn">No tutor</Chip>}
              />
            ))}
          </Rows>
        )}
      </Pane>

      <Pane title="Students">
        {d.students.length === 0 ? (
          <Empty title="No private students yet">
            Each private student shows here with hours used and left.
          </Empty>
        ) : (
          <KeptList title="Students" opens="/admin/people/">
            <Rows even={48} label="Private students, fewest hours left first" max={6}>
              {d.students.map((s) => (
                <Row
                  key={s.id}
                  href={`/admin/people/${s.id}`}
                  lead={<Avatar name={s.name} />}
                  title={s.name}
                  detail={
                    <span className={phone.hours} style={{ display: "grid", gap: 6 }}>
                      <span>
                        {s.plan}, {s.tutor?.name}
                        {s.next && (
                          <>
                            , <span style={{ whiteSpace: "nowrap" }}>next {soon(s.next, now)}</span>
                          </>
                        )}
                      </span>
                      <Split
                        label={`${s.used} used and ${s.booked} booked of ${s.bought} hours`}
                        parts={[
                          { name: "Used", value: s.used },
                          { name: "Booked", value: s.booked },
                          { name: "Left", value: s.left },
                        ]}
                      />
                    </span>
                  }
                  end={s.left <= 2 ? <Chip tone="warn">Low</Chip> : ""}
                />
              ))}
            </Rows>
          </KeptList>
        )}
      </Pane>

      <Pane title="Calendar">
        {days.size === 0 ? (
          <Empty title="Nothing booked">
            Sessions for the next two weeks show here, day by day.
          </Empty>
        ) : (
          [...days.entries()].map(([label, items]) => (
            <div key={label} className={ui.stack} style={{ gap: 4 }}>
              <h3 className={ui.sub3}>{label}</h3>
              <Rows line="close" label={label}>
                {items.map((c) => (
                  <Row
                    key={c.id}
                    href={`/admin/people/${c.studentId}`}
                    title={`${time(c.at)}, ${c.student}`}
                    detail={`${c.tutor}, ${c.minutes} minutes`}
                  />
                ))}
              </Rows>
            </div>
          ))
        )}
      </Pane>

      <Fold title="Tutors" hint={show(d.tutors.length)} wide>
        {d.tutors.length === 0 ? (
          <Empty title="No tutors yet">Tutors show here with their students and their week.</Empty>
        ) : (
          <Rows line label="Tutors">
            {d.tutors.map((t) => (
              <Row
                key={t.id}
                href={`/admin/people/${t.id}`}
                lead={<Avatar name={t.name} role="tutor" />}
                title={t.name}
                detail={`${t.students} ${t.students === 1 ? "student" : "students"}`}
                end={`${t.thisWeek} this week`}
              />
            ))}
          </Rows>
        )}
      </Fold>
    </div>
  );
}
