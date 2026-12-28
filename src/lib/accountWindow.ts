// Clerk's account window as Karman opens it. Apart from clerkAppearance.ts, which only the server reads, so
// a page that opens the window does not also carry the theme of every other Clerk screen.
import { SITE_THEMES, findTheme, type SiteTheme } from "@/lib/themes/palettes";

/** The account window ("Manage" in Settings, "Account" on the website), in the light or dark on the page.
 *  Its surfaces are given as plain styles in solid colors, not classes: a class can lose to Clerk's own
 *  styles or arrive after the window, and the page then showed through it. The color names are the ones
 *  this version of Clerk reads (it dropped colorText and its kind). */
export function accountWindowLook(theme: SiteTheme) {
  const solid = { backgroundColor: theme.canvas, backgroundImage: "none", opacity: 1 };
  return {
    variables: {
      colorPrimary: theme.gold,
      colorPrimaryForeground: theme.canvas,
      colorBackground: theme.canvas,
      colorForeground: theme.text,
      colorMutedForeground: theme.muted,
      colorMuted: theme.raised,
      colorInput: theme.surface,
      colorInputForeground: theme.text,
      colorNeutral: theme.text,
      colorBorder: theme.border,
      colorDanger: theme.reading,
      colorSuccess: theme.dark ? "#afcf94" : "#356343",
      colorWarning: theme.dark ? "#efbf79" : "#805019",
      colorModalBackdrop: theme.dark ? "rgba(5, 8, 12, 0.78)" : "rgba(28, 30, 36, 0.62)",
    },
    elements: {
      modalContent: { ...solid, borderRadius: "1rem" },
      cardBox: { ...solid, color: theme.text },
      scrollBox: solid,
      pageScrollBox: solid,
      page: solid,
      navbar: { ...solid, backgroundColor: theme.raised },
      navbarMobileMenuRow: { ...solid, backgroundColor: theme.raised },
      menuList: { ...solid, backgroundColor: theme.surface },
    },
  };
}

/** Opens Clerk's account window in the palette the page wears now (html data-theme, palettes.ts). */
export function openAccountWindow(clerk: {
  openUserProfile: (props: { appearance: ReturnType<typeof accountWindowLook> }) => void;
}) {
  const root = document.documentElement;
  const worn = findTheme(root.dataset.theme);
  const dark = root.classList.contains("dark");
  const theme = worn?.dark === dark ? worn : findTheme(dark ? "observatory" : "ivory");
  clerk.openUserProfile({ appearance: accountWindowLook(theme ?? SITE_THEMES[0]) });
}
