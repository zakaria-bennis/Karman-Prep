import SitePage from "@/components/site/SitePage";
import ContactSections from "@/components/site/company/ContactSections";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";

export const metadata = pageMeta(
  ROUTES.contact,
  "Contact Karman Prep about SAT tutoring",
  "Ask Karman a question, book a free call about SAT tutoring, or write to a person about your account, a payment or the guarantee."
);

export default function ContactPage() {
  return (
    <SitePage kind="lit" next="contact" className={litFonts}>
      <ContactSections />
    </SitePage>
  );
}
