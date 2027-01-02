// One application to teach: the two lessons first, then the next step, the files, what they said, and his own notes.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { adminPage } from "@/lib/admin/portal/guard";
import { ASKED, type Field } from "@/lib/apply/ask";
import { rowsOf, type FileRow } from "@/lib/apply/files";
import { dateText, weekText } from "@/lib/apply/lists";
import { QUESTIONS } from "@/lib/apply/questions";
import {
  asks,
  clock,
  FILES_DAYS,
  LATE_MS,
  LESSON,
  STATUS_WORD,
  text,
  type Kind,
} from "@/lib/apply/rules";
import { cardsOf, getApplication, oldFiles, typedOf } from "@/lib/apply/store";
import { filePass } from "@/lib/apply/token";
import { timeText, zoneOr } from "@/lib/apply/when";
import { formatPrice, TEACH_THANKS } from "@/lib/marketing/offer";
import { Chip, Empty, Facts, Fold, Pane, ui, when } from "../../_portal/ui";
import { Interview, Notes } from "./Notes";
import Rounds from "./Rounds";

export const metadata: Metadata = { title: "Application | Karman admin" };
export const dynamic = "force-dynamic";

const open = (f: FileRow) => `/api/admin/applications/${filePass(f.id)}`;
/** The recording ended long after the page would have ended it, by our own clock. */
const late = (f: FileRow) =>
  f.way === "recorded" &&
  !!f.stopped_at &&
  Date.parse(f.stopped_at) - Date.parse(f.created_at) > LESSON.most * 1000 + LATE_MS;

function Lesson({ f }: { f: FileRow }) {
  const q = QUESTIONS.find((x) => x.id === f.question_id);
  return (
    <>
      <video
        src={open(f)}
        controls
        playsInline
        preload="metadata"
        aria-label={`Their ${f.kind} lesson`}
        style={{ width: "100%", maxHeight: "70vh", borderRadius: 16, background: "#000" }}
      />
      <p className={ui.note}>
        {[
          f.seconds && clock(f.seconds),
          f.way === "chosen" ? "a video from their device, not recorded here" : null,
          f.try > 1 && f.way === "recorded" ? `recording number ${f.try}` : null,
          late(f) ? "it came much later than it was begun" : null,
          f.type === "webm" ? "Safari may not play this kind: use Chrome" : null,
        ]
          .filter(Boolean)
          .join(", ")}
      </p>
      {q ? (
        <>
          <p>
            <b>Their question.</b> {[q.passage, q.question_text].filter(Boolean).join(" ")}
          </p>
          <p className={ui.note}>
            {q.answer_choices.map((c, i) => `${"ABCD"[i]}. ${c.choice_text}`).join("   ")}
          </p>
        </>
      ) : null}
    </>
  );
}

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const a = await getApplication(id);
  if (!a) notFound();
  const [rows, cards, old] = await Promise.all([
    rowsOf(id),
    cardsOf(a.email),
    a.first_name ? [] : oldFiles(id),
  ]);
  // the newest first: that is the one they sent
  const of = (k: Kind) => rows.filter((f) => f.kind === k && f.arrived_at).reverse();
  const tried = (k: Kind) => rows.filter((f) => f.kind === k && f.way === "recorded").length;
  const said = typedOf(a);
  const answers = ASKED.flatMap((x): readonly Field[] => x.fields)
    .filter((f) => asks(f, said) && !["first", "last", "email", "phone"].includes(f.k))
    .map((f) => {
      const v = said[f.k as keyof typeof said];
      const value =
        f.kind === "week"
          ? weekText((v as string[] | undefined) ?? [])
          : f.kind === "date" && v
            ? dateText(v as string)
            : text(v as string);
      return { label: f.short, value: value || "Not answered" };
    });
  const [score] = of("score");
  const [resume] = of("resume");
  const exam = a.status === "exam";
  return (
    <div className={ui.stack}>
      <Pane title={a.name}>
        <Facts
          items={[
            { label: "Stands at", value: <Chip>{STATUS_WORD[a.status]}</Chip> },
            { label: "Sent", value: a.submitted_at ? when(a.submitted_at) : "Not sent" },
            { label: "Email", value: a.email, href: `mailto:${a.email}` },
            ...(a.phone ? [{ label: "Phone", value: a.phone, href: `tel:${a.phone}` }] : []),
            ...(a.zone
              ? [
                  {
                    label: "Their time now",
                    value: timeText(new Date().toISOString(), zoneOr(a.zone), true),
                  },
                ]
              : []),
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
      {a.status === "started" ? null : (
        <Pane title="The next step">
          <Rounds
            key={`${a.status} ${a.call_held_at} ${a.exam_held_at}`}
            a={{
              id,
              status: a.status,
              times: exam ? a.exam_times : a.call_times,
              join: exam ? a.exam_join : a.call_join,
              at: exam ? a.exam_at : a.call_at,
              callHeld: !!a.call_held_at,
              examHeld: !!a.exam_held_at,
              through: !!a.through_at,
              score: a.exam_score,
              cards,
              amounts: {
                call: formatPrice(TEACH_THANKS.call),
                exam: formatPrice(TEACH_THANKS.exam),
              },
              accountOpened: !!a.account_opened_at,
            }}
          />
        </Pane>
      )}
      {a.status === "started" || a.status === "new" ? null : (
        <Pane title="For the teaching call">
          <Interview id={id} why={a.interview_why} student={a.interview_student} />
        </Pane>
      )}
      {a.files_gone_at ? (
        <Pane title="Videos and files">
          <Empty title="Deleted">
            They are deleted {FILES_DAYS} days after the decision, as the Privacy page says.
          </Empty>
        </Pane>
      ) : (
        <>
          {(["reading", "math"] as const).map((k) => {
            const [last, ...before] = of(k);
            return (
              <Pane key={k} title={k === "reading" ? "Reading lesson" : "Math lesson"}>
                {last ? (
                  <Lesson f={last} />
                ) : (
                  <Empty title="No video">
                    {old.length
                      ? "They applied with the form before this one."
                      : "Not recorded yet."}
                  </Empty>
                )}
                {tried(k) > 1 ? (
                  <p className={ui.note}>
                    They pressed Record {tried(k)} times. Each time brings another question.
                  </p>
                ) : null}
                {before.length ? (
                  <Fold title={`Earlier recordings (${before.length})`}>
                    {before.map((f) => (
                      <Lesson key={f.id} f={f} />
                    ))}
                  </Fold>
                ) : null}
              </Pane>
            );
          })}
          <Pane title="Score report and resume">
            {score ? (
              // eslint-disable-next-line @next/next/no-img-element -- private, behind the admin check
              <img
                src={open(score)}
                alt="Their SAT score report"
                style={{ maxWidth: "100%", maxHeight: "70vh", borderRadius: 16 }}
              />
            ) : null}
            <div className={ui.actions}>
              {score ? (
                <a className={ui.link} href={open(score)} target="_blank" rel="noreferrer">
                  Open the score report by itself
                </a>
              ) : null}
              {resume ? (
                <a className={ui.btn} href={open(resume)} target="_blank" rel="noreferrer">
                  Open the resume
                </a>
              ) : null}
              {old.map((f) => (
                <a key={f.name} className={ui.btn} href={f.url} target="_blank" rel="noreferrer">
                  Open the {f.name}
                </a>
              ))}
              {score || resume || old.length ? null : <Empty title="No files yet" />}
            </div>
          </Pane>
        </>
      )}
      <Pane title="What they said">
        <Facts items={answers} />
      </Pane>
      <Pane title="Your note">
        <Notes id={id} note={a.note} />
      </Pane>
    </div>
  );
}
