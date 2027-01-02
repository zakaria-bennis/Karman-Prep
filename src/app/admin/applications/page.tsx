// /admin/applications: everyone who applied to teach (/teach), by where they stand. Each row opens the
// application, with its lessons and files.
import type { Metadata } from "next";
import Link from "next/link";
import { adminPage } from "@/lib/admin/portal/guard";
import { stageOf, STATUSES, STATUS_WORD, type ApplyStatus } from "@/lib/apply/rules";
import { listApplications, type Application } from "@/lib/apply/store";
import { Avatar, Chip, Empty, Pane, Row, Rows, ui, when, type Tone } from "../_portal/ui";

export const metadata: Metadata = { title: "Applications | Karman admin" };
export const dynamic = "force-dynamic";

const TONE: Record<ApplyStatus, Tone> = {
  new: "warn",
  call: undefined,
  exam: undefined,
  accepted: "good",
  declined: undefined,
  started: undefined,
};

const EMPTY: Record<ApplyStatus, string> = {
  new: "Someone who applies at karmanprep.com/teach shows here, with their two lessons.",
  call: "People you asked to a teaching call.",
  exam: "People you asked to the exam.",
  accepted: "People you said yes to.",
  declined: "People you said no to.",
  started: "People who gave their name and email, then stopped before sending.",
};

/** What a round waits for. */
const step = (a: Application) =>
  ({
    call: "They choose a time",
    booked: a.call_at && `Call ${when(a.call_at)}`,
    met: "Your turn: the call is over",
    through: "Your turn: ask them to the exam",
    exam: "They choose a time",
    sat: a.exam_at && `Exam ${when(a.exam_at)}`,
    done: "Your turn: decide",
    wait: null,
    not: null,
    yes: null,
  })[stageOf(a)];

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await adminPage();
  const { status } = await searchParams;
  const at = STATUSES.find((s) => s === status) ?? "new";
  const all = await listApplications();
  const shown = all.filter((a) => a.status === at);
  const now = Date.now();
  return (
    <div className={ui.stack}>
      <Pane title="Applications">
        <nav className={ui.seg} aria-label="Where they stand">
          {STATUSES.map((s) => (
            <Link
              key={s}
              href={s === "new" ? "/admin/applications" : `/admin/applications?status=${s}`}
              aria-current={s === at ? "page" : undefined}
              scroll={false}
            >
              {STATUS_WORD[s]} <small>{all.filter((a) => a.status === s).length}</small>
            </Link>
          ))}
        </nav>
        {shown.length === 0 ? (
          <Empty title="Nobody here">{EMPTY[at]}</Empty>
        ) : (
          <Rows label="Applications">
            {shown.map((a) => (
              <Row
                key={a.id}
                href={`/admin/applications/${a.id}`}
                lead={<Avatar name={a.name} role="tutor" />}
                title={a.name}
                detail={[[a.state, a.country].filter(Boolean).join(", "), step(a), a.email]
                  .filter(Boolean)
                  .join(", ")}
                end={
                  <>
                    <Chip tone={TONE[a.status]}>{STATUS_WORD[a.status]}</Chip>
                    <span className={ui.note}>{when(a.submitted_at ?? a.created_at, now)}</span>
                  </>
                }
              />
            ))}
          </Rows>
        )}
      </Pane>
    </div>
  );
}
