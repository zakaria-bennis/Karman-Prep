import Link from "next/link";
import { moreOf, STEP } from "./shown";
import { ui } from "./ui";

/** Under a list that stops: how many of them it shows. Nothing when it shows them all. `of` is null when
 *  only that there are more is known. `path` is the list's address, where the next ones can be asked for. */
export function First({ n, of, path }: { n: number; of: number | null; path?: string }) {
  if (n === 0 || (of !== null && of <= n)) return null;
  const say = (x: number) => x.toLocaleString("en-US");
  const note = (
    <p className={ui.note}>
      {of === null
        ? `The first ${say(n)} are shown.`
        : `The first ${say(n)} of ${say(of)} are shown.`}
    </p>
  );
  // a list that gave fewer than were asked for has no more to give
  if (!path || of === null || n % STEP) return note;
  return (
    <div className={ui.actions}>
      {note}
      {/* read when it is pressed, not because it came into sight */}
      <Link
        className={ui.btn}
        data-kind="small"
        href={moreOf(path, n)}
        scroll={false}
        prefetch={false}
      >
        Show {say(Math.min(STEP, of - n))} more
      </Link>
    </div>
  );
}
