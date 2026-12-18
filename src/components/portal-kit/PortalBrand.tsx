// Karman's mark in every portal (founder, via the coordinator, 2026-12-17: the brand "on everything that a
// user will see"), at the head of the desktop rail: the fox icon while the rail is closed, the whole logo
// once it opens. On a phone the rail is the bottom bar, which keeps its five, so it is not drawn there.
// It is not a link: the menu below it goes everywhere already. Quiz and exam screens do not draw it.
import { KarmanIcon, KarmanLogo } from "@/components/shared/KarmanLogo";
import s from "./portalBrand.module.css";

/** The rail's head row. On 2026-12-05 the founder asked for a rail with no name at its head; whether the
 *  fox goes there now is his to decide (2026-12-17). False drops the row from every portal's rail. */
const RAIL_HEAD = true;

export function RailBrand() {
  if (!RAIL_HEAD) return null;
  return (
    <div className={s.rail}>
      <KarmanIcon size={36} className={s.icon} />
      <KarmanLogo tone="portal" className={s.logo} />
    </div>
  );
}
