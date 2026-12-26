// ============================================================
// Sentry — edge runtime init (middleware, edge API routes).
// Loaded via instrumentation.ts when EDGE_RUNTIME is detected.
// ============================================================

import * as Sentry from "@sentry/nextjs";
import { scrubBreadcrumb, scrubEvent, scrubTransaction } from "@/lib/observability/sentry-scrub";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 0.1,
  sendDefaultPii: false,
  // Strip URL query strings and mask emails before anything is sent.
  beforeSend: scrubEvent,
  beforeSendTransaction: scrubTransaction,
  beforeBreadcrumb: scrubBreadcrumb,
  environment: process.env.NODE_ENV ?? "development",
  enabled: process.env.NODE_ENV === "production",
});
