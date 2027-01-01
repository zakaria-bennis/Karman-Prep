/* The answers to something sent to us: a scholarship claim, a score report we could not accept, a school that asks for a
 * call. Pure. */
import { COHORT_SCHOLARSHIP } from "@/lib/marketing/offer";
import { SUPPORT } from "@/lib/tutor-parent/model";
import { ASK, type Mail } from "./mail";
import { named } from "./student";

/** `said` is the portal's own title and line for the claim (settings-rules.ts, claimLine), so both say the same. */
export const scholarshipAnswer = (p: {
  first: string | null;
  status: "approved" | "rejected" | "paid";
  said: { title: string; body: string };
  url: string;
}): Mail => {
  const no = p.status === "rejected";
  return {
    subject: no ? named(p.first, `about your claim for ${COHORT_SCHOLARSHIP.name}`) : p.said.title,
    peek: no ? "We checked it, and here is why it was not accepted." : p.said.body,
    picture: no ? "river-night" : "river-day",
    title: p.said.title,
    body: [
      no ? "We checked it by hand. This is the reason:" : p.said.body,
      no && { quote: p.said.body, from: SUPPORT },
      no && "If you think we got it wrong, reply to this email and tell us.",
      { button: "Open my scholarship", href: p.url },
    ],
    foot: ASK,
  };
};

/** Says what to do, and accuses nobody: a wrong file is likelier than a false one. */
export const reportRefused = (p: { first: string | null; url: string }): Mail => ({
  subject: named(p.first, "we couldn't accept your score report"),
  peek: "Send it again, straight from your College Board account.",
  picture: "river-night",
  title: "We couldn't accept your score report",
  body: [
    "We check every report by hand, and we couldn't confirm that this one came from the College Board. Until we have one we can confirm, it doesn't count.",
    "Download the PDF from your College Board account and send it as it is.",
    { button: "Send it again", href: p.url },
  ],
  foot: "Think we got it wrong? Reply to this email and tell us.",
});

/** A school asked for a call on /schools. The same promise the form makes once it is sent. */
export const schoolCallAsked = (): Mail => ({
  subject: "We have your request for a call",
  peek: "We'll write within three business days to find a time.",
  picture: "river-day",
  title: "Your call is requested",
  body: [
    "We'll write to you within three business days to find a time that suits you. There is nothing else to fill in.",
    "Want to tell us more first, or did your plans change? Reply to this email.",
  ],
});
