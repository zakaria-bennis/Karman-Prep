// Teach at Karman (/teach; founder, 2026-12-24: a real application, with a video, in place of an email link).
// Two screens: what teaching here is beside how applying works, then the application itself. Words:
// site-copy.ts, sections 121 to 123. Styles: teach.css.
import { Moves, TickCard } from "@/components/site/audience/bits";
import { Btn } from "@/components/site/parts";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import ApplyForm from "./ApplyForm";

export default function TeachSections() {
  const open = section(121);
  const how = section(122);
  const form = section(123);
  return (
    <>
      <section className="pg-hero au-hero" id="top">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pg-two">
          <div className="pg-say">
            <h1>{open.headline}</h1>
            <p className="lede">{open.text}</p>
            <div className="pg-close">
              <div className="go-row">
                <Btn label={open.button} href="#apply" />
              </div>
              <p className="fine">{open["button note"]}</p>
            </div>
          </div>
          <TickCard title={open["card title"]} rows={pairs(open.rows)} />
        </div>
      </section>
      <section className="sect pg-sect co-tall" id="how" aria-labelledby="how-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pg-two te-two">
          <div className="pg-say">
            <h2 id="how-h">{how.headline}</h2>
            <Moves rows={pairs(how.steps)} />
          </div>
          <ApplyForm heading={form.heading} prompts={list(form.prompts)} done={form.done} />
        </div>
      </section>
    </>
  );
}
