// Contact (/contact): one screen. The visitor texts Karman, and the ways to reach us are in the conversation: a
// free call, our addresses by subject, and a message sent from right there. On a laptop or an iPad it is on a
// tablet standing in Karman's writing room (ContactRoom.tsx); on a phone the conversation is the page itself, with no
// phone drawn. Words: site-copy.ts, section 131. Styles: contact.css, contact-wide.css and contact-room.css.
import PhoneFrame, { PhoneStatus } from "@/components/site/PhoneFrame";
import { SITE, section, type CopySection } from "@/lib/marketing/site-copy";
import ContactChat from "./ContactChat";
import ContactRoom from "./ContactRoom";

export default function ContactSections() {
  const words: CopySection = {
    ...section(131),
    "error name": SITE["form error your name"],
    "error email": SITE["form error email"],
  };
  // the title stands on both sides of the tablet: "Talk to" and "Karman"
  const cut = words.headline.lastIndexOf(" ");
  return (
    <section className="ct" id="top">
      <ContactRoom />
      <h1>
        <span>{words.headline.slice(0, cut)}</span> <span>{words.headline.slice(cut + 1)}</span>
      </h1>
      <PhoneFrame>
        <div className="scr-host">
          <div className="scr txt ct-chat">
            <PhoneStatus />
            <ContactChat words={words} />
          </div>
        </div>
      </PhoneFrame>
    </section>
  );
}
