// The guided intake lives in the home page's world (its valley, the site's type and buttons), so it
// loads the marketing site's styles, as the sign-in pages do, and then its own.
import "@/app/(site)/site-styles";
import "./intake.css";
import "./class-wheel.css";
import "./account.css";
import "./phone.css";
import "./wide.css";
import { PhoneKeys } from "@/components/auth/PhoneKeys";

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PhoneKeys />
      {children}
    </>
  );
}
