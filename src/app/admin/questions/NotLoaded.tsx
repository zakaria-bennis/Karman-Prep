// What an admin page of questions says when the database did not answer. The database's own words go to the
// server's log, never on the page.
export const NotLoaded = () => (
  <p role="alert" className="mx-auto max-w-5xl px-5 py-8 text-sm text-[color:var(--late)]">
    The questions didn&apos;t load. Try again.
  </p>
);
