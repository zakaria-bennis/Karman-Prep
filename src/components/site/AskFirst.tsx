// Asks for a page's opening pictures with the page itself, so they come with the words (founder, 2026-12-30). A day
// and night picture (ByMode.tsx) waits for its place on screen, which a browser only knows once every style has
// arrived: on a slow phone that is seconds too late for the picture everyone came to see. The files are the same ones,
// asked for sooner. Put here only what shows before any scrolling, the most important first.
//
// The links go by the device's light or dark, the only thing known before any script runs. For a visitor who chose the
// other one on the switch, the script asks for that one too (as SitePage.tsx does for the valley's photograph).
import { MODES, srcSetOf, type Narrow } from "./ByMode";

export interface First {
  /** As in ByMode: the address up to "-day.webp" or "-night.webp". */
  src: string;
  /** The screens that show it, as a media query; left out, all of them. */
  on?: string;
  /** As on its ByMode, or a phone would be sent both files. */
  narrow?: Narrow;
}

const and = (...queries: (string | undefined)[]) => queries.filter(Boolean).join(" and ");
const LIGHT = "(prefers-color-scheme: light)";
const DARK = "(prefers-color-scheme: dark)";

/** One picture for the script: its two files, the screens that show it, its two srcsets and its sizes. */
type Asked = [day: string, night: string, on: string, sets?: [string, string], sizes?: string];
const boot = (list: Asked[]) =>
  `try{var m=document.getElementById("ks").dataset.mode;if(m!==(matchMedia("${LIGHT}").matches?"light":"dark"))${JSON.stringify(list)}.forEach(function(p){if(p[2]&&!matchMedia(p[2]).matches)return;var l=document.createElement("link");l.rel="preload";l.as="image";l.fetchPriority="high";if(p[3]){l.imageSrcset=p[3][m==="light"?0:1];l.imageSizes=p[4]}l.href=p[m==="light"?0:1];document.head.appendChild(l)})}catch(e){}`;

export default function AskFirst({
  pictures,
  names = MODES,
}: {
  pictures: readonly First[];
  /** What the day file and the night file end in. */
  names?: readonly [day: string, night: string];
}) {
  const [day, night] = names;
  return (
    <>
      {pictures.flatMap(({ src, on, narrow }) =>
        [
          [day, LIGHT],
          [night, DARK],
        ].map(([name, scheme]) => (
          <link
            key={src + name}
            rel="preload"
            as="image"
            href={`${src}-${name}.webp`}
            {...(narrow && { imageSrcSet: srcSetOf(src, name, narrow), imageSizes: narrow.sizes })}
            media={and(on, scheme)}
            fetchPriority="high"
          />
        ))
      )}
      <script
        dangerouslySetInnerHTML={{
          __html: boot(
            pictures.map(
              ({ src, on, narrow }): Asked => [
                `${src}-${day}.webp`,
                `${src}-${night}.webp`,
                on ?? "",
                ...((narrow
                  ? [[srcSetOf(src, day, narrow), srcSetOf(src, night, narrow)], narrow.sizes]
                  : []) as [[string, string], string] | []),
              ]
            )
          ),
        }}
      />
    </>
  );
}
