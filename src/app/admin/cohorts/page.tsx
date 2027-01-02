// /admin/cohorts (Classes): fill seats and place students by score. Paid seats waiting for a class
// come first, each with the class its starting score points to; then every class with its seats.
import type { Metadata } from "next";
import Link from "next/link";
import { adminPage } from "@/lib/admin/portal/guard";
import { listClasses, satDatesAhead, tutorsList } from "@/lib/admin/portal/classes";
import { seatsToPlace } from "@/lib/admin/portal/to-place";
import {
  Chip,
  Empty,
  Figure,
  Figures,
  Fold,
  Meter,
  Pane,
  Row,
  Rows,
  day,
  outOf,
  show,
  ui,
  when,
} from "../_portal/ui";
import { KeptList } from "../_portal/beside";
import { NewClass, PlaceSeat, BringBack } from "./ClassControls";

export const metadata: Metadata = { title: "Classes" };
export const dynamic = "force-dynamic";

export default async function ClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ sat?: string | string[] }>;
}) {
  await adminPage();
  // from Today: a class on sale with no tutor opens the form on its own SAT
  const { sat } = await searchParams;
  const now = Date.now();
  const [classes, toPlace, tutors, satDates] = await Promise.all([
    listClasses(now),
    seatsToPlace(),
    tutorsList(),
    satDatesAhead(now),
  ]);
  const live = classes.filter((c) => !c.ended);
  const seats = live.reduce((t, c) => t + c.seats, 0);
  const filled = live.reduce((t, c) => t + c.filled, 0);
  const open = live.filter((c) => c.filled < c.seats);
  // class by class: one with more students than seats takes no open seat away from another
  const openSeats = open.reduce((t, c) => t + c.seats - c.filled, 0);
  // so the two figures add up: what is filled past a class's limit is in "Filled" too
  const over = live.reduce((t, c) => t + Math.max(0, c.filled - c.seats), 0);
  const past = classes.filter((c) => c.ended);

  return (
    <div className={ui.stack}>
      <Pane
        title="Seats"
        action={
          <NewClass tutors={tutors} satDates={satDates} sat={satDates.find((d) => d === sat)} />
        }
      >
        <Figures n={4}>
          <Figure
            label="Filled"
            value={outOf(filled, seats)}
            note={over ? `${show(over)} over a class’s limit` : "In open classes"}
          />
          <Figure label="Open seats" value={show(openSeats)} />
          <Figure
            label="To place"
            value={show(toPlace?.length)}
            note="Paid, no class yet"
            tone={toPlace?.length ? "warn" : undefined}
          />
          <Figure label="Classes" value={show(live.length)} note={`${past.length} finished`} />
        </Figures>
        <Meter value={seats ? filled / seats : 0} label={`${outOf(filled, seats)} seats filled`} />
      </Pane>

      {toPlace && toPlace.length > 0 && (
        <Pane title="To place" action={<Chip tone="warn">Needs you</Chip>}>
          <Rows line label="Paid seats waiting for a class">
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
                    s.startScore ? `Typed at registration: ${s.startScore}` : "No score typed",
                    s.band,
                    s.parent,
                    s.paidAt ? `paid ${when(s.paidAt, now)}` : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  end={
                    <PlaceSeat
                      userId={s.userId}
                      name={s.who}
                      classes={(fits.length ? fits : open).map((c) => ({
                        id: c.id,
                        name: c.label,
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
          <KeptList title="Classes" opens="/admin/cohorts/">
            <Rows even={138} label="Classes">
              {live.map((c) => (
                <Row
                  key={c.id}
                  href={`/admin/cohorts/${c.id}`}
                  title={c.label}
                  detail={
                    <span style={{ display: "grid", gap: 6 }}>
                      <span>
                        {[
                          c.tutor,
                          c.tutorId && !tutors.some((x) => x.id === c.tutorId)
                            ? "no longer a tutor"
                            : null,
                          c.startsOn
                            ? `${Date.parse(c.startsOn) > now ? "starts" : "started"} ${day(c.startsOn)}`
                            : null,
                          c.total ? `${outOf(c.held, c.total)} classes held` : null,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                      <Meter
                        value={c.seats ? c.filled / c.seats : 0}
                        label={`${outOf(c.filled, c.seats)} seats`}
                      />
                    </span>
                  }
                  end={
                    c.filled > c.seats ? (
                      <Chip tone="warn">{`${show(c.filled - c.seats)} over the limit`}</Chip>
                    ) : (
                      <Chip tone={c.filled === c.seats ? "good" : undefined}>
                        {c.filled === c.seats ? "Full" : `${c.seats - c.filled} open`}
                      </Chip>
                    )
                  }
                />
              ))}
            </Rows>
          </KeptList>
        )}
      </Pane>

      {past.length > 0 && (
        <Fold title="Finished" hint={show(past.length)}>
          <Rows label="Finished and archived classes">
            {past.map((c) => (
              <Row
                key={c.id}
                href={c.archived ? undefined : `/admin/cohorts/${c.id}`}
                title={c.label}
                detail={c.tutor ?? undefined}
                end={c.archived ? <BringBack cohortId={c.id} /> : <Chip>Done</Chip>}
              />
            ))}
          </Rows>
        </Fold>
      )}
    </div>
  );
}
