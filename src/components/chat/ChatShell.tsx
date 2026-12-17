"use client";

// ============================================================
// ChatShell — orchestrates the student chat surface.
//
// Layout:
//   ┌───────────────────────────────────────────────────────┐
//   │ [Chat] [Q&A]                       [+ New DM ▾]       │
//   ├──────────────┬────────────────────────────────────────┤
//   │ Cohort       │                                        │
//   │ DMs          │  Active conversation                   │
//   │ ◉ Fatima V.  │  · cohort chat                         │
//   │   ●3         │  · Q&A board                           │
//   │ ◉ Maya S.    │  · DM thread                           │
//   │              │                                        │
//   └──────────────┴────────────────────────────────────────┘
//
// State machine — `mode`:
//   { kind: "cohort" }                       — main pane = CohortChat (cohort_chat channel)
//   { kind: "qa" }                           — main pane = CohortChat (qa channel, message_type=qa_question)
//   { kind: "dm", clerkId, displayName, ... } — main pane = DirectMessage
//
// Sidebar:
//   - "Cohort chat" entry at top (always shown if cohort exists)
//   - "Q&A" entry (always shown if qa channel exists)
//   - DM threads sorted by lastMessageAt DESC; entries with
//     unread > 0 show a blue badge with the count
//
// Realtime:
//   - Subscribes to direct_messages INSERT events involving self.
//     On any new row, refetch threads (which re-orders + updates
//     unread counts, pulling the affected thread to the top).
//
// "+ New DM" dropdown:
//   - Shows the cohort roster (excluding self).
//   - Picking a peer creates a virtual DM thread (no DB row yet —
//     the thread is materialized when the first message is sent
//     because the DM API inserts directly).
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, MessageSquare, HelpCircle, Hash, UserPlus, Check } from "lucide-react";
import { CohortChat } from "@/components/chat/CohortChat";
import { DirectMessage } from "@/components/chat/DirectMessage";
import { supabase } from "@/lib/supabase/client";

interface CohortChannel {
  id: string;
  display_name: string;
}

interface Peer {
  clerkId: string;
  displayName: string;
  realName: string;
}

interface Thread {
  otherClerkId: string;
  displayName: string;
  realName: string;
  lastMessagePreview: string | null;
  lastMessageAt: string;
  unreadCount: number;
}

type Mode =
  | { kind: "cohort" }
  | { kind: "qa" }
  | { kind: "dm"; clerkId: string; displayName: string; realName: string };

interface Props {
  cohortChannel: CohortChannel | null;
  qaChannel: CohortChannel | null;
  postingAsPreview: string;
  /** Caller's UUID — needed by DirectMessage to compute self/other. */
  selfUuid: string;
}

function relativeTimeShort(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "now";
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(d);
}

export function ChatShell({ cohortChannel, qaChannel, postingAsPreview, selfUuid }: Props) {
  const initialMode: Mode = cohortChannel
    ? { kind: "cohort" }
    : qaChannel
      ? { kind: "qa" }
      : { kind: "cohort" };
  const [mode, setMode] = useState<Mode>(initialMode);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [refetchTick, setRefetchTick] = useState(0);
  const pickerRef = useRef<HTMLDivElement>(null);

  // ─── Load + refresh DM threads ─────────────────────────────
  const loadThreads = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/dm/threads");
      if (!res.ok) return;
      const json = (await res.json()) as { threads: Thread[] };
      setThreads(json.threads);
    } catch (err) {
      console.error("[ChatShell] thread load failed:", err);
    }
  }, []);

  const loadPeers = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/cohort-members");
      if (!res.ok) return;
      const json = (await res.json()) as { peers: Peer[] };
      setPeers(json.peers);
    } catch (err) {
      console.error("[ChatShell] peers load failed:", err);
    }
  }, []);

  useEffect(() => {
    loadThreads();
    loadPeers();
  }, [loadThreads, loadPeers]);

  // ─── Realtime: any DM involving us → refresh threads ──────
  useEffect(() => {
    const channel = supabase
      .channel(`chat-shell-dm-${selfUuid}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "direct_messages" },
        (payload) => {
          const r = payload.new as { sender_id: string; recipient_id: string };
          if (r.sender_id !== selfUuid && r.recipient_id !== selfUuid) return;
          loadThreads();
          setRefetchTick((t) => t + 1);
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "direct_messages" },
        (payload) => {
          const r = payload.new as { sender_id: string; recipient_id: string };
          if (r.sender_id !== selfUuid && r.recipient_id !== selfUuid) return;
          loadThreads();
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [selfUuid, loadThreads]);

  // ─── Click-outside to close DM picker ──────────────────────
  useEffect(() => {
    if (!pickerOpen) return;
    function onDocClick(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [pickerOpen]);

  // ─── Total unread across all DMs (for the Chat tab badge) ─
  const totalUnread = useMemo(() => threads.reduce((sum, t) => sum + t.unreadCount, 0), [threads]);

  // ─── Select a peer to DM (from picker or sidebar) ─────────
  function openDm(peer: { clerkId: string; displayName: string; realName: string }) {
    // If this peer already has a thread row, reuse those names.
    const existing = threads.find((t) => t.otherClerkId === peer.clerkId);
    setMode({
      kind: "dm",
      clerkId: peer.clerkId,
      displayName: existing?.displayName ?? peer.displayName,
      realName: existing?.realName ?? peer.realName,
    });
    setPickerOpen(false);
  }

  // Peers not yet in any thread — surface them at the top of the
  // picker so it feels like "start a new conversation."
  const peersWithThread = useMemo(() => new Set(threads.map((t) => t.otherClerkId)), [threads]);
  const newPeers = peers.filter((p) => !peersWithThread.has(p.clerkId));
  const existingPeers = peers.filter((p) => peersWithThread.has(p.clerkId));

  return (
    <div className="flex h-full flex-col gap-3">
      {/* ─── Top bar: tabs + DM picker ─────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl border border-ivory/10 bg-surface/[0.04] p-1">
          <TabButton
            active={mode.kind === "cohort"}
            onClick={() => setMode({ kind: "cohort" })}
            disabled={!cohortChannel}
            icon={<MessageSquare className="h-3.5 w-3.5" />}
            label="Chat"
            badge={totalUnread > 0 && mode.kind !== "dm" ? totalUnread : undefined}
          />
          <TabButton
            active={mode.kind === "qa"}
            onClick={() => setMode({ kind: "qa" })}
            disabled={!qaChannel}
            icon={<HelpCircle className="h-3.5 w-3.5" />}
            label="Q&A"
          />
        </div>

        {/* DM picker */}
        <div className="relative" ref={pickerRef}>
          <button
            type="button"
            onClick={() => setPickerOpen((o) => !o)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-info to-gold px-3.5 py-2 text-sm font-semibold text-ivory shadow-[0_4px_14px_rgba(59,130,246,0.35)] hover:from-info hover:to-gold active:from-info active:to-gold"
          >
            <UserPlus className="h-4 w-4" />
            New DM
            <ChevronDown
              className={["h-3.5 w-3.5 transition-transform", pickerOpen ? "rotate-180" : ""].join(
                " "
              )}
            />
          </button>

          {pickerOpen && (
            <div className="absolute right-0 top-full z-30 mt-2 max-h-96 w-72 overflow-y-auto rounded-2xl border border-ivory/10 bg-[#070605]/95 shadow-2xl backdrop-blur-xl">
              <div className="border-b border-ivory/10 px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-widest text-info">
                  Cohort-mates
                </p>
                <p className="mt-0.5 text-[11px] text-taupe">DMs are limited to your cohort.</p>
              </div>

              {peers.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-taupe">
                  No cohort-mates available to DM yet.
                </p>
              ) : (
                <div className="py-1">
                  {newPeers.length > 0 && (
                    <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-taupe">
                      Start new
                    </div>
                  )}
                  {newPeers.map((p) => (
                    <PeerRow key={p.clerkId} peer={p} onPick={openDm} />
                  ))}
                  {existingPeers.length > 0 && (
                    <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-taupe">
                      Already chatting
                    </div>
                  )}
                  {existingPeers.map((p) => (
                    <PeerRow key={p.clerkId} peer={p} onPick={openDm} hasThread />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ─── Body: sidebar + main pane ─────────────────────── */}
      <div className="flex min-h-0 flex-1 gap-3">
        <aside className="hidden w-64 shrink-0 flex-col overflow-hidden rounded-2xl border border-ivory/10 bg-surface/[0.04] backdrop-blur-md md:flex">
          <div className="border-b border-ivory/10 px-3 py-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-info">Channels</p>
          </div>
          <div className="flex-1 space-y-1 overflow-y-auto p-2">
            {cohortChannel && (
              <SidebarItem
                active={mode.kind === "cohort"}
                onClick={() => setMode({ kind: "cohort" })}
                icon={<Hash className="h-3.5 w-3.5" />}
                label={cohortChannel.display_name}
                hint="Cohort chat"
              />
            )}
            {qaChannel && (
              <SidebarItem
                active={mode.kind === "qa"}
                onClick={() => setMode({ kind: "qa" })}
                icon={<HelpCircle className="h-3.5 w-3.5" />}
                label="Q&A"
                hint={qaChannel.display_name}
              />
            )}

            <div className="px-2 pb-1 pt-3 text-[10px] font-bold uppercase tracking-widest text-info">
              Direct messages
            </div>

            {threads.length === 0 ? (
              <p className="px-3 py-4 text-[11px] text-taupe">
                No DMs yet. Start one with the “New DM” button.
              </p>
            ) : (
              threads.map((t) => (
                <SidebarThread
                  key={t.otherClerkId}
                  thread={t}
                  active={mode.kind === "dm" && mode.clerkId === t.otherClerkId}
                  onClick={() =>
                    setMode({
                      kind: "dm",
                      clerkId: t.otherClerkId,
                      displayName: t.displayName,
                      realName: t.realName,
                    })
                  }
                />
              ))
            )}
          </div>
        </aside>

        {/* Main pane */}
        <div className="min-w-0 flex-1">
          {mode.kind === "cohort" && cohortChannel && (
            <CohortChat
              channelId={cohortChannel.id}
              channelDisplayName={cohortChannel.display_name}
              postingAsPreview={postingAsPreview}
            />
          )}
          {mode.kind === "qa" && qaChannel && (
            <CohortChat
              channelId={qaChannel.id}
              channelDisplayName={qaChannel.display_name}
              postingAsPreview={postingAsPreview}
              messageType="qa_question"
              subtitle="Q&A board"
              inputPlaceholder="Ask a question…"
            />
          )}
          {mode.kind === "dm" && (
            <DirectMessage
              withClerkId={mode.clerkId}
              withDisplayName={mode.displayName}
              withRealName={mode.realName}
              selfUuid={selfUuid}
              externalRefetchKey={refetchTick}
              onMessagesChanged={loadThreads}
            />
          )}
          {mode.kind === "cohort" && !cohortChannel && (
            <div className="rounded-2xl border border-warning/20 bg-warning/5 px-4 py-3">
              <p className="text-sm text-warning-bright">
                Your cohort chat hasn&apos;t been provisioned yet.
              </p>
            </div>
          )}
          {mode.kind === "qa" && !qaChannel && (
            <div className="rounded-2xl border border-warning/20 bg-warning/5 px-4 py-3">
              <p className="text-sm text-warning-bright">
                Q&amp;A hasn&apos;t been provisioned for this cohort yet.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  disabled,
  icon,
  label,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  icon: React.ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        "relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all",
        active
          ? "bg-gradient-to-br from-info to-gold text-ivory shadow-[0_3px_10px_rgba(59,130,246,0.3)]"
          : "text-ivory hover:bg-surface/[0.06] hover:text-ivory active:bg-surface/[0.06] active:text-ivory",
        disabled ? "cursor-not-allowed opacity-40" : "",
      ].join(" ")}
    >
      {icon}
      {label}
      {badge !== undefined && badge > 0 && (
        <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-info px-1 text-[10px] font-bold text-[#070605]">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </button>
  );
}

function SidebarItem({
  active,
  onClick,
  icon,
  label,
  hint,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition-colors",
        active
          ? "bg-info/15 text-ivory"
          : "text-ivory hover:bg-surface/[0.05] hover:text-ivory active:bg-surface/[0.05] active:text-ivory",
      ].join(" ")}
    >
      <span className={active ? "text-info-bright" : "text-taupe"}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold">{label}</span>
        {hint && <span className="block truncate text-[10px] text-taupe">{hint}</span>}
      </span>
    </button>
  );
}

function SidebarThread({
  thread,
  active,
  onClick,
}: {
  thread: Thread;
  active: boolean;
  onClick: () => void;
}) {
  const hasUnread = thread.unreadCount > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left transition-colors",
        active
          ? "bg-info/15 text-ivory"
          : hasUnread
            ? "bg-surface/[0.04] text-ivory hover:bg-surface/[0.08] active:bg-surface/[0.08]"
            : "text-ivory hover:bg-surface/[0.05] hover:text-ivory active:bg-surface/[0.05] active:text-ivory",
      ].join(" ")}
    >
      {/* Avatar circle with first initial */}
      <div
        className={[
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold",
          active
            ? "border-info/40 bg-gradient-to-br from-info to-gold text-ivory"
            : "border-ivory/10 bg-surface/[0.06] text-ivory",
        ].join(" ")}
      >
        {(thread.displayName[0] ?? "?").toUpperCase()}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span
            className={["truncate text-xs", hasUnread ? "font-bold" : "font-semibold"].join(" ")}
          >
            {thread.displayName}
          </span>
          <span className="shrink-0 text-[10px] text-taupe">
            {relativeTimeShort(thread.lastMessageAt)}
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <span
            className={["truncate text-[11px]", hasUnread ? "text-ivory" : "text-taupe"].join(" ")}
          >
            {thread.lastMessagePreview ?? "—"}
          </span>
          {hasUnread && (
            <span className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-info px-1 text-[10px] font-bold text-[#070605]">
              {thread.unreadCount > 99 ? "99+" : thread.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

function PeerRow({
  peer,
  onPick,
  hasThread,
}: {
  peer: Peer;
  onPick: (p: Peer) => void;
  hasThread?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(peer)}
      className="group flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-surface/[0.05] active:bg-surface/[0.05]"
    >
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-ivory/10 bg-surface/[0.06] text-[11px] font-bold text-ivory group-hover:border-info/40 group-hover:text-ivory group-active:border-info/40 group-active:text-ivory">
        {(peer.displayName[0] ?? "?").toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-ivory">{peer.displayName}</p>
        <p className="truncate text-[10px] text-taupe">{peer.realName}</p>
      </div>
      {hasThread && (
        <Check className="h-3.5 w-3.5 shrink-0 text-success/70" aria-label="Already chatting" />
      )}
    </button>
  );
}
