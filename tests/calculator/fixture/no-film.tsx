// Stand-in for the portals' filmed world (@/components/portal/PortalFilm) on the calculator's test
// page: the plain backdrop, no video. The page under test is the calculator, and nothing behind the
// quiz should take the runner's time or change its pictures from one run to the next.
export default function PortalFilm() {
  return <div className="kp-backdrop" aria-hidden="true" />;
}
