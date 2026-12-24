// Contact (/contact; founder, 2026-12-24): one screen. The three ways to reach Karman, the quickest first:
// the FAQ's question box, a free call, and the address for each kind of question. Words: site-copy.ts,
// section 131. Styles: teach.css (.ct).
import { Arrow } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { pairs, section } from "@/lib/marketing/site-copy";

export default function ContactSections() {
  const c = section(131);
  const others = pairs(c.others);
  const to = [`${ROUTES.schools}#start`, ROUTES.teach];
  return (
    <section className="pg-hero" id="top">
      <div className="mist" aria-hidden="true" />
      <div className="pg-in pg-two co-in">
        <div className="pg-say ct-say">
          <h1>{c.headline}</h1>
          <p className="lede">{c.text}</p>
          <ul className="ct-ways">
            {(
              [
                ["ask", ROUTES.faq],
                ["call", ROUTES.call],
              ] as const
            ).map(([k, href]) => (
              <li key={k}>
                <a href={href}>
                  <b>
                    {c[`${k} title`]}
                    <Arrow />
                  </b>
                  <span>{c[`${k} text`]}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <article className="co-card ct-write">
          <h2>{c["write title"]}</h2>
          <dl>
            {pairs(c.write).map(([what, email]) => (
              <div key={email}>
                <dt>{what}</dt>
                <dd>
                  <a href={`mailto:${email}`}>{email}</a>
                </dd>
              </div>
            ))}
            {others.map(([what, label], i) => (
              <div key={what}>
                <dt>{what}</dt>
                <dd>
                  <a href={to[i]}>{label}</a>
                </dd>
              </div>
            ))}
          </dl>
        </article>
      </div>
    </section>
  );
}
