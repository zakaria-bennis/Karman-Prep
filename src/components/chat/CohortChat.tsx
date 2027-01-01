"use client";

// ============================================================
// CohortChat — student cohort-channel chat experience.
//
// Loaded by /dashboard/student?page=chat page after the page
// resolves the student's active cohort_chat channel id and
// passes it in as a prop. Only rendered for self-bookable
// students who actually have a cohort (private/elite tutors
// can be added later if they're in cohorts too).
//
// Features:
//   · Paginated message list (30 per page, infinite-scroll up)
//   · Send text + optional image attachments
//   · Anonymous-toggle (Posting as ... preview)
//   · Live updates via Supabase Realtime on chat_messages
//   · Rejected messages render rejection_message in muted italic
//   · Pinned messages float to the top of the list
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Image as ImageIcon, Send, Pin, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { PHOTO_ERROR, preparePhoto } from "@/lib/chat/photo";
import { glide } from "@/lib/painting/motion";

interface Props {
  /** chat_channels.id — UUID, NOT the Slack channel id. */
  channelId: string;
  /** Friendly name shown at the top of the panel. */
  channelDisplayName: string;
  /** Current user's first name + last initial preview, server-rendered. */
  postingAsPreview: string;
  /** Which kind of message to send. Defaults to cohort chat; pass
   *  "qa_question" to power the Q&A board with the same UI. */
  messageType?: "cohort_message" | "qa_question";
  /** Subtitle shown under the channel name in the header — defaults
   *  to "Cohort chat". For Q&A pass "Q&A board". */
  subtitle?: string;
  /** Placeholder copy in the input box — overrides the default
   *  "Posting as ..." line. Useful for Q&A: "Ask a question…". */
  inputPlaceholder?: string;
}

interface Message {
  id: string;
  channel_id: string;
  message_type: "cohort_message" | "qa_question" | "qa_answer";
  parent_message_id: string | null;
  display_name: string;
  real_name?: string;
  content: string | null;
  media_urls: string[];
  is_anonymous: boolean;
  is_pinned: boolean;
  is_highlighted: boolean;
  is_self: boolean;
  moderation_status: "pending" | "approved" | "flagged" | "rejected";
  rejection_message: string | null;
  created_at: string;
  ai_flagged: boolean;
}

const PAGE_SIZE = 30;

function formatTime(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(d)
    : new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(d);
}

export function CohortChat({
  channelId,
  channelDisplayName,
  postingAsPreview,
  messageType = "cohort_message",
  subtitle = "Cohort chat",
  inputPlaceholder,
}: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [oldestLoaded, setOldestLoaded] = useState<string | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [draft, setDraft] = useState("");
  const [pendingImages, setPendingImages] = useState<{ url: string; preview: string }[]>([]);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ─── Initial fetch ─────────────────────────────────────────
  const loadPage = useCallback(
    async (before?: string) => {
      const params = new URLSearchParams({ channelId, limit: String(PAGE_SIZE) });
      if (before) params.set("before", before);
      const res = await fetch(`/api/chat/messages?${params.toString()}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error ?? `Load failed (${res.status})`);
      }
      const json = (await res.json()) as { messages: Message[]; nextBefore: string | null };
      return json;
    },
    [channelId]
  );

  useEffect(() => {
    let cancelled = false;
    setLoadingInitial(true);
    loadPage()
      .then((page) => {
        if (cancelled) return;
        // Server returns DESC; reverse to render oldest-first.
        const ordered = [...page.messages].reverse();
        setMessages(ordered);
        setOldestLoaded(page.nextBefore);
        setHasMore(page.nextBefore != null);
      })
      .catch((err) => console.error("[CohortChat] load failed:", err))
      .finally(() => {
        if (!cancelled) setLoadingInitial(false);
        // Scroll to bottom on first load
        requestAnimationFrame(() => {
          scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
        });
      });
    return () => {
      cancelled = true;
    };
  }, [loadPage]);

  // ─── Load more on scroll up ─────────────────────────────────
  async function loadOlder() {
    if (!oldestLoaded || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await loadPage(oldestLoaded);
      const ordered = [...page.messages].reverse();
      setMessages((prev) => [...ordered, ...prev]);
      setOldestLoaded(page.nextBefore);
      setHasMore(page.nextBefore != null);
    } catch (err) {
      console.error("[CohortChat] load older failed:", err);
    } finally {
      setLoadingMore(false);
    }
  }

  // ─── Realtime subscription ─────────────────────────────────
  useEffect(() => {
    const channel = supabase
      .channel(`chat-messages-${channelId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chat_messages",
          filter: `channel_id=eq.${channelId}`,
        },
        async () => {
          // Refetch the most recent page on any insert. Cheap; chat
          // channels are low-throughput. Avoids race between the API
          // route and the realtime event delivering before the row commits.
          try {
            const page = await loadPage();
            const ordered = [...page.messages].reverse();
            setMessages(ordered);
            requestAnimationFrame(() => {
              scrollRef.current?.scrollTo({
                top: scrollRef.current.scrollHeight,
                behavior: glide(),
              });
            });
          } catch (err) {
            console.error("[CohortChat] realtime refetch failed:", err);
          }
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [channelId, loadPage]);

  // ─── Send ──────────────────────────────────────────────────
  async function handleSend() {
    const trimmed = draft.trim();
    if (!trimmed && pendingImages.length === 0) return;
    setSending(true);
    setSendError(null);
    try {
      const res = await fetch("/api/chat/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelId,
          content: trimmed,
          mediaUrls: pendingImages.map((p) => p.url),
          isAnonymous,
          messageType,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        message?: Message | string;
        error?: string;
        rejected?: boolean;
      };
      if (!res.ok) {
        // Rejected payloads put the user-facing copy in `message`
        // (the moderation pipeline's rejection_message). Plain
        // errors put it in `error`. Fall back to a friendly line.
        const rejectionCopy =
          body.rejected && typeof body.message === "string" ? body.message : null;
        setSendError(
          rejectionCopy ??
            body.error ??
            "This message breaches Karman's terms of use and was not sent."
        );
        return;
      }
      setDraft("");
      setPendingImages([]);
      // Realtime may not be enabled (depends on supabase_realtime
      // publication membership) — refetch the latest page so the
      // sent message appears immediately for the sender either way.
      try {
        const page = await loadPage();
        const ordered = [...page.messages].reverse();
        setMessages(ordered);
      } catch (err) {
        console.error("[CohortChat] post-send refetch failed:", err);
      }
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: glide() });
      });
    } catch (err) {
      setSendError((err as Error).message ?? "Network error");
    } finally {
      setSending(false);
    }
  }

  // ─── Upload ────────────────────────────────────────────────
  async function handleFile(files: FileList | null) {
    if (!files || files.length === 0) return;
    setImageError(null);
    // an iPhone's HEIC, or a very large photo, is redrawn as a JPEG first, here on the device
    let file: File;
    try {
      file = await preparePhoto(files[0]);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : PHOTO_ERROR);
      return;
    }
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await fetch("/api/chat/upload", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !body.url) {
        setImageError(body.error ?? `Upload failed (${res.status})`);
        return;
      }
      setPendingImages((prev) => [...prev, { url: body.url!, preview: URL.createObjectURL(file) }]);
    } catch (err) {
      setImageError((err as Error).message ?? "Upload network error");
    }
  }

  function removePendingImage(idx: number) {
    setPendingImages((prev) => prev.filter((_, i) => i !== idx));
  }

  // ─── Render ─────────────────────────────────────────────────
  // Pinned messages first, then chronological.
  const orderedMessages = useMemo(() => {
    const pinned = messages.filter((m) => m.is_pinned);
    const rest = messages.filter((m) => !m.is_pinned);
    return [...pinned, ...rest];
  }, [messages]);

  return (
    <div className="relative flex h-full max-h-[calc(100vh-9rem)] flex-col overflow-hidden rounded-2xl border border-ivory/10 bg-surface/[0.04] backdrop-blur-md">
      {/* Faint cloud-aura background — radial blue glow in the
          center of the scroll surface. Pointer-events none so it
          never intercepts clicks. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            "radial-gradient(60% 50% at 50% 30%, rgba(59,130,246,0.10) 0%, rgba(99,102,241,0.05) 35%, transparent 70%)",
        }}
      />

      {/* Header */}
      <header className="relative border-b border-ivory/10 px-5 py-3">
        <h3 className="text-sm font-bold text-ivory">{channelDisplayName}</h3>
        <p className="text-[11px] text-taupe">{subtitle}</p>
      </header>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="relative flex-1 space-y-2.5 overflow-y-auto px-4 py-4"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop < 50 && hasMore && !loadingMore) {
            loadOlder();
          }
        }}
      >
        {loadingInitial ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-taupe">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading…
          </div>
        ) : orderedMessages.length === 0 ? (
          <p className="py-8 text-center text-sm text-taupe">
            No messages yet. Start the conversation.
          </p>
        ) : (
          <>
            {hasMore && !loadingMore && (
              <button
                onClick={loadOlder}
                className="mx-auto mb-2 block text-xs text-info-bright hover:text-info-bright active:text-info-bright"
              >
                Load older
              </button>
            )}
            {loadingMore && (
              <div className="flex justify-center py-2 text-xs text-taupe">
                <Loader2 className="h-3 w-3 animate-spin" />
              </div>
            )}
            {orderedMessages.map((m) => (
              <MessageBubble key={m.id} message={m} />
            ))}
          </>
        )}
      </div>

      {/* Input */}
      <div className="relative space-y-2 border-t border-ivory/10 bg-surface/[0.02] px-4 py-3">
        {pendingImages.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {pendingImages.map((img, idx) => (
              <div key={idx} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.preview}
                  alt=""
                  className="h-16 w-16 rounded-md border border-ivory/15 object-cover"
                />
                <button
                  onClick={() => removePendingImage(idx)}
                  className="absolute -right-1 -top-1 rounded-full bg-error p-0.5 text-ivory"
                  aria-label="Remove image"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
        {sendError && <p className="text-xs text-error-bright">{sendError}</p>}
        {imageError && <p className="text-xs text-error-bright">{imageError}</p>}
        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={
              inputPlaceholder ??
              (isAnonymous ? "Post anonymously…" : `Posting as ${postingAsPreview}…`)
            }
            rows={1}
            disabled={sending}
            className="flex-1 resize-none rounded-xl border border-ivory/10 bg-surface/[0.06] px-3 py-2 text-sm text-ivory placeholder:text-taupe focus:border-info/60 focus:bg-surface/[0.08] focus:outline-none disabled:opacity-50"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFile(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={sending}
            aria-label="Attach image"
            className="rounded-xl p-2 text-taupe hover:bg-surface/[0.06] hover:text-ivory active:bg-surface/[0.06] active:text-ivory disabled:opacity-50"
          >
            <ImageIcon className="w-4.5 h-4.5" />
          </button>
          <button
            type="button"
            onClick={handleSend}
            disabled={sending || (!draft.trim() && pendingImages.length === 0)}
            className="rounded-xl bg-gradient-to-br from-info to-gold px-3.5 py-2 text-sm font-semibold text-ivory shadow-[0_4px_14px_rgba(59,130,246,0.35)] hover:from-info hover:to-gold active:from-info active:to-gold disabled:opacity-50 disabled:shadow-none"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-taupe">
          <input
            type="checkbox"
            checked={isAnonymous}
            onChange={(e) => setIsAnonymous(e.target.checked)}
            className="rounded border-ivory/20 bg-surface/5"
          />
          Post anonymously {isAnonymous ? "(shown as Anonymous)" : `(shown as ${postingAsPreview})`}
        </label>
      </div>
    </div>
  );
}

// Karman "cloud chat" bubble. Self messages right-aligned in a
// blue→indigo gradient that matches the site's CTA family.
// Others' messages left-aligned in the same glass-card surface
// used across the dashboard (white/[0.06] + border white/10 +
// backdrop-blur). Rejected messages render in amber regardless
// of side. iMessage's pinched-corner trick is preserved so the
// shape still reads as "chat" and not "card."
function MessageBubble({ message }: { message: Message }) {
  const rejected = message.moderation_status === "rejected";
  const flagged = message.moderation_status === "flagged";
  const self = message.is_self;
  // Recipients on a flagged message have null content (server-side
  // mask); render a placeholder rather than an empty bubble.
  const flaggedForOthers = flagged && !self;

  const bubbleColor = rejected
    ? "bg-warning/15 text-warning-bright border border-warning/30"
    : flaggedForOthers
      ? "bg-warning/10 text-warning-bright/90 border border-warning/20"
      : self
        ? "bg-gradient-to-br from-info to-gold text-ivory"
        : "bg-surface/[0.06] text-ivory border border-ivory/10 backdrop-blur-sm";

  const bubbleShape = self ? "rounded-2xl rounded-br-md" : "rounded-2xl rounded-bl-md";

  // Self bubbles get a soft blue-tinted glow so they feel "lit" —
  // matches the cloud-aura aesthetic on the landing page.
  const bubbleShadow =
    !rejected && self ? "shadow-[0_6px_20px_-6px_rgba(59,130,246,0.45)]" : "shadow-sm";

  return (
    <div className={["flex w-full", self ? "justify-end" : "justify-start"].join(" ")}>
      <div className={["flex max-w-[78%] flex-col", self ? "items-end" : "items-start"].join(" ")}>
        {/* Sender name above bubble — only for OTHER people's
            messages, like iMessage in a group chat. */}
        {!self && (
          <div className="mb-0.5 flex items-center gap-1.5 px-2 text-[11px]">
            <span className="font-semibold text-ivory">{message.display_name}</span>
            {message.real_name && message.real_name !== message.display_name && (
              <span className="text-taupe">({message.real_name})</span>
            )}
            {message.is_pinned && <Pin className="h-3 w-3 text-info-bright" aria-label="Pinned" />}
          </div>
        )}

        <div
          className={[
            "relative px-3.5 py-2",
            bubbleColor,
            bubbleShape,
            bubbleShadow,
            message.is_pinned ? "ring-1 ring-info/40" : "",
          ].join(" ")}
        >
          {/* Subtle inner highlight on self bubbles — top-edge
              white-tint that gives the gradient a "lit from above"
              feel without obscuring the text. */}
          {!rejected && self && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-2xl rounded-br-md opacity-40"
              style={{
                background:
                  "linear-gradient(to bottom, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 35%)",
              }}
            />
          )}

          {rejected ? (
            <p className="relative text-xs italic">
              {message.rejection_message ?? "Message removed."}
            </p>
          ) : flaggedForOthers ? (
            <p className="relative text-xs italic">
              This message was automatically flagged and is pending admin review.
            </p>
          ) : (
            <div className="relative">
              {flagged && self ? (
                <p className="mb-1 text-[11px] uppercase tracking-wide text-warning-bright/80">
                  Pending admin review — only you can see this
                </p>
              ) : null}
              {message.content && (
                <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">
                  {message.content}
                </p>
              )}
              {message.media_urls.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {message.media_urls.map((url, i) => (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img key={i} src={url} alt="" className="max-h-64 max-w-xs rounded-lg" />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Timestamp under bubble — small, muted, side-aligned. */}
        <div
          className={[
            "mt-0.5 flex items-center gap-1 px-2 text-[10px] text-taupe",
            self ? "flex-row-reverse" : "",
          ].join(" ")}
        >
          <span>{formatTime(message.created_at)}</span>
          {self && message.is_pinned && (
            <Pin className="h-2.5 w-2.5 text-info" aria-label="Pinned" />
          )}
        </div>
      </div>
    </div>
  );
}
