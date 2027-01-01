// One application to teach: the video first, then who they are, what they wrote, and what to do with it.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { adminPage } from "@/lib/admin/portal/guard";
import { STATUS_WORD, clock } from "@/lib/apply/rules";
import { fileLink, getApplication } from "@/lib/apply/store";
import { Chip, Empty, Facts, Pane, ui, when } from "../../_portal/ui";
import Decide from "./Decide";

export const metadata: Metadata = { title: "Application | Karman admin" };
export const dynamic = "force-dynamic";

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const a = await getApplication(id);
  if (!a) notFound();
  const [video, resume] = await Promise.all([fileLink(id, "video"), fileLink(id, "resume")]);
  return (
    <div className={ui.stack}>
      <Pane title={a.name}>
        <Facts
          items={[
            { label: "Now", value: a.occupation ?? "Not answered" },
            { label: "Wants to teach", value: a.subjects ?? "Not answered" },
            { label: "SAT score", value: a.sat_score ?? "Not given" },
            { label: "Email", value: a.email, href: `mailto:${a.email}` },
            ...(a.phone ? [{ label: "Phone", value: a.phone, href: `tel:${a.phone}` }] : []),
            { label: "Sent", value: a.submitted_at ? when(a.submitted_at) : "Not sent" },
            { label: "Stands at", value: <Chip>{STATUS_WORD[a.status]}</Chip> },
            ...(a.status === "accepted"
              ? [
                  {
                    label: "Tutor account",
                    value: a.account_opened_at
                      ? `Opened ${when(a.account_opened_at)}`
                      : "Not opened yet",
                  },
                ]
              : []),
          ]}
        />
      </Pane>
      <Pane title={a.video_seconds ? `Video, ${clock(a.video_seconds)}` : "Video"}>
        {video ? (
          <video
            src={video}
            controls
            playsInline
            preload="metadata"
            style={{ width: "100%", maxHeight: "70vh", borderRadius: 16, background: "#000" }}
          />
        ) : (
          <Empty title="No video yet">They stopped before adding one.</Empty>
        )}
        <div className={ui.actions}>
          {resume ? (
            <a className={ui.btn} href={resume} target="_blank" rel="noreferrer">
              Open the resume
            </a>
          ) : null}
          {video ? (
            <a className={ui.link} href={video} target="_blank" rel="noreferrer">
              Open the video by itself
            </a>
          ) : null}
        </div>
      </Pane>
      {a.experience ? (
        <Pane title="Their teaching">
          <p style={{ whiteSpace: "pre-wrap" }}>{a.experience}</p>
        </Pane>
      ) : null}
      <Pane title="Decide">
        <Decide key={a.status} id={a.id} status={a.status} note={a.note} />
        <p className={ui.note}>
          Accept emails them a link to open their tutor account. Decline emails them a short, kind
          no. Set up a call emails nobody: write to them from the address above.
        </p>
      </Pane>
    </div>
  );
}
