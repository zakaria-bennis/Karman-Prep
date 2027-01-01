"use client";

// The score report upload (founder, 2026-11-28): drop the College Board PDF or pick it, and it is sent
// to /api/score-report, kept privately and checked on the server. The student sees only "Received."
// and the scores that were read, which they can correct until a person at Karman
// has checked them; never the verdict or the reasons behind it.
// Used on the seat's own page (RegistrationFlight, with the seat's link) and in the portal (Entry,
// Settings). Words: lib/score-reports/copy.ts. Styles: upload.module.css, frosted glass on glass.
import { useState, useTransition } from "react";
import { centralDay } from "@/lib/dates/test-day";
import { actionCorrectReport } from "@/lib/score-reports/actions";
import { SCORE_REPORT } from "@/lib/score-reports/copy";
import type { ReportForStudent, ReportKind } from "@/lib/score-reports/rules";
import styles from "./upload.module.css";

const W = SCORE_REPORT.upload;
const MAX = 10 * 1024 * 1024;

/** Fills {your} and {you}: "your" and "you" when the student is reading, else the student's name. */
export function fillFor(name: string | null) {
  return (t: string) =>
    name
      ? t.replaceAll("{your}", `${name}'s`).replaceAll("{you}", name)
      : t
          .replaceAll("{your}", "your")
          .replaceAll("{you} takes", "you take")
          .replaceAll("{you} starts", "you start")
          .replaceAll("{you}", "you")
          .replace(/(^|[.?!] )([a-z])/g, (_, gap: string, c: string) => gap + c.toUpperCase());
}

/** "October 4, 2026" from "2026-10-04". */
export const longDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

type Phase = "idle" | "sending" | "done";

export default function ScoreReportUpload({
  kind,
  seat,
  name = null,
  report: first = null,
  typing = false,
  onReceived,
}: {
  kind: ReportKind;
  /** The seat's link, on the seat's own page; left out in the portal (the signed-in student). */
  seat?: string;
  /** The student's first name when someone else is reading (a parent); null for the student. */
  name?: string | null;
  /** A report already uploaded, to show as received. */
  report?: ReportForStudent | null;
  /** Opens the boxes of that report, for one whose scores were not read. */
  typing?: boolean;
  onReceived?: (report: ReportForStudent) => void;
}) {
  const fill = fillFor(name);
  const [phase, setPhase] = useState<Phase>(first ? "done" : "idle");
  const [report, setReport] = useState<ReportForStudent | null>(first);
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState("");
  const [fixing, setFixing] = useState(typing);
  const [saving, save] = useTransition();

  const send = async (file: File | undefined) => {
    if (!file || phase === "sending") return;
    setProblem("");
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name))
      return setProblem(W.errors.type);
    if (file.size > MAX) return setProblem(W.errors.size);
    setPhase("sending");
    const body = new FormData();
    body.set("file", file);
    body.set("kind", kind);
    if (seat) body.set("seat", seat);
    try {
      const res = await fetch("/api/score-report", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as {
        report?: ReportForStudent;
        error?: string;
      };
      if (!res.ok || !data.report) {
        setPhase("idle");
        return setProblem(data.error ?? W.errors.server);
      }
      setReport(data.report);
      setPhase("done");
      // nothing read: the boxes open, so the scores can be typed in
      setFixing(data.report.total === null);
      onReceived?.(data.report);
    } catch {
      setPhase("idle");
      setProblem(W.errors.server);
    }
  };

  if (phase === "done" && report)
    return (
      <div className={styles.done} role="status">
        <p className={styles.received}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12.5l4.2 4.2L19 7" />
          </svg>
          {W.received}
        </p>
        {report.total !== null && !fixing ? (
          <>
            <p className={styles.score}>
              {(report.readingWriting !== null && report.math !== null ? W.read : W.readTotal)
                .replace("{total}", String(report.total))
                .replace("{rw}", String(report.readingWriting))
                .replace("{math}", String(report.math))}
              {report.testDate ? ` ${W.date.replace("{date}", longDay(report.testDate))}` : null}
            </p>
            {report.locked ? null : (
              <button type="button" className={styles.quiet} onClick={() => setFixing(true)}>
                {W.fix}
              </button>
            )}
          </>
        ) : null}
        {report.locked ? <p className={styles.hint}>{W.locked}</p> : null}
        {fixing && !report.locked ? (
          <Fix
            report={report}
            saving={saving}
            onSave={(next) =>
              save(async () => {
                setProblem("");
                const res = await actionCorrectReport({ ...next, id: report.id, seat });
                if (!res.ok) return setProblem(res.error);
                setReport(res.report);
                setFixing(false);
                onReceived?.(res.report);
              })
            }
          />
        ) : null}
        {problem ? (
          <p className={styles.problem} role="alert">
            {problem}
          </p>
        ) : null}
      </div>
    );

  return (
    <div className={styles.wrap}>
      <label
        className={styles.drop}
        data-over={over || undefined}
        data-busy={phase === "sending" || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void send(e.dataTransfer.files[0]);
        }}
      >
        <input
          type="file"
          accept="application/pdf,.pdf"
          className={styles.file}
          disabled={phase === "sending"}
          onChange={(e) => {
            void send(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <svg className={styles.doc} viewBox="0 0 40 48" aria-hidden="true">
          <path d="M8 3h17l9 9v31a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
          <path d="M25 3v9h9" />
          <path className={styles.arrow} d="M20 36V21m-6 6l6-6 6 6" />
        </svg>
        {phase === "sending" ? (
          <span className={styles.busy} aria-live="polite">
            <span className={styles.spin} aria-hidden="true" />
            {W.reading}
          </span>
        ) : (
          <>
            <span className={styles.big}>{W.drop}</span>
            <span className={styles.pick}>{W.pick}</span>
          </>
        )}
      </label>
      <p className={styles.hint}>{fill(W.hint)}</p>
      {problem ? (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      ) : null}
    </div>
  );
}

/** The scores typed in by hand: total, the two sections, the test date. */
function Fix({
  report,
  saving,
  onSave,
}: {
  report: ReportForStudent;
  saving: boolean;
  onSave: (c: { total: number; readingWriting: number; math: number; testDate: string }) => void;
}) {
  const [rw, setRw] = useState(report.readingWriting ? String(report.readingWriting) : "");
  const [math, setMath] = useState(report.math ? String(report.math) : "");
  const [date, setDate] = useState(report.testDate ?? "");
  const [bad, setBad] = useState("");
  const total = Number(rw) + Number(math);
  const ok = (n: string) =>
    /^\d{3}$/.test(n) && Number(n) >= 200 && Number(n) <= 800 && Number(n) % 10 === 0;
  return (
    <form
      className={styles.fix}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok(rw) || !ok(math) || !/^\d{4}-\d{2}-\d{2}$/.test(date))
          return setBad(W.errors.fields);
        setBad("");
        onSave({ total, readingWriting: Number(rw), math: Number(math), testDate: date });
      }}
    >
      <label>
        <span>{W.fields.rw}</span>
        <input
          inputMode="numeric"
          maxLength={3}
          value={rw}
          onChange={(e) => setRw(e.target.value.replace(/\D/g, ""))}
        />
      </label>
      <label>
        <span>{W.fields.math}</span>
        <input
          inputMode="numeric"
          maxLength={3}
          value={math}
          onChange={(e) => setMath(e.target.value.replace(/\D/g, ""))}
        />
      </label>
      <p className={styles.sum}>
        <span>{W.fields.total}</span>
        <b className="num">{ok(rw) && ok(math) ? total : "–"}</b>
      </p>
      <label>
        <span>{W.fields.date}</span>
        <input
          type="date"
          max={centralDay()}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      {bad ? (
        <p className={styles.problem} role="alert">
          {bad}
        </p>
      ) : null}
      <button type="submit" className={styles.pick} disabled={saving}>
        {saving ? W.saving : W.save}
      </button>
    </form>
  );
}
