// What the search pages share (the college scores, the country pages): a section over the
// valley, the list of questions and answers, and the button to the free practice test.
// Styles: src/app/(site)/styles/search.css.
import type { ReactNode } from "react";
import { Arrow } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import type { Rule } from "@/lib/marketing/search/countries/types";

/** The pages' one yellow button. It opens the free test's own page, which asks for no account. */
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

/** `lang` is for a page in another language than the site's own. */
export function Opening({ lang, children }: { lang?: string; children: ReactNode }) {
  return (
    <section className="pg-hero sp" id="top" lang={lang}>
      <div className="mist" aria-hidden="true" />
      <div className="sp-open">{children}</div>
    </section>
  );
}

export function Part({ id, lang, children }: { id: string; lang?: string; children: ReactNode }) {
  return (
    <section className="sect pg-sect sp" aria-labelledby={id} lang={lang}>
      <div className="mist" aria-hidden="true" />
      <div className="sp-in rv">{children}</div>
    </section>
  );
}

/** Questions and answers, all open: nothing a reader or a search engine has to press to see. */
export function Answers({ items }: { items: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="sp-glass sp-qa">
      {items.map(([q, a]) => (
        <div key={q}>
          <dt>{q}</dt>
          <dd>{a}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Rules in a university's or a scholarship's own words, each named by a link to the page that says so. */
export function Rules({ list, today }: { list: readonly Rule[]; today: string }) {
  return (
    <dl className="sp-glass sp-qa">
      {list.map((r) => (
        <div key={r.name}>
          <dt>
            <a href={r.url} rel="noopener">
              {r.name}
            </a>
          </dt>
          <dd>
            {r.rule}
            {r.now && today <= r.now.until ? ` ${r.now.text}` : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Where the facts came from, and the day they were checked. */
export function Source({ text, link }: { text: string; link: readonly [string, string] }) {
  return (
    <p className="sp-source">
      {text}{" "}
      <a href={link[1]} rel="noopener">
        {link[0]}
      </a>
    </p>
  );
}
