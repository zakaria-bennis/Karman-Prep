// A parent's phone on the Private tutoring page (founder, 2026-12-29: "turn this into a phone like text message"):
// what their student's tutor texts after a session, and one answer. The look of Messages is the home page's (.txt,
// painted.css), in the page's own light or dark; what differs here is in private.css (.pv-phone). Words: site-copy.ts,
// section 35, where a line is the "tutor" or the "parent" speaking.
import PhoneFrame, { PhoneStatus } from "@/components/site/PhoneFrame";
import { pairs } from "@/lib/marketing/site-copy-format";

export default function ParentTexts({
  label,
  tutor,
  when,
  texts,
}: {
  label: string;
  tutor: string;
  when: string;
  texts: string;
}) {
  const said = pairs(texts);
  return (
    <div className="pv-phone" role="group" aria-label={label}>
      <PhoneFrame>
        <div className="scr-host">
          <div className="scr txt">
            <PhoneStatus />
            <div className="txt-view">
              <div className="txt-thread">
                <small>{when}</small>
                {said.map(([who, text], i) => (
                  <p
                    key={text}
                    // the last bubble of a run carries the tail, as on a phone
                    className={`${who === "parent" ? "me" : ""} ${said[i + 1]?.[0] === who ? "" : "tail"}`.trim()}
                  >
                    {text}
                  </p>
                ))}
              </div>
            </div>
            <div className="txt-top">
              <i className="txt-back" aria-hidden="true">
                <svg viewBox="0 0 12 20">
                  <path d="M10 2 2 10l8 8" />
                </svg>
              </i>
              <span className="txt-face" aria-hidden="true">
                {tutor[0]}
              </span>
              <b>
                <span>{tutor}</span>
              </b>
            </div>
            <div className="txt-bar" aria-hidden="true">
              <i>
                <svg viewBox="0 0 20 20">
                  <path d="M10 3v14M3 10h14" />
                </svg>
              </i>
              <span>iMessage</span>
            </div>
          </div>
        </div>
      </PhoneFrame>
    </div>
  );
}
