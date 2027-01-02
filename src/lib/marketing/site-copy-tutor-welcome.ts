/** The words of /tutors/welcome (section 145 of site-copy.ts, which says how to edit them): the page a tutor reaches
 *  after paying, and the page an account that cannot hold the tutor plan is sent to. {email} is the signed-in
 *  account's own. In "create" and the other choices, " = " splits the button from the line under it. */
import { copyWithFills } from "./site-copy-format";

export const TUTOR_WELCOME = copyWithFills`
## 145 Tutors: after paying, or with the wrong account
parent headline: This is a parent account
student headline: This is a student account
team headline: This is a Karman team account
refused text: {email} can't be used for tutoring. You need a separate account with a different email.
create: Create a tutor account = You'll be signed out here first
have one: Sign in as a tutor = If you already have a tutor account
parent portal: Go to my portal = Stay in this parent account
student portal: Go to my portal = Stay in this student account
team portal: Go to my portal = Stay in this team account
confirming headline: Confirming your plan
confirming text: This usually takes a few seconds. Your tutor portal opens by itself.
failed headline: Your tutor plan didn't open
failed text: The payment page didn't load. You haven't been charged. Try again in a minute, or email {billing}.
failed button: Try again
late headline: We don't see your plan yet
late text: Stripe hasn't confirmed a tutor plan for {email}. If you already paid, don't pay again. Check once more, or write to us.
late button: Check again
unpaid link: I haven't paid yet
missing headline: Please sign in again
missing text: We couldn't open your account. Sign in and you'll come straight back here.
missing button: Sign in
help link: Contact us
no email: This account
sign out: Sign out
leaving: Signing you out
stuck: You're still signed in. Check your connection, then press the button again.
`;
