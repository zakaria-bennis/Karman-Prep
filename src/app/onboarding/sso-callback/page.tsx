// Where Google and Microsoft send a student back, when the account was started on the plan-finder's
// own account step (_steps/AccountStep.tsx). It is the plan-finder's frame and landscape, with the
// fox saying the account is being saved, so the trip never passes the sign-in pages' cabin (founder,
// 2026-12-21). Clerk finishes the sign-in here (SsoReturn.tsx), then the plan-finder carries on.
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { SsoReturn } from "../_steps/SsoReturn";

export default function OnboardingSsoCallbackPage() {
  return (
    <SitePage kind="lit" bare noTheme drive="steps" className={litFonts}>
      <SsoReturn />
    </SitePage>
  );
}
