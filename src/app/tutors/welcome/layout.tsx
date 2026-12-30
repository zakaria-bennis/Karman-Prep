// The tutor's welcome stands in the room of the sign-in page and shares the marketing frame (SitePage), so it loads
// the site's styles, and then its own.
import "@/app/(site)/site-styles";
import "./welcome.css";

export default function TutorWelcomeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
