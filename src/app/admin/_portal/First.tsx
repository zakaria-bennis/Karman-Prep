import { ui } from "./ui";

/** Under a list that stops: how many of them it shows. Nothing when it shows them all. `of` is null when
 *  only that there are more is known. */
export function First({ n, of }: { n: number; of: number | null }) {
  if (n === 0 || (of !== null && of <= n)) return null;
  const say = (x: number) => x.toLocaleString("en-US");
  return (
    <p className={ui.note}>
      {of === null
        ? `The first ${say(n)} are shown.`
        : `The first ${say(n)} of ${say(of)} are shown.`}
    </p>
  );
}
