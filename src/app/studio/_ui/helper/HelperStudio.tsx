"use client";

// The simple Page Studio screen (founder, 2026-12-17): for the helpers he invites (his sister first),
// and his own default. The page fills the screen; two big choices sit under it, "Leave a note" and
// "Change words". Tap something, type, done: it saves by itself and goes straight to Zakaria and
// Claude. Pages go by their plain names, with next and back; phone, tablet, laptop and desktop views; Undo for every
// change; and a list of what you've done. Everything else is under "More". See docs/page-studio.md.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hanken } from "@/components/site/hanken-font";
import { youngSerif } from "@/components/site/home/fonts";
import { restoreText, findElement } from "@/lib/page-studio/dom";
import {
  AREAS,
  FLIP_PAGES,
  pageById,
  type SampleKey,
  type StudioPage,
} from "@/lib/page-studio/inventory";
import { matchRoute } from "@/lib/page-studio/routes";
import type { Viewport } from "@/lib/page-studio/schemas";
import type { PageMark, StudioAccount, StudioNote, ViewingAs } from "@/lib/page-studio/types";
import { SITE_KEY, matchPalette } from "@/lib/themes/portal-mode";
import { actionMarkPage, actionViewAs } from "../../actions";
import Frame from "../Frame";
import { useFrameBridge } from "../useFrameBridge";
import { useKeepViewing } from "../useKeepViewing";
import { usePlace } from "../usePlace";
import { noSample, pageUrl, personaLabel, remember, viewAsFor, viewKey } from "../viewer";
import Bar from "./Bar";
import Dock, { type Choice } from "./Dock";
import DoneList from "./DoneList";
import { livePage, NEXT_UPDATE, useLiveWords, type ToastAction } from "./useLiveWords";
import { Check } from "./icons";
import MorePanel from "./MorePanel";
import NoteSheet from "./NoteSheet";
import PagePicker from "./PagePicker";
import { useHelperNotes } from "./useHelperNotes";
import Welcome from "./Welcome";
import { byOthers, forBridge, type LocalNote } from "./words";
import styles from "./helper.module.css";

type Panel = null | "note" | "done" | "pages" | "more";

const STORE = "page-studio:helper:v1";

interface Kept {
  pageId?: string;
  viewport?: Viewport;
  seen?: Record<string, string>;
  pinned?: string | null;
}

function kept(): Kept {
  try {
    return JSON.parse(window.localStorage.getItem(STORE) ?? "{}") as Kept;
  } catch {
    return {};
  }
}

function keep(patch: Kept) {
  try {
    window.localStorage.setItem(STORE, JSON.stringify({ ...kept(), ...patch }));
  } catch {
    // a private window: the studio still works, it just won't remember
  }
}

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
        (Number(c) ^ ((Math.random() * 16) >> (Number(c) / 4))).toString(16)
      );

interface Props {
  who: { kind: "admin" | "helper"; name: string; userId: string };
  initialNotes: StudioNote[];
  /** The founder only: his helpers' word changes, which he may put live. */
  helperWords: StudioNote[];
  initialMarks: Record<string, PageMark>;
  accounts: StudioAccount[];
  initialViewing: ViewingAs | null;
  samples: Record<SampleKey, string>;
  /** "Put live" shows: the founder always, a helper while he says "Helpers too". */
  canPutLive: boolean;
  /** Saved note id -> its live change, for the notes whose words are live now. */
  initialLive: Record<string, string>;
  /** The founder's "Who can put words live" (null for a helper, who doesn't see it). */
  initialWhoCanPutLive: "admin" | "helpers" | null;
}

export default function HelperStudio({
  who,
  initialNotes,
  helperWords,
  initialMarks,
  accounts,
  initialViewing,
  samples,
  canPutLive,
  initialLive,
  initialWhoCanPutLive,
}: Props) {
  const helper = who.kind === "helper";
  const pages = useMemo(() => FLIP_PAGES.filter((p) => !helper || p.area !== "admin"), [helper]);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [viewing, setViewing] = useState(initialViewing);
  const viewingRef = useRef(viewing);
  viewingRef.current = viewing;
  useKeepViewing(viewingRef);
  const { at, asked, touch, landed, beside } = usePlace(pages);
  const [pageId, setPageId] = useState<string | null>(null);
  const [liveUrl, setLiveUrl] = useState<string | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [leftSite, setLeftSite] = useState(false);
  const [scale, setScale] = useState(1);
  const [viewport, setViewport] = useState<Viewport>("laptop");
  const [choice, setChoice] = useState<Choice>("look");
  const choiceRef = useRef(choice);
  choiceRef.current = choice;
  const [panel, setPanel] = useState<Panel>(null);
  const [draft, setDraft] = useState<LocalNote | null>(null);
  const [toast, setToast] = useState<{ text: string; ok: boolean; action?: ToastAction } | null>(
    null
  );
  const [welcome, setWelcome] = useState(false);
  const [dark, setDark] = useState(true);
  const [marks, setMarks] = useState(initialMarks);
  const [pinned, setPinned] = useState<string | null>(null);
  const [kb, setKb] = useState(0);
  const seen = useRef<Record<string, string>>({});
  const toastTimer = useRef<number | null>(null);

  const say = useCallback((text: string, ok = false, action?: ToastAction) => {
    setToast({ text, ok, action });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    // a toast with a button stays long enough to reach it
    toastTimer.current = window.setTimeout(() => setToast(null), action ? 10_000 : 3600);
  }, []);

  const mine = useHelperNotes(who.userId, initialNotes, (t) => say(t));
  const page = pageId ? (pageById(pageId) ?? null) : null;
  const pageNotes = useMemo(
    () => mine.notes.filter((n) => n.pageKey === pageId),
    [mine.notes, pageId]
  );
  const noteCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const n of mine.notes) c[n.pageKey] = (c[n.pageKey] ?? 0) + 1;
    return c;
  }, [mine.notes]);
  const selfLabel = helper ? `${who.name} (helper)` : "Admin (yourself)";

  /** Switches who the portals are shown as, so this page shows the right one. */
  const matchViewer = useCallback(
    async (p: StudioPage): Promise<ViewingAs | null> => {
      const now = viewingRef.current;
      const pin = accounts.find((a) => a.userId === pinned);
      const remembered: Record<string, string> = pin
        ? { [pin.role === "affiliate_tutor" ? "tutor" : pin.role]: pin.userId }
        : {};
      const input = viewAsFor(p, now, accounts, remembered, helper);
      if (input === "keep") return now;
      if (input === "missing") {
        say("There's no sample person for this page yet, so it shows as you.");
        return now;
      }
      const res = await actionViewAs(input).catch(() => null);
      if (!res?.ok) {
        say(res?.error ?? "That page didn't open. Check your internet.");
        return now;
      }
      const next: ViewingAs | null = res.role
        ? { role: res.role, userId: input.mode === "user" ? input.userId : null, name: res.name }
        : null;
      setViewing(next);
      return next;
    },
    [accounts, pinned, helper, say]
  );

  const go = useCallback(
    async (p: StudioPage) => {
      asked(p.id); // also when it cannot be opened: Next goes on from here
      setPanel((now) => (now === "more" ? now : null));
      setDraft(null);
      const v = await matchViewer(p);
      const empty = noSample(p, v);
      if (empty) say(empty);
      let url = pageUrl(p, viewKey(v), samples, seen.current);
      if (!url) {
        const from = p.from ? (matchRoute(p.from)?.page ?? null) : null;
        url = from ? pageUrl(from, viewKey(v), samples, seen.current) : null;
        say(
          from
            ? `${p.title} opens from ${from.title}. Pick one there first.`
            : `${p.title} can't be opened here.`
        );
        if (!url) return;
      }
      setPageId(p.id);
      setSrc(url);
      setLeftSite(false);
      setReloadKey((k) => k + 1);
      keep({ pageId: p.id });
    },
    [matchViewer, samples, say, asked]
  );

  // First visit: the page from the link (?p=), else the last one, else Home. The welcome once.
  useEffect(() => {
    const k = kept();
    seen.current = k.seen ?? {};
    setPinned(k.pinned ?? null);
    setViewport(k.viewport ?? (window.innerWidth < 760 ? "phone" : "laptop"));
    setDark(document.documentElement.classList.contains("dark"));
    const wanted = new URLSearchParams(window.location.search).get("p") ?? k.pageId;
    const first = pages.find((p) => p.id === wanted) ?? pages[0];
    void go(first);
    try {
      if (!window.localStorage.getItem(`page-studio:welcomed:${who.userId}`)) setWelcome(true);
    } catch {
      setWelcome(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The phone's keyboard: panels sit on top of it, and the dock steps aside while it is up.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = () => setKb(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
    };
  }, []);

  const onUrl = useCallback(
    (url: string | null) => {
      if (url === null) {
        setLeftSite(true);
        return;
      }
      setLeftSite(false);
      setLiveUrl(url);
      const m = matchRoute(url);
      setPageId(m?.page.id ?? null);
      if (!m) return;
      landed(m.page.id);
      remember(seen.current, viewKey(viewingRef.current), m.page, m.params);
      keep({ seen: seen.current, pageId: m.page.id });
      const studio = new URL(window.location.href);
      studio.searchParams.set("p", m.page.id);
      window.history.replaceState(null, "", studio);
    },
    [landed]
  );

  const base = useCallback(
    (fields: Partial<LocalNote>): LocalNote | null => {
      if (!pageId || !liveUrl) return null;
      return {
        key: newKey(),
        serverId: null,
        pageKey: pageId,
        pagePath: liveUrl,
        persona: personaLabel(viewingRef.current, selfLabel),
        viewport,
        kind: "comment",
        category: "other",
        selector: "",
        label: "",
        text: "",
        html: "",
        oldText: null,
        newText: null,
        body: "",
        status: "sent",
        createdAt: new Date().toISOString(),
        messages: [],
        ...fields,
      };
    },
    [pageId, liveUrl, viewport, selfLabel]
  );

  const bridge = useFrameBridge({
    frame: frameRef,
    mode: choice === "note" ? "comment" : choice === "words" ? "edit" : "browse",
    scale,
    notes: useMemo(() => pageNotes.map(forBridge), [pageNotes]),
    showEdits: true,
    onUrl,
    onPick: (p) => {
      const note = base({ selector: p.selector, label: p.label, text: p.text, html: p.html });
      if (!note) return say("This page isn't in the list, so a note can't be saved here.");
      setDraft(note);
      setPanel("note");
    },
    onEdit: (e) => {
      const had = mine.notes.find(
        (n) =>
          n.kind === "copy" &&
          n.pageKey === pageId &&
          n.selector === e.selector &&
          n.oldText === e.oldText
      );
      const note = had
        ? { ...had, newText: e.newText }
        : base({
            kind: "copy",
            category: "copy",
            selector: e.selector,
            label: e.label,
            text: e.text,
            html: e.html,
            oldText: e.oldText,
            newText: e.newText,
          });
      if (!note) return say("This page isn't in the list, so the change can't be saved here.");
      mine.save(note, "changed words");
      say("Saved. Zakaria will see it.", true);
    },
    onMiss: () => say("There are no words there. Tap right on the words you want to change."),
    onTouch: touch,
  });

  /** Puts words on the page back as they were (after an undo), before the saved ones show again. */
  const unshow = useCallback((selector: string) => {
    const d = frameRef.current?.contentDocument;
    const el = d && selector ? findElement(d, selector) : null;
    if (!el) return;
    restoreText(el);
    el.removeAttribute("data-studio-edited");
  }, []);

  const undo = useCallback(() => {
    const was = mine.notes.find((n) => n.key === mine.lastUndo?.key) ?? mine.lastUndo?.before;
    const step = mine.undoLast();
    if (!step) return;
    if (was?.kind === "copy") unshow(was.selector);
    if (draft?.key === step.key) {
      setDraft(null);
      setPanel(null);
    }
    say("Undone.", true);
  }, [mine, unshow, draft, say]);

  const flip = useCallback((step: 1 | -1) => void go(beside(step)), [beside, go]);

  const pick = (c: Choice) => {
    bridge.finishEdit(true);
    setChoice((now) => (now === c ? "look" : c));
    if (panel === "note") {
      setPanel(null);
      setDraft(null);
    }
  };

  const { step } = bridge;
  // Keys, when the studio (not the page or a box) has focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (
        t.closest("input, textarea, select, [contenteditable]") ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return;
      if (e.key === "ArrowRight") flip(1);
      else if (e.key === "ArrowLeft") flip(-1);
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (choiceRef.current === "look" || t.closest("section")) return;
        e.preventDefault();
        step(e.key === "ArrowDown" ? 1 : -1);
      } else if (e.key === "Escape") {
        setPanel(null);
        setDraft(null);
        setChoice("look");
      } else if (e.key.toLowerCase() === "n") setChoice((c) => (c === "note" ? "look" : "note"));
      else if (e.key.toLowerCase() === "w") setChoice((c) => (c === "words" ? "look" : "words"));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flip, step]);

  const index = pages.findIndex((p) => p.id === at);
  const area = page ? AREAS.find((a) => a.id === page.area)?.label : null;
  const draftExists = draft ? mine.notes.some((n) => n.key === draft.key) : false;
  const fromHelpers = useMemo(() => byOthers(helperWords), [helperWords]);
  const showNote = (n: LocalNote) => {
    if (n.kind === "comment") {
      setDraft(n);
      setPanel("note");
    } else setPanel(null);
    if (n.pageKey !== pageId) {
      asked(n.pageKey);
      setPageId(n.pageKey);
      setSrc(n.pagePath);
      setReloadKey((k) => k + 1);
    } else if (n.selector && !bridge.focusSelector(n.selector)) {
      say("That part isn't on the page as it is now.");
    }
  };

  const words = useLiveWords({
    canPutLive,
    initialLive,
    say,
    showPage: (n) => {
      setPanel(null);
      setChoice("look");
      asked(n.pageKey);
      setPageId(n.pageKey);
      setSrc(n.pagePath);
      setLeftSite(false);
      setReloadKey((k) => k + 1);
    },
    frameDoc: () => frameRef.current?.contentDocument ?? null,
    focus: (n) => {
      if (n.selector) bridge.focusSelector(n.selector);
    },
  });
  // the sentence she reads before she types, where words can't go live from here
  const nextUpdate = choice === "words" && !(canPutLive && livePage(page?.path ?? liveUrl));

  return (
    <div
      className={`${styles.root} ${hanken.variable} ${youngSerif.variable}`}
      style={{ "--kb": `${kb}px` } as React.CSSProperties}
      data-keyboard={kb > 120 ? "" : undefined}
    >
      <Bar
        admin={!helper}
        title={page?.title}
        where={
          index >= 0
            ? `${at === pageId ? (area ?? "Page") : `${pages[index].title} sends you here`}, ${index + 1} of ${pages.length}`
            : "Not in the list of pages"
        }
        panel={panel}
        count={mine.notes.length}
        viewport={viewport}
        onBack={() => flip(-1)}
        onNext={() => flip(1)}
        onPanel={(p) => setPanel(panel === p ? null : p)}
        onViewport={(v) => {
          setViewport(v);
          keep({ viewport: v });
        }}
      />
      <div className={styles.stageWrap}>
        {choice !== "look" && (
          <div className={`${styles.hint} ${styles.glass}`}>
            <span className={styles.hintText} aria-live="polite">
              {choice === "note"
                ? "Tap anything"
                : bridge.isEditing
                  ? "Type your new words"
                  : "Tap any words to change them"}
              {!bridge.isEditing && (
                <span className={styles.srOnly}>
                  . On a keyboard, up and down go from words to words, and Enter picks them.
                </span>
              )}
              {nextUpdate && <span className={styles.hintSub}>{NEXT_UPDATE}</span>}
            </span>
            {choice === "note" && (
              <button
                type="button"
                className={styles.quiet}
                onClick={() => {
                  const note = base({});
                  if (!note)
                    return say("This page isn't in the list, so a note can't be saved here.");
                  setDraft(note);
                  setPanel("note");
                }}
              >
                The whole page
              </button>
            )}
            {bridge.isEditing ? (
              <button type="button" className={styles.go} onClick={() => bridge.finishEdit(true)}>
                Done
              </button>
            ) : (
              <button type="button" className={styles.quiet} onClick={() => setChoice("look")}>
                Stop
              </button>
            )}
          </div>
        )}
        {src && (
          <Frame
            frameRef={frameRef}
            src={src}
            reloadKey={reloadKey}
            viewport={viewport}
            scale={scale}
            onScale={setScale}
            hover={bridge.hover}
            selected={bridge.selected}
            pins={bridge.pins}
            activePin={draft?.key ?? null}
            onPin={(key) => {
              const n = mine.notes.find((x) => x.key === key);
              if (n?.kind === "comment") showNote(n);
              else setPanel("done");
            }}
            leftSite={leftSite}
            onBack={() => {
              setReloadKey((k) => k + 1);
              setLeftSite(false);
            }}
            stageClassName={styles.stagePlain}
          />
        )}
      </div>

      <Dock
        choice={choice}
        canUndo={mine.canUndo}
        undoWhat={mine.lastUndo?.what ?? null}
        onUndo={undo}
        onPick={pick}
      />
      {panel && panel !== "note" && (
        <button
          type="button"
          className={styles.scrim}
          aria-label="Close"
          onClick={() => setPanel(null)}
        />
      )}
      {panel === "note" && draft && (
        <NoteSheet
          key={draft.key}
          note={draft}
          exists={draftExists}
          waiting={mine.waiting.has(draft.key)}
          offline={mine.offline}
          onChange={(note, first) => {
            setDraft(note);
            if (note.body.trim()) {
              mine.save(note, first ? (draftExists ? "changed a note" : "left a note") : undefined);
            } else if (draftExists) {
              mine.remove(note.key, first ? "removed a note" : undefined);
            }
          }}
          onRemove={() => {
            mine.remove(draft.key, "removed a note");
            setDraft(null);
            setPanel(null);
            bridge.clearSelection();
            say("Note removed. Tap Undo to bring it back.");
          }}
          onClose={() => {
            setDraft(null);
            setPanel(null);
            bridge.clearSelection();
          }}
        />
      )}
      {panel === "done" && (
        <DoneList
          notes={mine.notes}
          fromHelpers={fromHelpers}
          waiting={mine.waiting}
          onShow={showNote}
          isLive={words.isLive}
          wordAction={words.button}
          onTakeBack={async (n) => {
            // words that are live come off the site first
            if (words.isLive(n) && !(await words.takeOff(n, true))) return;
            mine.takeBack(n.key);
            if (n.kind === "copy") unshow(n.selector);
            say("Taken back. Tap Undo to bring it back.");
          }}
          onAnswered={(n, body) => mine.answered(n.key, body)}
          onClose={() => setPanel(null)}
          say={say}
        />
      )}
      {panel === "pages" && (
        <PagePicker
          pages={pages}
          currentId={pageId}
          noteCounts={noteCounts}
          onOpen={(p) => void go(p)}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === "more" && (
        <MorePanel
          admin={!helper}
          viewport={viewport}
          onViewport={(v) => {
            setViewport(v);
            keep({ viewport: v });
          }}
          accounts={accounts}
          viewing={pinned ? viewing : null}
          onViewAs={async (userId) => {
            setPinned(userId);
            keep({ pinned: userId });
            if (!userId) return;
            const res = await actionViewAs({ mode: "user", userId }).catch(() => null);
            if (!res?.ok) return say(res?.error ?? "That didn't work. Check your internet.");
            setViewing({ role: res.role ?? "", userId, name: res.name });
            setReloadKey((k) => k + 1);
            if (liveUrl) setSrc(liveUrl);
          }}
          dark={dark}
          onDark={(d) => {
            setDark(d);
            matchPalette(d);
            try {
              window.localStorage.setItem(SITE_KEY, d ? "dark" : "light");
            } catch {
              // kept for this visit only
            }
            setReloadKey((k) => k + 1);
            if (liveUrl) setSrc(liveUrl);
          }}
          mark={pageId ? marks[pageId] : undefined}
          onMark={
            helper || !pageId
              ? null
              : async (m) => {
                  const next = marks[pageId] === m ? null : m;
                  const res = await actionMarkPage({ pageKey: pageId, mark: next }).catch(
                    () => null
                  );
                  if (!res?.ok) return say(res?.error ?? "That didn't save. Check your internet.");
                  setMarks((all) => {
                    const copy = { ...all };
                    if (next) copy[pageId] = next;
                    else delete copy[pageId];
                    return copy;
                  });
                }
          }
          whoCanPutLive={initialWhoCanPutLive}
          onWelcome={() => {
            setPanel(null);
            setWelcome(true);
          }}
          onClose={() => setPanel(null)}
          say={say}
        />
      )}

      {toast && (
        <div className={`${styles.toast} ${styles.glass}`} role="status" key={toast.text}>
          {toast.ok && <Check />}
          {toast.text}
          {toast.action && (
            <button
              type="button"
              className={styles.toastAction}
              onClick={() => {
                const run = toast.action?.run;
                setToast(null);
                run?.();
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
      {welcome && (
        <Welcome
          name={who.name}
          onDone={() => {
            setWelcome(false);
            try {
              window.localStorage.setItem(`page-studio:welcomed:${who.userId}`, "1");
            } catch {
              // shown again next time
            }
          }}
        />
      )}
    </div>
  );
}
