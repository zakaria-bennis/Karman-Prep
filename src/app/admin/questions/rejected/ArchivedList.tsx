// Rejected questions that could not be deleted, since students answered or reported them. Each opens in Question
// preview, where Bring back is.
import Link from "next/link";
import MathText from "@/components/learn/MathText";
import { WbSection, WbTable, formatDateTime } from "@/components/admin/workbench";
import { stemLine } from "@/lib/admin/math-line";
import { listHref } from "@/lib/admin/question-list";
import type { ArchivedReject } from "@/lib/admin/reject-questions";

const PREVIEW = "/admin/questions/preview";
/** The newest of them; the rest are in the archive itself. */
const SHOWN = 100;

/** `rows` is null when they could not be read. */
export default function ArchivedList({ rows }: { rows: ArchivedReject[] | null }) {
  return (
    <WbSection title="Archived instead">
      <p className="wb-note">
        Students answered or reported these, so they are kept. No student gets them. Open one to
        bring it back.
        {rows && rows.length > SHOWN && ` The newest ${SHOWN} are shown.`}
      </p>
      {rows ? (
        <WbTable
          caption="Rejected questions that are archived"
          rows={rows.slice(0, SHOWN)}
          rowKey={(r) => r.id}
          empty="None are archived."
          columns={[
            {
              key: "question",
              label: "Question",
              cell: (r) => (
                <span style={{ minWidth: 0, overflowWrap: "anywhere", textAlign: "left" }}>
                  <span className="line-clamp-2">
                    {r.text ? <MathText text={stemLine(r.text)} /> : "No words kept"}
                  </span>
                  {r.why && <small>{r.why}</small>}
                </span>
              ),
            },
            { key: "at", label: "Rejected", cell: (r) => formatDateTime(r.at) },
            {
              key: "open",
              label: "Actions",
              cell: (r) => (
                <Link className="wb-btn" href={listHref(PREVIEW, { id: r.id })}>
                  Open it
                </Link>
              ),
            },
          ]}
        />
      ) : (
        <p role="alert" className="wb-alert">
          These did not load. Reload the page to try again.
        </p>
      )}
      <p className="wb-note">
        <Link href={listHref(PREVIEW, { archive: "only" })}>Every archived question</Link>
      </p>
    </WbSection>
  );
}
