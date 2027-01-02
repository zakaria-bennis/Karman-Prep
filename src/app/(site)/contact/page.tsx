import SitePage from "@/components/site/SitePage";
import ContactSections from "@/components/site/company/ContactSections";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import "../styles/more-wide.css";
import "../styles/contact-wide.css";

export const metadata = pageMeta(
  ROUTES.contact,
  "Contact Karman Prep about SAT tutoring",
  "Ask Karman a question, book a free call about SAT tutoring, or write to a person about your account, a payment or the guarantee."
);

/** The room for this screen and this hour, asked for with the page (contact-room.css has the same shapes). */
const ROOM_FIRST = [
  ["wide", "(min-aspect-ratio: 5/4)"],
  ["tablet", "(min-width: 720px) and (max-aspect-ratio: 1249/1000)"],
  ["phone", "(max-width: 719.98px) and (max-aspect-ratio: 1249/1000)"],
].flatMap(([shape, screen]) =>
  [
    ["day", "light"],
    ["night", "dark"],
  ].map(([hour, scheme]) => (
    <link
      key={shape + hour}
      rel="preload"
      as="image"
      href={`/site/contact/room-${shape}-${hour}.webp`}
      media={`${screen} and (prefers-color-scheme: ${scheme})`}
      fetchPriority="high"
    />
  ))
);

/** The letters on the line, which the page's styles name last: on a phone they came long after the room. */
const LETTERS_FIRST = [
  ["day", "light"],
  ["night", "dark"],
].map(([hour, scheme]) => (
  <link
    key={hour}
    rel="preload"
    as="image"
    href={`/site/contact/letters-${hour}.webp`}
    media={`(max-width: 640px) and (prefers-color-scheme: ${scheme})`}
    fetchPriority="high"
  />
));

export default function ContactPage() {
  return (
    <SitePage kind="lit" next="contact" className={`${litFonts} tight`}>
      {ROOM_FIRST}
      {LETTERS_FIRST}
      <ContactSections />
    </SitePage>
  );
}
