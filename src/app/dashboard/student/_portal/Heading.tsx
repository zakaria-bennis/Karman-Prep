// The page's heading in the shell (Shell.tsx): its name, or, for a page inside another, the way back
// above its name (Where.tsx).
//
// Account names its open folder in the heading, which Settings reports once it runs (its trail). On the
// server's page it has not run, so the shell names the folder from the address (accountEarly): a
// desktop always has one open beside the list, a phone shows the list alone under "Account". While
// the screen is not known both headings are drawn and the screen's own width shows one
// (shell.module.css); the other is display: none, so a screen reader and the Tab key only ever meet
// one heading (first-paint.spec.ts). Neither has a box of its own, so the heading that stays is the
// same element once scripts run, and its glass does not arrive a second time.
import type { Trail } from "./MistakeLog";
import type { Plan } from "./plans";
import { NAMES, askedFolder } from "./settingsFolders";
import styles from "./shell.module.css";
import { Where } from "./Where";

type Back = { from: string; onBack: () => void } | null;

/** Account's heading before the screen is known: the folder ?folder= opens on any screen, or, with
 *  none asked for, Profile beside the list on a desktop. */
export function accountEarly(
  folder: string | null,
  plan: Plan,
  cohort: boolean,
  guarantee = false
) {
  const asked = askedFolder(folder, plan, cohort, guarantee);
  const back = { back: "Account", go: () => undefined };
  return {
    trail: asked ? ({ name: NAMES[asked], ...back } satisfies Trail) : null,
    desk: asked ? null : NAMES.profile,
  };
}

export function Heading({
  back,
  name,
  nameKey,
  long,
  desk,
}: {
  back: Back;
  name: string;
  nameKey: string;
  long?: boolean;
  /** the desktop's open folder while the screen is not known: both headings are drawn */
  desk?: string | null;
}) {
  // `only`: which screen shows this one while both are drawn
  const draw = (to: Back, title: string, key: string, only?: "phone" | "desk") =>
    to ? (
      <Where from={to.from} onBack={to.onBack} only={only}>
        <h1 className={styles.title} key={key} data-long>
          {title}
        </h1>
      </Where>
    ) : (
      <h1 className={styles.title} key={key} data-long={long || undefined} data-only={only}>
        {title}
      </h1>
    );
  if (!desk) return draw(back, name, nameKey);
  return (
    <>
      {draw(back, name, nameKey, "phone")}
      {draw({ from: "Account", onBack: () => undefined }, desk, desk, "desk")}
    </>
  );
}
