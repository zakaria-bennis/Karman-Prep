// Which page of a long list of questions this is, and the way to the ones beside it. Plain links, so a page can
// be opened in a new tab and Back returns to it.
import Link from "next/link";
import { PAGE_SIZE } from "@/lib/admin/question-list";

const n = (value: number) => value.toLocaleString("en-US");
const BUTTON =
  "inline-flex min-h-11 items-center max-sm:flex-1 max-sm:justify-center rounded-lg border border-[color:var(--line)] bg-[color:var(--card)] px-3 text-sm font-medium text-[color:var(--ink)]";

export function Pager({
  page,
  pages,
  total,
  href,
}: {
  page: number;
  pages: number;
  total: number;
  /** The address of a page of this list. */
  href: (page: number) => string;
}) {
  if (pages <= 1) return null;
  const from = (page - 1) * PAGE_SIZE + 1;
  const step = (to: number, word: string) =>
    to < 1 || to > pages ? (
      <span className={`${BUTTON} opacity-40`} aria-disabled="true">
        {word}
      </span>
    ) : (
      // the next hundred are read when asked for, not because the link came into sight
      <Link className={BUTTON} href={href(to)} prefetch={false}>
        {word}
      </Link>
    );
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center gap-2 py-2">
      {step(page - 1, "Previous page")}
      <span className="px-1 text-sm tabular-nums text-[color:var(--ink)] max-sm:order-first max-sm:basis-full">
        {n(from)} to {n(Math.min(total, page * PAGE_SIZE))} of {n(total)}
      </span>
      {step(page + 1, "Next page")}
    </nav>
  );
}
