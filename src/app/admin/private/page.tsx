// /admin/private: private tutoring in one place. Packages and hours sold, each student's hours used
// and left, students waiting for a tutor ("Matching you with a tutor" on their side), the tutors, and
// the next two weeks of sessions.
import type { Metadata } from "next";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadPrivate } from "@/lib/admin/portal/private";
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
  show,
  ui,
  when,
} from "../_portal/ui";

export const metadata: Metadata = { title: "Private | Karman admin" };
export const dynamic = "force-dynamic";

const TZ = "America/Chicago";
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });

export default async function PrivatePage() {
  await adminPage();
  const now = Date.now();
  const d = await loadPrivate(now);
  const all = [...d.waiting, ...d.students];
  const used = all.reduce((t, s) => t + s.used, 0);
  const left = all.reduce((t, s) => t + s.left, 0);
  const days = new Map<string, typeof d.calendar>();
  for (const c of d.calendar) {
    const k = day(c.at);
    days.set(k, [...(days.get(k) ?? []), c]);
  }

  return (
    <div className={ui.stack}>
      <Pane label="Hours">
        <Figures n={4}>
          <Figure
            label="Packages"
            value={show(d.sold.packages)}
            note={`${show(d.sold.hours + d.sold.extra)} hours sold`}
          />
          <Figure label="Hours used" value={show(Math.round(used))} />
          <Figure label="Hours left" value={show(Math.round(left))} note="Across every student" />
          <Figure
            label="Waiting"
            value={show(d.waiting.length)}
            note="For a tutor"
            tone={d.waiting.length ? "warn" : undefined}
          />
        </Figures>
      </Pane>

      {d.waiting.length > 0 && (
        <Pane title="Waiting for a tutor" tone="gold">
          <Rows label="Students waiting for a tutor">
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
        </Pane>
      )}

      <div className={ui.cols}>
        <Pane title="Students">
          {d.students.length === 0 ? (
            <Empty title="No private students yet">
              Each private student shows here with hours used and left.
            </Empty>
          ) : (
            <Rows label="Private students, fewest hours left first">
              {d.students.map((s) => (
                <Row
                  key={s.id}
                  href={`/admin/people/${s.id}`}
                  lead={<Avatar name={s.name} />}
                  title={s.name}
                  detail={
                    <span style={{ display: "grid", gap: 6 }}>
                      <span>
                        {s.plan}, {s.tutor?.name}
                        {s.next ? `, next ${when(s.next, now)}` : ""}
                      </span>
                      <Band
                        parts={[
                          { share: s.bought ? s.used / s.bought : 0 },
                          { share: s.bought ? s.booked / s.bought : 0, tone: "soft" },
                        ]}
                        label={`${s.used} used and ${s.booked} booked of ${s.bought} hours`}
                      />
                    </span>
                  }
                  end={<Chip tone={s.left <= 2 ? "warn" : undefined}>{s.left} left</Chip>}
                />
              ))}
            </Rows>
          )}
        </Pane>
        <Pane title="Tutors">
          {d.tutors.length === 0 ? (
            <Empty title="No tutors yet">
              Tutors show here with their students and their week.
            </Empty>
          ) : (
            <Rows label="Tutors">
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
        </Pane>
      </div>

      <Pane title="Calendar">
        {days.size === 0 ? (
          <Empty title="Nothing booked">
            Sessions for the next two weeks show here, day by day.
          </Empty>
        ) : (
          [...days.entries()].map(([label, items]) => (
            <div key={label} className={ui.stack} style={{ gap: 4 }}>
              <h3 className={ui.note} style={{ fontWeight: 650 }}>
                {label}
              </h3>
              <Rows label={label}>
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
    </div>
  );
}
