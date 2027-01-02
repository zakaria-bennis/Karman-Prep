"use client";

// The list stays beside what he opens from it (wide screens). A list page keeps its rows here as they stand, filter
// and all (`KeptList`); when one of them is opened, the portal draws the same rows in a narrow pane at its left
// (`Beside`), and the way back leads to the same list at the same place. A page opened from anywhere else has no list
// beside it, and a phone draws none of this.
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { glass } from "@/components/portal-kit/kit";
import w from "./wide.module.css";

interface Kept {
  /** The list's page, and its whole address: the filter, the words searched, how many are shown. */
  path: string;
  url: string;
  title: string;
  /** What a row opens: every address that starts so. */
  opens: string;
  rows: ReactNode;
  /** How far down he had read. */
  y: number;
}

let kept: Kept | null = null;
/** He pressed the way back: the list opens where he left it. */
let returning = false;
/** He opened the row with the keyboard: it keeps the focus, so the arrows go on from there. */
let typed = false;
export const openedBy = (e: { detail: number }) => void (typed = e.detail === 0);
const hearing = new Set<() => void>();
const hear = (f: () => void) => {
  hearing.add(f);
  return () => void hearing.delete(f);
};

/** True from this width on. Never on the server, so a phone is sent nothing of it. */
function useFrom(px: number): boolean {
  const query = `(min-width: ${px}px)`;
  const listen = useCallback(
    (f: () => void) => {
      const m = window.matchMedia?.(query);
      m?.addEventListener("change", f);
      return () => m?.removeEventListener("change", f);
    },
    [query]
  );
  return useSyncExternalStore(
    listen,
    () => !!window.matchMedia?.(query).matches,
    () => false
  );
}

/** Round the rows of a list whose things open beside it. */
export function KeptList({
  title,
  opens,
  children,
}: {
  title: string;
  opens: string;
  children: ReactNode;
}) {
  const path = usePathname() ?? "";
  const q = useSearchParams()?.toString();
  const url = q ? `${path}?${q}` : path;
  useLayoutEffect(() => {
    const y = kept?.url === url ? kept.y : 0;
    kept = { path, url, title, opens, rows: children, y };
    hearing.forEach((f) => f());
  }, [path, url, title, opens, children]);
  useLayoutEffect(() => {
    if (returning && kept) window.scrollTo({ top: kept.y, behavior: "instant" });
    returning = false;
    const read = () => {
      if (kept) kept.y = window.scrollY;
    };
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, []);
  return children;
}

/** The list this page was opened from, if it was opened from one. */
export function useListBeside(): Kept | null {
  const path = usePathname() ?? "";
  const list = useSyncExternalStore(
    hear,
    () => kept,
    () => null
  );
  const [at, setAt] = useState({ path, from: false });
  let { from } = at;
  if (at.path !== path) {
    from = !!list && path.startsWith(list.opens) && (at.path === list.path || at.from);
    setAt({ path, from });
  }
  return useFrom(700) && from ? list : null;
}

/** The bar's way back, where a list waits: to the list as he left it. */
export function BackToList({
  href,
  className,
  label,
  children,
}: {
  href: string;
  className?: string;
  label?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={className}
      aria-label={label}
      scroll={false}
      onClick={() => (returning = true)}
    >
      {children}
    </Link>
  );
}

/** A page, and at its left the list it was opened from. The list comes second in the page, so the keyboard goes from
 *  the bar into what was opened; the arrow keys walk the list. */
export function Beside({ list, children }: { list: Kept | null; children: ReactNode }) {
  const path = usePathname();
  const room = useFrom(1000);
  const pane = useRef<HTMLDivElement>(null);
  const shown = room ? list : null;
  useEffect(() => {
    const box = pane.current;
    const row = box?.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!box || !row) return;
    const top = row.offsetTop;
    const seen = top >= box.scrollTop && top + row.offsetHeight <= box.scrollTop + box.clientHeight;
    if (!seen) box.scrollTop = top - (box.clientHeight - row.offsetHeight) / 2;
    if (typed) row.focus({ preventScroll: true });
    typed = false;
  }, [path, shown]);
  // the page that was opened starts at its top, however far down the list he was
  const open = !!list;
  useLayoutEffect(() => {
    if (open) window.scrollTo({ top: 0, behavior: "instant" });
  }, [path, open]);
  const walk = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const rows = [...e.currentTarget.querySelectorAll<HTMLElement>("a")].filter(
      (a) => a.offsetParent
    );
    const next =
      rows[rows.indexOf(document.activeElement as HTMLElement) + (e.key === "ArrowDown" ? 1 : -1)];
    if (!next) return;
    e.preventDefault();
    next.focus();
  };
  return (
    <div className={w.pair} data-open={shown ? "" : undefined}>
      <div className={w.opened}>{children}</div>
      {shown && (
        <nav className={`${glass} ${w.aside}`} aria-label={shown.title}>
          <h2>{shown.title}</h2>
          <div ref={pane} className={w.asideRows} onKeyDown={walk}>
            {shown.rows}
          </div>
        </nav>
      )}
    </div>
  );
}
