"use client";

// ============================================================
// TextbookEditor — markdown editor + live KaTeX preview.
// ============================================================

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { Save, Eye, Edit3, Info, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import TextbookContent from "@/components/learn/TextbookContent";
import { actionSaveTextbook } from "@/app/admin/actions";
import { useUnsaved } from "@/app/admin/_portal/unsaved";

interface Props {
  nodeId: string;
  initial: string;
}

export default function TextbookEditor({ nodeId, initial }: Props) {
  const [markdown, setMarkdown] = useState(initial);
  // what is stored, as far as this window knows: a save is measured against it, and sends it along
  const [stored, setStored] = useState(initial);
  const saved = markdown === stored;
  useUnsaved(!saved);
  // a failure says so with the admin portal's failure line (_portal/client.tsx useAction)
  const [failed, setFailed] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [pasteUploading, setPasteUploading] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [pastedThisSession, setPastedThisSession] = useState<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  /** Insert text at the textarea's current selection, replacing any
   *  selected range. Restores focus + caret to the position right
   *  after the inserted text. */
  function insertAtCursor(insert: string) {
    const ta = textareaRef.current;
    if (!ta) {
      setMarkdown((prev) => prev + insert);
      return;
    }
    const start = ta.selectionStart ?? markdown.length;
    const end = ta.selectionEnd ?? markdown.length;
    const next = markdown.slice(0, start) + insert + markdown.slice(end);
    setMarkdown(next);
    // Restore caret on next tick.
    requestAnimationFrame(() => {
      ta.focus();
      const caret = start + insert.length;
      ta.setSelectionRange(caret, caret);
    });
  }

  /** When the user pastes one or more clipboard images (Cmd+V from a
   *  screenshot, Snipping Tool, etc.), upload each to R2, inject markdown
   *  at cursor, and append to the session thumbnail strip. Falls through
   *  to default paste behavior for plain-text pastes. */
  async function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageItems = items.filter((it) => it.type.startsWith("image/"));
    if (imageItems.length === 0) return; // not an image — let default paste happen

    e.preventDefault();
    setPasteError(null);
    setPasteUploading(true);

    try {
      const uploadedUrls: string[] = [];
      for (const item of imageItems) {
        const file = item.getAsFile();
        if (!file) continue;
        const fd = new FormData();
        fd.append("nodeId", nodeId);
        fd.append("image", file, file.name || `pasted-${Date.now()}.png`);
        const res = await fetch("/api/admin/upload-textbook-image", {
          method: "POST",
          body: fd,
        });
        const json = (await res.json().catch(() => ({}))) as {
          publicUrl?: string;
          error?: string;
        };
        if (!res.ok || !json.publicUrl) {
          throw new Error(json.error ?? `Upload failed (${res.status})`);
        }
        uploadedUrls.push(json.publicUrl);
      }
      if (uploadedUrls.length === 0) return;
      // Drop the markdown image(s) at cursor in one go. Surrounding
      // newlines so each sits on its own paragraph.
      const md = uploadedUrls.map((u) => `\n\n![Pasted image](${u})\n\n`).join("");
      insertAtCursor(md);
      setPastedThisSession((prev) => [...prev, ...uploadedUrls]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      console.error("[textbook] paste-image upload failed:", msg);
      setPasteError(msg);
    } finally {
      setPasteUploading(false);
    }
  }

  function handleSave() {
    startTransition(async () => {
      setFailed(null);
      try {
        const r = await actionSaveTextbook(nodeId, markdown, stored);
        // words typed while it went are still to be saved
        if (r.ok) setStored(markdown);
        else setFailed(r.error);
      } catch (err) {
        console.error(err);
        setFailed("That did not go through. Try again.");
      }
    });
  }

  return (
    <div>
      {failed && (
        <p className="wb-alert mb-4" role="alert">
          {failed}
        </p>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[color:var(--ink)]">Textbook page</h2>
          <p className="mt-0.5 text-xs text-[color:var(--mute)]">
            Write math as{" "}
            <code className="rounded bg-[color:var(--raised)] px-1 py-0.5 text-[color:var(--ink)]">
              $…$
            </code>{" "}
            in a line, or as{" "}
            <code className="rounded bg-[color:var(--raised)] px-1 py-0.5 text-[color:var(--ink)]">
              $$…$$
            </code>{" "}
            on a line of its own.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Mobile view toggle */}
          <div className="flex overflow-hidden rounded-lg border border-[color:var(--line)] bg-[color:var(--card)] text-xs md:hidden">
            <button
              onClick={() => setMobileView("edit")}
              className={cn(
                "flex items-center gap-1 px-3 py-1.5 font-semibold",
                mobileView === "edit"
                  ? "bg-[color:var(--raised)] text-[color:var(--ink)]"
                  : "text-[color:var(--mute)]"
              )}
            >
              <Edit3 className="h-3 w-3" /> Edit
            </button>
            <button
              onClick={() => setMobileView("preview")}
              className={cn(
                "flex items-center gap-1 px-3 py-1.5 font-semibold",
                mobileView === "preview"
                  ? "bg-[color:var(--raised)] text-[color:var(--ink)]"
                  : "text-[color:var(--mute)]"
              )}
            >
              <Eye className="h-3 w-3" /> Preview
            </button>
          </div>
          <button
            onClick={handleSave}
            disabled={saved || pending}
            className="wb-btn"
            data-variant={saved ? undefined : "primary"}
          >
            <Save className="h-3.5 w-3.5" />
            {pending ? "Saving…" : saved ? "Saved" : "Save"}
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Editor pane */}
        <div className={cn("md:block", mobileView === "edit" ? "block" : "hidden")}>
          <Header icon={Edit3} label="Markdown" />
          <textarea
            ref={textareaRef}
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            onPaste={handlePaste}
            rows={30}
            className="w-full resize-none rounded-lg border border-[color:var(--line)] bg-[color:var(--card)] px-4 py-3 font-mono text-[13px] leading-relaxed text-[color:var(--ink)] focus:border-[color-mix(in_srgb,var(--accent)_40%,transparent)] focus:outline-none"
            style={{ minHeight: "32rem" }}
            aria-label="Textbook text"
            placeholder="# Section heading

Plain paragraph text. **Bold**, *italic*, `code`.

- bullet
- bullet

1. numbered
2. numbered

Inline math: $x^2 + 3x = 10$

Block math:
$$\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$

Paste a screenshot anywhere here,
and it goes in where the cursor is."
          />
          <div className="mt-2 flex items-center gap-1 text-[11px] text-[color:var(--mute)]">
            <Info className="h-3 w-3 shrink-0" />
            <span>
              In math, type two backslashes:{" "}
              <code className="mx-1 rounded bg-[color:var(--raised)] px-1 text-[color:var(--mute)]">
                \\frac
              </code>{" "}
              not{" "}
              <code className="mx-1 rounded bg-[color:var(--raised)] px-1 text-[color:var(--mute)]">
                \frac
              </code>
              . Paste a picture to put it in.
            </span>
          </div>
          {pasteUploading && (
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[color:var(--accent-text)]">
              <Loader2 className="h-3 w-3 animate-spin" />
              Uploading pasted image…
            </div>
          )}
          {pasteError && (
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[color:var(--late)]">
              <Info className="h-3 w-3 shrink-0" />
              The picture did not go in. {pasteError}
            </div>
          )}
          {pastedThisSession.length > 0 && (
            <div className="mt-3">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[color:var(--mute)]">
                Pasted this session ({pastedThisSession.length}). Press one to put it in again
              </div>
              <div className="flex flex-wrap gap-2">
                {pastedThisSession.map((url, i) => (
                  <button
                    key={`${url}-${i}`}
                    type="button"
                    onClick={() => insertAtCursor(`\n\n![Pasted image](${url})\n\n`)}
                    title="Put this picture in again, where the cursor is"
                    className="overflow-hidden rounded border border-[color:var(--line)] bg-[color:var(--card)] transition-colors hover:border-[color-mix(in_srgb,var(--accent)_40%,transparent)] active:border-[color-mix(in_srgb,var(--accent)_40%,transparent)]"
                  >
                    <Image
                      src={url}
                      alt={`Pasted image ${i + 1}`}
                      width={128}
                      height={64}
                      className="block h-16 w-auto"
                      style={{ height: 64, width: "auto" }}
                      unoptimized
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Live preview pane */}
        <div className={cn("md:block", mobileView === "preview" ? "block" : "hidden")}>
          <Header icon={Eye} label="Live preview" />
          <div
            className="overflow-y-auto rounded-lg border border-[color:var(--line)] bg-[color:var(--card)] px-6 py-6 text-[color:var(--ink)]"
            style={{ minHeight: "32rem", maxHeight: "60rem" }}
          >
            {markdown.trim().length === 0 ? (
              <p className="text-sm italic text-[color:var(--mute)]">
                Preview appears here as you type.
              </p>
            ) : (
              <TextbookContent markdown={markdown} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Header({
  icon: Icon,
  label,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[color:var(--mute)]">
      <Icon className="h-3 w-3" />
      {label}
    </div>
  );
}
