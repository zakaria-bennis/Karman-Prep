"use client";

// Every page, by its plain name, grouped the way the site is: tap one to go there.
import { useEffect, useId, useRef } from "react";
import { AREAS, type StudioPage } from "@/lib/page-studio/inventory";
import { Close } from "./icons";
import { usePanel } from "./usePanel";
import styles from "./helper.module.css";

interface Props {
  pages: readonly StudioPage[];
  currentId: string | null;
  noteCounts: Record<string, number>;
  onOpen: (page: StudioPage) => void;
  onClose: () => void;
}

export default function PagePicker({ pages, currentId, noteCounts, onOpen, onClose }: Props) {
  const titleId = useId();
  const panel = usePanel(onClose);
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    current.current?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <section
      ref={panel}
      tabIndex={-1}
      className={`${styles.panel} ${styles.glass}`}
      aria-labelledby={titleId}
    >
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle} id={titleId}>
          All pages
        </h2>
        <button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Close">
          <Close />
        </button>
      </div>
      {AREAS.map((area) => {
        const here = pages.filter((p) => p.area === area.id);
        if (!here.length) return null;
        return (
          <div key={area.id} className={styles.group}>
            <h3 className={styles.area}>{area.label}</h3>
            {here.map((p) => {
              const count = noteCounts[p.id] ?? 0;
              return (
                <button
                  key={p.id}
                  ref={p.id === currentId ? current : undefined}
                  type="button"
                  className={styles.pageRow}
                  aria-current={p.id === currentId ? "page" : undefined}
                  onClick={() => onOpen(p)}
                >
                  <span>{p.title}</span>
                  {count > 0 && (
                    <span className={styles.pageDot}>
                      {count} {count === 1 ? "note" : "notes"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
    </section>
  );
}
