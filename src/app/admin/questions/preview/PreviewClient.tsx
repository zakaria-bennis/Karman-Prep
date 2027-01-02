"use client";

// ============================================================
// Layout:  [ top toolbar — filters · device · nav ]
//          [ sidebar | preview pane | side panel?  ]
//          [ bottom action bar — approve/flag/reject + toggles ]
//
// State persistence (localStorage, key = "karman.preview.v2"):
//   · device      — mobile / tablet / desktop / full
//   · openPanels  — which side-panel chips were last open
//   · activeId    — last question the admin was looking at, so
//                   re-opening the page resumes where they were
//
// The filters and the page are in the address (question-list.ts): the
// bank is read a page at a time, so the database does the filtering.
//
// Selection (checkbox state) is NOT persisted — selections are
// per-session and stale across reloads.
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  STATUS_WORD,
  isQuestionId,
  listHref,
  statusOf,
  type QuestionList,
} from "@/lib/admin/question-list";
import { useSure } from "@/app/admin/_portal/sure";
import { leaving, useAskBeforeLeaving } from "@/app/admin/_portal/unsaved";
import { hasProcessedSourceLineage } from "@/lib/source-lineage/helpers";
import { OrphanWarningBanner } from "@/components/admin/source-lineage/OrphanWarningBanner";
import {
  actionApproveQuestion,
  actionFlagQuestion,
  actionBulkApproveQuestions,
  actionGetChangedFieldsSet,
} from "@/app/admin/actions";
import { bringBack, rejectPreviewed } from "./actions";
import { actionUpdatePreviewQuestion } from "@/app/admin/inspector-edit-actions";
import { QuestionPreview, type PreviewEditProps } from "./QuestionPreview";
import { DeviceFrame, type DeviceWidth } from "./DeviceFrame";
import { PreviewSidebar } from "./PreviewSidebar";
import { PreviewToolbar } from "./PreviewToolbar";
import { PreviewActionBar, type PanelKey, type Said, type Writing } from "./PreviewActionBar";
import { PreviewSidePanel } from "./PreviewSidePanel";
import { useKeyboardShortcuts, type Shortcut } from "./useKeyboardShortcuts";
import { KeyboardCheatSheet } from "./KeyboardCheatSheet";
import { NoQuestion } from "./NoQuestion";
import { MetadataStrip } from "./MetadataStrip";
import { PreviewWorkspace, type PreviewWorkspaceNavigation } from "./PreviewWorkspace";
import type { PreviewQuestionWithLineage } from "./types";
import { usePageTurn } from "../usePageTurn";

const LS_KEY = "karman.preview.v2";

interface PersistedState {
  device?: DeviceWidth;
  openPanels?: PanelKey[];
  activeId?: string | null;
}

const BASE = "/admin/questions/preview";

export default function PreviewClient({
  initial,
  list,
  total,
  pages,
  from,
  files,
  rejected = false,
}: {
  /** The questions of this page. */
  initial: PreviewQuestionWithLineage[];
  /** What the address asks for. */
  list: QuestionList;
  /** Every question that matches, on all pages. */
  total: number;
  pages: number;
  /** Questions before this page. */
  from: number;
  /** Every file in the bank, by name. */
  files: string[];
  /** The ID asked for is of a question he rejected. */
  rejected?: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const workspaceNavigation = useRef<PreviewWorkspaceNavigation>(null);

  // ── Persisted bits ────────────────────────────────────────
  const [device, setDevice] = useState<DeviceWidth>("full");
  const [openPanels, setOpenPanels] = useState<Set<PanelKey>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // ── Non-persisted bits ────────────────────────────────────
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState({ approve: false, flag: false, reject: false });
  /** The box open under the question, and whose it is: the next question opens without one. */
  const [writing, setWriting] = useState<{ id: string; what: Writing } | null>(null);
  const [bulkPending, setBulkPending] = useState({ approving: false, rejecting: false });
  // what the last press did, said beside the button that was pressed: under the question, or in the list
  const [banner, setBanner] = useState<(Said & { from?: "list" }) | null>(null);
  // Cheat-sheet overlay state. Triggered by `?` or the help
  // button in the top toolbar; dismissed by Escape or click-out.
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false);
  // Map of questionId → Set<field> for the [edited] chip render.
  // Lazy-loaded the first time a question becomes current; cached in
  // this map so re-visits during the same session don't refetch.
  const [editedFieldsByQId, setEditedFieldsByQId] = useState<Map<string, Set<string>>>(new Map());

  // ── Hydrate from localStorage on mount ────────────────────
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState;
        if (parsed.device) setDevice(parsed.device);
        if (parsed.openPanels) setOpenPanels(new Set(parsed.openPanels));
        if (parsed.activeId) setActiveId(parsed.activeId);
      }
    } catch {
      // localStorage unavailable / corrupt — fall through to defaults.
    }
    setHydrated(true);
  }, []);

  // ── Persist whenever the persistable state changes ────────
  useEffect(() => {
    if (!hydrated) return; // skip first render (still default state)
    try {
      const toStore: PersistedState = {
        device,
        openPanels: Array.from(openPanels),
        activeId,
      };
      localStorage.setItem(LS_KEY, JSON.stringify(toStore));
    } catch {
      // Quota exceeded / private mode — silently drop.
    }
  }, [hydrated, device, openPanels, activeId]);

  // ── Active question lookup ────────────────────────────────
  // Prefer the persisted activeId if it's on this page, else fall
  // back to index 0. This makes filter changes graceful: if the
  // admin's current question is on the new page, they stay on it;
  // otherwise they start at its first.
  const currentIndex = useMemo(() => {
    if (activeId) {
      const i = initial.findIndex((q) => q.id === activeId);
      if (i >= 0) return i;
    }
    return initial.length > 0 ? 0 : -1;
  }, [initial, activeId]);

  const current = currentIndex >= 0 ? initial[currentIndex] : null;

  // Keep activeId in sync with the rendered question — important for
  // the case where the persisted activeId fell out of the filter set
  // and we silently moved to index 0.
  useEffect(() => {
    if (current && current.id !== activeId) setActiveId(current.id);
    if (!current && activeId !== null) setActiveId(null);
  }, [current, activeId]);

  // ── Load edited-fields set when the current question changes ──
  // Cached per-question so revisits don't refetch. Errors are
  // silent — the [edited] chip just won't appear, which is the
  // same fallback as "no edits yet" and not user-actionable.
  useEffect(() => {
    if (!current) return;
    if (editedFieldsByQId.has(current.id)) return;
    let cancelled = false;
    (async () => {
      try {
        const fields = await actionGetChangedFieldsSet(current.id);
        if (cancelled) return;
        setEditedFieldsByQId((prev) => {
          const next = new Map(prev);
          next.set(current.id, new Set(fields));
          return next;
        });
      } catch {
        // Swallow — chip absence is harmless.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [current, editedFieldsByQId]);

  // ── Action handlers ───────────────────────────────────────
  const refresh = useCallback(() => {
    startTransition(() => router.refresh());
  }, [router]);

  const turn = usePageTurn(BASE, list, pages, (at) =>
    setActiveId((at === "last" ? initial.at(-1) : initial[0])?.id ?? null)
  );

  function jump(delta: 1 | -1) {
    if (initial.length === 0) return;
    const next = (currentIndex < 0 ? 0 : currentIndex) + delta;
    const turns = next < 0 || next >= initial.length;
    leaving(() => (turns ? turn(delta) : setActiveId(initial[next].id)), turns);
  }

  // Ticks follow the rows on screen: a question that left with its page
  // must never be part of a bulk action nobody can see.
  useEffect(() => {
    setSelectedIds((prev) => {
      const here = initial.filter((q) => prev.has(q.id)).map((q) => q.id);
      return here.length === prev.size ? prev : new Set(here);
    });
  }, [initial]);

  function toggleSelected(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleSelectAll() {
    setSelectedIds((prev) => {
      const allSelected = initial.length > 0 && initial.every((q) => prev.has(q.id));
      if (allSelected) return new Set();
      return new Set(initial.map((q) => q.id));
    });
  }
  function clearSelection() {
    setSelectedIds(new Set());
  }

  function togglePanel(key: PanelKey) {
    leaving(() =>
      setOpenPanels((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      })
    );
  }

  /** Another list opens at its first page, and is no longer one question by its id. */
  function changeFilter(change: Partial<QuestionList>) {
    leaving(
      () => router.push(listHref(BASE, { ...list, id: undefined, ...change, page: 1 })),
      true
    );
  }

  function clearFilters() {
    leaving(() => router.push(listHref(BASE, { archive: list.archive })), true);
  }

  async function handleApprove() {
    if (!current) return;
    setPending((p) => ({ ...p, approve: true }));
    setBanner(null);
    try {
      await actionApproveQuestion(current.id);
      setBanner({ kind: "ok", text: "Approved." });
      refresh();
    } catch (err) {
      console.error(err);
      setBanner({
        kind: "err",
        text: "That did not go through. Try again.",
      });
    } finally {
      setPending((p) => ({ ...p, approve: false }));
    }
  }

  async function handleFlag(note: string) {
    if (!current) return false;
    setPending((p) => ({ ...p, flag: true }));
    setBanner(null);
    try {
      const r = await actionFlagQuestion(current.id, note);
      setBanner({ kind: r.held.length ? "ok" : "err", text: r.say });
      refresh();
      return true;
    } catch (err) {
      console.error(err);
      setBanner({
        kind: "err",
        text: "That did not go through. Try again.",
      });
      return false;
    } finally {
      setPending((p) => ({ ...p, flag: false }));
    }
  }

  async function handleReject(reason: string) {
    if (!current) return false;
    setPending((p) => ({ ...p, reject: true }));
    setBanner(null);
    try {
      const r = await rejectPreviewed({ ids: [current.id], reason: reason || undefined });
      if (r.done.length) {
        // Move to the next question before refreshing, so the admin
        // doesn't see the rejected row flash back in.
        setActiveId(initial[currentIndex + 1]?.id ?? initial[currentIndex - 1]?.id ?? null);
        refresh();
      }
      setBanner({ kind: r.done.length ? "ok" : "err", text: r.say });
      return true;
    } catch (err) {
      console.error(err);
      setBanner({
        kind: "err",
        text: "That did not go through. Try again.",
      });
      return false;
    } finally {
      setPending((p) => ({ ...p, reject: false }));
    }
  }

  const { sure, sheet, asking } = useSure();
  const { sheet: leaveSheet, asking: leaves } = useAskBeforeLeaving();
  const some = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "question" : "questions"}`;
  async function handleBringBack() {
    if (!current) return;
    const yes = await sure({
      title: "Bring this question back?",
      // a generated one reaches students by the switch in Settings, never by coming back
      say:
        statusOf({ ...current, archived_at: null }).word === STATUS_WORD.ok
          ? "Students can get it again."
          : "It goes back in the bank. Students do not get it from that alone.",
      yes: "Bring it back",
    });
    if (!yes) return;
    setPending((p) => ({ ...p, approve: true }));
    setBanner(null);
    try {
      await bringBack({ id: current.id });
      setBanner({ kind: "ok", text: "Back in the bank." });
      refresh();
    } catch (err) {
      console.error(err);
      setBanner({ kind: "err", text: "That did not go through. Try again." });
    } finally {
      setPending((p) => ({ ...p, approve: false }));
    }
  }

  async function handleBulkApprove() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (!(await sure({ title: `Approve ${some(ids.length)}?`, yes: "Approve" }))) return;
    setBulkPending((p) => ({ ...p, approving: true }));
    setBanner(null);
    try {
      const r = await actionBulkApproveQuestions(ids);
      setBanner({
        from: "list",
        kind: r.errored === 0 ? "ok" : "err",
        text: `${r.approved} approved.${r.errored > 0 ? ` ${r.errored} did not go through. Try again.` : ""}`,
      });
      clearSelection();
      refresh();
    } catch (err) {
      console.error(err);
      setBanner({
        from: "list",
        kind: "err",
        text: "That did not go through. Try again.",
      });
    } finally {
      setBulkPending((p) => ({ ...p, approving: false }));
    }
  }

  async function handleBulkReject() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const yes = await sure({
      title: `Reject ${some(ids.length)}?`,
      say: "The ones students have answered or reported are archived instead.",
      yes: "Reject",
    });
    if (!yes) return;
    setBulkPending((p) => ({ ...p, rejecting: true }));
    setBanner(null);
    try {
      const r = await rejectPreviewed({ ids });
      setBanner({ from: "list", kind: r.done.length === ids.length ? "ok" : "err", text: r.say });
      clearSelection();
      refresh();
    } catch (err) {
      console.error(err);
      setBanner({
        from: "list",
        kind: "err",
        text: "That did not go through. Try again.",
      });
    } finally {
      setBulkPending((p) => ({ ...p, rejecting: false }));
    }
  }

  // ── Inline-edit save handler ──────────────────────────────
  // Translates a (field, value) pair into the inspector-edit
  // action's input shape. Only handles the text-ish fields wired
  // in phase 3; categorical fields + choice text come in 3.5.
  const handleFieldSave = useCallback(
    async (field: string, value: string, was: string) => {
      if (!current) throw new Error("No current question.");
      const TEXT_FIELDS = [
        "question_text",
        "explanation_text",
        "desmos_strategy",
        "hint",
        "passage",
        "passage_intro",
        "passage_a",
        "passage_b",
      ] as const;
      if (!(TEXT_FIELDS as readonly string[]).includes(field)) {
        throw new Error(`Field "${field}" not editable in phase 3.`);
      }
      const r = await actionUpdatePreviewQuestion({
        questionId: current.id,
        [field]: value,
        was: { [field]: was },
      });
      // Refresh server data so the rendered text reflects the new value.
      refresh();
      if (!r.ok) return r;
      // Mark this field as edited so the chip shows up without
      // waiting for a refetch. The actual history list still
      // loads lazily on chip click.
      setEditedFieldsByQId((prev) => {
        const next = new Map(prev);
        const set = new Set(next.get(current.id) ?? []);
        set.add(field);
        next.set(current.id, set);
        return next;
      });
      return r;
    },
    [current, refresh]
  );

  const editProps: PreviewEditProps | undefined = current
    ? {
        questionId: current.id,
        editedFields: editedFieldsByQId.get(current.id) ?? new Set(),
        onSave: handleFieldSave,
      }
    : undefined;

  const busy = pending.approve || pending.flag || pending.reject;
  const write = writing && writing.id === current?.id ? writing.what : null;
  const startWriting = (what: Writing) => current && setWriting({ id: current.id, what });

  // Refresh handlers with the selected question. Memoizing without dependencies
  // would leave navigation and review actions bound to the first question.
  const shortcuts: Shortcut[] = [
    // Navigation
    {
      key: "ArrowLeft",
      handler: () => jump(-1),
      description: "Previous question",
      group: "Navigation",
    },
    {
      key: "ArrowRight",
      handler: () => jump(1),
      description: "Next question",
      group: "Navigation",
    },
    // Actions
    // a letter does what its button does, and nothing while the button does nothing
    {
      key: "a",
      handler: () => !busy && !write && void handleApprove(),
      description: "Approve",
      group: "Actions",
    },
    {
      key: "s",
      handler: () => !busy && startWriting("flag"),
      description: "Flag. It asks why first",
      group: "Actions",
    },
    {
      key: "d",
      handler: () =>
        busy || (current?.archived_at ? void handleBringBack() : startWriting("reject")),
      description: current?.archived_at ? "Bring back. It asks first" : "Reject. It asks first",
      group: "Actions",
    },
    // Panels
    {
      key: "1",
      handler: () => togglePanel("desmos"),
      description: "Show or hide the calculator tip",
      group: "Panels",
    },
    {
      key: "2",
      handler: () => togglePanel("hints"),
      description: "Show or hide hints",
      group: "Panels",
    },
    {
      key: "3",
      handler: () => togglePanel("explanations"),
      description: "Show or hide explanations",
      group: "Panels",
    },
    {
      key: "p",
      handler: () => togglePanel("pdf"),
      description: "Show or hide the PDF",
      group: "Panels",
    },
    {
      key: "g",
      handler: () => togglePanel("grader"),
      description: "Show or hide the checkers",
      group: "Panels",
    },
    // View — device frame
    {
      key: "Shift+M",
      handler: () => setDevice("mobile"),
      description: "Mobile viewport (375px)",
      group: "View",
    },
    {
      key: "Shift+T",
      handler: () => setDevice("tablet"),
      description: "Tablet viewport (768px)",
      group: "View",
    },
    {
      key: "Shift+K",
      handler: () => setDevice("desktop"),
      description: "Desktop viewport (1440px)",
      group: "View",
    },
    {
      key: "Shift+F",
      handler: () => setDevice("full"),
      description: "Full-width (no frame)",
      group: "View",
    },
    // Help
    {
      key: "?",
      handler: () => setCheatSheetOpen((o) => !o),
      description: "Show or hide this list",
      group: "Help",
    },
    {
      key: "Escape",
      handler: () => setCheatSheetOpen(false),
      description: "Close this list",
      group: "Help",
      fireInInputs: true,
    },
  ];

  // while it asks, a letter is no press on the question behind
  useKeyboardShortcuts(shortcuts, !asking && !leaves);

  // ── Render ────────────────────────────────────────────────
  const hasSourceLineagePanels = hasProcessedSourceLineage(current?.sourceLineage);
  const hasSidePanel =
    current &&
    Array.from(openPanels).some(
      (key) => hasSourceLineagePanels || (key !== "crop" && key !== "expanded")
    );

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] min-w-0 flex-col text-[color:var(--ink)]">
      {sheet}
      {leaveSheet}
      <PreviewToolbar
        list={list}
        files={files}
        device={device}
        currentIndex={from + Math.max(0, currentIndex)}
        totalCount={total}
        onChangeFilter={changeFilter}
        onChangeDevice={setDevice}
        onPrev={() => jump(-1)}
        onNext={() => jump(1)}
        onClearFilters={clearFilters}
        onOpenCheatSheet={() => setCheatSheetOpen(true)}
        onJumpToId={(id) => {
          const wanted = id.trim().toLowerCase();
          if (initial.some((question) => question.id.toLowerCase() === wanted)) {
            leaving(() => {
              setActiveId(wanted);
              workspaceNavigation.current?.returnToQuestion();
            });
            return "here";
          }
          if (!isQuestionId(wanted)) return "unknown";
          leaving(() => router.push(listHref(BASE, { id: wanted })), true);
          return "asked";
        }}
      />

      <PreviewWorkspace
        navigationRef={workspaceNavigation}
        questions={(returnToQuestion) => (
          <PreviewSidebar
            questions={initial}
            activeId={current?.id ?? null}
            selectedIds={selectedIds}
            bulkPending={bulkPending}
            onSelectQuestion={(id) =>
              leaving(() => {
                setActiveId(id);
                returnToQuestion();
              })
            }
            onToggleSelected={toggleSelected}
            onToggleSelectAll={toggleSelectAll}
            onClearSelection={clearSelection}
            onBulkApprove={handleBulkApprove}
            onBulkReject={handleBulkReject}
            said={banner?.from === "list" ? banner : null}
          />
        )}
        inspection={
          hasSidePanel && current ? (
            <PreviewSidePanel
              key={current.id}
              question={current}
              openPanels={openPanels}
              onClose={(k) => togglePanel(k)}
              edit={editProps}
              showSourceAssetPanels={hasSourceLineagePanels}
            />
          ) : null
        }
      >
        {current ? (
          <>
            <MetadataStrip question={current} />
            <OrphanWarningBanner
              lineage={current.sourceLineage}
              questionId={current.id}
              href={`/admin/questions/inspect/${current.id}`}
              className="rounded-none border-x-0 border-t-0"
            />
            <div className="min-h-0 flex-1 overflow-hidden">
              <DeviceFrame width={device}>
                <div className="h-full overflow-y-auto">
                  <QuestionPreview key={current.id} q={current} edit={editProps} />
                </div>
              </DeviceFrame>
            </div>
          </>
        ) : (
          <div className="grid h-full place-items-center px-6 py-10 text-center text-sm text-[color:var(--mute)]">
            {list.id ? <NoQuestion rejected={rejected} /> : "No question selected."}
          </div>
        )}
      </PreviewWorkspace>

      <PreviewActionBar
        questionId={current?.id ?? ""}
        pending={pending}
        writing={write}
        onWrite={(what) => (what ? startWriting(what) : setWriting(null))}
        openPanels={openPanels}
        onApprove={handleApprove}
        onFlag={handleFlag}
        onReject={handleReject}
        onBringBack={current?.archived_at ? handleBringBack : undefined}
        said={banner && banner.from !== "list" ? banner : null}
        onTogglePanel={togglePanel}
        showSourceAssetPanels={hasSourceLineagePanels}
      />

      <KeyboardCheatSheet
        open={cheatSheetOpen}
        shortcuts={shortcuts}
        onClose={() => setCheatSheetOpen(false)}
      />
    </div>
  );
}
