// @vitest-environment jsdom
import { PLACE_NAMES, placeOf } from "@/lib/places/today";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { themeBootstrapScript } from "./palettes";
import { deviceThemeBootstrapScript } from "./device-mode";
import {
  isAppPath,
  keepMode,
  keptMode,
  MODE_KEY,
  portalModeBootScript,
  savedModeScript,
  SITE_KEY,
} from "./portal-mode";

const original = window.matchMedia;
const root = document.documentElement;
const lightDevice = () => {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("light"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
};
/** the three head scripts, in the order app/layout.tsx runs them, on a page at `path` */
const boot = (path: string) => {
  window.history.replaceState(null, "", path);
  new Function(themeBootstrapScript())();
  new Function(deviceThemeBootstrapScript())();
  new Function(portalModeBootScript())();
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  root.removeAttribute("data-kp-place");
  root.className = "dark";
  root.dataset.theme = "observatory";
  root.removeAttribute("data-kp-mode");
});
afterEach(() => {
  window.matchMedia = original;
  window.history.replaceState(null, "", "/");
});

it("tells the signed-in screens from the website", () => {
  for (const path of [
    "/dashboard/student",
    "/learn/exam",
    "/learn/exam/3",
    "/onboarding",
    "/tutor",
  ])
    expect(isAppPath(path)).toBe(true);
  for (const path of ["/", "/pricing", "/learning", "/dashboards", "/faq"])
    expect(isAppPath(path)).toBe(false);
});

it("is dark on a signed-in screen when nothing is kept, even on a light device", () => {
  lightDevice();
  boot("/learn/exam");
  expect(root.getAttribute("data-kp-mode")).toBe("dark");
  expect(root.classList.contains("dark")).toBe(true);
  expect(root.dataset.theme).toBe("observatory");
  expect(keptMode("/learn/exam")).toBe("dark");
});

it("keeps the portal's light choice on every signed-in screen, palette included", () => {
  keepMode(false);
  boot("/learn/exam/2");
  expect(root.getAttribute("data-kp-mode")).toBe("light");
  expect(root.classList.contains("dark")).toBe(false);
  expect(root.dataset.theme).toBe("ivory");
});

it("keeps the portal's dark choice over a light palette the device or the website picked", () => {
  lightDevice();
  localStorage.setItem("karman-theme:active", "ivory");
  keepMode(true);
  boot("/dashboard/student");
  expect(root.getAttribute("data-kp-mode")).toBe("dark");
  expect(root.classList.contains("dark")).toBe(true);
});

it("leaves the website to the device until a choice is kept, then follows the choice", () => {
  lightDevice();
  boot("/pricing");
  expect(root.hasAttribute("data-kp-mode")).toBe(false);
  expect(root.dataset.theme).toBe("ivory");
  expect(keptMode("/pricing")).toBeNull();

  localStorage.setItem(SITE_KEY, "dark");
  root.className = "dark";
  root.dataset.theme = "observatory";
  boot("/pricing");
  expect(root.hasAttribute("data-kp-mode")).toBe(false);
  expect(root.classList.contains("dark")).toBe(true);
});

it("never lets the website's light switch turn a signed-in screen light", () => {
  localStorage.setItem(SITE_KEY, "light");
  boot("/learn/practice/linear-equations");
  expect(root.getAttribute("data-kp-mode")).toBe("dark");
  expect(keptMode("/learn/practice/linear-equations")).toBe("dark");

  keepMode(true);
  localStorage.setItem(SITE_KEY, "light");
  boot("/learn/exam/2");
  expect(root.getAttribute("data-kp-mode")).toBe("dark");
  expect(keptMode("/pricing")).toBe("light");
});

it("copies the portal's choice to the website, which then follows the student", () => {
  keepMode(false);
  expect(localStorage.getItem(MODE_KEY)).toBe("light");
  expect(localStorage.getItem(SITE_KEY)).toBe("light");
  expect(keptMode("/pricing")).toBe("light");
});

it("marks Reduce motion before the first paint on every page, as either place wrote it", () => {
  localStorage.setItem("karman-motion", "still");
  boot("/learn/daily-ten");
  expect(root.hasAttribute("data-kp-still")).toBe(true);
  root.removeAttribute("data-kp-still");
  localStorage.setItem("karman-motion", "off");
  boot("/pricing");
  expect(root.hasAttribute("data-kp-still")).toBe(true);
  root.removeAttribute("data-kp-still");
  localStorage.removeItem("karman-motion");
  boot("/pricing");
  expect(root.hasAttribute("data-kp-still")).toBe(false);
});

// The student portal's own choice lives in the account. The student layout runs savedModeScript after the
// head scripts, so the loading frame (which wears data-kp-mode) and the portal agree from the first paint.
// It sets the page alone and writes nothing to this browser.
const studentPage = (accountDark: boolean, path = "/dashboard/student") => {
  boot(path);
  new Function(savedModeScript(accountDark))();
};
it("a new device: nothing kept in this browser, light in the account, the page is light first", () => {
  studentPage(false);
  expect(root.getAttribute("data-kp-mode")).toBe("light");
  expect(root.classList.contains("dark")).toBe(false);
  expect(localStorage.getItem(MODE_KEY)).toBeNull();
  expect(localStorage.getItem(SITE_KEY)).toBeNull();
});
it("a browser copy left dark by another device: the account's light wins before the first paint", () => {
  localStorage.setItem(MODE_KEY, "dark");
  studentPage(false);
  expect(root.getAttribute("data-kp-mode")).toBe("light");
});
it("a browser copy left light: the account's dark wins, palette included", () => {
  localStorage.setItem(MODE_KEY, "light");
  studentPage(true);
  expect(root.getAttribute("data-kp-mode")).toBe("dark");
  expect(root.classList.contains("dark")).toBe(true);
  expect(root.dataset.theme).toBe("observatory");
});
it("an admin viewing as a light student keeps their own dark, and the website's", () => {
  localStorage.setItem(MODE_KEY, "dark");
  localStorage.setItem(SITE_KEY, "dark");
  studentPage(false);
  expect(localStorage.getItem(MODE_KEY)).toBe("dark");
  expect(localStorage.getItem(SITE_KEY)).toBe("dark");
  root.removeAttribute("data-kp-mode");
  boot("/admin");
  expect(root.getAttribute("data-kp-mode")).toBe("dark");
});
it("a parent after a student on one computer: the parent's portal keeps the parent's choice", () => {
  localStorage.setItem(MODE_KEY, "light");
  studentPage(true);
  root.removeAttribute("data-kp-mode");
  boot("/dashboard/parent");
  expect(root.getAttribute("data-kp-mode")).toBe("light");
});
it("?night=0 asks for light, as the portal does", () => {
  studentPage(true, "/dashboard/student?night=0");
  expect(root.getAttribute("data-kp-mode")).toBe("light");
});
it("a switch made in this tab is kept, so the next screen's head script already agrees", () => {
  studentPage(true);
  keepMode(false); // the portal's switch (useMode keeps it, and saves it to the account)
  root.removeAttribute("data-kp-mode");
  boot("/dashboard/student");
  expect(root.getAttribute("data-kp-mode")).toBe("light");
});

it("opens every signed-in screen on the place of the day, and on a new one the next day", () => {
  lightDevice();
  vi.useFakeTimers();
  const at = () => root.getAttribute("data-kp-place");
  // the place's days: every one of them once, in order, before any comes again
  const seen = PLACE_NAMES.map((_, day) => {
    vi.setSystemTime(new Date(2026, 11, 31 + day, 9));
    boot("/dashboard/student");
    expect(at()).toBe(String(placeOf(new Date())));
    return Number(at());
  });
  expect(seen).toEqual(PLACE_NAMES.map((_, day) => day));
  expect(root.style.getPropertyValue("--still-night-phone")).toContain(
    `/places/${PLACE_NAMES[PLACE_NAMES.length - 1]}/still-night-phone.webp`
  );
  // the day before the first one, and one working past midnight, who stays where they are until four
  vi.setSystemTime(new Date(2026, 11, 30, 9));
  boot("/learn/exam");
  expect(at()).toBe(String(PLACE_NAMES.length - 1));
  for (const [hour, place] of [
    [3, 0],
    [4, 1],
  ]) {
    vi.setSystemTime(new Date(2027, 0, 1, hour, 30));
    boot("/learn/exam");
    expect(at()).toBe(String(place));
    expect(placeOf(new Date())).toBe(place);
  }
  root.removeAttribute("data-kp-place");
  boot("/pricing");
  expect(at()).toBeNull();
  vi.useRealTimers();
});

it("leaves the website alone when a portal only opens dark, until light or dark is chosen", () => {
  keepMode(true, true);
  keepMode(true, true);
  expect(keptMode("/dashboard/student")).toBe("dark");
  expect(keptMode("/")).toBeNull();
  keepMode(false, true);
  expect(keptMode("/")).toBe("light");
  keepMode(true, true);
  expect(keptMode("/")).toBe("dark");
});
