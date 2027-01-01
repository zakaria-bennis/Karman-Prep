// The Research page: a museum the visitor walks through (founder, 2026-12-24: photorealistic, "very easy to scroll", and
// there so that people "actually read the research"). The studies, each beside a picture that comes to life as the
// visitor comes to it, in one paragraph: what it found, what that means for a student, and the part of Karman built on it.
// Read as a plain page, a week at Karman and the studies behind each part of it follow, and the close.
// The words are ordinary text in the page, so they can be read, found and copied with or without the hall: without
// scripts, with motion held still, or when the visitor asks (Gallery.tsx), the same studies stand one under another
// with a photograph of each sculpture.
// Words: site-copy.ts, sections 81 to 84. Styles: gallery.css. The hall: lib/gallery.
import { BtnLink } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { GALLERY_BOOT } from "@/lib/gallery/boot";
import { WORKS, type WorkKey } from "@/lib/gallery/plan";
import { section } from "@/lib/marketing/site-copy";
import AskFirst, { type First } from "@/components/site/AskFirst";
import Gallery from "./Gallery";
import { Close } from "./parts";

/** Where to read each study: its DOI, checked 2026-10-26 (the steps one 2026-12-22; tutoring's journal version and
 *  the AI one 2026-12-24). */
export const STUDIES: Record<WorkKey, string> = {
  retrieval: "https://doi.org/10.1111/j.1467-9280.2006.01693.x",
  spacing: "https://doi.org/10.1111/j.1467-9280.2008.02209.x",
  review: "https://doi.org/10.1177/1529100612453266",
  mixed: "https://doi.org/10.1037/edu0000367",
  tutoring: "https://doi.org/10.3102/00028312231208687",
  steps: "https://doi.org/10.1037/apl0001040",
  ai: "https://doi.org/10.1073/pnas.2422633122",
};

/** "Name = what it is = study, study | ..."; a part may have no study yet. */
export const weekly = (line: string) =>
  line.split(" | ").map((item) => {
    const [name, what, studies] = item.split(" = ");
    return { name, what, studies: (studies?.split(", ") ?? []) as WorkKey[] };
  });

const WEEK = ["every day", "every week", "along the way"] as const;

/** The photograph that stands until the hall does (gallery.css). Read as a plain page, there is none. */
const FIRST: readonly First[] = [
  { src: "/gallery/open", on: "(prefers-reduced-motion: no-preference)" },
];

export default function ResearchSections() {
  const open = section(81);
  const f = section(82);
  const close = section(83);
  const week = section(84);
  return (
    <>
      <AskFirst pictures={FIRST} names={["day", "dusk"]} />
      <section className="gl" id="top" suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: GALLERY_BOOT }} />
        <Gallery
          words={{
            way: open.way,
            before: open.before,
            after: open.after,
            read: open.read,
            walk: open.walk,
            leave: open.leave,
          }}
          names={WORKS.map((key) => f[`${key} short`])}
        />
        <div className="gl-open gl-stop">
          <div className="gl-pin">
            <div className="gl-say">
              <h1>{open.headline}</h1>
              <p className="lede">{open.text}</p>
              <div className="go-row">
                {/* the same for someone signed in: no way to the portal here (founder, 2026-12-28) */}
                <BtnLink className="btn" label={open.button} href={ROUTES.start} />
              </div>
            </div>
          </div>
        </div>
        <ol className="gl-works">
          {WORKS.map((key) => (
            <li className="gl-stop" id={key} key={key}>
              <article className="gl-pin" aria-labelledby={`${key}-h`}>
                {/* one for each mode: a browser only fetches the one that shows */}
                {(["day", "dusk"] as const).map((hour) => (
                  // eslint-disable-next-line @next/next/no-img-element -- a small still, asked for only when it shows
                  <img
                    className="gl-still"
                    key={hour}
                    data-hour={hour}
                    src={`/gallery/still-${key}-${hour}.webp`}
                    width={960}
                    height={960}
                    loading="lazy"
                    decoding="async"
                    alt=""
                  />
                ))}
                <div className="gl-say">
                  <h2 id={`${key}-h`}>{f[`${key} name`]}</h2>
                  <p>{f[`${key} text`]}</p>
                  <p className="gl-src">
                    <cite>{f[`${key} source`]}</cite>{" "}
                    <a
                      href={STUDIES[key]}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${f["read link"]}: ${f[`${key} source`]}`}
                    >
                      {f["read link"]}
                    </a>
                  </p>
                </div>
              </article>
            </li>
          ))}
        </ol>
      </section>

      <section className="sect pg-sect co-tall gl-week" id="week" aria-labelledby="week-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in co-in">
          <h2 className="rv" id="week-h">
            {week.headline}
          </h2>
          <dl>
            {WEEK.map((when) => (
              <div className="rv" key={when}>
                <dt>{when[0].toUpperCase() + when.slice(1)}</dt>
                {weekly(week[when]).map(({ name, what, studies }) => (
                  <dd key={name}>
                    <h3>{name}</h3>
                    <p>{what}</p>
                    {studies.length ? (
                      <p className="gl-behind">
                        {week[studies.length > 1 ? "studies label" : "study label"]}
                        {studies.map((key) => (
                          <a href={`#${key}`} key={key}>
                            {f[`${key} short`]}
                          </a>
                        ))}
                      </p>
                    ) : null}
                  </dd>
                ))}
              </div>
            ))}
          </dl>
        </div>
      </section>

      <Close id="start" headline={close.headline} text={close.text} button={close.button} />
    </>
  );
}
