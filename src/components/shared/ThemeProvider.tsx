"use client";

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { saveModePreference, saveThemePreference } from "@/app/appearance/actions";
import { useWho } from "@/lib/auth/who";
import { MotionConfigContext } from "framer-motion";
import { applyTheme, findTheme, SITE_THEMES, type SiteTheme } from "@/lib/themes/palettes";
import { DEVICE_LIGHT_THEME } from "@/lib/themes/device-mode";
import { isAppPath, keepMode, keptMode } from "@/lib/themes/portal-mode";

/** What the switch says when this device kept a choice but the account did not. */
const SYNC_FAILED = "Saved on this device. Account sync failed; choose it again to retry.";

/** What <MotionConfig reducedMotion="user"> says to every animated piece below it. Said through its context, because
 *  the component itself brings a third of framer-motion to pages that animate nothing with it (2026-12-31). */
const MOTION = {
  transformPagePoint: <P,>(p: P) => p,
  isStatic: false,
  reducedMotion: "user" as const,
};

interface ThemeCtx {
  theme: string;
  palette: SiteTheme;
  setTheme: (id: string) => void;
  toggleMode: () => void;
  saving: boolean;
  notice: string;
}
const PLAIN: ThemeCtx = {
  theme: "observatory",
  palette: SITE_THEMES[0],
  setTheme: () => {},
  toggleMode: () => {},
  saving: false,
  notice: "",
};
/** The theme, for whoever asks (useTheme). The context hands down this one box and never another: it stands above
 *  every page, and a context that changes while a page's code is still arriving makes React take the page the server
 *  drew off the screen until the code is in, a second or more on a slow phone (phone speed, 2027-01-02). */
class ThemeBox {
  now = PLAIN;
  private readers = new Set<() => void>();
  tell(next: ThemeCtx) {
    this.now = next;
    this.readers.forEach((read) => read());
  }
  listen = (read: () => void) => {
    this.readers.add(read);
    return () => {
      this.readers.delete(read);
    };
  };
}
const Ctx = createContext(new ThemeBox());
// the server has no layout effects, and says so for each one it meets
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
const storageKey = (id?: string) => `karman-theme:${id ?? "visitor"}`;
const modeKey = (dark: boolean, id?: string) =>
  `karman-theme:last-${dark ? "dark" : "light"}:${id ?? "visitor"}`;
function readStorage(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function removeStorage(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* nothing stored to clear */
  }
}
function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Account save still works when storage is unavailable. */
  }
}

/** With no theme chosen yet, the device's light or dark setting decides (founder, 8 November). Without
 *  matchMedia (tests, very old browsers) the default stays dark. */
function deviceTheme(): SiteTheme {
  const light =
    typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: light)").matches;
  return (light ? findTheme(DEVICE_LIGHT_THEME) : undefined) ?? SITE_THEMES[0];
}

/** The portal's light or dark choice (portal-mode.ts) governs every page that has one: a palette
 *  of the other darkness gives way to this browser's last palette of the right one, or the plain
 *  dark or light palette (founder, 2026-12-05). */
function underMode(theme: SiteTheme | undefined, id?: string): SiteTheme | undefined {
  const mode = typeof window === "undefined" ? null : keptMode(window.location.pathname);
  if (!mode) return theme;
  const dark = mode === "dark";
  if (theme?.dark === dark) return theme;
  const last = findTheme(readStorage(modeKey(dark, id)));
  return (last?.dark === dark ? last : undefined) ?? findTheme(dark ? "observatory" : "ivory");
}

/** Only a cosmetic allowlisted ID is user-editable; never use this metadata for authorization. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user, isLoaded } = useWho();
  const [palette, setPalette] = useState(SITE_THEMES[0]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const account = useRef<string | undefined>(undefined);
  const initialized = useRef<string | null>(null);
  const pendingBeforeIdentity = useRef<SiteTheme | null>(null);
  const followDevice = useRef(true);
  // until a theme is chosen, follow the device's light or dark setting live
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const device = matchMedia("(prefers-color-scheme: light)");
    const onChange = () => {
      if (!followDevice.current || keptMode(window.location.pathname)) return;
      const next = deviceTheme();
      setPalette(next);
      applyTheme(next);
    };
    device.addEventListener("change", onChange);
    return () => device.removeEventListener("change", onChange);
  }, []);
  useEffect(() => {
    const boot = findTheme(document.documentElement.dataset.theme);
    if (boot) setPalette(boot);
  }, []);
  useEffect(() => {
    account.current = user?.id;
    if (!isLoaded) return;
    const key = storageKey(user?.id);
    if (initialized.current === key) return;
    initialized.current = key;
    const pending = pendingBeforeIdentity.current;
    pendingBeforeIdentity.current = null;
    const chosen =
      pending ??
      findTheme(readStorage(key)) ??
      findTheme(user?.unsafeMetadata?.karmanTheme) ??
      (!user ? findTheme(readStorage("karman-theme")) : undefined);
    followDevice.current = !chosen;
    const saved = underMode(chosen, user?.id) ?? chosen ?? deviceTheme();
    setPalette(saved);
    applyTheme(saved);
    if (pending) writeStorage(key, saved.id);
    if (chosen) {
      writeStorage("karman-theme:active", saved.id);
      writeStorage(modeKey(saved.dark, user?.id), saved.id);
    } else {
      // nothing chosen: the next page load follows the device too, before React runs
      removeStorage("karman-theme:active");
    }
    setNotice("");
    setSaving(false);
    if (pending && user) {
      const owner = user.id;
      setSaving(true);
      setNotice("Saving…");
      void saveThemePreference(saved.id)
        .then(async () => {
          if (account.current === owner) await user.reload();
          if (account.current === owner) setNotice("Saved to your account.");
        })
        .catch(() => {
          if (account.current === owner) setNotice(SYNC_FAILED);
        })
        .finally(() => {
          if (account.current === owner) setSaving(false);
        });
    }
  }, [isLoaded, user]);
  const setTheme = (id: string) => {
    const next = findTheme(id);
    if (!next || saving) return;
    followDevice.current = false;
    if (!isLoaded) pendingBeforeIdentity.current = next;
    setPalette(next);
    applyTheme(next);
    writeStorage(storageKey(user?.id), next.id);
    writeStorage("karman-theme:active", next.id);
    writeStorage(modeKey(next.dark, user?.id), next.id);
    // the switch a person just used sticks: its darkness becomes the kept light or dark choice, so
    // the next page's head script (portal-mode.ts) does not undo it
    keepMode(next.dark);
    if (isAppPath(window.location.pathname))
      document.documentElement.setAttribute("data-kp-mode", next.dark ? "dark" : "light");
    // a student's portal keeps light or dark with the account: the same choice, saved there too.
    // The server decides whose account (a visitor's press saves nothing), so this does not wait
    // for the browser to know who is signed in.
    const mode = saveModePreference(next.dark);
    if (!user) {
      setNotice("Saved on this device.");
      void mode.catch(() => {
        if (account.current === undefined) setNotice(SYNC_FAILED);
      });
      return;
    }
    const owner = user.id;
    setSaving(true);
    setNotice("Saving…");
    // Supported Clerk merge operation preserves all unrelated profile metadata.
    void Promise.all([mode, saveThemePreference(next.id)])
      .then(async () => {
        if (account.current === owner) await user.reload();
        if (account.current === owner) setNotice("Saved to your account.");
      })
      .catch(() => {
        if (account.current === owner) setNotice(SYNC_FAILED);
      })
      .finally(() => {
        if (account.current === owner) setSaving(false);
      });
  };
  const toggleMode = () => {
    const current = findTheme(document.documentElement.dataset.theme) ?? palette;
    const nextDark = !current.dark;
    const remembered = findTheme(readStorage(modeKey(nextDark, user?.id)));
    setTheme(remembered?.dark === nextDark ? remembered.id : nextDark ? "observatory" : "ivory");
  };
  const [box] = useState(() => new ThemeBox());
  useBeforePaint(() => {
    box.tell({ theme: palette.id, palette, setTheme, toggleMode, saving, notice });
  });
  return (
    <Ctx.Provider value={box}>
      <MotionConfigContext.Provider value={MOTION}>{children}</MotionConfigContext.Provider>
    </Ctx.Provider>
  );
}
export function useTheme(): ThemeCtx {
  const box = useContext(Ctx);
  return useSyncExternalStore(
    box.listen,
    () => box.now,
    () => PLAIN
  );
}
