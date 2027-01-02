// Shared by both studio screens: who a page should be seen as, and how to fill in its address.
import type { Persona, SampleKey, StudioPage } from "@/lib/page-studio/inventory";
import { fillPath, paramNames } from "@/lib/page-studio/routes";
import type { ViewAsInput } from "@/lib/page-studio/schemas";
import type { StudioAccount, ViewingAs } from "@/lib/page-studio/types";

/** Who should be looking at a page: null when anyone will do. */
export function wantedRole(as: Persona): "self" | "student" | "parent" | "tutor" | null {
  if (as === "visitor") return null;
  if (as === "admin") return "self";
  if (as === "teacher") return "tutor";
  return as;
}

export const viewKey = (v: ViewingAs | null) => v?.userId ?? v?.role ?? "self";

export function personaLabel(v: ViewingAs | null, self = "Admin (yourself)"): string {
  if (!v) return self;
  return v.name ? `${v.role}: ${v.name}` : `${v.role} (no account)`;
}

/**
 * The switch a page needs so it shows the right portal: "keep" when whoever is viewing now will do,
 * "missing" when no sample account has the role (a helper can't fall back to a role alone), or the
 * View as call to make.
 */
export function viewAsFor(
  page: StudioPage,
  now: ViewingAs | null,
  accounts: readonly StudioAccount[],
  remembered: Record<string, string>,
  helper: boolean
): ViewAsInput | "keep" | "missing" {
  const want = wantedRole(page.as);
  if (!want) return "keep";
  if (want === "self") return now ? { mode: "self" } : "keep";
  if (now?.role === want || (want === "tutor" && now?.role === "affiliate_tutor")) {
    if (!helper || now.userId) return "keep";
  }
  const pick =
    accounts.find((a) => a.userId === remembered[want] && a.role === want) ??
    accounts.find((a) => a.role === want && a.sample) ??
    accounts.find((a) => a.role === want);
  if (pick) return { mode: "user", userId: pick.userId };
  return helper ? "missing" : { mode: "role", role: want };
}

/** Said when a portal page has no sample person to be shown as, so that an empty page is not taken for broken. */
export function noSample(page: StudioPage, now: ViewingAs | null): string | null {
  const want = wantedRole(page.as);
  if (!want || want === "self" || !now || now.userId || now.role !== want) return null;
  return `No sample ${want} can be shown here, so this is your own account.`;
}

/** A page's address, from fixed examples and what this person has opened before. */
export function pageUrl(
  p: StudioPage,
  key: string,
  samples: Record<SampleKey, string>,
  seen: Record<string, string>
): string | null {
  const values: Record<string, string | undefined> = {};
  for (const name of paramNames(p.path)) {
    const sample = p.samples?.[name];
    values[name] =
      (sample ? samples[sample] : undefined) ??
      seen[`${key}|${p.id}:${name}`] ??
      (name !== "id" ? seen[`${key}|${p.area}:${name}`] : undefined);
  }
  return fillPath(p.path, values);
}

/** Remembers the values in an address the frame reached, for pages that need one. */
export function remember(
  seen: Record<string, string>,
  key: string,
  page: StudioPage,
  params: Record<string, string>
) {
  for (const [name, value] of Object.entries(params)) {
    if (page.samples?.[name]) continue;
    seen[`${key}|${page.id}:${name}`] = value;
    if (name !== "id") seen[`${key}|${page.area}:${name}`] = value;
  }
}
