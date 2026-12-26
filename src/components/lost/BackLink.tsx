"use client";

// The way back from a page that is not there: to the page before, or home when there is none (a link opened in a
// new tab). A plain link, so it works before the page's code does.
export default function BackLink({ children }: { children: string }) {
  return (
    <a
      href="/"
      onClick={(event) => {
        if (window.history.length < 2) return;
        event.preventDefault();
        window.history.back();
      }}
    >
      {children}
    </a>
  );
}
