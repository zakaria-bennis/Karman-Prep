"use client";

// "More": everything she rarely needs, out of the way. Phone or laptop view (on a phone), who the
// portals are shown as, light or dark, the welcome again, and the keys. The founder also gets his
// verdict on the page, the invite, and the detailed view.
import Link from "next/link";
import { useId } from "react";
import type { Viewport } from "@/lib/page-studio/schemas";
import type { PageMark, StudioAccount, ViewingAs } from "@/lib/page-studio/types";
import { Close, Laptop, Phone } from "./icons";
import InviteHelpers from "./InviteHelpers";
import WhoCanPutLive from "./WhoCanPutLive";
import styles from "./helper.module.css";

const ROLE: Record<string, string> = {
  student: "Students",
  parent: "Parents",
  tutor: "Tutors",
  affiliate_tutor: "Tutors",
};

interface Props {
  admin: boolean;
  viewport: Viewport;
  onViewport: (v: Viewport) => void;
  accounts: StudioAccount[];
  viewing: ViewingAs | null;
  onViewAs: (userId: string | null) => void;
  dark: boolean;
  onDark: (dark: boolean) => void;
  mark: PageMark | undefined;
  onMark: ((m: PageMark) => void) | null;
  /** The founder's "Who can put words live"; null for a helper. */
  whoCanPutLive: "admin" | "helpers" | null;
  onWelcome: () => void;
  onClose: () => void;
  say: (text: string) => void;
}

export default function MorePanel(p: Props) {
  const titleId = useId();
  const groups = new Map<string, StudioAccount[]>();
  for (const a of p.accounts) {
    const g = ROLE[a.role] ?? "Others";
    groups.set(g, [...(groups.get(g) ?? []), a]);
  }

  return (
    <section className={`${styles.panel} ${styles.glass}`} aria-labelledby={titleId}>
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle} id={titleId}>
          More
        </h2>
        <button type="button" className={styles.iconBtn} onClick={p.onClose} aria-label="Close">
          <Close />
        </button>
      </div>

      <div className={styles.group}>
        <h3 className={styles.groupTitle}>See the page on</h3>
        <div className={styles.views} style={{ display: "inline-flex", justifySelf: "start" }}>
          <button
            type="button"
            className={styles.view}
            aria-pressed={p.viewport === "phone"}
            onClick={() => p.onViewport("phone")}
          >
            <Phone /> A phone
          </button>
          <button
            type="button"
            className={styles.view}
            aria-pressed={p.viewport !== "phone"}
            onClick={() => p.onViewport("laptop")}
          >
            <Laptop /> A laptop
          </button>
        </div>
      </div>

      {p.accounts.length > 0 && (
        <div className={styles.group}>
          <h3 className={styles.groupTitle}>Show the portals as</h3>
          <p className={styles.keys}>
            Portals are shown as made-up sample people, never real ones. Looking changes nothing.
          </p>
          <select
            className={styles.select}
            aria-label="Show the portals as"
            value={p.viewing?.userId ?? ""}
            onChange={(e) => p.onViewAs(e.target.value || null)}
          >
            <option value="">Pick for me on each page</option>
            {[...groups].map(([label, list]) => (
              <optgroup key={label} label={label}>
                {list.map((a) => (
                  <option key={a.userId} value={a.userId}>
                    {a.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      )}

      <div className={styles.group}>
        <h3 className={styles.groupTitle}>Look</h3>
        <div className={styles.views} style={{ display: "inline-flex", justifySelf: "start" }}>
          <button
            type="button"
            className={styles.view}
            aria-pressed={!p.dark}
            onClick={() => p.onDark(false)}
          >
            Light
          </button>
          <button
            type="button"
            className={styles.view}
            aria-pressed={p.dark}
            onClick={() => p.onDark(true)}
          >
            Dark
          </button>
        </div>
      </div>

      {p.onMark && (
        <div className={styles.group}>
          <h3 className={styles.groupTitle}>This page</h3>
          <div className={styles.chips}>
            <button
              type="button"
              className={styles.chip}
              aria-pressed={p.mark === "good"}
              onClick={() => p.onMark?.("good")}
            >
              Good
            </button>
            <button
              type="button"
              className={styles.chip}
              aria-pressed={p.mark === "needs_work"}
              onClick={() => p.onMark?.("needs_work")}
            >
              Needs work
            </button>
          </div>
        </div>
      )}

      {p.admin && p.whoCanPutLive && <WhoCanPutLive initial={p.whoCanPutLive} say={p.say} />}
      {p.admin && <InviteHelpers say={p.say} />}

      <div className={styles.group}>
        <button type="button" className={styles.quiet} onClick={p.onWelcome}>
          Show the welcome again
        </button>
        <p className={styles.keys}>
          On a keyboard: <kbd>←</kbd> and <kbd>→</kbd> go to the page before or after, <kbd>N</kbd>{" "}
          leaves a note, <kbd>W</kbd> changes words, <kbd>Esc</kbd> stops.
        </p>
        {p.admin && (
          <Link className={styles.link} href="/studio?view=full">
            Open the detailed view
          </Link>
        )}
      </div>
    </section>
  );
}
