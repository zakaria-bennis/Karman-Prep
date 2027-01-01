// What the button on a locked thing says: Upgrade, or for a student in a school's class, who is sold nothing, that
// it is locked. Either opens the sheet that says why (Upgrade.tsx).
import { usePortalData } from "./portalData";

export const useLockedWord = (): string => (usePortalData()?.inSchool ? "Locked" : "Upgrade");
