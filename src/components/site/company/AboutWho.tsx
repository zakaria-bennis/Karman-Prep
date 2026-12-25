// Who is behind Karman, on the About page: the founder and the students taught one-on-one, then the rest of the
// tutors (founder's pick of two, 2026-12-25: "A, one tutor"). It says what the students gained, not what the
// founder scored. People and photos: lib/marketing/tutors.ts. Words: site-copy.ts, section 66; they are this
// page's own, because the home page's can be changed live and this page is built once.
// Styles: about-who.css.
import { pairs, section } from "@/lib/marketing/site-copy";
import { TUTOR_PHOTOS, tutorsShown } from "@/lib/marketing/tutors";

export default function AboutWho() {
  const who = section(66);
  const founder = TUTOR_PHOTOS.find((t) => t.founder)!;
  const team = tutorsShown(pairs(who.credentials)).filter((t) => t.src !== founder.src);
  return (
    <section className="sect pg-sect" id="who" aria-labelledby="who-h">
      <div className="mist" aria-hidden="true" />
      <div className="pg-in co-in aw rv">
        <div className="aw-first">
          {/* eslint-disable-next-line @next/next/no-img-element -- small WebP; the Workers build serves images unoptimized */}
          <img src={founder.src} alt={founder.name} width={480} height={480} loading="lazy" />
          <div>
            <h2 id="who-h">{who.headline}</h2>
            <p className="lede">{who.text.replace("{name}", founder.name)}</p>
            <p className="lede">{who.team}</p>
            <p className="pg-small">{who.source}</p>
          </div>
        </div>
        <ul className="aw-team">
          {team.map((t) => (
            <li key={t.src}>
              {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
              <img src={t.src} alt="" width={132} height={132} loading="lazy" />
              <h3>{t.name}</h3>
              <p>{t.line}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
