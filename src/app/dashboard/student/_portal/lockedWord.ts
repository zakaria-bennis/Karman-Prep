// What the button on a locked thing says: Upgrade, or for a student whose school or tutor gives them Karman, who is
// sold nothing (but at a locked workshop, Upgrade.tsx), that it is locked. Either opens the sheet that says why (Upgrade.tsx).
import { giverOf } from "@/lib/portal/locks";
import { usePortalData } from "./portalData";

export const useLockedWord = (): string => (giverOf(usePortalData()) ? "Locked" : "Upgrade");
