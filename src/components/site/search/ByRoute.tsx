"use client";
// Whose way in is it? Where the SAT is the way into the universities at home for some students and not for
// others (Turkey: YKS for a Turkish citizen schooled in Turkey, the SAT for students from abroad), the page asks
// before it shows a score: one tap, the rule in a sentence, and the list of scores that is that visitor's opens
// under it. Every answer is in the page as it arrives, so a search engine reads them all. Words and rules:
// lib/marketing/search/countries.
import { useState } from "react";
import type { CountryPage, Lang } from "@/lib/marketing/search/countries/types";
import { FIELDS } from "@/lib/marketing/search/programs";
import Programs from "./Programs";

export default function ByRoute({
  slug,
  lang,
  who,
  home,
  today,
}: {
  slug: string;
  lang: Lang;
  who: NonNullable<CountryPage["who"]>;
  home: CountryPage["home"];
  today: string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const opens = picked === null ? undefined : who.choices[picked].opens;
  return (
    <>
      <div className="sp-glass spr">
        <h2 id="spr-who">{who.headline}</h2>
        <div className="spr-choices" role="group" aria-labelledby="spr-who">
          {who.choices.map((c, i) => (
            <button
              key={c.label}
              type="button"
              aria-pressed={i === picked}
              onClick={() => setPicked(i === picked ? null : i)}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="spr-says" aria-live="polite">
          <p hidden={picked !== null}>{who.ask}</p>
          {who.choices.map((c, i) => (
            <p key={c.label} hidden={i !== picked} data-opens={c.opens}>
              {c.answer}
            </p>
          ))}
        </div>
        <p className="spr-source">
          {who.source.text}{" "}
          <a href={who.source.link[1]} rel="noopener">
            {who.source.link[0]}
          </a>
        </p>
      </div>
      <Programs
        slug={slug}
        lang={lang}
        home={home}
        today={today}
        start={opens && (opens === "home" ? "home" : FIELDS[0])}
      />
    </>
  );
}
