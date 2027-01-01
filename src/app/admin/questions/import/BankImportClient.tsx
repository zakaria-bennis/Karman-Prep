"use client";

// ============================================================
// BankImportClient — top-level CSV upload for the PDF-routine
// flow. No node/subject context: rows land with node_id = NULL
// in the bank, and an admin routes each one to a curriculum
// node later via /admin/questions/review.
//
// Reuses the parser + helpers from BulkImportPanel so the two
// import surfaces always agree on CSV semantics.
// ============================================================

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useDraft } from "@/app/admin/_portal/draft";
import { STATUS_WORD } from "@/lib/admin/question-list";
import {
  CSV_HEADERS,
  parseCsv,
  toBulkRows,
  ImportResultBanner,
  manyQuestions,
} from "@/components/admin/BulkImportPanel";
import { WbPill } from "@/components/admin/workbench";
import { bulkImportRowSchema } from "@/app/admin/schemas";
import { actionBulkImport, type BulkImportRow, type BulkImportResult } from "@/app/admin/actions";

type InputMode = "file" | "paste";

function buildBankTemplate(): string {
  return [
    CSV_HEADERS.join(","),
    [
      '"If 3x + 5 = 26, what is the value of x?"',
      '"5"',
      '"6"',
      '"7"',
      '"8"',
      "C",
      "2",
      '"Algebra"',
      '"Start by isolating the variable term."',
      '"Subtract 5 from both sides to get 3x = 21, then divide by 3 to find x = 7."',
      '"5 results from forgetting to subtract 5 first."',
      '"6 is a small arithmetic slip."',
      '"Correct — x = 7."',
      '"8 results from dividing 24 by 3 instead of 21."',
      '"Type 3x+5=26 into Desmos and read the intersection."',
      "",
      "",
      "",
      "",
      "multiple_choice",
      "",
      "algebra",
      "linear-equations-one-variable",
      "extracted",
      '"sample-pdf.pdf"',
      "47",
      '"a3b1c9d4e2f7..."',
      "ok",
      "",
      "",
    ].join(","),
  ].join("\n");
}

export default function BankImportClient() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<InputMode>("file");
  // what he pasted is there when he comes back, and its box with it
  const { words: pastedText, typed, change: setPastedText, reset } = useDraft("bank-import");
  useEffect(() => {
    if (typed) setMode("paste");
  }, [typed]);
  const [filename, setFilename] = useState<string | null>(null);
  const [preview, setPreview] = useState<BulkImportRow[] | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<BulkImportResult | null>(null);

  function parseRows(text: string, isJson: boolean): BulkImportRow[] {
    let rows: BulkImportRow[];
    if (isJson) {
      const data = JSON.parse(text);
      if (!Array.isArray(data)) throw new Error("JSON must be an array of question objects");
      rows = data as BulkImportRow[];
    } else {
      rows = toBulkRows(parseCsv(text));
    }
    if (rows.length === 0) throw new Error("No rows found");
    const missingDomain = rows.findIndex((r) => !r.domain?.trim());
    if (missingDomain >= 0) {
      throw new Error(
        `Row ${missingDomain + 2} has no domain. Every row needs one of the 8 SAT domains.`
      );
    }
    // what the import itself will refuse is said now, and where
    rows.forEach((row, i) => {
      const wrong = bulkImportRowSchema.safeParse(row).error?.issues[0]?.path.join(" ");
      if (wrong !== undefined)
        throw new Error(
          `Row ${i + (isJson ? 1 : 2)}: ${wrong || "this row"} is missing or not right.`
        );
    });
    return rows;
  }

  async function handleFile(file: File) {
    setParseError(null);
    setResult(null);
    setFilename(file.name);
    const text = await file.text();
    try {
      setPreview(parseRows(text, file.name.endsWith(".json")));
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "Parse error");
      setPreview(null);
    }
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    // Accept any single file; parser detects CSV vs JSON by extension.
    if (!/\.(csv|json|tsv|txt)$/i.test(file.name)) {
      setParseError(`Expected a .csv or .json file, got "${file.name}".`);
      return;
    }
    handleFile(file);
  }

  function handleDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (!dragActive) setDragActive(true);
  }

  function handleDragLeave(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }

  function handleParsePasted() {
    setParseError(null);
    setResult(null);
    setFilename(null);
    const text = pastedText.trim();
    if (!text) {
      setParseError("Paste the questions first.");
      setPreview(null);
      return;
    }
    try {
      const isJson = text.startsWith("[") || text.startsWith("{");
      setPreview(parseRows(text, isJson));
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "Parse error");
      setPreview(null);
    }
  }

  async function handleConfirm() {
    if (!preview) return;
    setImporting(true);
    try {
      const r = await actionBulkImport(null, null, preview);
      setResult(r);
      setPreview(null);
      reset();
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error(err);
      setParseError("That did not go through. Try again.");
    } finally {
      setImporting(false);
    }
  }

  function handleDownloadTemplate() {
    const blob = new Blob([buildBankTemplate()], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "routine-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  // Counts in the parsed preview, for at-a-glance triage.
  const flagged = preview?.filter((r) => r.import_status === "needs_review").length ?? 0;
  const breakdown =
    preview && `${manyQuestions(preview.length)}, ${flagged ? flagged : "none"} flagged`;

  return (
    <section className="wb-section" aria-labelledby="bank-import-title">
      <div className="wb-head" style={{ marginBottom: 12 }}>
        <div>
          <h2 id="bank-import-title" style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>
            Questions from a file
          </h2>
          <p className="wb-note" style={{ marginTop: 4, maxWidth: "70ch" }}>
            Choose a CSV or JSON file of questions. They go into the bank, and no student gets them
            until they are published, whether they have a skill and a lesson or not. Pick lessons
            and check flagged ones on <Link href="/admin/questions/review">the review page</Link>.
          </p>
        </div>
        <button type="button" className="wb-btn" onClick={handleDownloadTemplate}>
          CSV template
        </button>
      </div>

      {/* Mode toggle: file vs paste */}
      <div className="wb-tabs" role="group" aria-label="Input" style={{ marginBottom: 12 }}>
        <ModeTab active={mode === "file"} onClick={() => setMode("file")} label="Choose file" />
        <ModeTab active={mode === "paste"} onClick={() => setMode("paste")} label="Paste CSV" />
      </div>

      {mode === "file" ? (
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.json"
            hidden
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
          <div
            role="button"
            tabIndex={0}
            aria-label="Choose or drop a CSV or JSON file"
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={handleDragOver}
            onDragEnter={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className="wb-empty"
            style={{
              cursor: "pointer",
              borderColor: dragActive ? "var(--accent)" : filename ? "var(--good)" : undefined,
              borderWidth: 2,
            }}
          >
            {filename ? (
              <>
                <b style={{ color: "var(--good)" }}>{filename}</b>
                Drop a different file or click to replace
                {breakdown && <> · {breakdown}</>}
              </>
            ) : (
              <>
                <b>{dragActive ? "Drop the CSV to upload" : "Drag and drop a CSV here"}</b>
                Or click to choose a file (.csv or .json)
              </>
            )}
          </div>
        </div>
      ) : (
        <div>
          <label className="wb-field">
            <span>CSV or JSON</span>
            <textarea
              className="wb-textarea"
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Header row first, then data rows. Or a JSON array of question objects."
              style={{
                minHeight: "12rem",
                maxHeight: "24rem",
                fontFamily: "var(--font-mono, monospace)",
              }}
            />
          </label>
          <div className="wb-toolbar" style={{ marginTop: 8 }}>
            <button type="button" className="wb-btn" onClick={handleParsePasted}>
              Parse pasted CSV
            </button>
            {pastedText && (
              <button
                type="button"
                className="wb-btn"
                onClick={() => {
                  reset();
                  setPreview(null);
                  setParseError(null);
                }}
              >
                Clear
              </button>
            )}
            {breakdown && <span className="wb-note">{breakdown}</span>}
          </div>
        </div>
      )}

      {parseError && (
        <p role="alert" className="wb-alert" style={{ marginTop: 12 }}>
          {parseError}
        </p>
      )}

      {result && <ImportResultBanner result={result} />}

      {preview && (
        <div style={{ marginTop: 16, display: "grid", gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: "0.9rem", fontWeight: 600 }}>
            Preview: {manyQuestions(preview.length)}
          </h3>
          <div className="wb-table-wrap" style={{ maxHeight: "28rem", overflowY: "auto" }}>
            <table className="wb-table">
              <caption className="sr-only">Rows to import</caption>
              <thead>
                <tr>
                  <th scope="col">Question</th>
                  <th scope="col">Domain</th>
                  <th scope="col">Skill</th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    Difficulty
                  </th>
                  <th scope="col">Source</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((r, i) => (
                  <tr key={i}>
                    <td data-label="Question">
                      <span style={{ minWidth: 0, overflowWrap: "anywhere", textAlign: "left" }}>
                        {r.question_text}
                      </span>
                    </td>
                    <td data-label="Domain">{r.domain}</td>
                    <td data-label="Skill">{r.concept_slug ?? "No skill"}</td>
                    <td data-label="Difficulty" data-num="">
                      {r.difficulty}
                    </td>
                    <td data-label="Source">
                      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                        {r.source_pdf
                          ? `${r.source_pdf}${r.source_page ? `:${r.source_page}` : ""}`
                          : "No file"}
                      </span>
                    </td>
                    <td data-label="Status">
                      <WbPill tone={r.import_status === "needs_review" ? "warn" : "ok"}>
                        {STATUS_WORD[r.import_status ?? "ok"]}
                      </WbPill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="wb-toolbar" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="wb-btn"
              onClick={() => {
                setPreview(null);
                setFilename(null);
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              className="wb-btn"
              data-variant="primary"
              onClick={handleConfirm}
              disabled={importing}
            >
              {importing ? "Importing…" : `Import ${manyQuestions(preview.length)}`}
            </button>
          </div>
        </div>
      )}

      <p className="wb-note" style={{ marginTop: 16 }}>
        You can bring in the same file again. Questions already here are skipped.
      </p>
    </section>
  );
}

function ModeTab({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      className="wb-tab"
      aria-pressed={active}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
    >
      {label}
    </button>
  );
}
