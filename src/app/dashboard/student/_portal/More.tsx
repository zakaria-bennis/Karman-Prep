"use client";

// Account: the student's own things. On a phone it is the last picture of the bar's second set (the
// profile picture; founder, 2026-11-18: no More page, the bar itself turns like a carousel, see
// moreBar.ts); on a desktop the profile at the foot of the rail opens the small AccountMenu.
//   The Account page itself is Settings (Settings.tsx).
//   AccountMenu  the small menu the profile opens on a desktop (founder, 2026-11-15: Settings
//                lives here, not in the rail).
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { SkySwitch } from "@/components/shared/SkySwitch";
import type { Menu } from "./plans";
import { Sticker, type StickerName } from "./stickers";
import { useSignOut } from "./useSignOut";
import shell from "./shell.module.css";

const OPEN = { type: "spring", stiffness: 380, damping: 36, mass: 1 } as const;

export function AccountMenu({
  open,
  still,
  dark,
  onDark,
  onSettings,
  onClose,
}: {
  open: boolean;
  still: boolean;
  dark: boolean;
  onDark: (dark: boolean) => void;
  onSettings: () => void;
  onClose: () => void;
}) {
  const { signOut, leaving } = useSignOut();
  const menu = useRef<HTMLDivElement>(null);
  // the arrows go into the menu and round it, and never scroll the page behind
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      const at = document.activeElement;
      if (!/^(Arrow(Up|Down)|Home|End)$/.test(e.key)) return;
      if (at !== document.body && !at?.closest("[data-account]")) return;
      e.preventDefault();
      const all = [...(menu.current?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? [])];
      const on = all.indexOf(at as HTMLElement);
      const to =
        e.key === "Home" || (e.key === "ArrowDown" && on === all.length - 1)
          ? 0
          : e.key === "End" || (e.key === "ArrowUp" && on <= 0)
            ? all.length - 1
            : on + (e.key === "ArrowDown" ? 1 : -1);
      all[to]?.focus();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={menu}
          className={shell.account}
          role="menu"
          data-account
          initial={still ? false : { opacity: 0, scale: 0.96, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={
            still ? undefined : { opacity: 0, scale: 0.96, y: 6, transition: { duration: 0.16 } }
          }
          transition={still ? { duration: 0 } : OPEN}
        >
          <button type="button" role="menuitem" className={shell.row} onClick={onSettings}>
            <Sticker name="settings" size={24} />
            Settings
          </button>
          <div className={shell.look}>
            <span aria-hidden="true">{dark ? "Dark" : "Light"}</span>
            <SkySwitch dark={dark} onDark={onDark} />
          </div>
          <button
            type="button"
            role="menuitem"
            className={shell.row}
            disabled={leaving}
            onClick={() => (onClose(), signOut())}
          >
            {leaving ? "Signing out" : "Sign out"}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** What a menu has that its five have no room for. */
export const tuckedIn = (menu: Menu): StickerName[] =>
  menu.rail.filter((item) => !menu.bar.includes(item));
