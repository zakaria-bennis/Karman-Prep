"use client";

// The helper screen's top bar: back, the page's plain name (tap for every page), next, phone or
// laptop view (on a laptop), what you've done, and More.
import type { Viewport } from "@/lib/page-studio/schemas";
import { Back, Laptop, List, More, Next, Phone } from "./icons";
import styles from "./helper.module.css";

export type BarPanel = "pages" | "done" | "more";

interface Props {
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
      <div className={styles.views} role="group" aria-label="See the page on">
        <button
          type="button"
          className={styles.view}
          aria-pressed={p.viewport === "phone"}
          onClick={() => p.onViewport("phone")}
        >
          <Phone /> Phone
        </button>
        <button
          type="button"
          className={styles.view}
          aria-pressed={p.viewport !== "phone"}
          onClick={() => p.onViewport("laptop")}
        >
          <Laptop /> Laptop
        </button>
      </div>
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
