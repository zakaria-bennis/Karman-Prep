"use client";

// ============================================================
// PdfSourceViewer — embeds the source PDF for a question's
// source_pdf + source_page via the browser's built-in PDF
// viewer (Chrome/Edge/Firefox/Safari all ship one). Uses
// /api/admin/source-pdf?file=<filename> to fetch the bytes,
// admin-gated.
//
// WHY <iframe> + #page=N AND NOT pdfjs-dist:
//   pdfjs-dist is a ~3 MB JS lib that needs a web-worker setup.
//   The OpenNext + Cloudflare Worker bundler has historically
//   been fragile with pdfjs's worker loading pattern. For an
//   admin tool used by 1-2 people, the built-in browser viewer
//   handles render + zoom + pan + page nav for free, with zero
//   bundle weight. Caveat: Chrome / Edge / Firefox honour the
//   `#page=N` URL fragment to jump to a specific page; Safari
//   ignores it (Preview-based viewer). Admins almost always
//   use Chrome, so this is acceptable.
//
// Layout: 100% width, ~600 px tall. The PDF panel itself
// scrolls so the iframe doesn't need its own scrollbars beyond
// what the browser viewer provides.
// ============================================================

import { useEffect, useState } from "react";
import { ExternalLink, FileText, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  sourcePdf: string;
  sourcePage: number | null;
}

export function PdfSourceViewer({ sourcePdf, sourcePage }: Props) {
  // The admin can step pages around the question's source_page
  // to see context. Starts at source_page (or 1 if unknown).
  const initialPage = sourcePage ?? 1;
  const [page, setPage] = useState(initialPage);
  const [loading, setLoading] = useState(true);
  const pdfUrl = `/api/admin/source-pdf?file=${encodeURIComponent(sourcePdf)}`;
  // An iframe loads an error as gladly as a file, and shows a white box. The file is asked for first, and the
  // viewer then opens it from the browser's own copy (the route lets it keep one).
  const [file, setFile] = useState<{ url: string; state: "here" | "gone" | "failed" } | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    setLoading(true);
    fetch(pdfUrl, { signal: stop.signal })
      .then(async (r) => {
        if (r.ok) await r.blob();
        setFile({ url: pdfUrl, state: r.ok ? "here" : r.status === 404 ? "gone" : "failed" });
      })
      .catch(() => !stop.signal.aborted && setFile({ url: pdfUrl, state: "failed" }));
    return () => stop.abort();
  }, [pdfUrl]);
  const state = file?.url === pdfUrl ? file.state : null;

  // The `#page=N&toolbar=1` fragment is honored by Chrome/Edge/Firefox
  // built-in PDF viewers (PDFium / Mozilla pdf.js). Safari ignores it.
  const iframeSrc = `${pdfUrl}#page=${page}&toolbar=1&zoom=page-width`;

  return (
    <div className="flex flex-col">
      {/* ── Controls bar ───────────────────────────────────── */}
      <div className="mb-2 flex items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1 text-[color:var(--mute)]">
          <FileText className="h-3 w-3" />
          <span className="font-mono text-[color:var(--ink)]">{sourcePdf}</span>
        </span>
        <span className="ml-auto inline-flex items-center gap-1">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="rounded border border-[color:var(--line)] bg-[color:var(--raised)] p-1 hover:bg-[color:var(--raised)] active:bg-[color:var(--raised)] disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-3 w-3 text-[color:var(--ink)]" />
          </button>
          <span className="min-w-[3rem] text-center font-mono text-[11px] text-[color:var(--ink)]">
            p{page}
          </span>
          <button
            onClick={() => setPage((p) => p + 1)}
            className="rounded border border-[color:var(--line)] bg-[color:var(--raised)] p-1 hover:bg-[color:var(--raised)] active:bg-[color:var(--raised)]"
            aria-label="Next page"
          >
            <ChevronRight className="h-3 w-3 text-[color:var(--ink)]" />
          </button>
          {page !== initialPage && (
            <button
              onClick={() => setPage(initialPage)}
              className="ml-1 text-[10px] text-[color:var(--mute)] hover:text-[color:var(--ink)] active:text-[color:var(--ink)]"
              title={`Jump back to the question's page (${initialPage})`}
            >
              reset
            </button>
          )}
        </span>
        <a
          href={iframeSrc}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded border border-[color:var(--line)] bg-[color:var(--raised)] px-2 py-1 text-[10px] text-[color:var(--ink)] hover:bg-[color:var(--raised)] active:bg-[color:var(--raised)]"
          title="Open in new tab"
        >
          <ExternalLink className="h-2.5 w-2.5" /> open
        </a>
      </div>

      {/* ── PDF viewer iframe ──────────────────────────────── */}
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-lg border border-[color:var(--line)] bg-[color:var(--sunk)]",
          state === "gone" || state === "failed" ? "h-40" : "h-[600px]"
        )}
      >
        {(!state || (state === "here" && loading)) && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 text-xs text-[color:var(--mute)]">
            <Loader2 className="h-3 w-3 animate-spin" /> Loading the PDF
          </div>
        )}
        {(state === "gone" || state === "failed") && (
          <div
            role="alert"
            className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-4 text-center text-sm text-[color:var(--ink)]"
          >
            <b>{state === "gone" ? "This PDF was not kept" : "The PDF did not load"}</b>
            <span>
              {state === "gone"
                ? "The question came in without its file."
                : "Close this panel and open it again."}
            </span>
          </div>
        )}
        {/* Key on `pdfUrl` (the file part) so changing question doesn't
            keep showing the previous PDF. The page is controlled via
            the URL fragment which doesn't require a full reload but
            re-mounting via the `page` key catches Safari which ignores
            fragments. */}
        {state === "here" && (
          <iframe
            key={`${pdfUrl}-p${page}`}
            src={iframeSrc}
            className="h-full w-full"
            title={`Source PDF ${sourcePdf} page ${page}`}
            onLoad={() => setLoading(false)}
          />
        )}
      </div>
    </div>
  );
}
