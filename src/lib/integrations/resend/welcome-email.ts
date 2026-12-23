// The email a student gets when their Pro plan starts (src/emails/Welcome.tsx), sent through the checked
// transactional sender. Server only.
import { render } from "@react-email/components";
import { Welcome, welcomeSubject, type WelcomeProps } from "@/emails/Welcome";
import { resend, FROM } from "./client";
import { sendCheckedEmail } from "./send-checked-email";

/** Throws when the provider refuses it, so the caller can log it. */
export async function sendWelcomeEmail(to: string, props: WelcomeProps) {
  const html = await render(Welcome(props));
  return sendCheckedEmail(resend, { from: FROM, to, subject: welcomeSubject(props), html });
}
