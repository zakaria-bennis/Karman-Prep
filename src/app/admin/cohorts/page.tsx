// /admin/cohorts (Classes): fill seats and place students by score. Paid seats waiting for a class
// come first, each with the class its starting score points to; then every class with its seats.
import type { Metadata } from "next";
import Link from "next/link";
import { adminPage } from "@/lib/admin/portal/guard";
import { listClasses, seatsToPlace, tutorsList } from "@/lib/admin/portal/classes";
import {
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
import { NewClass, PlaceSeat, BringBack } from "./ClassControls";

export const metadata: Metadata = { title: "Classes | Karman admin" };
export const dynamic = "force-dynamic";

export default async function ClassesPage() {
  await adminPage();
  const now = Date.now();
  const [classes, toPlace, tutors] = await Promise.all([
    listClasses(now),
    seatsToPlace(),
    tutorsList(),
  ]);
  const live = classes.filter((c) => !c.archived && c.status !== "completed");
  const seats = live.reduce((t, c) => t + c.seats, 0);
  const filled = live.reduce((t, c) => t + c.filled, 0);
  const open = live.filter((c) => c.filled < c.seats);
  const past = classes.filter((c) => c.archived || c.status === "completed");

  return (
    <div className={ui.stack}>
      <Pane label="Seats">
        <div className={ui.head}>
          <h2>Seats</h2>
          <NewClass tutors={tutors} />
        </div>
        <Figures n={4}>
          <Figure label="Filled" value={`${filled} of ${seats}`} note="In open classes" />
          <Figure label="Open seats" value={show(seats - filled)} />
          <Figure
            label="To place"
            value={show(toPlace.length)}
            note="Paid, no class yet"
            tone={toPlace.length ? "warn" : undefined}
          />
          <Figure label="Classes" value={show(live.length)} note={`${past.length} finished`} />
        </Figures>
        <Band
          parts={[{ share: seats ? filled / seats : 0 }]}
          label={`${filled} of ${seats} seats filled`}
        />
      </Pane>

      {toPlace.length > 0 && (
        <Pane title="To place" tone="gold">
          <Rows label="Paid seats waiting for a class">
            {toPlace.map((s) => {
              const fits = open.filter((c) => !s.band || !c.band || c.band === s.band);
              return (
                <Row
                  key={s.id}
                  title={
                    s.userId ? (
                      <Link className={ui.link} href={`/admin/people/${s.userId}`}>
                        {s.who}
                      </Link>
                    ) : (
                      s.who
                    )
                  }
                  detail={[
                    s.startScore ? `Starts at ${s.startScore}` : "No score yet",
                    s.band,
                    s.parent,
                    s.paidAt ? `paid ${when(s.paidAt, now)}` : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  end={
                    <PlaceSeat
                      userId={s.userId}
                      classes={(fits.length ? fits : open).map((c) => ({
                        id: c.id,
                        name: c.name,
                        left: c.seats - c.filled,
                      }))}
                    />
                  }
                />
              );
            })}
          </Rows>
        </Pane>
      )}

      <Pane title="Classes">
        {live.length === 0 ? (
          <Empty title="No classes yet">Make the first class, then place students in it.</Empty>
        ) : (
          <Rows label="Classes">
            {live.map((c) => (
              <Row
                key={c.id}
                href={`/admin/cohorts/${c.id}`}
                title={c.name}
                detail={
                  <span style={{ display: "grid", gap: 6 }}>
                    <span>
                      {[
                        c.tutor,
                        c.startsOn ? `starts ${day(c.startsOn)}` : null,
                        c.total ? `${c.held} of ${c.total} classes held` : null,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                    <Band
                      parts={[
                        {
                          share: c.seats ? c.filled / c.seats : 0,
                          tone: c.filled >= c.seats ? "good" : undefined,
                        },
                      ]}
                      label={`${c.filled} of ${c.seats} seats`}
                    />
                  </span>
                }
                end={
                  <Chip tone={c.filled >= c.seats ? "good" : undefined}>
                    {c.filled >= c.seats ? "Full" : `${c.seats - c.filled} open`}
                  </Chip>
                }
              />
            ))}
          </Rows>
        )}
      </Pane>

      {past.length > 0 && (
        <Pane title="Finished">
          <Rows label="Finished and archived classes">
            {past.map((c) => (
              <Row
                key={c.id}
                href={c.archived ? undefined : `/admin/cohorts/${c.id}`}
                title={c.name}
                detail={c.tutor ?? undefined}
                end={c.archived ? <BringBack cohortId={c.id} /> : <Chip>Finished</Chip>}
              />
            ))}
          </Rows>
        </Pane>
      )}
    </div>
  );
}
