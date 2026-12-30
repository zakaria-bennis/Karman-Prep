// What the college scores page is made of: its opening, a section over the valley, and the button to the
// free practice test. Styles: src/app/(site)/styles/search.css.
import type { ReactNode } from "react";
import { Arrow } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";

/** The page's one yellow button. It opens the free test's own page, which asks for no account. */
export function TestButton({ label }: { label: string }) {
  return (
    <a className="btn" href={ROUTES.freeTest} data-track="free-test-link">
      <span className="lb">{label}</span>
      <span className="go">
        <Arrow />
      </span>
    </a>
  );
}

export function Opening({ children }: { children: ReactNode }) {
  return (
    <section className="pg-hero sp" id="top">
      <div className="mist" aria-hidden="true" />
      <div className="sp-open">{children}</div>
    </section>
  );
}

export function Part({ id, children }: { id: string; children: ReactNode }) {
  return (
    <section className="sect pg-sect sp" aria-labelledby={id}>
      <div className="mist" aria-hidden="true" />
      <div className="sp-in rv">{children}</div>
    </section>
  );
}
