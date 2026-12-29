// The page an address opens (?page=, ?skill=).
import type { PortalData } from "@/lib/portal/data";
import type { Menu, Page } from "./plans";
import { namesSkill } from "./skillLink";

/** Only a page this student has: anything else in the address opens their home tab. */
export function pageAsked(
  raw: string | null,
  skillId: string | null,
  menu: Menu,
  real: Pick<PortalData, "homework" | "refundedChat"> | null
): Page {
  // a skill's own address: its page is in the Library, whatever else the address says
  if (namesSkill(skillId)) return "library";
  // Settings is the Account page (older links say ?page=settings)
  const asked = (raw === "settings" ? "account" : raw) as Page | null;
  const has: readonly Page[] = [
    ...menu.rail,
    "account",
    // a Practice-menu student's tutor homework opens from its link (?page=homework)
    ...(real?.homework ? (["homework"] as const) : []),
    // from an older link or email: the page says the chat has closed
    ...(real?.refundedChat === "closed" ? (["chat"] as const) : []),
  ];
  return asked && has.includes(asked) ? asked : menu.home;
}
