// While another child's page is on its way. A desktop says whose, in the title's place. A phone draws the page's empty
// glass at once, as tall as what comes, so a press on a name never leaves the bare landscape (2027-01-02); who is
// opening is the name lit above it, and a screen reader hears it.
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { glass } from "@/components/portal-kit/kit";
import type { Page } from "./nav";
import styles from "./styles";

/** Each page's first panels on a phone, in px. */
const PANELS: Partial<Record<Page, readonly number[]>> = {
  home: [148, 260, 366],
  schedule: [232, 144, 320],
  progress: [50, 432, 190],
  chat: [460],
};

export function Opening({ name, page }: { name: string; page: Page }) {
  return (
    <>
      <p className={`${shell.title} ${styles.opening}`} role="status">
        Opening {name}
      </p>
      <div className={styles.openingPage} aria-hidden="true">
        {(PANELS[page] ?? [200, 320, 200]).map((height, i) => (
          <i key={i} className={glass} style={{ height }} />
        ))}
      </div>
    </>
  );
}
