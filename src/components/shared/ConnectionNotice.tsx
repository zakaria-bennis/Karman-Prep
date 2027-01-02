"use client";

// On every page (app/layout.tsx): a small pill at the top that says the connection dropped, and a short
// "Back online" when it returns. It is an announcement, not a fixture: it leaves after a few seconds
// (OFFLINE_SHOWN_MS) so it never sits over a quiz's tools, and anything that then fails says why
// itself. It never takes a press, never shows for a blip (OFFLINE_GRACE_MS), and says nothing about
// saved work, because what is saved differs by screen. On a phone, upright or on its side, it starts
// under the top bar: there the first line holds the logo, a page's name or the quiz's own bar. In the
// tutor's and parent's portals the first panel starts right under that line, so there it sits just above the
// menu at the bottom instead (`data-notice-low` on the portal's frame), and above the parent's own note. It
// carries its own few styles so it also shows over the error screens.
import { useEffect, useState } from "react";
import {
  BACK_SHOWN_MS,
  OFFLINE_GRACE_MS,
  OFFLINE_SHOWN_MS,
  nextNotice,
  useOnline,
  type Notice,
} from "@/lib/connection/online";

const WORDS: Record<"offline" | "back", string> = {
  offline: "You're offline",
  back: "Back online",
};

const CSS = `
.kp-conn{position:fixed;z-index:90;left:50%;top:calc(env(safe-area-inset-top,0px) + 10px);display:inline-flex;align-items:center;gap:8px;min-height:36px;padding:0 14px 0 12px;border-radius:999px;background:var(--foreground,#10182b);color:var(--background,#fff);font:600 14px/1 var(--font-hanken),var(--font-plex-sans),system-ui,sans-serif;white-space:nowrap;pointer-events:none;opacity:0;transform:translate(-50%,-8px);transition:opacity .16s ease-out,transform .16s ease-out}
@media (max-width:699px),(max-height:500px){.kp-conn{top:calc(env(safe-area-inset-top,0px) + 76px)}}
@media (max-width:699px){.kp-conn{min-height:44px;padding:0 16px 0 12px;border-radius:16px;background:#1e223a;color:#fdf6e6;box-shadow:inset 0 0 0 1px rgb(255 255 255/.12),0 8px 24px -12px rgb(0 0 0/.5);font-size:16px}}
@media (max-width:699px),(max-height:500px){body:has([data-notice-low]) .kp-conn{top:auto;bottom:calc(max(12px,env(safe-area-inset-bottom,0px)) + 84px);transform:translate(-50%,8px)}body:has([data-notice-low="above-note"]) .kp-conn{bottom:calc(max(12px,env(safe-area-inset-bottom,0px)) + 156px)}body:has([data-notice-low]) .kp-conn[data-show]{transform:translate(-50%,0)}}
.kp-conn[data-show]{opacity:1;transform:translate(-50%,0);transition:opacity .22s cubic-bezier(.23,1,.32,1),transform .22s cubic-bezier(.23,1,.32,1)}
.kp-conn svg{width:16px;height:16px;flex:none}
@media (prefers-reduced-motion:reduce){.kp-conn,.kp-conn[data-show],body:has([data-notice-low]) .kp-conn{transform:translate(-50%,0);transition:opacity .16s linear}}
@media print{.kp-conn{display:none}}
`;

type Said = Exclude<Notice, "none">;

export function ConnectionNotice() {
  const online = useOnline();
  // `label` outlives `shown`, so the words stay on the pill while it fades out; `announced` remembers
  // that "offline" was said, so "Back online" follows even after that pill has left
  const [{ label: said, shown }, setState] = useState<{
    label: Said | null;
    shown: boolean;
    announced: boolean;
  }>({ label: null, shown: false, announced: false });

  useEffect(() => {
    const hide = (which: Said) => () =>
      setState((now) => (now.label === which ? { ...now, shown: false } : now));
    if (!online) {
      let leave = 0;
      const arrive = window.setTimeout(() => {
        setState({ label: "offline", shown: true, announced: true });
        leave = window.setTimeout(hide("offline"), OFFLINE_SHOWN_MS);
      }, OFFLINE_GRACE_MS);
      return () => {
        window.clearTimeout(arrive);
        window.clearTimeout(leave);
      };
    }
    setState((now) =>
      nextNotice(now.announced ? "offline" : "none", true) === "back"
        ? { label: "back", shown: true, announced: false }
        : now
    );
    const leave = window.setTimeout(hide("back"), BACK_SHOWN_MS);
    return () => window.clearTimeout(leave);
  }, [online]);

  return (
    <>
      <style>{CSS}</style>
      <div
        className="kp-conn"
        role="status"
        aria-hidden={shown ? undefined : true}
        data-show={shown ? "" : undefined}
        data-notice={shown ? said : "none"}
      >
        {said && (
          <>
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M2 6.2a9 9 0 0 1 12 0M4.3 8.7a5.6 5.6 0 0 1 7.4 0" />
              <circle cx="8" cy="11.6" r="0.9" fill="currentColor" stroke="none" />
              {said === "offline" && <path d="M2.5 13.5 13.5 2.5" />}
            </svg>
            {WORDS[said]}
          </>
        )}
      </div>
    </>
  );
}
