// What the search pages share (the college scores, the country pages): a section over the
// valley, the list of questions and answers, and the button to the free practice test.
// Styles: src/app/(site)/styles/search.css.
import type { ReactNode } from "react";
import { Arrow } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import {
  LANGUAGES,
  OTHER_LANGS,
  spokenIn,
  type Lang,
} from "@/lib/marketing/search/countries/languages";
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

/** The first thing in the opening of a page that is written in two languages: both names, side by side, with
 *  the one being read filled in. `at` holds each one's address; a page in one language has none. */
export function LanguageSwitch({ lang, at }: { lang: Lang; at?: Record<string, string> }) {
  if (!at) return null;
  return (
    <nav className="sp-glass sp-lang" aria-label={LANGUAGES[lang].label} dir="ltr">
      {(["en", ...OTHER_LANGS] as const)
        .filter((code) => at[code])
        .map((code) => (
          <a
            key={code}
            href={at[code]}
            hrefLang={code}
            lang={code}
            aria-current={code === lang ? "page" : undefined}
          >
            {LANGUAGES[code].name}
          </a>
        ))}
    </nav>
  );
}

/** The page's language, for Bing, which reads this and not the language links that Google does. The site's own
 *  <html> says English on every page. React moves it into the page's head. */
export function SpokenLanguage({ lang }: { lang: Lang }) {
  return <meta httpEquiv="content-language" content={lang} />;
}

/** `lang` is for a page in another language than the site's own. */
export function Opening({ lang = "en", children }: { lang?: Lang; children: ReactNode }) {
  return (
    <section className="pg-hero sp" id="top" {...spokenIn(lang)}>
      <div className="mist" aria-hidden="true" />
      <div className="sp-open">{children}</div>
    </section>
  );
}

export function Part({
  id,
  lang = "en",
  children,
}: {
  id: string;
  lang?: Lang;
  children: ReactNode;
}) {
  return (
    <section className="sect pg-sect sp" aria-labelledby={id} {...spokenIn(lang)}>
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
