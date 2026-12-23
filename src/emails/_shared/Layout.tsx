// ============================================================
// Shared layout for all React Email templates.
// Light theme, inline styles, conservative HTML — email clients
// hate everything fancy. Karman blue only on buttons.
//
// The logo at the top is a PNG served from the site (public/brand/
// karman-logo-email.png, drawn by scripts/design/brand-icons.mts): many
// mail apps refuse SVG. Where pictures are off, its alt text shows the
// name instead.
// ============================================================

import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Img,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import * as React from "react";

interface LayoutProps {
  preview: string;
  /** A picture across the top with the logo already in it, 1120 by 420, in place of the logo alone. */
  picture?: string;
  children: React.ReactNode;
}

const FONT = "'Inter', -apple-system, BlinkMacSystemFont, Arial, sans-serif";
/** Always the live site's address: a mail app cannot reach a developer's computer. */
const LOGO = "https://karmanprep.com/brand/karman-logo-email.png";

export function Layout({ preview, picture, children }: LayoutProps) {
  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ fontFamily: FONT, backgroundColor: "#f8fafc", margin: 0, padding: "32px 0" }}>
        <Container
          style={{
            maxWidth: 560,
            margin: "0 auto",
            padding: "32px",
            backgroundColor: "#ffffff",
            borderRadius: 12,
            border: "1px solid #e2e8f0",
          }}
        >
          <Section>
            {picture ? (
              <Img
                src={picture}
                alt="Karman"
                width="100%"
                style={{ display: "block", margin: "0 0 28px 0", border: 0, borderRadius: 8 }}
              />
            ) : (
              <Img
                src={LOGO}
                alt="Karman"
                width={160}
                height={49}
                style={{ display: "block", margin: "0 0 24px 0", border: 0 }}
              />
            )}
          </Section>
          {children}
          <Hr style={{ borderColor: "#e2e8f0", marginTop: 32, marginBottom: 16 }} />
          <Text style={{ color: "#64748b", fontSize: 12, margin: 0 }}>Karman Prep</Text>
        </Container>
      </Body>
    </Html>
  );
}
