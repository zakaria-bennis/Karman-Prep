// Next.js runs this in the browser before a page's own code, so a fault in the first moments is heard too. It only
// listens here: see lib/observability/browser-errors.ts.
import { pageChanges, watchErrors } from "@/lib/observability/browser-errors";
import { moveBegins } from "@/lib/student/moving";

watchErrors();

export const onRouterTransitionStart = (to: string) => {
  moveBegins(to);
  pageChanges(to);
};
