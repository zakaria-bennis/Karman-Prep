// A page before its words. On a phone its empty glass stands at once, in the page's own shape, so neither a slow
// connection nor a press on another child's name ever leaves the bare landscape (2027-01-02). A desktop keeps what
// it had: nothing while the page arrives, and the child's name in the title's place while theirs does.
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { glass } from "@/components/portal-kit/kit";
import type { ParentView } from "@/lib/parent/view";
import { isTaught, type Page } from "./nav";
import styles from "./styles";

type Heights = readonly number[];

/** Each page's first panels on a 390 phone, in px: a family with a tutor or a class, and one without. */
const PANELS: Record<Page, { taught: Heights; self: Heights }> = {
  home: { taught: [148, 260, 292], self: [164, 248] },
  schedule: { taught: [232, 144, 320], self: [232, 144] },
  progress: { taught: [52, 432, 404], self: [52, 217, 144] },
  guarantee: { taught: [594], self: [148, 56] },
  chat: { taught: [52, 44, 428], self: [52, 480] },
  account: { taught: [372, 541], self: [264, 373] },
  day: { taught: [144, 484], self: [144, 484] },
};

/** `child`: whose page it is, where that is known; a parent with nobody connected has one panel. */
export function PageGlass({
  page,
  child,
  taught = !!child && isTaught(child),
}: {
  page: Page;
  child?: ParentView["child"];
  taught?: boolean;
}) {
  const heights =
    child === null && page !== "account" ? [276] : PANELS[page][taught ? "taught" : "self"];
  return (
    <div className={styles.openingPage} aria-hidden="true">
      {heights.map((height, i) => (
        <i key={i} className={glass} style={{ height }} />
      ))}
    </div>
  );
}

export function Opening({ name, page }: { name: string; page: Page }) {
  return (
    <>
      <p className={`${shell.title} ${styles.opening}`} role="status">
        Opening {name}
      </p>
      <PageGlass page={page} taught />
    </>
  );
}
