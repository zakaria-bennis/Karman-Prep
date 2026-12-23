// Stand-in for the portals' live place (@/components/portal/PortalPlace) on the calculator's test
// page: the plain backdrop, nothing live. The page under test is the calculator, and nothing behind the
// quiz should take the runner's time or change its pictures from one run to the next.
export default function PortalPlace() {
  return <div className="kp-backdrop" aria-hidden="true" />;
}
