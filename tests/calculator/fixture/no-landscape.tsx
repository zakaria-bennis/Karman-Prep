// Stand-in for the portals' live landscape (@/components/portal/PortalFlight) on the calculator's test
// page: the plain backdrop, no WebGL. A CI runner has no graphics card, so Chromium draws WebGL in
// software, and a landscape drawing behind the quiz starves the page under test (2026-12-10: the
// calculator did not open within the tests' time). The E2E suite turns WebGL off for the same reason
// (playwright.config.ts NO_WEBGL); the landscape has its own evidence run (portal-evidence.yml).
export const PORTAL_ROUTE: [number, number] = [0.3, 0.5];
export const QUIZ_REST_MS = 6000;

export default function PortalFlight() {
  return <div className="kp-backdrop kp-flight" aria-hidden="true" />;
}
