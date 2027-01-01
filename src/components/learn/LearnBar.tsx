// The top bar of the Learn pages that are not a quiz or a stage of their own (a lesson, earlier results, a saved
// practice): the portals' one bar, with the Library as the way back. A page that needs it draws it first. It stood
// over every Learn page, hidden by rules that had the browser look through the whole page at each change.
import { PageBar } from "@/components/portal-kit/PageBar";
import s from "./learnBar.module.css";

/** In the page's flow (sticky, not fixed), so it never covers a page's title at any width. */
export function LearnBar() {
  return (
    <header className={s.top}>
      <PageBar from="Library" href="/dashboard/student?page=library" />
    </header>
  );
}
