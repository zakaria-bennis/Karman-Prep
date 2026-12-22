import { Button, Heading, Text } from "@react-email/components";
import * as React from "react";
import { Layout } from "./_shared/Layout";

/** Sent once, about a day before a free trial's first payment (founder, 2026-12-21: the payment
 *  page promises this reminder). Short and plain: the day, the amount, and how to stop. */
export interface TrialEndingProps {
  /** "Maya", or null when no name is known. */
  firstName: string | null;
  /** The student a parent is paying for; left out when the reader is the student. */
  forName?: string | null;
  /** "Pro". */
  plan: string;
  /** How many free days the trial had. */
  days: number;
  /** The day the first payment is taken: "December 24". */
  day: string;
  /** "$199". */
  amount: string;
  /** The plan screen, where the plan can be cancelled. */
  planUrl: string;
}

export const trialEndingSubject = (p: Pick<TrialEndingProps, "day" | "forName">) =>
  `${p.forName ? `${p.forName}'s` : "Your"} free trial ends ${p.day}`;

/** The email's words, in order, so a test can read them without rendering. */
export function trialEndingLines(p: TrialEndingProps): string[] {
  return [
    p.firstName ? `Hi ${p.firstName},` : "Hi,",
    `${p.forName ? `${p.forName}'s` : "Your"} ${p.days} free days of ${p.plan} end on ${p.day}.`,
    `That day your first payment of ${p.amount} is taken, and ${p.plan} stays open.`,
    p.forName
      ? "Want to stop? Cancel before then with the button below and you pay nothing."
      : "Want to stop? Cancel before then on your plan screen and you pay nothing.",
  ];
}

export const trialEndingButton = (p: Pick<TrialEndingProps, "forName">) =>
  p.forName ? "Open the plan" : "Open my plan";
export const TRIAL_ENDING_FOOT = "Questions? Reply to this email. A person answers.";

export function TrialEnding(props: TrialEndingProps) {
  return (
    <Layout preview={`Your first payment of ${props.amount} is on ${props.day}.`}>
      <Heading style={{ color: "#0f172a", fontSize: 22, marginTop: 0, marginBottom: 12 }}>
        {trialEndingSubject(props)}
      </Heading>
      {trialEndingLines(props).map((line) => (
        <Text key={line} style={{ color: "#334155", fontSize: 16, lineHeight: 1.5 }}>
          {line}
        </Text>
      ))}
      <Button
        href={props.planUrl}
        style={{
          backgroundColor: "#f9b548",
          color: "#24160a",
          padding: "12px 24px",
          borderRadius: 8,
          fontSize: 16,
          fontWeight: 700,
          textDecoration: "none",
          display: "inline-block",
          marginTop: 8,
        }}
      >
        {trialEndingButton(props)}
      </Button>
      <Text style={{ color: "#64748b", fontSize: 13, marginTop: 24 }}>{TRIAL_ENDING_FOOT}</Text>
    </Layout>
  );
}

export default TrialEnding;
