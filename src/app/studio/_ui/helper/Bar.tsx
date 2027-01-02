"use client";

// The helper screen's top bar: back, the page's plain name (tap for every page), next, the four
// screen sizes (on a wide screen), what you've done, and More.
import Link from "next/link";
import type { Viewport } from "@/lib/page-studio/schemas";
import { Back, Leave, List, More, Next } from "./icons";
import Views from "./Views";
import styles from "./helper.module.css";

export type BarPanel = "pages" | "done" | "more";

interface Props {
  /** The founder's own: a helper has no admin to go back to. */
  admin: boolean;
  title: string | undefined;
  where: string;
  panel: string | null;
  count: number;
  viewport: Viewport;
  onBack: () => void;
  onNext: () => void;
  onPanel: (panel: BarPanel) => void;
  onViewport: (v: Viewport) => void;
}

export default function Bar(p: Props) {
  return (
    <header className={`${styles.bar} ${styles.glass}`}>
      {p.admin && (
        <Link
          href="/admin"
          className={`${styles.iconBtn} ${styles.home}`}
          aria-label="Back to the admin"
        >
          <Leave />
          <span>Admin</span>
        </Link>
      )}
      <button type="button" className={styles.iconBtn} onClick={p.onBack} aria-label="Page before">
        <Back />
      </button>
      <button
        type="button"
        className={styles.where}
        onClick={() => p.onPanel("pages")}
        aria-label={`${p.title ?? "This page"}. See all pages`}
        aria-expanded={p.panel === "pages"}
      >
        <span className={styles.whereTitle}>
          <span>{p.title ?? "This page"}</span>
        </span>
        <span className={styles.whereSub}>{p.where}</span>
      </button>
      <button type="button" className={styles.iconBtn} onClick={p.onNext} aria-label="Next page">
        <Next />
      </button>
      <Views place="bar" viewport={p.viewport} onViewport={p.onViewport} />
      <button
        type="button"
        className={`${styles.iconBtn} ${styles.listBtn}`}
        onClick={() => p.onPanel("done")}
        aria-label={`What you've done: ${p.count}`}
        aria-expanded={p.panel === "done"}
      >
        <List />
        <span className={styles.listLabel}>What you&apos;ve done</span>
        {p.count > 0 && <span className={styles.count}>{p.count}</span>}
      </button>
      <button
        type="button"
        className={styles.iconBtn}
        onClick={() => p.onPanel("more")}
        aria-label="More"
        aria-expanded={p.panel === "more"}
      >
        <More />
      </button>
    </header>
  );
}
