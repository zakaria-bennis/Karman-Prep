import { Button, Heading, Text } from "@react-email/components";
import * as React from "react";
import { Layout } from "./_shared/Layout";

/** Sent once, to the person who paid, when a bank payment fails after Stripe accepted it (founder,
 *  2026-11-29: "Yeah, they should get an email"). Plain and short, no blame. */
export interface BankPaymentFailedProps {
  /** "Pat", or null when no name is known. */
  firstName: string | null;
  /** "Private 10", "Pro", "the 9-week Cohort". */
  what: string;
  /** "$1,495". */
  amount: string;
  /** The payment page to choose another way on. */
  payUrl: string;
  /** Practice or Pro was open while the bank sent the money: its name. Null for anything else. */
  pausedPlan: string | null;
}

export const BANK_FAILED_SUBJECT = "Your bank payment didn't go through";

/** The email's words, in order, so a test can read them without rendering. */
export function bankFailedLines(p: BankPaymentFailedProps): string[] {
  return [
    p.firstName ? `Hi ${p.firstName},` : "Hi,",
    `The bank payment of ${p.amount} for ${p.what} didn't go through, so nothing was charged.`,
    ...(p.pausedPlan
      ? [
          `Your ${p.pausedPlan} plan was open while your bank sent the money. It's paused until the payment is made.`,
        ]
      : []),
    "You can choose another way to pay here. It takes a minute.",
  ];
}

export const BANK_FAILED_BUTTON = "Choose another way to pay";
export const BANK_FAILED_FOOT = "Questions? Reply to this email. A person answers.";

export function BankPaymentFailed(props: BankPaymentFailedProps) {
  const lines = bankFailedLines(props);
  return (
    <Layout preview="Nothing was charged. You can pay another way.">
      <Heading style={{ color: "#0f172a", fontSize: 22, marginTop: 0, marginBottom: 12 }}>
        {BANK_FAILED_SUBJECT}
      </Heading>
      {lines.map((line) => (
        <Text key={line} style={{ color: "#334155", fontSize: 16, lineHeight: 1.5 }}>
          {line}
        </Text>
      ))}
      <Button
        href={props.payUrl}
        style={{
          backgroundColor: "#3B82F6",
          color: "#ffffff",
          padding: "12px 24px",
          borderRadius: 8,
          fontSize: 16,
          fontWeight: 700,
          textDecoration: "none",
          display: "inline-block",
          marginTop: 8,
        }}
      >
        {BANK_FAILED_BUTTON}
      </Button>
      <Text style={{ color: "#64748b", fontSize: 13, marginTop: 24 }}>{BANK_FAILED_FOOT}</Text>
    </Layout>
  );
}

export default BankPaymentFailed;
