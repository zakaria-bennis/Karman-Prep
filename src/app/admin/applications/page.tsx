// /admin/applications: everyone who applied to teach (/teach), by where they stand. Each row opens the
// application, with its video and resume.
import type { Metadata } from "next";
import Link from "next/link";
import { adminPage } from "@/lib/admin/portal/guard";
import { STATUSES, STATUS_WORD, type ApplyStatus } from "@/lib/apply/rules";
import { listApplications } from "@/lib/apply/store";
import { Seg } from "../_portal/Seg";
import { KeptList } from "../_portal/beside";
import { Avatar, Chip, Empty, ListPane, Row, Rows, ui, when, type Tone } from "../_portal/ui";

export const metadata: Metadata = { title: "Applications" };
export const dynamic = "force-dynamic";

const TONE: Record<ApplyStatus, Tone> = {
  new: "warn",
  call: undefined,
  accepted: "good",
  declined: undefined,
  started: undefined,
};

const EMPTY: Record<ApplyStatus, string> = {
  new: "Someone who applies at karmanprep.com/teach shows here, with their video.",
  call: "People you want to talk to.",
  accepted: "People you said yes to.",
  declined: "People you said no to.",
  started: "People who gave their name and email, then stopped before sending.",
};

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await adminPage();
  const { status } = await searchParams;
  const at = STATUSES.find((s) => s === status) ?? "new";
  const all = await listApplications();
  const dated = (a: (typeof all)[number]) => Date.parse(a.submitted_at ?? a.created_at);
  // the date on the row is the day it was sent, so that is the order
  const shown = all.filter((a) => a.status === at).sort((a, b) => dated(b) - dated(a));
  const now = Date.now();
  return (
    <div className={ui.stack}>
      <ListPane
        label="Applications"
        title="Applications"
        tools={
          <Seg label="Where they stand">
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
          </Seg>
        }
      >
        {shown.length === 0 ? (
          <Empty title="Nobody here">{EMPTY[at]}</Empty>
        ) : (
          <KeptList title={`${STATUS_WORD[at]}, ${shown.length}`} opens="/admin/applications/">
            <Rows line label="Applications">
              {shown.map((a) => (
                <Row
                  key={a.id}
                  href={`/admin/applications/${a.id}`}
                  lead={<Avatar name={a.name} role="tutor" />}
                  title={a.name}
                  detail={[a.occupation, a.subjects, a.sat_score && `SAT ${a.sat_score}`, a.email]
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
          </KeptList>
        )}
      </ListPane>
    </div>
  );
}
