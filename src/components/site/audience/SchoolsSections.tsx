// The Schools page, for principals and district leaders, in the For tutors page's shape: 1, what it does for
// them, beside a teacher's real Today and a caption for each part of it; 2, one class of the school portal, which answers four questions
// (ClassView over class-sample.ts, by the portal's own rules); 3, what students, teachers and leaders
// each get; 4, the districts already on Karman (PartnerMap); 5, how it starts, beside the book-a-call card
// (SchoolCallForm). It names no price: that is agreed on the call, and every main button leads there.
// The pictures are the portal itself over a made-up school (scripts/dev/school-page-shots.mjs).
// Words: site-copy.ts sections 101 to 105 and 141.
import AskFirst, { type First } from "@/components/site/AskFirst";
import ByMode from "@/components/site/ByMode";
import MacFrame from "@/components/site/MacFrame";
import { Arrow, Btn } from "@/components/site/parts";
import PhoneFrame, { PhoneStatus } from "@/components/site/PhoneFrame";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import { Moves } from "./bits";
import { CLASS_VIEWS } from "./class-sample";
import ClassView from "./ClassView";
import PartnerMap from "./PartnerMap";
import SchoolCallForm from "./SchoolCallForm";

/** Where every main button goes: the book-a-call card at the foot of the page. */
const CALL = "#call";

/** The phone's screen, in a file for fewer dots too. */
const PHONE = { wide: [600, 900], sizes: "274px" } as const;
/** The opening's devices: a phone screen has only the phone, the rest only the laptop (schools.css). */
const FIRST: readonly First[] = [
  { src: "/site/tutors/macbook", on: "(min-width: 641px)" },
  { src: "/site/school/today-desk", on: "(min-width: 641px)" },
  { src: "/site/school/today-phone", on: "(max-width: 640px)", narrow: PHONE },
];

export default function SchoolsSections() {
  const open = section(101);
  const gets = section(102);
  const how = section(103);
  const call = section(104);
  const view = section(141);
  const who = [
    ["Students", gets.students],
    ["Teachers", gets.teachers],
    ["School leaders", gets.leaders],
  ];
  return (
    <>
      <AskFirst pictures={FIRST} />
      {/* 1. What it does for a school, beside a teacher's Today */}
      <section className="pg-hero au-hero" id="top">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pg-two">
          <div className="pg-say">
            <h1>{open.headline}</h1>
            <p className="lede">{open.text}</p>
            <div className="pg-close">
              <div className="go-row">
                <Btn label={open.button} href={CALL} />
                <a className="more" href="#view">
                  {open["second button"]}
                  <Arrow />
                </a>
              </div>
            </div>
          </div>
          <figure className="sc-set">
            <MacFrame>
              <ByMode
                src="/site/school/today-desk"
                alt={open["on mac"]}
                width={1040}
                height={673}
              />
            </MacFrame>
            <PhoneFrame>
              <div className="scr-host">
                <PhoneStatus />
                <ByMode
                  src="/site/school/today-phone"
                  narrow={PHONE}
                  alt={open["on phone"]}
                  width={375}
                  height={822}
                />
              </div>
            </PhoneFrame>
            <figcaption className="sc-cap">
              <p>{open.caption}</p>
              <dl>
                {pairs(open["caption rows"]).map(([part, says]) => (
                  <div key={part}>
                    <dt>{part}</dt>
                    <dd>{says}</dd>
                  </div>
                ))}
              </dl>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* 2. One class, and the four questions it answers */}
      <section className="sect pg-sect" id="view" aria-labelledby="view-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in sc-in rv">
          <h2 id="view-h">{view.headline}</h2>
          <div className="sc-under">
            <ClassView name={view.class} views={CLASS_VIEWS} />
          </div>
        </div>
      </section>

      {/* 3. What each of them gets */}
      <section className="sect pg-sect" id="gets" aria-labelledby="gets-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in sc-in rv">
          <h2 id="gets-h">{gets.headline}</h2>
          <div className="sc-under">
            <div className="sc-gets">
              {who.map(([name, rows]) => (
                <section key={name}>
                  <h3>{name}</h3>
                  <ul>
                    {list(rows).map((row) => (
                      <li key={row}>
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M4 10.8l4 4 8-9.4" />
                        </svg>
                        {row}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            <p className="pg-small">{gets.note}</p>
          </div>
        </div>
      </section>

      <PartnerMap w={section(105)} />

      {/* 5. How it starts, beside the book-a-call card */}
      <section className="sect pg-sect pg-end" id="start" aria-labelledby="start-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pg-two rv">
          <div className="pg-say">
            <h2 id="start-h">{how.headline}</h2>
            <Moves rows={pairs(how.rows)} />
          </div>
          <SchoolCallForm heading={call.headline} />
        </div>
      </section>
    </>
  );
}
