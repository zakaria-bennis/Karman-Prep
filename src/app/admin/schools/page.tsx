// /admin/schools: schools that asked for a call, made into a school or turned down, and the schools on file,
// each with its last day, whether it is paid, and who runs it (ManageSchool.tsx).
import type { Metadata } from "next";
import { loadSchoolRequests, loadSchoolsOnFile } from "@/lib/admin/school-requests";
import { adminPage } from "@/lib/admin/portal/guard";
import { nameIn, titled } from "@/lib/admin/portal/titles";
import { schoolCounts } from "@/lib/admin/portal/school-counts";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import {
  Chip,
  Empty,
  Figure,
  Figures,
  Pane,
  Row,
  Rows,
  Sub,
  show,
  ui,
  when,
  type Tone,
} from "../_portal/ui";
import { formatPhone } from "@/lib/marketing/lead-rules";
import { formatLongDate, type Standing } from "@/lib/school/terms";
import { ManageSchool, SettleRequest } from "./ManageSchool";
import { NewSchool } from "./NewSchool";
import { ScrollHere } from "./ScrollHere";
import { nextLastDay, sameLastDay } from "./schemas";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { school } = await searchParams;
  return titled("Schools", async () =>
    typeof school === "string" ? nameIn("schools", school) : null
  );
}
export const dynamic = "force-dynamic";

const STANDING: Record<Standing, [string, Tone]> = {
  free: ["Free", undefined],
  paid: ["Paid", "good"],
  over: ["Ended", "bad"],
  closed: ["Closed", undefined],
};

export default async function SchoolsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await adminPage();
  const sp = await searchParams;
  const focus = typeof sp.school === "string" ? sp.school : null;
  const now = Date.now();
  const [requests, schools, counts] = await Promise.all([
    loadSchoolRequests(),
    loadSchoolsOnFile(),
    schoolCounts(),
  ]);
  if (!counts || schools.error) return <DidntLoad />;
  const { seatsOf, classesOf } = counts;
  const open = requests.rows.filter((r) => !r.schoolId && !r.notGoingAhead);
  const turnedDown = requests.rows.filter((r) => !r.schoolId && r.notGoingAhead);
  const list = schools.rows;
  // a closed school has no seats to speak of, as on Money
  const running = list.filter((s) => s.standing !== "closed");
  const closed = list.length - running.length;
  const all = (of: (school: string) => number) => running.reduce((n, s) => n + of(s.id), 0);

  return (
    <div className={ui.stack}>
      <Pane title="Schools" action={<NewSchool />}>
        <Figures n={4}>
          <Figure
            label="Requests"
            value={show(open.length)}
            note="Asked for a call"
            tone={open.length ? "warn" : undefined}
          />
          <Figure
            label="Schools"
            value={show(running.length)}
            note={closed ? `And ${show(closed)} closed` : undefined}
          />
          <Figure label="Seats" value={show(all(seatsOf))} note="Students seated" />
          <Figure label="Classes" value={show(all(classesOf))} />
        </Figures>
      </Pane>

      <Pane title="Requests">
        {open.length === 0 ? (
          <Empty title="No requests waiting">
            When a school books a call from the Schools page, it shows here.
          </Empty>
        ) : (
          <Rows line label="School call requests">
            {open.map((r) => (
              <Row
                key={r.id}
                title={r.school}
                detail={[
                  r.name,
                  r.role,
                  r.students ? (r.students === "1" ? "1 student" : `${r.students} students`) : null,
                  r.callTime ? `call ${r.callTime}` : null,
                  r.phone ? formatPhone(r.phone) : r.email,
                ]
                  .filter(Boolean)
                  .join(", ")}
                end={
                  <>
                    <span className={ui.note}>{when(r.sentAt, now)}</span>
                    <SettleRequest id={r.id} goingAhead={false} />
                    <NewSchool request={{ id: r.id, school: r.school, email: r.email }} />
                  </>
                }
              />
            ))}
          </Rows>
        )}
        {turnedDown.length > 0 && (
          <Sub summary="Not going ahead" end={show(turnedDown.length)}>
            <Rows line label="Requests not going ahead">
              {turnedDown.map((r) => (
                <Row
                  key={r.id}
                  title={r.school}
                  detail={[r.name, r.email].filter(Boolean).join(", ")}
                  end={<SettleRequest id={r.id} goingAhead />}
                />
              ))}
            </Rows>
          </Sub>
        )}
      </Pane>

      <Pane title="On file">
        {list.length === 0 ? (
          <Empty title="No schools yet">Make a school from a request, or with New school.</Empty>
        ) : (
          <Rows line label="Schools on file">
            {list.map((s) => {
              const [word, tone] = STANDING[s.standing];
              return (
                <Row
                  key={s.id}
                  title={s.name}
                  detail={[
                    s.admins.map((a) => a.email).join(", ") ||
                      (s.invited.length
                        ? `${s.invited[0].email} (invited)`
                        : "No administrator yet"),
                    seatsOf(s.id) === 1 ? "1 seat" : `${show(seatsOf(s.id))} seats`,
                    classesOf(s.id) === 1 ? "1 class" : `${show(classesOf(s.id))} classes`,
                    s.standing === "closed"
                      ? null
                      : `${{ free: "free until", paid: "paid until", over: "license ended" }[s.standing]} ${formatLongDate(s.until)}`,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  end={
                    <>
                      {/* opened from the search */}
                      {focus === s.id && (
                        <ScrollHere>
                          <Chip tone="good">Found</Chip>
                        </ScrollHere>
                      )}
                      <Chip tone={tone}>{word}</Chip>
                      <ManageSchool
                        school={s}
                        paidDay={nextLastDay(s.until, new Date(now))}
                        sameDay={sameLastDay(s.until, new Date(now))}
                      />
                    </>
                  }
                />
              );
            })}
          </Rows>
        )}
      </Pane>
    </div>
  );
}
