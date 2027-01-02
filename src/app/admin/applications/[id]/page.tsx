// One application to teach: the video first, then who they are, what they wrote, and what to do with it.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { adminPage } from "@/lib/admin/portal/guard";
import { titled } from "@/lib/admin/portal/titles";
import { STATUS_WORD, clock } from "@/lib/apply/rules";
import { fileLink, filesOf, getApplication } from "@/lib/apply/store";
import { Chip, Empty, Facts, Pane, Two, ui, when } from "../../_portal/ui";
import Decide, { DeleteApplication } from "./Decide";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const p = await params;
  return titled("Application", async () =>
    z.uuid().safeParse(p.id).success ? (await getApplication(p.id))?.name : null
  );
}
export const dynamic = "force-dynamic";

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const a = await getApplication(id);
  if (!a) notFound();
  const [video, resume, files] = await Promise.all([
    fileLink(id, "video"),
    fileLink(id, "resume"),
    // no link is either no file, or a store that did not answer: only the first is theirs
    filesOf(id).catch(() => null),
  ]);
  const noVideo: [string, string] =
    !files || files.has("video")
      ? ["The video didn’t load", "Reload this page to try again."]
      : a.submitted_at
        ? ["No video", "They sent the application, but there is no video with it."]
        : ["No video yet", "They stopped before adding one."];
  return (
    <div className={ui.stack}>
      <Pane title={a.name}>
        <Facts
          items={[
            { label: "Now", value: a.occupation ?? "Not answered" },
            { label: "Wants to teach", value: a.subjects ?? "Not answered" },
            { label: "SAT score", value: a.sat_score ?? "Not given" },
            { label: "Email", value: a.email, href: `mailto:${a.email}`, wide: true },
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
      <Two
        first={
          <>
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
                <Empty title={noVideo[0]}>{noVideo[1]}</Empty>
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
                <p style={{ whiteSpace: "pre-wrap", maxWidth: "72ch" }}>{a.experience}</p>
              </Pane>
            ) : null}
          </>
        }
        then={
          <>
            <Pane title="Decide">
              <Decide id={a.id} status={a.status} note={a.note} />
              <p className={ui.note}>
                {a.status === "started"
                  ? "They have not sent it yet. Once they do, you can accept or decline it here."
                  : "Accept emails them a link to open their tutor account. Decline emails them a short, kind no. Set up a call emails nobody: write to them from the address above."}
              </p>
            </Pane>
            <Pane title="Delete">
              <DeleteApplication id={a.id} />
              <p className={ui.note}>
                It deletes everything they sent, for good. Nobody is emailed.
              </p>
            </Pane>
          </>
        }
      />
    </div>
  );
}
