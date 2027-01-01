// /admin/schools: schools that asked for a call, the schools on file with their seats and billing,
// and making a school from a request (its admin gets the school's portal).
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
  show,
  ui,
  when,
  type Tone,
} from "../_portal/ui";
import { formatPhone } from "@/lib/marketing/lead-rules";
import { formatLongDate } from "@/lib/school/terms";
import { NewSchool } from "./NewSchool";
import { ScrollHere } from "./ScrollHere";
import { oneYearOut } from "./schemas";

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

const BILLING: Record<string, [string, Tone]> = {
  free_year: ["Free year", undefined],
  renewal_set: ["Renews", "good"],
  active: ["Paying", "good"],
  past_due: ["Past due", "bad"],
  canceled: ["Canceled", "bad"],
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
  if (!counts) return <DidntLoad />;
  const { seatsOf, classesOf } = counts;
  const open = requests.rows.filter((r) => !r.schoolId);
  const list = schools.rows ?? [];
  const defaultEnd = oneYearOut(new Date(now));

  return (
    <div className={ui.stack}>
      <Pane title="Schools" action={<NewSchool defaultEnd={defaultEnd} />}>
        <Figures n={4}>
          <Figure
            label="Requests"
            value={show(open.length)}
            note="Asked for a call"
            tone={open.length ? "warn" : undefined}
          />
          <Figure label="Schools" value={show(list.length)} />
          <Figure label="Seats" value={show(counts.seats)} note="Students seated" />
          <Figure label="Classes" value={show(counts.classes)} />
        </Figures>
      </Pane>

      <Pane title="Requests">
        {open.length === 0 ? (
          <Empty title="No requests waiting">
            When a school books a call from the Schools page, it shows here.
          </Empty>
        ) : (
          <Rows label="School call requests">
            {open.map((r) => (
              <Row
                key={r.id}
                title={r.school}
                detail={[
                  r.name,
                  r.role,
                  r.students ? `${r.students} students` : null,
                  r.callTime ? `call ${r.callTime}` : null,
                  r.phone ? formatPhone(r.phone) : r.email,
                ]
                  .filter(Boolean)
                  .join(", ")}
                end={
                  <>
                    <span className={ui.note}>{when(r.sentAt, now)}</span>
                    <NewSchool
                      defaultEnd={defaultEnd}
                      request={{ id: r.id, school: r.school, email: r.email }}
                    />
                  </>
                }
              />
            ))}
          </Rows>
        )}
      </Pane>

      <Pane title="On file">
        {list.length === 0 ? (
          <Empty title="No schools yet">Make a school from a request, or with New school.</Empty>
        ) : (
          <Rows label="Schools on file">
            {list.map((s) => {
              const [word, tone] = BILLING[s.billingStatus] ?? [s.billingStatus, undefined];
              return (
                <Row
                  key={s.id}
                  title={s.name}
                  detail={[
                    s.admins.join(", ") || "No admin yet",
                    seatsOf(s.id) === 1 ? "1 seat" : `${seatsOf(s.id)} seats`,
                    classesOf(s.id) === 1 ? "1 class" : `${classesOf(s.id)} classes`,
                    s.freeUntil ? `free until ${formatLongDate(s.freeUntil)}` : null,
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
