// The pages a phone shows one at a time behind a pager and a desktop shows side by side, of those a
// visit can open first: the Library's first screen, Rewards and Settings. (Progress, Chat and the
// Mistake Log wait for the browser, useMounted.ts, and by then the screen is known.) Until the screen
// is known (rail null: the server's page) every panel is drawn, marked, with the pager; on a phone
// CSS shows only the current one and on a desktop it hides the pager (library.module.css). Once the
// screen is known the page draws the same thing itself, so the first paint is already the settled
// layout (first-paint.spec.ts).

/** The marks on a panel: `on` is the one a phone shows. */
export const panel = (on: boolean) => ({ "data-panel": "", "data-on": on || undefined });
