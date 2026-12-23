import { Button, Heading, Text } from "@react-email/components";
import * as React from "react";
import { Layout } from "./_shared/Layout";

/** Sent once, to the student, the moment their Pro plan starts (paid, or with free days first). One
 *  thing to do next: the level check, or the study plan when the level check is already done. */
export interface WelcomeProps {
  /** "Maya", or null when no name is known. */
  firstName: string | null;
  /** "Pro". */
  plan: string;
  /** Whether the student has finished the level check. */
  checked: boolean;
  /** Where the button goes: the level check, or the portal. */
  url: string;
}

/** The picture across the top: our own clouds (public/places/clouds) with the logo in the sky. */
const PICTURE = "https://karmanprep.com/brand/email-welcome.jpg";

export const welcomeSubject = (p: Pick<WelcomeProps, "plan">) => `Welcome to Karman ${p.plan}`;

/** The email's words, in order, so a test can read them without rendering. */
export function welcomeLines(p: WelcomeProps): string[] {
  return [
    p.firstName ? `Hi ${p.firstName},` : "Hi,",
    p.checked
      ? `${p.plan} is on, and your study plan is ready. It starts with the skills that will raise your score the most.`
      : `${p.plan} is on. Start with the level check: 22 questions that build your study plan around the skills that will raise your score the most.`,
  ];
}

export const welcomeButton = (p: Pick<WelcomeProps, "checked">) =>
  p.checked ? "Open my study plan" : "Start the level check";
export const WELCOME_FOOT = "Questions? Reply to this email. A person answers.";

export function Welcome(props: WelcomeProps) {
  const [hello, ...lines] = welcomeLines(props);
  return (
    <Layout preview={lines[0]} picture={PICTURE}>
      <Heading style={{ color: "#0f172a", fontSize: 26, marginTop: 0, marginBottom: 12 }}>
        {welcomeSubject(props)}
      </Heading>
      {[hello, ...lines].map((line) => (
        <Text key={line} style={{ color: "#334155", fontSize: 16, lineHeight: 1.5 }}>
          {line}
        </Text>
      ))}
      <Button
        href={props.url}
        style={{
          backgroundColor: "#f9b548",
          color: "#24160a",
          padding: "14px 28px",
          borderRadius: 8,
          fontSize: 16,
          fontWeight: 700,
          textDecoration: "none",
          display: "inline-block",
          marginTop: 8,
        }}
      >
        {welcomeButton(props)}
      </Button>
      <Text style={{ color: "#64748b", fontSize: 13, marginTop: 24 }}>{WELCOME_FOOT}</Text>
    </Layout>
  );
}

export default Welcome;
